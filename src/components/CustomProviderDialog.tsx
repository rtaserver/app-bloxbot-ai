import { Loader2, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  useRemoveCustomProvider,
  useSaveCustomProvider,
} from "@/hooks/mutations/useCustomProvider";
import type { CustomProvider } from "@/lib/customProvider";
import { t } from "@/lib/i18n";
import { authErrorMessage } from "@/lib/providerAuth";

interface CustomProviderDialogProps {
  provider?: CustomProvider;
  onClose: () => void;
  onSaved: (provider: CustomProvider) => void;
}

function CustomProviderDialog({ provider, onClose, onSaved }: CustomProviderDialogProps) {
  const saveMutation = useSaveCustomProvider();
  const [name, setName] = useState(provider?.name ?? "");
  const [baseURL, setBaseURL] = useState(provider?.baseURL ?? "");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<Array<{ id: string; image: boolean }>>(
    provider
      ? provider.models.map((id) => ({ id, image: (provider.imageModels ?? []).includes(id) }))
      : [{ id: "", image: false }],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const editing = provider !== undefined;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    function handleClick(e: MouseEvent) {
      if (saving) return;
      if (dialogRef.current && !dialogRef.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClick);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClick);
    };
  }, [onClose, saving]);

  function updateModel(index: number, value: string) {
    setModels((current) =>
      current.map((model, i) => (i === index ? { ...model, id: value } : model)),
    );
    setError(null);
  }

  function setModelKind(index: number, image: boolean) {
    setModels((current) => current.map((model, i) => (i === index ? { ...model, image } : model)));
  }

  function addModel() {
    setModels((current) => [...current, { id: "", image: false }]);
  }

  function removeModel(index: number) {
    setModels((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));
  }

  async function submit() {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      const saved = await saveMutation.mutateAsync({
        ...(provider ? { id: provider.id } : {}),
        name,
        baseURL,
        models: models.map((model) => model.id),
        imageModels: models.filter((model) => model.image).map((model) => model.id),
        apiKey,
      });
      onSaved(saved);
    } catch (err) {
      setError(authErrorMessage(err) ?? t("Couldn't save the custom provider. Try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-provider-title"
        className="mx-4 max-h-[calc(100vh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl border bg-card p-5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <h5 id="custom-provider-title" className="text-sm font-medium">
            {editing ? t("Edit custom provider") : t("Add custom provider")}
          </h5>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
            title={t("Close")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t("Connect any provider with an OpenAI-compatible API.")}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2"
          >
            <p className="text-xs font-medium text-destructive">{error}</p>
          </div>
        )}

        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-1">
            <label htmlFor="custom-provider-name" className="block text-xs text-muted-foreground">
              {t("Name")}
            </label>
            <input
              id="custom-provider-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder={t("My provider")}
              disabled={saving}
              autoFocus={!editing}
              className="h-8 w-full rounded-md border bg-transparent px-2 text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="custom-provider-base-url"
              className="block text-xs text-muted-foreground"
            >
              {t("Base URL")}
            </label>
            <input
              id="custom-provider-base-url"
              type="url"
              value={baseURL}
              onChange={(e) => {
                setBaseURL(e.target.value);
                setError(null);
              }}
              placeholder="https://api.example.com/v1"
              disabled={saving}
              autoFocus={editing}
              className="h-8 w-full rounded-md border bg-transparent px-2 font-mono text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            />
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {t("OpenAI-compatible endpoint, including the version path if it needs one.")}
            </span>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="custom-provider-api-key"
              className="block text-xs text-muted-foreground"
            >
              {editing ? t("API Key (optional)") : t("API Key")}
            </label>
            <input
              id="custom-provider-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setError(null);
              }}
              placeholder={editing ? t("Leave blank to keep the saved key") : t("API key")}
              disabled={saving}
              className="h-8 w-full rounded-md border bg-transparent px-2 font-mono text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            />
            {editing && (
              <span className="block text-xs leading-relaxed text-muted-foreground">
                {t("Leave blank to keep the saved key.")}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <span className="block text-xs text-muted-foreground">{t("Models")}</span>
            {models.map((model, index) => (
              <div key={index} className="flex items-center gap-1">
                <input
                  type="text"
                  value={model.id}
                  onChange={(e) => updateModel(index, e.target.value)}
                  aria-label={t("Model {number}", { number: index + 1 })}
                  placeholder={t("Model name")}
                  disabled={saving}
                  className="h-8 w-full min-w-0 rounded-md border bg-transparent px-2 font-mono text-xs placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
                />
                <select
                  value={model.image ? "image" : "chat"}
                  onChange={(e) => setModelKind(index, e.target.value === "image")}
                  aria-label={t("Model {number} kind", { number: index + 1 })}
                  disabled={saving}
                  className="h-8 shrink-0 rounded-md border bg-card px-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
                >
                  <option value="chat">{t("Text")}</option>
                  <option value="image">{t("Image")}</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeModel(index)}
                  disabled={saving || models.length === 1}
                  aria-label={t("Remove model {number}", { number: index + 1 })}
                  title={t("Remove model")}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addModel}
              disabled={saving}
              className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Add model")}
            </button>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {t(
                "Model IDs from your provider's API, one row each. Text models chat; image models make pictures.",
              )}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-8 rounded-md border bg-card px-3 text-xs transition-colors hover:bg-accent disabled:opacity-50"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving && <Loader2 aria-hidden="true" size={12} className="animate-spin" />}
              {saving ? t("Saving...") : editing ? t("Save changes") : t("Add provider")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteCustomProviderDialogProps {
  provider: CustomProvider;
  onClose: () => void;
  onDeleted: (provider: CustomProvider) => void;
}

export function DeleteCustomProviderDialog({
  provider,
  onClose,
  onDeleted,
}: DeleteCustomProviderDialogProps) {
  const removeMutation = useRemoveCustomProvider();
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  async function remove() {
    if (removing) return;
    setError(null);
    setRemoving(true);
    try {
      await removeMutation.mutateAsync(provider.id);
      onDeleted(provider);
    } catch (err) {
      setError(authErrorMessage(err) ?? t("Couldn't delete the custom provider. Try again."));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-custom-provider-title"
        className="mx-4 max-h-[calc(100vh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl border bg-card p-5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <h5 id="delete-custom-provider-title" className="text-sm font-medium">
            {t("Delete custom provider")}
          </h5>
          <button
            type="button"
            onClick={onClose}
            disabled={removing}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
            title={t("Close")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {t("Delete")} {provider.name}
          {t("? Its API key and model settings will be removed from BloxBot.")}
        </p>
        {error && (
          <div
            role="alert"
            className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2"
          >
            <p className="text-xs font-medium text-destructive">{error}</p>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={removing}
            className="h-8 rounded-md border bg-card px-3 text-xs transition-colors hover:bg-accent disabled:opacity-50"
          >
            {t("Cancel")}
          </button>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={removing}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-destructive px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {removing && <Loader2 aria-hidden="true" size={12} className="animate-spin" />}
            {removing ? t("Deleting...") : t("Delete")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CustomProviderDialog;
