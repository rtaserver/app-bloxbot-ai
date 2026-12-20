import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCheckProvider } from "@/hooks/mutations/useCheckProvider";
import {
  useRemoveCustomProvider,
  useSaveCustomProvider,
} from "@/hooks/mutations/useCustomProvider";
import { useDisconnectProvider, useSetApiKey } from "@/hooks/mutations/useSetApiKey";
import { setDetailedAnalyticsEnabled } from "@/lib/analytics";
import { qk } from "@/lib/queryKeys";

const { capture } = vi.hoisted(() => ({ capture: vi.fn() }));
const { setProviderBaseUrl, getCustomProviders, saveCustomProvider, removeCustomProvider } =
  vi.hoisted(() => ({
    setProviderBaseUrl: vi.fn(),
    getCustomProviders: vi.fn(),
    saveCustomProvider: vi.fn(),
    removeCustomProvider: vi.fn(),
  }));
vi.mock("posthog-js/dist/module.full.no-external.js", () => ({
  default: { capture, register: vi.fn() },
}));
vi.mock("@/lib/desktop", () => ({
  desktop: { setProviderBaseUrl, getCustomProviders, saveCustomProvider, removeCustomProvider },
}));

const client = {
  auth: { set: vi.fn(), remove: vi.fn() },
  instance: { dispose: vi.fn() },
  provider: { list: vi.fn(), auth: vi.fn() },
  session: { create: vi.fn(), prompt: vi.fn(), delete: vi.fn() },
  permission: { list: vi.fn(), reply: vi.fn() },
};

vi.mock("@/providers/OpenCodeClientProvider", () => ({
  useOpenCodeClient: () => ({ client }),
}));

const preferences = { selectedModel: null as string | null };

vi.mock("@/providers/PreferencesProvider", () => ({
  usePreferences: () => preferences,
}));

const chat = {
  toolcall: true,
  input: { text: true, audio: false, image: false, video: false, pdf: false },
  output: { text: true, audio: false, image: false, video: false, pdf: false },
};

function wrapper(qc: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };
}

describe("useSetApiKey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves a custom base URL before connecting the key", async () => {
    setProviderBaseUrl.mockResolvedValue(undefined);
    client.auth.set.mockResolvedValue({ data: true });
    const qc = new QueryClient();

    const { result } = renderHook(() => useSetApiKey(), { wrapper: wrapper(qc) });

    await result.current.mutateAsync({
      providerID: "openai",
      key: "sk-test",
      baseURL: "https://api.example.com/v1",
    });

    expect(setProviderBaseUrl).toHaveBeenCalledWith("openai", "https://api.example.com/v1");
    expect(client.auth.set).toHaveBeenCalledWith(
      { providerID: "openai", auth: { type: "api", key: "sk-test" } },
      { throwOnError: true },
    );
  });

  it("reports a saved key as saved when the refresh afterwards fails", async () => {
    client.auth.set.mockResolvedValue({ data: true });
    client.instance.dispose.mockRejectedValue(new Error("instance busy"));
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries").mockResolvedValue();

    const { result } = renderHook(() => useSetApiKey(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "opencode-go", key: "sk-test" }),
    ).resolves.toBeUndefined();
    expect(client.auth.set).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.providers });
  });

  it("still fails when the key itself can't be saved", async () => {
    client.auth.set.mockRejectedValue({ name: "BadRequest", data: { message: "bad" } });
    const qc = new QueryClient();

    const { result } = renderHook(() => useSetApiKey(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "opencode-go", key: "sk-test" }),
    ).rejects.toMatchObject({ name: "BadRequest" });
  });
});

