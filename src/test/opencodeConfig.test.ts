import { describe, expect, it } from "vitest";

import { DEFAULT_SYSTEM_PROMPT } from "@/lib/systemPrompt";
import {
  createOpenCodeConfig,
  customProviders,
  existingProviders,
  imageModel,
  providerBaseUrl,
  removeCustomProvider,
  saveCustomProvider,
  studioMcpCommand,
  withBlender,
  withImageModel,
  withProviderBaseUrl,
  withSystemPrompt,
} from "../../electron/opencodeConfig";

const broker = { url: "http://127.0.0.1:43210/mcp" };

describe("Studio MCP command", () => {
  it("resolves cmd.exe through ComSpec instead of PATH on Windows", () => {
    expect(
      studioMcpCommand("win32", {
        localAppData: "C:\\Users\\User\\AppData\\Local",
        comSpec: "C:\\WINDOWS\\system32\\cmd.exe",
      }),
    ).toEqual([
      "C:\\WINDOWS\\system32\\cmd.exe",
      "/c",
      "C:\\Users\\User\\AppData\\Local\\Roblox\\mcp.bat",
    ]);
  });

  it("falls back to SystemRoot, then C:\\Windows, when ComSpec is missing", () => {
    expect(studioMcpCommand("win32", { systemRoot: "D:\\Windows" })[0]).toBe(
      "D:\\Windows\\System32\\cmd.exe",
    );
    expect(studioMcpCommand("win32")[0]).toBe("C:\\Windows\\System32\\cmd.exe");
  });
});

