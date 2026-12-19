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

async function refreshProviders(
  client: OpencodeClient,
  queryClient: QueryClient,
  noDataMessage: string,
) {
  // The change is saved at this point. A failed refresh must not report the
  // save as failed, so fall back to refetching the provider list.
  try {
    await client.instance.dispose({}, { throwOnError: true });
    // First call after dispose triggers server reinitialization; may return stale data
    await client.provider.list({}, { throwOnError: true });
    const [provRes, authRes] = await Promise.all([
      client.provider.list({}, { throwOnError: true }),
      client.provider.auth({}, { throwOnError: true }).catch(() => ({ data: undefined })),
    ]);
    if (!provRes.data) throw new Error(noDataMessage);
    const merged = authRes.data ? { ...provRes.data, authMethods: authRes.data } : provRes.data;
    queryClient.setQueryData(qk.providers, merged);
  } catch {
    await queryClient.invalidateQueries({ queryKey: qk.providers });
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
          await client.auth.set(
            { providerID: saved.id, auth: { type: "api", key } },
            { throwOnError: true },
          );
        } catch (error) {
          try {
            if (previous) {
              await desktop.saveCustomProvider({
                id: previous.id,
                name: previous.name,
                baseURL: previous.baseURL,
                model: previous.model,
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
          ]);
          throw error;
        }
      }

      await queryClient.invalidateQueries({ queryKey: qk.customProviders });
      await refreshProviders(
        client,
        queryClient,
        "No provider data after saving the custom provider",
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