describe("useSaveCustomProvider", () => {
  const created = {
    id: "custom-my-ai",
    name: "My AI",
    baseURL: "https://api.example.com/v1",
    models: ["model-one"],
    imageModels: [],
  };
  const providers = { all: [], connected: [], default: {} };
  const loaded = {
    all: [{ id: created.id, name: created.name, source: "custom", env: [], models: {} }],
    connected: [],
    default: {},
  };

  beforeEach(() => {
    vi.clearAllMocks();
    getCustomProviders.mockResolvedValue([]);
    saveCustomProvider.mockResolvedValue(created);
    removeCustomProvider.mockResolvedValue(undefined);
    client.instance.dispose.mockResolvedValue({ data: true });
    client.auth.set.mockResolvedValue({ data: true });
    client.auth.remove.mockResolvedValue({ data: true });
    client.provider.list.mockResolvedValue({ data: providers });
    client.provider.auth.mockResolvedValue({ data: {} });
  });

  it("saves the config, reloads so OpenCode sees it, then stores the key", async () => {
    client.provider.list.mockResolvedValue({ data: loaded });
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({
        name: "  My AI  ",
        baseURL: "https://api.example.com/v1/",
        models: ["  model-one  "],
        apiKey: "  sk-test  ",
      }),
    ).resolves.toEqual(created);

    expect(saveCustomProvider).toHaveBeenCalledWith({
      name: "My AI",
      baseURL: "https://api.example.com/v1",
      models: ["model-one"],
      imageModels: [],
    });
    expect(saveCustomProvider.mock.invocationCallOrder[0]).toBeLessThan(
      client.instance.dispose.mock.invocationCallOrder[0],
    );
    expect(client.instance.dispose.mock.invocationCallOrder[0]).toBeLessThan(
      client.auth.set.mock.invocationCallOrder[0],
    );
    expect(client.auth.set).toHaveBeenCalledWith(
      { providerID: "custom-my-ai", auth: { type: "api", key: "sk-test" } },
      { throwOnError: true },
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.customProviders });
    expect(qc.getQueryData(qk.providers)).toEqual({ ...loaded, authMethods: {} });

    const [event, properties] = capture.mock.calls.at(-1) ?? [];
    expect(event).toBe("custom_provider_saved");
    expect(properties).toMatchObject({ outcome: "success", created: true, key_updated: true });
    expect(properties).not.toHaveProperty("provider");
    expect(properties).not.toHaveProperty("name");
    expect(properties).not.toHaveProperty("base_url");
    expect(properties).not.toHaveProperty("model");
  });

  it("waits for the reloaded provider to be listed before storing the key", async () => {
    client.provider.list
      .mockResolvedValueOnce({ data: providers })
      .mockResolvedValue({ data: loaded });
    const qc = new QueryClient();

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync({ ...created, apiKey: "sk-test" })).resolves.toEqual(
      created,
    );
    // The first list after the reload can be the old registry; the key waits for a later one.
    expect(client.provider.list.mock.calls.length).toBeGreaterThan(1);
    expect(client.provider.list.mock.invocationCallOrder[1]).toBeLessThan(
      client.auth.set.mock.invocationCallOrder[0],
    );
  });

  it("retries storing the key when another reload swaps the provider out", async () => {
    client.provider.list.mockResolvedValue({ data: loaded });
    client.auth.set
      .mockRejectedValueOnce(
        Object.assign(new Error("Integration not found: custom-my-ai"), {
          name: "IntegrationNotFoundError",
        }),
      )
      .mockResolvedValueOnce({ data: true });
    const qc = new QueryClient();

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync({ ...created, apiKey: "sk-test" })).resolves.toEqual(
      created,
    );
    expect(client.auth.set).toHaveBeenCalledTimes(2);
  });

  it("refuses to create a provider without an API key", async () => {
    const qc = new QueryClient();
    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ ...created, id: undefined, apiKey: "   " }),
    ).rejects.toThrow("Enter an API key");
    expect(saveCustomProvider).not.toHaveBeenCalled();
  });

  it("removes the new provider when its key can't be saved", async () => {
    client.provider.list.mockResolvedValue({ data: loaded });
    client.auth.set.mockRejectedValue(new Error("key rejected"));
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync({ ...created, apiKey: "sk-test" })).rejects.toThrow(
      "key rejected",
    );
    expect(removeCustomProvider).toHaveBeenCalledWith("custom-my-ai");
    expect(saveCustomProvider).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.customProviders });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.providers });
  });

  it("restores the old config when a replacement key can't be saved", async () => {
    const previous = {
      id: "custom-my-ai",
      name: "Old AI",
      baseURL: "https://old.example.com/v1",
      models: ["old-model"],
      imageModels: [],
    };
    getCustomProviders.mockResolvedValue([previous]);
    client.provider.list.mockResolvedValue({ data: loaded });
    client.auth.set.mockRejectedValue(new Error("key rejected"));
    const qc = new QueryClient();

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ ...created, name: "New AI", apiKey: "sk-new" }),
    ).rejects.toThrow("key rejected");
    expect(saveCustomProvider).toHaveBeenNthCalledWith(1, {
      id: "custom-my-ai",
      name: "New AI",
      baseURL: created.baseURL,
      models: created.models,
      imageModels: created.imageModels,
    });
    expect(saveCustomProvider).toHaveBeenNthCalledWith(2, {
      id: previous.id,
      name: previous.name,
      baseURL: previous.baseURL,
      models: previous.models,
      imageModels: previous.imageModels,
    });
    expect(removeCustomProvider).not.toHaveBeenCalled();
  });

  it("keeps the saved key when editing without entering a new one", async () => {
    const previous = {
      id: "custom-my-ai",
      name: "My AI",
      baseURL: "https://api.example.com/v1",
      models: ["model-one"],
      imageModels: [],
    };
    const updated = { ...previous, name: "Renamed AI" };
    getCustomProviders.mockResolvedValue([previous]);
    saveCustomProvider.mockResolvedValue(updated);
    const qc = new QueryClient();

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({
        id: previous.id,
        name: "Renamed AI",
        baseURL: previous.baseURL,
        models: previous.models,
        apiKey: "",
      }),
    ).resolves.toEqual(updated);
    expect(saveCustomProvider).toHaveBeenCalledWith({
      id: previous.id,
      name: "Renamed AI",
      baseURL: previous.baseURL,
      models: previous.models,
      imageModels: previous.imageModels,
    });
    expect(client.auth.set).not.toHaveBeenCalled();
    expect(client.instance.dispose).toHaveBeenCalled();
  });

  it("reports a saved custom provider as saved when the refresh afterwards fails", async () => {
    client.provider.list
      .mockResolvedValueOnce({ data: loaded })
      .mockResolvedValue({ data: undefined });
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries").mockResolvedValue();

    const { result } = renderHook(() => useSaveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync({ ...created, apiKey: "sk-test" })).resolves.toEqual(
      created,
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.providers });
  });
});

