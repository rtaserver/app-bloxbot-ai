import { patchConfig } from "@/lib/config";
import { LANGUAGES, setLanguage, t, useLanguage } from "@/lib/i18n";

/** Picks the language every label and message in the app is shown in. */
export default function LanguageSetting() {
  const language = useLanguage();

  return (
    <div>
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{t("Language")}</div>
      <div className="grid grid-cols-2 gap-2">
        {LANGUAGES.map((option) => {
          const selected = language === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setLanguage(option.value);
                patchConfig({ language: option.value }).catch(() => {});
              }}
              aria-pressed={selected}
              className={`rounded-lg border px-3 py-3 text-center text-xs transition-colors ${
                selected
                  ? "border-foreground/40 bg-accent font-medium text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
