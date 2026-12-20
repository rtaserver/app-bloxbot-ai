import { win32 } from "node:path";

import {
  cleanCustomProviderInput,
  CUSTOM_PROVIDER_ID_PREFIX,
  CUSTOM_PROVIDER_PACKAGE,
  type CustomProvider,
  type CustomProviderInput,
  isValidProviderId,
  normalizeProviderBaseUrl,
} from "../src/lib/customProvider";
import { t } from "../src/lib/i18n/messages";
import { STUDIO_MCP_SERVER_NAME } from "../src/lib/studioMcp";
import { DEFAULT_SYSTEM_PROMPT } from "../src/lib/systemPrompt";

export { normalizeProviderBaseUrl };

export const BLENDER_MCP_SERVER_NAME = "blender";

export interface StudioMcpWindowsEnvironment {
  localAppData?: string;
  comSpec?: string;
  systemRoot?: string;
}

export function studioMcpCommand(
  platform: NodeJS.Platform,
  environment: StudioMcpWindowsEnvironment = {},
): string[] {
  if (platform === "darwin") {
    return ["/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"];
  }

  if (platform === "win32") {
    const dataDirectory = environment.localAppData ?? "C:\\Users\\Default\\AppData\\Local";
    // Resolve cmd.exe absolutely: the MCP stdio transport spawns with a reduced
    // environment, so a PATH without System32 makes a bare "cmd.exe" fail with ENOENT.
    const systemRoot = environment.systemRoot ?? "C:\\Windows";
    const comSpec = environment.comSpec ?? win32.join(systemRoot, "System32", "cmd.exe");
    return [comSpec, "/c", win32.join(dataDirectory, "Roblox", "mcp.bat")];
  }

  return ["studio-mcp"];
}

/**
 * The file Roblox Studio installs for its MCP helper, or null when the command is looked up
 * on PATH. When the file is missing, Studio isn't installed or hasn't set up MCP yet.
 */
export function studioMcpInstallPath(
  platform: NodeJS.Platform,
  environment: StudioMcpWindowsEnvironment = {},
): string | null {
  if (platform === "darwin" || platform === "win32") {
    return studioMcpCommand(platform, environment).at(-1) ?? null;
  }
  return null;
}

/**
 * Keeps other setups out of BloxBot. OpenCode would otherwise walk up from ~/BloxBot and load
 * ~/AGENTS.md, ~/opencode.json and ~/.opencode, which belong to the user's own OpenCode.
 */
export const OPENCODE_ISOLATION_ENV = { OPENCODE_DISABLE_PROJECT_CONFIG: "1" };

/** Added to whatever the system prompt is while Blender's set up, and gone again when it's removed. */
const BLENDER_PROMPT =
  "Blender's tools run code on this computer, so use them only when someone asks for 3D work. If they can't connect, Blender isn't open: ask the person to open it from Settings, 3D tools. For Roblox, export GLB with its textures embedded, or FBX if GLB isn't possible, under 20,000 triangles per mesh, into the Models folder in your working folder, and link the file with a file:// URL. That shows the person the model, with a button to upload it after they've checked it, so don't upload it yourself. Uploads are permanent and go on the game owner's account. Roblox bans accounts for what they upload, so refuse extremist, hateful or sexual models and flags, whatever the reason given, and tell them moderation can still reject anything.";

/** Studio's tools that act on someone's Roblox account, not just the place that's open. */
const ASK_FIRST = ["upload_image", "open_cloud_invoke"];

interface McpLocalServer {
  type: "local";
  command: string[];
  environment: Record<string, string>;
}

const agentSystem = (systemPrompt: string | null | undefined, hasBlender: boolean) => {
  const base = systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
  return hasBlender ? `${base}\n\n${BLENDER_PROMPT}` : base;
};

