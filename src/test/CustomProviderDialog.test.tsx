import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CustomProviderDialog, {
  DeleteCustomProviderDialog,
} from "@/components/CustomProviderDialog";
import type { CustomProvider } from "@/lib/customProvider";

const { saveCustomProvider, removeCustomProvider } = vi.hoisted(() => ({
  saveCustomProvider: vi.fn(),
  removeCustomProvider: vi.fn(),
}));

vi.mock("@/hooks/mutations/useCustomProvider", () => ({
  useSaveCustomProvider: () => ({ mutateAsync: saveCustomProvider }),
  useRemoveCustomProvider: () => ({ mutateAsync: removeCustomProvider }),
}));

const existing: CustomProvider = {
  id: "custom-my-ai",
  name: "My AI",
  baseURL: "https://api.example.com/v1",
  models: ["model-one"],
  imageModels: [],
};

describe("CustomProviderDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds a custom provider with a name, base URL, key, and models", async () => {
    saveCustomProvider.mockResolvedValue(existing);
    const onSaved = vi.fn();
    render(<CustomProviderDialog onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My AI" } });
    fireEvent.change(screen.getByLabelText("Base URL"), {
      target: { value: "https://api.example.com/v1" },
    });
    fireEvent.change(screen.getByLabelText("API Key"), { target: { value: "sk-test" } });
    fireEvent.change(screen.getByLabelText("Model 1"), { target: { value: "model-one" } });
    fireEvent.click(screen.getByRole("button", { name: "Add provider" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(existing));
    expect(saveCustomProvider).toHaveBeenCalledWith({
      name: "My AI",
      baseURL: "https://api.example.com/v1",
      models: ["model-one"],
      imageModels: [],
      apiKey: "sk-test",
    });
  });

  it("marks a model as an image model", async () => {
    saveCustomProvider.mockResolvedValue(existing);
    render(<CustomProviderDialog onClose={() => {}} onSaved={() => {}} />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My AI" } });
    fireEvent.change(screen.getByLabelText("Base URL"), {
      target: { value: "https://api.example.com/v1" },
    });
    fireEvent.change(screen.getByLabelText("API Key"), { target: { value: "sk-test" } });
    fireEvent.change(screen.getByLabelText("Model 1"), { target: { value: "gpt-image-2" } });
    fireEvent.change(screen.getByLabelText("Model 1 kind"), { target: { value: "image" } });
    fireEvent.click(screen.getByRole("button", { name: "Add provider" }));

    await waitFor(() =>
      expect(saveCustomProvider).toHaveBeenCalledWith(
        expect.objectContaining({ models: ["gpt-image-2"], imageModels: ["gpt-image-2"] }),
      ),
    );
  });

  it("lets one provider have several models", async () => {
    saveCustomProvider.mockResolvedValue(existing);
    const onSaved = vi.fn();
    render(<CustomProviderDialog onClose={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My AI" } });
    fireEvent.change(screen.getByLabelText("Base URL"), {
      target: { value: "https://api.example.com/v1" },
    });
    fireEvent.change(screen.getByLabelText("API Key"), { target: { value: "sk-test" } });
    fireEvent.change(screen.getByLabelText("Model 1"), { target: { value: "model-one" } });
    fireEvent.click(screen.getByRole("button", { name: "Add model" }));
    fireEvent.change(screen.getByLabelText("Model 2"), { target: { value: "model-two" } });
    fireEvent.click(screen.getByRole("button", { name: "Add model" }));
    fireEvent.change(screen.getByLabelText("Model 3"), { target: { value: "model-three" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove model 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Add provider" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(existing));
    expect(saveCustomProvider).toHaveBeenCalledWith(
      expect.objectContaining({ models: ["model-one", "model-three"] }),
    );
  });

  it("shows why a save failed and keeps the dialog open", async () => {
    saveCustomProvider.mockRejectedValue(new Error("Use an HTTP or HTTPS base URL"));
    const onClose = vi.fn();
    const onSaved = vi.fn();
    render(<CustomProviderDialog onClose={onClose} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My AI" } });
    fireEvent.change(screen.getByLabelText("Base URL"), { target: { value: "ftp://example.com" } });
    fireEvent.change(screen.getByLabelText("API Key"), { target: { value: "sk-test" } });
    fireEvent.change(screen.getByLabelText("Model 1"), { target: { value: "model-one" } });
    fireEvent.click(screen.getByRole("button", { name: "Add provider" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Use an HTTP or HTTPS base URL");
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("edits an existing provider without requiring the key again", async () => {
    const updated = { ...existing, name: "Renamed AI" };
    saveCustomProvider.mockResolvedValue(updated);
    const onSaved = vi.fn();
    render(<CustomProviderDialog provider={existing} onClose={() => {}} onSaved={onSaved} />);

    expect(screen.getByLabelText("Name")).toHaveValue("My AI");
    expect(screen.getByLabelText("Base URL")).toHaveValue("https://api.example.com/v1");
    expect(screen.getByLabelText("Model 1")).toHaveValue("model-one");
    expect(screen.getByLabelText("API Key (optional)")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Renamed AI" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
    expect(saveCustomProvider).toHaveBeenCalledWith({
      id: "custom-my-ai",
      name: "Renamed AI",
      baseURL: "https://api.example.com/v1",
      models: ["model-one"],
      imageModels: [],
      apiKey: "",
    });
  });
});

describe("DeleteCustomProviderDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes the provider and reports it back", async () => {
    removeCustomProvider.mockResolvedValue("custom-my-ai");
    const onDeleted = vi.fn();
    render(
      <DeleteCustomProviderDialog provider={existing} onClose={() => {}} onDeleted={onDeleted} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(existing));
    expect(removeCustomProvider).toHaveBeenCalledWith("custom-my-ai");
  });

  it("shows an error instead of closing when deletion fails", async () => {
    removeCustomProvider.mockRejectedValue(new Error("disk full"));
    const onDeleted = vi.fn();
    render(
      <DeleteCustomProviderDialog provider={existing} onClose={() => {}} onDeleted={onDeleted} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("disk full");
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
