import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { getLanguage, LANGUAGES, setLanguage, t, translate, useLanguage } from "@/lib/i18n";
import { id } from "@/lib/i18n/id";
import { DEFAULT_APP_CONFIG } from "@/types/desktop";

function LanguageLabel() {
  const language = useLanguage();
  return <span>{language}</span>;
}

describe("app language", () => {
  beforeEach(() => setLanguage("en"));

  it("ships with Indonesian as the default", () => {
    expect(DEFAULT_APP_CONFIG.language).toBe("id");
    expect(LANGUAGES.map((option) => option.value)).toEqual(["id", "en"]);
  });

  it("translates messages into the chosen language", () => {
    setLanguage("id");
    expect(getLanguage()).toBe("id");
    expect(t("Language")).toBe("Bahasa");

    setLanguage("en");
    expect(t("Language")).toBe("Language");
  });

  it("fills placeholders in both languages", () => {
    expect(translate("en", "[… {count} hidden lines]", { count: 3 })).toBe("[… 3 hidden lines]");
    expect(translate("id", "[… {count} hidden lines]", { count: 3 })).toBe(
      "[… 3 baris disembunyikan]",
    );
  });

  it("re-renders what is subscribed when the language changes", () => {
    render(<LanguageLabel />);
    expect(screen.getByText("en")).toBeInTheDocument();

    act(() => setLanguage("id"));

    expect(screen.getByText("id")).toBeInTheDocument();
  });

  it("has a non-empty Indonesian translation for every message", () => {
    const missing = Object.entries(id)
      .filter(([, value]) => !value.trim())
      .map(([key]) => key);
    expect(missing).toEqual([]);
  });
});