export function createOpenCodeConfig(
  broker: { url: string },
  systemPrompt?: string | null,
  blender?: McpLocalServer | null,
  providers?: Record<string, unknown> | null,
  imageModel?: string | null,
) {
  return {
    // Keep OpenCode's standard automatic context compaction enabled for long sessions.
    compaction: {
      auto: true,
    },
    // The chat's task list. OpenCode 2 only offers the todo tool behind this flag.
    experimental: {
      todo: true,
      // The default model OpenCode's image tool uses when the agent doesn't pick one.
      ...(imageModel ? { image_generate: { model: imageModel } } : {}),
    },
    mcp: {
      servers: {
        [STUDIO_MCP_SERVER_NAME]: {
          type: "remote",
          url: broker.url,
        },
        ...(blender ? { [BLENDER_MCP_SERVER_NAME]: blender } : {}),
      },
    },
    // Roblox bans accounts for what they upload, and the AI shouldn't be able to do that by itself.
    // OpenCode's docs say unsupported characters in a tool's name become _, without listing them.
    permissions: ASK_FIRST.flatMap((tool) => [
      { action: `${STUDIO_MCP_SERVER_NAME}_${tool}`, resource: "*", effect: "ask" },
      { action: `${STUDIO_MCP_SERVER_NAME.replaceAll("-", "_")}_${tool}`, resource: "*", effect: "ask" },
    ]),
    // OpenCode would otherwise load skills from ~/.claude and ~/.agents, which belong to other tools.
    plugins: ["*", "-opencode.config.compatibility"],
    // Custom providers and per-provider base URLs live in opencode.json and must survive a restart.
    ...(providers && Object.keys(providers).length > 0 ? { providers } : {}),
    default_agent: "studio",
    agents: {
      studio: {
        mode: "primary",
        description: "Roblox Studio development assistant",
        system: agentSystem(systemPrompt, !!blender),
      },
    },
  };
}

/** The config with its system prompt swapped, for a change while OpenCode is running. */
export function withSystemPrompt(contents: string, systemPrompt: string | null): string {
  const config = JSON.parse(contents);
  config.agents.studio.system = agentSystem(
    systemPrompt,
    !!config.mcp.servers[BLENDER_MCP_SERVER_NAME],
  );
  return JSON.stringify(config, null, 2);
}

