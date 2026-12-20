/**
 * The app's messages. English is the key itself, so a missing entry falls back to the English text
 * instead of a blank label; the Indonesian entries live under `./id`.
 */
import { id } from "./id";

export type Language = "id" | "en";

export const LANGUAGES = [
  { value: "id", label: "Bahasa Indonesia" },
  { value: "en", label: "English" },
] as const satisfies ReadonlyArray<{ value: Language; label: string }>;

export type MessageKey = keyof typeof id;
export type MessageParams = Record<string, string | number>;

let active: Language = "id";

export function setLanguage(language: Language): void {
  active = language;
}

export function getLanguage(): Language {
  return active;
}

export function translate(language: Language, key: MessageKey, params?: MessageParams): string {
  const template = language === "id" ? id[key] || key : key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] === undefined ? match : String(params[name]),
  );
}

/** The message in the language the app is set to right now. */
export function t(key: MessageKey, params?: MessageParams): string {
  return translate(active, key, params);
}