describe("useRemoveCustomProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.instance.dispose.mockResolvedValue({ data: true });
    client.auth.remove.mockResolvedValue({ data: true });
    removeCustomProvider.mockResolvedValue(undefined);
    client.provider.list.mockResolvedValue({ data: { all: [], connected: [], default: {} } });
    client.provider.auth.mockResolvedValue({ data: {} });
  });

  it("removes the credential and config, then refreshes providers", async () => {
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");

    const { result } = renderHook(() => useRemoveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync("custom-my-ai")).resolves.toBe("custom-my-ai");
    expect(client.auth.remove).toHaveBeenCalledWith(
      { providerID: "custom-my-ai" },
      { throwOnError: true },
    );
    expect(removeCustomProvider).toHaveBeenCalledWith("custom-my-ai");
    expect(client.auth.remove.mock.invocationCallOrder[0]).toBeLessThan(
      removeCustomProvider.mock.invocationCallOrder[0],
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.customProviders });
    expect(capture.mock.calls.at(-1)?.[0]).toBe("custom_provider_removed");
  });

  it("fails and refetches when the config can't be removed", async () => {
    removeCustomProvider.mockRejectedValue(new Error("disk full"));
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");

    const { result } = renderHook(() => useRemoveCustomProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync("custom-my-ai")).rejects.toThrow("disk full");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.customProviders });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.providers });
  });
});

describe("useDisconnectProvider", () => {
  it("reports a removed credential as removed when the refresh afterwards fails", async () => {
    client.auth.remove.mockResolvedValue({ data: true });
    client.instance.dispose.mockRejectedValue(new Error("instance busy"));
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries").mockResolvedValue();

    const { result } = renderHook(() => useDisconnectProvider(), { wrapper: wrapper(qc) });

    await expect(result.current.mutateAsync("opencode")).resolves.toBe("opencode");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.providers });
  });
});

