import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LanguageSetting from "@/components/LanguageSetting";
import { setLanguage } from "@/lib/i18n";

const { patchConfig } = vi.hoisted(() => ({ patchConfig: vi.fn() }));
vi.mock("@/lib/config", () => ({ patchConfig }));

describe("LanguageSetting", () => {
  afterEach(() => setLanguage("en"));

  it("switches the app language and saves it", () => {
    patchConfig.mockResolvedValue(undefined);
    render(<LanguageSetting />);

    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Bahasa Indonesia" }));

    expect(patchConfig).toHaveBeenCalledWith({ language: "id" });
    expect(screen.getByText("Bahasa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bahasa Indonesia" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
