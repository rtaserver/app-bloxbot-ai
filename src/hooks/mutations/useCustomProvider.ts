import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import posthog from "posthog-js/dist/module.full.no-external.js";

import { analyticsProperties } from "@/lib/analytics";
import {
  type CustomProvider,
  type CustomProviderInput,
  cleanCustomProviderInput,
} from "@/lib/customProvider";
import { desktop } from "@/lib/desktop";
import type { OpencodeClient } from "@/lib/opencode/client";
import { qk } from "@/lib/queryKeys";
import { useOpenCodeClient } from "@/providers/OpenCodeClientProvider";

export interface SaveCustomProviderVariables extends CustomProviderInput {
  /** Required when creating; leave blank while editing to keep the saved key. */
  apiKey?: string;
}

const PROVIDER_LOAD_TIMEOUT_MS = 15_000;
const PROVIDER_LOAD_POLL_MS = 100;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A reload rebuilds OpenCode's integrations in the background, so one can be missing for a while. */
function isIntegrationNotFound(error: unknown): boolean {
  return error instanceof Error && error.name === "IntegrationNotFoundError";
}

async function waitForProvider(client: OpencodeClient, providerID: string): Promise<void> {
  const deadline = Date.now() + PROVIDER_LOAD_TIMEOUT_MS;
  for (;;) {
    const { data } = await client.provider.list({}).catch(() => ({ data: undefined }));
    if (data?.all.some((provider) => provider.id === providerID)) return;
    if (Date.now() >= deadline) {
      throw new Error("OpenCode didn't load the custom provider in time. Try again.");
    }
    await wait(PROVIDER_LOAD_POLL_MS);
  }
}

/**
 * Saves a provider's key once a reload has brought it back. `connect/key` doesn't wait
 * for integrations to load like the provider list does, so it 404s in between.
 */
async function saveProviderKey(client: OpencodeClient, providerID: string, key: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await waitForProvider(client, providerID);
    try {
      await client.auth.set({ providerID, auth: { type: "api", key } }, { throwOnError: true });
      return;
    } catch (error) {
      if (!isIntegrationNotFound(error)) throw error;
      // Another reload, from the config watcher, may swap the registry right after the wait.
      lastError = error;
      await wait(PROVIDER_LOAD_POLL_MS * 5);
    }
  }
  throw lastError;
}

async function refreshProviders(
  client: OpencodeClient,
  queryClient: QueryClient,
  noDataMessage: string,
  reload = true,
) {
  // The change is saved at this point. A failed refresh must not report the
  // save as failed, so fall back to refetching the provider list.
  try {
    if (reload) {
      await client.instance.dispose({}, { throwOnError: true });
      // First call after dispose triggers server reinitialization; may return stale data
      await client.provider.list({}, { throwOnError: true });
    }
    const [provRes, authRes] = await Promise.all([
      client.provider.list({}, { throwOnError: true }),
      client.provider.auth({}, { throwOnError: true }).catch(() => ({ data: undefined })),
    ]);
    if (!provRes.data) throw new Error(noDataMessage);
    const merged = authRes.data ? { ...provRes.data, authMethods: authRes.data } : provRes.data;
    queryClient.setQueryData(qk.providers, merged);
    await queryClient.invalidateQueries({ queryKey: qk.imageModels });
  } catch {
    await queryClient.invalidateQueries({ queryKey: qk.providers });
    await queryClient.invalidateQueries({ queryKey: qk.imageModels });
  }
}

export function useSaveCustomProvider() {
  const { client } = useOpenCodeClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveCustomProviderVariables) => {
      if (!client) throw new Error("No client");

      const clean = cleanCustomProviderInput(input);
      const key = input.apiKey?.trim() ?? "";
      const editing = clean.id !== undefined;
      if (!editing && !key) throw new Error("Enter an API key");

      // The config write is visible to OpenCode as soon as the instance reloads,
      // so a failed key save has to put the previous config back.
      const previous: CustomProvider | undefined = editing
        ? (await desktop.getCustomProviders()).find((provider) => provider.id === clean.id)
        : undefined;
      const saved = await desktop.saveCustomProvider(clean);

      if (key) {
        try {
          // Reload first so the new or changed provider integration exists before
          // OpenCode stores its credential.
          await client.instance.dispose({}, { throwOnError: true });
          await saveProviderKey(client, saved.id, key);
        } catch (error) {
          try {
            if (previous) {
              await desktop.saveCustomProvider({
                id: previous.id,
                name: previous.name,
                baseURL: previous.baseURL,
                models: previous.models,
                imageModels: previous.imageModels,
              });
            } else {
              await desktop.removeCustomProvider(saved.id);
            }
          } catch {
            // Best effort: the original error is more useful than the rollback error.
          }
          try {
            await client.instance.dispose({}, { throwOnError: true });
          } catch {
            // Reloading only refreshes what is left in the config.
          }
          await Promise.allSettled([
            queryClient.invalidateQueries({ queryKey: qk.customProviders }),
            queryClient.invalidateQueries({ queryKey: qk.providers }),
            queryClient.invalidateQueries({ queryKey: qk.imageModels }),
          ]);
          throw error;
        }
      }

      await queryClient.invalidateQueries({ queryKey: qk.customProviders });
      // With a key the provider is already loaded, so only the list needs refreshing.
      await refreshProviders(
        client,
        queryClient,
        "No provider data after saving the custom provider",
        !key,
      );

      posthog.capture(
        "custom_provider_saved",
        analyticsProperties("providers", {
          outcome: "success",
          created: !editing,
          key_updated: Boolean(key),
        }),
      );
      return saved;
    },
  });
}

export function useRemoveCustomProvider() {
  const { client } = useOpenCodeClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (providerID: string) => {
      if (!client) throw new Error("No client");
      await client.auth.remove({ providerID }, { throwOnError: true });
      try {
        await desktop.removeCustomProvider(providerID);
      } catch (error) {
        await Promise.allSettled([
          queryClient.invalidateQueries({ queryKey: qk.customProviders }),
          queryClient.invalidateQueries({ queryKey: qk.providers }),
          queryClient.invalidateQueries({ queryKey: qk.imageModels }),
        ]);
        throw error;
      }

      await queryClient.invalidateQueries({ queryKey: qk.customProviders });
      await refreshProviders(
        client,
        queryClient,
        "No provider data after removing the custom provider",
      );

      posthog.capture(
        "custom_provider_removed",
        analyticsProperties("providers", { outcome: "success" }),
      );
      return providerID;
    },
  });
}
