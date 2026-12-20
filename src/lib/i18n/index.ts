import { useSyncExternalStore } from "react";
import { getLanguage, type Language, setLanguage as setMessagesLanguage } from "./messages";

export {
  getLanguage,
  LANGUAGES,
  type Language,
  type MessageKey,
  type MessageParams,
  t,
  translate,
} from "./messages";

const listeners = new Set<() => void>();

/** Sets the language everywhere, and re-renders what is subscribed to it. */
export function setLanguage(language: Language): void {
  if (language === getLanguage()) return;
  setMessagesLanguage(language);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}