describe("useCheckProvider", () => {
  it("runs the check in a hidden chat and removes it", async () => {
    const qc = new QueryClient();
    qc.setQueryData(qk.providers, {
      all: [
        {
          id: "opencode-go",
          models: {
            "kimi-k3": {
              id: "kimi-k3",
              name: "Kimi K3",
              status: "active",
              cost: { input: 3, output: 15 },
              capabilities: chat,
            },
          },
        },
      ],
      connected: ["opencode-go"],
      default: {},
    });
    client.session.create.mockResolvedValue({ data: { id: "check-session" } });
    client.session.delete.mockResolvedValue({ data: true });
    client.permission.list.mockResolvedValue({
      data: [
        { id: "mine", sessionID: "check-session", permission: "bash" },
        { id: "theirs", sessionID: "user-chat", permission: "edit" },
      ],
    });
    // The model asks to run a tool; the prompt only finishes once that is rejected.
    client.session.prompt.mockResolvedValue({ data: { info: {}, parts: [] } });

    const { result } = renderHook(() => useCheckProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "opencode-go", modelID: "kimi-k3" }),
    ).resolves.toEqual({
      ok: true,
      modelName: "Kimi K3",
    });
    expect(client.session.delete).toHaveBeenCalledWith(
      { sessionID: "check-session" },
      { throwOnError: true },
    );
  });

  function chatModel(id: string, name = id) {
    return {
      id,
      name,
      status: "active",
      cost: { input: 1, output: 1 },
      capabilities: chat,
    };
  }

  function openaiProviders() {
    const qc = new QueryClient();
    qc.setQueryData(qk.providers, {
      all: [
        {
          id: "openai",
          models: {
            "gpt-5.6-terra-pro": chatModel("gpt-5.6-terra-pro", "GPT-5.6 Terra Pro"),
            "gpt-5.6-terra": chatModel("gpt-5.6-terra", "GPT-5.6 Terra"),
            "gpt-image": {
              ...chatModel("gpt-image"),
              capabilities: { ...chat, output: { ...chat.output, text: false, image: true } },
            },
          },
        },
      ],
      connected: ["openai"],
      default: { openai: "gpt-5.6-terra-pro" },
    });
    client.session.create.mockReset();
    client.session.create.mockResolvedValue({ data: { id: "check-session" } });
    client.session.delete.mockReset();
    client.session.delete.mockResolvedValue({ data: true });
    client.session.prompt.mockReset();
    client.permission.list.mockResolvedValue({ data: [] });
    capture.mockClear();
    preferences.selectedModel = null;
    setDetailedAnalyticsEnabled(false);
    return qc;
  }

  it("checks the model the user picked, once", async () => {
    const qc = openaiProviders();
    setDetailedAnalyticsEnabled(true);
    client.session.prompt.mockResolvedValue({ data: { info: {}, parts: [] } });

    const { result } = renderHook(() => useCheckProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "openai", modelID: "gpt-5.6-terra" }),
    ).resolves.toEqual({ ok: true, modelName: "GPT-5.6 Terra" });
    expect(client.session.prompt).toHaveBeenCalledOnce();
    expect(client.session.prompt.mock.calls[0][0].model).toEqual({
      providerID: "openai",
      modelID: "gpt-5.6-terra",
    });
    expect(capture).toHaveBeenCalledOnce();
    const [event, properties] = capture.mock.calls[0];
    expect(event).toBe("provider_checked");
    expect(properties).toMatchObject({
      outcome: "success",
      model_choice: "other",
      provider: "openai",
      model: "gpt-5.6-terra",
    });
    expect(properties).not.toHaveProperty("error_message");
  });

  it("reports a failure once, with the model and a scrubbed message", async () => {
    const qc = openaiProviders();
    client.session.prompt.mockResolvedValue({
      data: {
        info: {
          error: {
            name: "APIError",
            data: {
              message:
                "gpt-5.6-terra-pro is not available on your plan (key sk-proj-abcdefghijklmnop1234).",
              statusCode: 400,
              isRetryable: false,
            },
          },
        },
        parts: [],
      },
    });

    const { result } = renderHook(() => useCheckProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "openai", modelID: "gpt-5.6-terra-pro" }),
    ).resolves.toMatchObject({
      ok: false,
      keyRejected: false,
      modelName: "GPT-5.6 Terra Pro",
    });
    // One attempt only, even though another model could chat.
    expect(client.session.prompt).toHaveBeenCalledOnce();
    expect(client.session.delete).toHaveBeenCalledOnce();
    const properties = capture.mock.calls[0][1];
    expect(properties).toMatchObject({
      outcome: "failure",
      model_choice: "default",
      key_rejected: false,
      error_name: "APIError",
    });
    // The model an error names stays in the message, which helps tell where it
    // came from, even with detailed analytics off; the model field stays gated.
    expect(properties.error_message).toContain("gpt-5.6-terra-pro is not available on your plan");
    expect(properties.error_message).not.toContain("sk-proj-abcdefghijklmnop1234");
    expect(properties).not.toHaveProperty("model");
  });

  it("doesn't send a check to a model that can't chat", async () => {
    const qc = openaiProviders();

    const { result } = renderHook(() => useCheckProvider(), { wrapper: wrapper(qc) });

    await expect(
      result.current.mutateAsync({ providerID: "openai", modelID: "gpt-image" }),
    ).resolves.toMatchObject({ ok: false, keyRejected: false });
    expect(client.session.create).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });
});
