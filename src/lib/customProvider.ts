import { Schema } from "effect";

/**
 * OpenCode's provider package for any endpoint that speaks the OpenAI chat API. BloxBot-created
 * custom providers all use it and keep their id under CUSTOM_PROVIDER_ID_PREFIX, so they can be
 * told apart from providers OpenCode ships or a person configured by hand.
 */
export const CUSTOM_PROVIDER_PACKAGE = "@opencode/ai/providers/openai-compatible";
export const CUSTOM_PROVIDER_ID_PREFIX = "custom-";

const ModelIDs = Schema.mutable(Schema.Array(Schema.String));

export const CustomProviderSchema = Schema.mutable(
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    baseURL: Schema.String,
    models: ModelIDs,
    /** The subset of `models` that produces images instead of text. */
    imageModels: ModelIDs,
  }),
);

export type CustomProvider = typeof CustomProviderSchema.Type;

export const CustomProviderInputSchema = Schema.mutable(
  Schema.Struct({
    id: Schema.optional(Schema.String),
    name: Schema.String,
    baseURL: Schema.String,
    models: ModelIDs,
    imageModels: Schema.optional(ModelIDs),
  }),
);

export type CustomProviderInput = typeof CustomProviderInputSchema.Type;

export function isValidProviderId(providerID: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(providerID);
}

export function normalizeProviderBaseUrl(baseURL: string | null): string | null {
  if (baseURL === null || !baseURL.trim()) return null;

  let parsed: URL;
  try {
    parsed = new URL(baseURL.trim());
  } catch {
    throw new Error("Enter a valid HTTP or HTTPS base URL");
  }
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("Use an HTTP or HTTPS base URL without credentials, query, or fragment");
  }
  return parsed.toString().replace(/\/+$/, "");
}

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/** Checks and trims what the custom provider form sends before it reaches OpenCode's config. */
export function cleanCustomProviderInput(input: CustomProviderInput): {
  id?: string;
  name: string;
  baseURL: string;
  models: string[];
  imageModels: string[];
} {
  const name = input.name.trim();
  if (!name) throw new Error("Enter a name");
  if (name.length > 80) throw new Error("Name must be 80 characters or fewer");
  if (hasControlCharacter(name)) throw new Error("Name contains invalid characters");

  const baseURL = normalizeProviderBaseUrl(input.baseURL);
  if (baseURL === null) throw new Error("Enter a base URL");

  // Empty rows are just the form's spare inputs; the same model twice is one model.
  const models = [...new Set(input.models.map((model) => model.trim()).filter(Boolean))];
  if (models.length === 0) throw new Error("Enter at least one model");
  for (const model of models) {
    if (model.length > 200) throw new Error("Model name must be 200 characters or fewer");
    if (hasControlCharacter(model) || FORBIDDEN_KEYS.has(model)) {
      throw new Error("Model name contains invalid characters");
    }
  }
  const imageModels = [
    ...new Set(
      (input.imageModels ?? [])
        .map((model) => model.trim())
        .filter((model) => models.includes(model)),
    ),
  ];

  const id = input.id?.trim() || undefined;
  if (id !== undefined && !isValidProviderId(id)) throw new Error("Provider ID is invalid");

  return { ...(id !== undefined ? { id } : {}), name, baseURL, models, imageModels };
}