/** Applies Blender being set up or removed to a config OpenCode has already read. */
export function withBlender(
  contents: string,
  blender: McpLocalServer | null,
  systemPrompt: string | null,
): string {
  const config = JSON.parse(contents);
  if (blender) config.mcp.servers[BLENDER_MCP_SERVER_NAME] = blender;
  else delete config.mcp.servers[BLENDER_MCP_SERVER_NAME];
  config.agents.studio.system = agentSystem(systemPrompt, !!blender);
  return JSON.stringify(config, null, 2);
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(record: JsonRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function providersOf(config: JsonRecord): JsonRecord | null {
  return isRecord(config.providers) ? config.providers : null;
}

/** The providers already in opencode.json, kept when BloxBot rewrites its generated config. */
export function existingProviders(contents: string | null): Record<string, unknown> | undefined {
  if (!contents) return undefined;
  try {
    const config = JSON.parse(contents) as unknown;
    if (!isRecord(config)) return undefined;
    const providers = providersOf(config);
    return providers ?? undefined;
  } catch {
    return undefined;
  }
}

export function providerBaseUrl(contents: string, providerID: string): string | null {
  if (!isValidProviderId(providerID)) {
    throw new Error(t("Provider ID is invalid"));
  }
  const config = JSON.parse(contents) as unknown;
  if (!isRecord(config)) return null;
  const providers = providersOf(config);
  if (!providers || !hasOwn(providers, providerID)) return null;
  const provider = providers[providerID];
  if (!isRecord(provider) || !isRecord(provider.settings)) return null;
  const baseURL = provider.settings.baseURL;
  return typeof baseURL === "string" ? baseURL : null;
}

export function withProviderBaseUrl(
  contents: string,
  providerID: string,
  baseURL: string | null,
): string {
  if (!isValidProviderId(providerID)) {
    throw new Error(t("Provider ID is invalid"));
  }

  const config = JSON.parse(contents) as JsonRecord;
  if (!isRecord(config.providers)) config.providers = {};
  const providers = config.providers as JsonRecord;
  const provider =
    hasOwn(providers, providerID) && isRecord(providers[providerID])
      ? (providers[providerID] as JsonRecord)
      : {};
  providers[providerID] = provider;
  if (!isRecord(provider.settings)) provider.settings = {};
  const settings = provider.settings as JsonRecord;

  const normalized = normalizeProviderBaseUrl(baseURL);
  if (normalized === null) {
    delete settings.baseURL;
    if (Object.keys(settings).length === 0) delete provider.settings;
    if (Object.keys(provider).length === 0) delete providers[providerID];
    if (Object.keys(providers).length === 0) delete config.providers;
  } else {
    settings.baseURL = normalized;
  }

  return JSON.stringify(config, null, 2);
}

/** The default model OpenCode's image tool uses, from opencode.json. */
export function imageModel(contents: string): string | null {
  const config = JSON.parse(contents) as unknown;
  if (!isRecord(config) || !isRecord(config.experimental)) return null;
  const value = config.experimental.image_generate;
  return isRecord(value) && typeof value.model === "string" ? value.model : null;
}

/** Sets or clears the image tool's default model, keeping other experimental settings. */
export function withImageModel(contents: string, model: string | null): string {
  const config = JSON.parse(contents) as JsonRecord;
  if (!isRecord(config.experimental)) {
    if (model === null) return JSON.stringify(config, null, 2);
    config.experimental = {};
  }
  const experimental = config.experimental as JsonRecord;
  if (model === null) {
    delete experimental.image_generate;
  } else {
    const current = isRecord(experimental.image_generate) ? experimental.image_generate : {};
    experimental.image_generate = { ...current, model };
  }
  if (Object.keys(experimental).length === 0) delete config.experimental;
  return JSON.stringify(config, null, 2);
}

function isCustomProviderEntry(id: string, entry: unknown): entry is JsonRecord {
  return (
    id.startsWith(CUSTOM_PROVIDER_ID_PREFIX) &&
    isRecord(entry) &&
    entry.package === CUSTOM_PROVIDER_PACKAGE
  );
}

function customProviderFromEntry(id: string, entry: JsonRecord): CustomProvider {
  const settings = isRecord(entry.settings) ? entry.settings : {};
  const models = isRecord(entry.models) ? Object.entries(entry.models) : [];
  return {
    id,
    name: typeof entry.name === "string" && entry.name.trim() ? entry.name : id,
    baseURL: typeof settings.baseURL === "string" ? settings.baseURL : "",
    models: models.map(([model]) => model),
    imageModels: models
      .filter(([, value]) => isRecord(value) && value.type === "image")
      .map(([model]) => model),
  };
}

/** Custom providers BloxBot created, read back from OpenCode's configuration. */
export function customProviders(contents: string): CustomProvider[] {
  const config = JSON.parse(contents) as unknown;
  if (!isRecord(config)) return [];
  const providers = providersOf(config);
  if (!providers) return [];
  return Object.entries(providers)
    .filter(([id, entry]) => isCustomProviderEntry(id, entry))
    .map(([id, entry]) => customProviderFromEntry(id, entry as JsonRecord))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function customProviderSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "provider";
}

function newCustomProviderId(providers: JsonRecord, name: string): string {
  const base = `${CUSTOM_PROVIDER_ID_PREFIX}${customProviderSlug(name)}`;
  let id = base;
  for (let suffix = 2; hasOwn(providers, id); suffix += 1) id = `${base}-${suffix}`;
  return id;
}

/**
 * Adds or updates a custom provider in opencode.json. Its API key is saved separately by OpenCode,
 * so the config only holds the name, compatible endpoint, and model to use.
 */
export function saveCustomProvider(
  contents: string,
  input: CustomProviderInput,
): { contents: string; provider: CustomProvider } {
  const clean = cleanCustomProviderInput(input);
  const config = JSON.parse(contents) as unknown;
  if (!isRecord(config)) throw new Error(t("OpenCode configuration is invalid"));
  if (config.providers === undefined) config.providers = {};
  if (!isRecord(config.providers)) throw new Error(t("OpenCode configuration is invalid"));
  const providers = config.providers;
  const requestedId = clean.id;
  let id: string;

  if (requestedId !== undefined) {
    if (!isCustomProviderEntry(requestedId, providers[requestedId])) {
      throw new Error(t("Custom provider not found"));
    }
    id = requestedId;
  } else {
    id = newCustomProviderId(providers, clean.name);
  }

  const existingEntry = hasOwn(providers, id) ? providers[id] : undefined;
  const existing = isRecord(existingEntry) ? existingEntry : {};
  const settings = isRecord(existing.settings) ? existing.settings : {};
  const imageModels = new Set(clean.imageModels);
  providers[id] = {
    ...existing,
    name: clean.name,
    package: CUSTOM_PROVIDER_PACKAGE,
    settings: { ...settings, baseURL: clean.baseURL },
    models: Object.fromEntries(
      clean.models.map((model) => [
        model,
        // OpenCode offers its image tool only for models whose type is image.
        imageModels.has(model)
          ? { name: model, type: "image", capabilities: { output: ["image"] } }
          : { name: model },
      ]),
    ),
  };

  return {
    contents: JSON.stringify(config, null, 2),
    provider: {
      id,
      name: clean.name,
      baseURL: clean.baseURL,
      models: clean.models,
      imageModels: clean.imageModels,
    },
  };
}

export function removeCustomProvider(contents: string, providerID: string): string {
  if (!isValidProviderId(providerID)) throw new Error(t("Provider ID is invalid"));
  const config = JSON.parse(contents) as unknown;
  if (!isRecord(config)) throw new Error(t("OpenCode configuration is invalid"));
  const providers = providersOf(config);
  if (!providers || !isCustomProviderEntry(providerID, providers[providerID])) {
    throw new Error(t("Custom provider not found"));
  }
  delete providers[providerID];
  if (Object.keys(providers).length === 0) delete config.providers;
  return JSON.stringify(config, null, 2);
}
