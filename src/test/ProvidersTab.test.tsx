import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";

const hidden = vi.hoisted(() => ({ toggle: vi.fn(), set: new Set<string>() }));

const model = (id: string, name: string, providerId: string, providerName: string) => ({
  id,
  name,
  providerId,
  providerName,
  status: "active",
});

const custom = {
  id: "custom-my-ai",
  name: "My AI",
  baseURL: "https://api.example.com/v1",
  models: ["model-one"],
  imageModels: [],
};

vi.mock("@/hooks/useProviders", () => ({
  useAllProviders: () => [
    { id: "anthropic", name: "Anthropic", source: "api", models: {} },
    { id: "openai", name: "OpenAI", source: "custom", models: {} },
    { id: custom.id, name: custom.name, source: "api", models: {} },
  ],
  useConnectedProviders: () => ["anthropic", custom.id],
  useAllModels: () => [
    model("opus", "Claude Opus", "anthropic", "Anthropic"),
    model("haiku", "Claude Haiku", "anthropic", "Anthropic"),
    model("gpt", "GPT", "openai", "OpenAI"),
  ],
  useAuthMethods: () => ({}),
  useProviderList: () => undefined,
  useCustomProviders: () => [custom],
  useImageModels: () => [{ id: "gpt-image-2", name: "GPT Image 2", providerID: custom.id }],
}));
vi.mock("@/providers/PreferencesProvider", () => ({
  usePreferences: () => ({
    selectedModel: null,
    hiddenModels: hidden.set,
    toggleModelVisibility: hidden.toggle,
  }),
}));

import Settings from "@/components/Settings";

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider>
        <Settings onClose={() => {}} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe("Settings: providers and their models", () => {
  beforeEach(() => {
    hidden.toggle.mockClear();
    hidden.set = new Set();
  });

  it("has one place for providers and models", async () => {
    open();
    await screen.findByRole("heading", { name: "Providers" });
    expect(screen.queryByRole("button", { name: "Models" })).not.toBeInTheDocument();
  });

  it("lists a connected provider's models under it, and turns them on and off", async () => {
    open();
    const summary = await screen.findByRole("button", { name: "2 models" });
    expect(screen.queryByText("Claude Opus")).not.toBeInTheDocument();

    fireEvent.click(summary);
    fireEvent.click(screen.getByRole("switch", { name: "Show Claude Opus in the chat" }));

    expect(hidden.toggle).toHaveBeenCalledWith("anthropic/opus");
    // Nothing is listed for a provider that isn't connected yet.
    expect(screen.queryByText("GPT")).not.toBeInTheDocument();
  });

  it("says when some models are hidden", async () => {
    hidden.set = new Set(["anthropic/haiku"]);
    open();
    expect(await screen.findByRole("button", { name: "1 of 2 models shown" })).toBeInTheDocument();
  });

  it("finds a model by name and opens its provider to it", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Search providers"), {
      target: { value: "haiku" },
    });

    expect(screen.getByText("Claude Haiku")).toBeInTheDocument();
    expect(screen.queryByText("Claude Opus")).not.toBeInTheDocument();
    expect(screen.queryByText("OpenAI")).not.toBeInTheDocument();
  });

  it("shows a custom provider's endpoint and lets you edit or delete it", async () => {
    open();
    await screen.findByRole("heading", { name: "Providers" });
    expect(screen.getByText("My AI")).toBeInTheDocument();
    expect(screen.getByText("https://api.example.com/v1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit custom provider" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("My AI");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog", { name: "Delete custom provider" })).toBeInTheDocument();
    expect(screen.getByText(/Delete My AI\?/)).toBeInTheDocument();
  });

  it("opens a blank form from Add custom provider", async () => {
    open();
    await screen.findByRole("heading", { name: "Providers" });
    fireEvent.click(screen.getByRole("button", { name: "Add custom provider" }));

    expect(screen.getByRole("dialog", { name: "Add custom provider" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByLabelText("API Key")).toBeInTheDocument();
  });

  it("lists image models in the image generation tab", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Image generation" }));

    expect(await screen.findByText("GPT Image 2")).toBeInTheDocument();
    expect(screen.getByText(/custom-my-ai/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add custom provider" })).toBeInTheDocument();
  });
});