describe("OpenCode configuration", () => {
  it("does not install third-party authentication plugins by default", () => {
    expect(createOpenCodeConfig(broker)).not.toHaveProperty("plugin");
  });

  it("adds and removes a provider base URL without changing other provider settings", () => {
    const config = JSON.stringify({
      providers: { openai: { settings: { apiKey: "kept" } }, anthropic: { models: {} } },
    });
    const updated = withProviderBaseUrl(config, "openai", "https://api.example.com/v1/");

    expect(providerBaseUrl(updated, "openai")).toBe("https://api.example.com/v1");
    expect(JSON.parse(updated)).toMatchObject({
      providers: {
        openai: { settings: { apiKey: "kept", baseURL: "https://api.example.com/v1" } },
        anthropic: { models: {} },
      },
    });

    const reset = withProviderBaseUrl(updated, "openai", null);
    expect(providerBaseUrl(reset, "openai")).toBeNull();
    expect(JSON.parse(reset).providers.anthropic).toEqual({ models: {} });
  });

  it.each([
    "file:///tmp/provider",
    "https://user:pass@example.com/v1",
    "https://example.com/v1?token=secret",
    "https://example.com/v1#fragment",
  ])("rejects unsafe custom provider URL %s", (url) => {
    expect(() => withProviderBaseUrl("{}", "openai", url)).toThrow();
  });

  it("rejects invalid provider IDs", () => {
    expect(() => withProviderBaseUrl("{}", "__proto__", "https://example.com")).toThrow(
      "Provider ID is invalid",
    );
  });

  describe("custom providers", () => {
    const input = {
      name: "  My AI  ",
      baseURL: "https://api.example.com/v1/",
      models: ["  model-one  "],
    };

    it("keeps configured providers when BloxBot rewrites its config", () => {
      const providers = existingProviders(
        JSON.stringify({ providers: { "custom-my-ai": { name: "My AI" } } }),
      );
      expect(providers).toEqual({ "custom-my-ai": { name: "My AI" } });
      expect(existingProviders(null)).toBeUndefined();
      expect(existingProviders("not json")).toBeUndefined();
      expect(createOpenCodeConfig(broker, null, null, providers)).toMatchObject({
        providers: { "custom-my-ai": { name: "My AI" } },
      });
      expect(createOpenCodeConfig(broker, null, null, {})).not.toHaveProperty("providers");
    });

    it("adds a custom provider with an OpenAI-compatible package, endpoint, and models", () => {
      const result = saveCustomProvider("{}", input);

      expect(result.provider).toEqual({
        id: "custom-my-ai",
        name: "My AI",
        baseURL: "https://api.example.com/v1",
        models: ["model-one"],
        imageModels: [],
      });
      expect(JSON.parse(result.contents)).toEqual({
        providers: {
          "custom-my-ai": {
            name: "My AI",
            package: "@opencode/ai/providers/openai-compatible",
            settings: { baseURL: "https://api.example.com/v1" },
            models: { "model-one": { name: "model-one" } },
          },
        },
      });
      expect(customProviders(result.contents)).toEqual([result.provider]);
    });

    it("keeps every model of a custom provider, once each", () => {
      const result = saveCustomProvider("{}", {
        ...input,
        models: ["model-one", "  model-two  ", "model-one"],
      });

      expect(result.provider.models).toEqual(["model-one", "model-two"]);
      expect(JSON.parse(result.contents).providers["custom-my-ai"].models).toEqual({
        "model-one": { name: "model-one" },
        "model-two": { name: "model-two" },
      });
      expect(customProviders(result.contents)).toEqual([result.provider]);
    });

    it("marks image models so OpenCode offers its image tool", () => {
      const result = saveCustomProvider("{}", {
        ...input,
        models: ["gpt-image-2", "gpt-5"],
        imageModels: [" gpt-image-2 "],
      });

      expect(result.provider.imageModels).toEqual(["gpt-image-2"]);
      expect(JSON.parse(result.contents).providers["custom-my-ai"].models).toEqual({
        "gpt-image-2": {
          name: "gpt-image-2",
          type: "image",
          capabilities: { output: ["image"] },
        },
        "gpt-5": { name: "gpt-5" },
      });
      expect(customProviders(result.contents)).toEqual([result.provider]);
    });

    it("gives a second provider with the same name its own ID and keeps both", () => {
      const first = saveCustomProvider("{}", input);
      const second = saveCustomProvider(first.contents, {
        ...input,
        models: ["model-two"],
      });

      expect(second.provider.id).toBe("custom-my-ai-2");
      expect(customProviders(second.contents)).toEqual([first.provider, second.provider]);
    });

    it("updates a custom provider in place and keeps its other settings", () => {
      const created = saveCustomProvider("{}", input);
      const withSettings = JSON.stringify({
        ...JSON.parse(created.contents),
        providers: {
          ...JSON.parse(created.contents).providers,
          "custom-my-ai": {
            ...JSON.parse(created.contents).providers["custom-my-ai"],
            settings: { baseURL: "https://api.example.com/v1", timeout: 30 },
          },
        },
      });

      const updated = saveCustomProvider(withSettings, {
        id: "custom-my-ai",
        name: "Renamed AI",
        baseURL: "https://api.other.test/v2",
        models: ["model-two"],
      });

      expect(updated.provider).toEqual({
        id: "custom-my-ai",
        name: "Renamed AI",
        baseURL: "https://api.other.test/v2",
        models: ["model-two"],
        imageModels: [],
      });
      expect(JSON.parse(updated.contents).providers["custom-my-ai"]).toMatchObject({
        name: "Renamed AI",
        settings: { baseURL: "https://api.other.test/v2", timeout: 30 },
        models: { "model-two": { name: "model-two" } },
      });
    });

    it("removes only the custom provider and leaves other providers alone", () => {
      const created = saveCustomProvider("{}", input);
      const withOpenAI = JSON.stringify({
        ...JSON.parse(created.contents),
        providers: {
          ...JSON.parse(created.contents).providers,
          openai: { settings: { baseURL: "https://api.openai.com/v1" } },
        },
      });

      const removed = JSON.parse(removeCustomProvider(withOpenAI, "custom-my-ai"));
      expect(removed.providers).toEqual({
        openai: { settings: { baseURL: "https://api.openai.com/v1" } },
      });
      expect(customProviders(JSON.stringify(removed))).toEqual([]);

      const onlyCustom = JSON.parse(removeCustomProvider(created.contents, "custom-my-ai"));
      expect(onlyCustom).not.toHaveProperty("providers");
    });

    it("ignores providers OpenCode ships or a person added by hand", () => {
      const config = JSON.stringify({
        providers: {
          "custom-handmade": {
            name: "Handmade",
            package: "@ai-sdk/openai-compatible",
            settings: { baseURL: "https://example.com/v1" },
            models: { m: { name: "M" } },
          },
          openai: { settings: { baseURL: "https://api.openai.com/v1" } },
        },
      });

      expect(customProviders(config)).toEqual([]);
      expect(() => removeCustomProvider(config, "custom-handmade")).toThrow(
        "Custom provider not found",
      );
    });

    it.each([
      [{ ...input, name: "   " }, "Enter a name"],
      [{ ...input, baseURL: "" }, "Enter a base URL"],
      [{ ...input, baseURL: "file:///tmp/model" }, "Use an HTTP or HTTPS base URL"],
      [{ ...input, baseURL: "https://user:pass@example.com/v1" }, "Use an HTTP or HTTPS base URL"],
      [{ ...input, models: [] }, "Enter at least one model"],
      [{ ...input, models: ["   "] }, "Enter at least one model"],
      [{ ...input, models: ["constructor"] }, "Model name contains invalid characters"],
    ])("rejects invalid custom provider input %j", (bad, message) => {
      expect(() => saveCustomProvider("{}", bad)).toThrow(message);
    });

    it("refuses to update a provider BloxBot doesn't manage", () => {
      expect(() =>
        saveCustomProvider(JSON.stringify({ providers: { openai: {} } }), {
          ...input,
          id: "openai",
        }),
      ).toThrow("Custom provider not found");
    });
  });
});

describe("image model", () => {
  it("is written to the config the image tool reads", () => {
    const config = createOpenCodeConfig(broker, null, null, null, "openai/gpt-image-2");
    expect(config.experimental).toEqual({
      todo: true,
      image_generate: { model: "openai/gpt-image-2" },
    });
  });

  it("can be set and cleared while keeping other experimental settings", () => {
    const withModel = withImageModel(
      JSON.stringify({ experimental: { todo: true } }),
      "openai/gpt-image-2",
    );
    expect(imageModel(withModel)).toBe("openai/gpt-image-2");
    expect(JSON.parse(withModel).experimental.todo).toBe(true);

    const cleared = withImageModel(withModel, null);
    expect(imageModel(cleared)).toBeNull();
    expect(JSON.parse(cleared).experimental).toEqual({ todo: true });
    expect(JSON.parse(withImageModel("{}", null))).toEqual({});
  });
});

describe("system prompt", () => {
  it("uses the default until the user has written their own", () => {
    expect(createOpenCodeConfig(broker).agents.studio.system).toBe(DEFAULT_SYSTEM_PROMPT);
    expect(createOpenCodeConfig(broker, null).agents.studio.system).toBe(DEFAULT_SYSTEM_PROMPT);
    expect(createOpenCodeConfig(broker, "Be brief.").agents.studio.system).toBe("Be brief.");
  });

  it("swaps only the prompt in a written config, and resets it", () => {
    const written = JSON.stringify(createOpenCodeConfig(broker));
    const custom = JSON.parse(withSystemPrompt(written, "Be brief."));
    expect(custom.agents.studio.system).toBe("Be brief.");
    expect(custom.mcp.servers["roblox-studio"].url).toBe(broker.url);

    const reset = JSON.parse(withSystemPrompt(JSON.stringify(custom), null));
    expect(reset.agents.studio.system).toBe(DEFAULT_SYSTEM_PROMPT);
  });

  describe("Blender", () => {
    const server = { type: "local" as const, command: ["/blender-mcp"], environment: { A: "1" } };

    it("isn't there until it's set up", () => {
      const config = createOpenCodeConfig(broker);
      expect(Object.keys(config.mcp.servers)).not.toContain("blender");
      expect(config.agents.studio.system).toBe(DEFAULT_SYSTEM_PROMPT);
    });

    it("adds the server and what the agent has to know, whatever the system prompt is", () => {
      const config = createOpenCodeConfig(broker, "Be brief.", server);
      expect(config.mcp.servers).toHaveProperty("blender", server);
      expect(config.agents.studio.system).toMatch(/^Be brief\./);
      expect(config.agents.studio.system).toMatch(/don't upload it yourself/);
      expect(config.agents.studio.system).toMatch(/refuse extremist/);
    });

    it("applies being set up and removed to a config already written", () => {
      const written = JSON.stringify(createOpenCodeConfig(broker, "Be brief."));

      const added = JSON.parse(withBlender(written, server, "Be brief."));
      expect(added.mcp.servers.blender).toEqual(server);
      expect(added.agents.studio.system).toMatch(/don't upload it yourself/);

      const removed = JSON.parse(withBlender(JSON.stringify(added), null, "Be brief."));
      expect(removed.mcp.servers).not.toHaveProperty("blender");
      expect(removed.agents.studio.system).toBe("Be brief.");
    });

    it("keeps what the agent has to know when the system prompt changes", () => {
      const written = JSON.stringify(createOpenCodeConfig(broker, null, server));
      const changed = JSON.parse(withSystemPrompt(written, "Be brief."));
      expect(changed.agents.studio.system).toMatch(/^Be brief\./);
      expect(changed.agents.studio.system).toMatch(/don't upload it yourself/);
    });
  });
});

describe("uploads the AI can't make by itself", () => {
  it("asks before Studio's tools act on someone's Roblox account, with or without Blender", () => {
    for (const blender of [
      null,
      { type: "local" as const, command: ["blender-mcp"], environment: {} },
    ]) {
      const { permissions } = createOpenCodeConfig({ url: "http://127.0.0.1:1" }, null, blender);
      expect(permissions).toEqual(
        expect.arrayContaining([
          { action: "roblox-studio_upload_image", resource: "*", effect: "ask" },
          { action: "roblox_studio_upload_image", resource: "*", effect: "ask" },
          { action: "roblox-studio_open_cloud_invoke", resource: "*", effect: "ask" },
          { action: "roblox_studio_open_cloud_invoke", resource: "*", effect: "ask" },
        ]),
      );
    }
  });

  it("tells the AI to export for the upload button, and not to upload by itself", () => {
    const blender = { type: "local" as const, command: ["blender-mcp"], environment: {} };
    const { system } = createOpenCodeConfig({ url: "http://127.0.0.1:1" }, null, blender).agents
      .studio;
    expect(system).toContain("export GLB");
    expect(system).toContain("the Models folder");
    expect(system).toContain("don't upload it yourself");
    expect(system).not.toContain("API key");
  });
});
