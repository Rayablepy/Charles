"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  BotIcon,
  BrainIcon,
  EyeIcon,
  EyeOffIcon,
  MoonIcon,
  PaletteIcon,
  PlugIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { applyTheme, readTheme, type Theme } from "@/lib/theme";
import {
  applyInvisibility,
  readInvisibility,
  type InvisibilitySettings,
} from "@/lib/invisibility";
import {
  EMBEDDING_PROVIDERS,
  FEATURED_PROVIDERS,
  listProviders,
  removeProviderConfig,
  saveProviderConfig,
  activateProvider,
  verifyProviders,
  type ConfiguredProvider,
  type Provider,
  type ProviderType,
} from "@/lib/providers";
import {
  listSubagents,
  setSubagentEnabled,
  SUBAGENTS,
  type ConfiguredSubagent,
} from "@/lib/subagents";
import { readAgentMemory, saveAgentMemory } from "@/lib/agent-docs";

type SettingsTab = "appearance" | "providers" | "subagents" | "memory";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const TABS: { id: SettingsTab; label: string; icon: typeof PaletteIcon }[] = [
  { id: "appearance", label: "Appearance", icon: PaletteIcon },
  { id: "providers", label: "Providers", icon: PlugIcon },
  { id: "subagents", label: "Subagents", icon: BotIcon },
  { id: "memory", label: "Agent memory", icon: BrainIcon },
];

export function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const [invisibility, setInvisibility] = useState<InvisibilitySettings>(
    () => readInvisibility(),
  );
  const [providers, setProviders] = useState<ConfiguredProvider[]>([]);
  const [embeddingProviders, setEmbeddingProviders] = useState<
    ConfiguredProvider[]
  >([]);
  const [subagents, setSubagents] = useState<ConfiguredSubagent[]>([]);
  const [subagentSaving, setSubagentSaving] = useState<string | null>(null);
  const [subagentError, setSubagentError] = useState("");
  const [instructions, setInstructions] = useState("");
  const [savedInstructions, setSavedInstructions] = useState("");
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryLoaded, setMemoryLoaded] = useState(false);
  const [memorySaving, setMemorySaving] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [memoryNotice, setMemoryNotice] = useState("");
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);
  const [activeProviderType, setActiveProviderType] =
    useState<ProviderType>("chat");
  const [draftModel, setDraftModel] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [keyVisible, setKeyVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!open) return;
    listProviders().then(setProviders).catch(() => {});
    listProviders("embedding").then(setEmbeddingProviders).catch(() => {});
    listSubagents().then(setSubagents).catch(() => {});
    readAgentMemory()
      .then((content) => {
        setInstructions(content);
        setSavedInstructions(content);
        setMemoryLoaded(true);
      })
      .catch((error) => setMemoryError(errorMessage(error)))
      .finally(() => setMemoryLoading(false));
  }, [open]);

  const isMac = window.charles?.platform === "darwin";
  const invisibilitySupported = window.charles?.platform !== "linux";
  const invisibilityOptions: {
    key: keyof InvisibilitySettings;
    label: string;
    note: string;
  }[] = [
    {
      key: "desktop",
      label: "Desktop UI",
      note: "Hide the full window from screen capture.",
    },
    {
      key: "collapsed",
      label: "Collapsed UI",
      note: "Hide the compact HUD from screen capture.",
    },
    {
      key: "taskbar",
      label: isMac ? "Dock icon" : "Taskbar icon",
      note: isMac
        ? "Hide Charles from the Dock while it runs."
        : "Hide Charles from the taskbar while it runs.",
    },
  ];

  const updateInvisibility = (
    key: keyof InvisibilitySettings,
    hidden: boolean,
  ) => {
    const next = { ...invisibility, [key]: hidden };
    setInvisibility(next);
    applyInvisibility(next);
  };

  const activeProviderCatalog =
    activeProviderType === "chat" ? FEATURED_PROVIDERS : EMBEDDING_PROVIDERS;
  const activeProviderList =
    activeProviderType === "chat" ? providers : embeddingProviders;
  const activeProvider =
    activeProviderCatalog.find((provider) => provider.id === activeProviderId) ??
    null;
  const savedConfig =
    activeProviderList.find(
      (provider) => provider.provider === activeProviderId,
    ) ?? null;

  const canSave =
    activeProvider !== null &&
    draftModel.trim().length > 0 &&
    (activeProvider.keyOptional === true ||
      savedConfig !== null ||
      draftKey.trim().length > 0);
  const instructionsDirty = instructions !== savedInstructions;

  const closeProvider = () => {
    setActiveProviderId(null);
    setActiveProviderType("chat");
    setKeyVisible(false);
    setSaveError("");
  };

  const startProvider = (provider: Provider, type: ProviderType) => {
    const list = type === "chat" ? providers : embeddingProviders;
    const existing =
      list.find((item) => item.provider === provider.id) ?? null;
    setActiveProviderId(provider.id);
    setActiveProviderType(type);
    setDraftModel(existing?.model ?? "");
    setDraftKey("");
    setKeyVisible(false);
    setSaveError("");
  };

  const refreshProviders = async (type: ProviderType) => {
    if (type === "chat") {
      setProviders(await listProviders());
    } else {
      setEmbeddingProviders(await listProviders("embedding"));
    }
  };

  const saveProvider = async () => {
    if (!activeProvider || !canSave || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await saveProviderConfig(
        activeProvider.id,
        draftModel.trim(),
        draftKey.trim(),
        activeProviderType,
      );
      await refreshProviders(activeProviderType);
      await verifyProviders();
      closeProvider();
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const activateSavedProvider = async () => {
    if (!activeProvider || !savedConfig || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await activateProvider(activeProvider.id, activeProviderType);
      const verified = await verifyProviders();
      await refreshProviders(activeProviderType);
      if (!verified[activeProviderType]) {
        setSaveError("Provider could not be verified.");
        return;
      }
      closeProvider();
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const removeProvider = async () => {
    if (!activeProvider || !savedConfig || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await removeProviderConfig(activeProvider.id, activeProviderType);
      await refreshProviders(activeProviderType);
      await verifyProviders();
      closeProvider();
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const toggleSubagent = async (subagent: string, enabled: boolean) => {
    if (subagentSaving) return;
    setSubagentSaving(subagent);
    setSubagentError("");
    try {
      await setSubagentEnabled(subagent, enabled);
      setSubagents(await listSubagents());
    } catch (error) {
      setSubagentError(errorMessage(error));
    } finally {
      setSubagentSaving(null);
    }
  };

  const saveInstructions = async () => {
    if (!memoryLoaded || !instructionsDirty || memorySaving) return;
    setMemorySaving(true);
    setMemoryError("");
    setMemoryNotice("");
    try {
      await saveAgentMemory(instructions);
      setSavedInstructions(instructions);
      setMemoryNotice("Saved.");
    } catch (error) {
      setMemoryError(errorMessage(error));
    } finally {
      setMemorySaving(false);
    }
  };

  const renderProviderGrid = (
    catalog: Provider[],
    configured: ConfiguredProvider[],
    type: ProviderType,
  ) => (
    <div className="app-provider-grid">
      {catalog.map((provider) => {
        const saved = configured.find(
          (item) => item.provider === provider.id,
        );
        const enabled = saved?.active === true;
        return (
          <button
            key={provider.id}
            type="button"
            className={cn(
              "app-provider-card",
              enabled && "app-provider-card-enabled",
            )}
            onClick={() => startProvider(provider, type)}
          >
            <span className="app-provider-info">
              <span className="app-provider-name">{provider.label}</span>
            </span>
            <span
              className={cn(
                "app-provider-status",
                saved && !enabled && "app-provider-status-configured",
                enabled && "app-provider-status-selected",
              )}
              aria-hidden="true"
            />
            <span className="sr-only">
              {enabled
                ? "Selected"
                : saved
                  ? "Configured"
                  : "Not configured"}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setMemoryLoading(true);
          setMemoryLoaded(false);
          setMemoryError("");
          setMemoryNotice("");
        } else {
          closeProvider();
        }
      }}
    >
      <DialogTrigger
        className="app-settings-trigger"
        aria-label="Open settings"
        title="Settings"
      >
        <SettingsIcon className="size-4" />
      </DialogTrigger>
      <DialogContent className="app-settings-dialog">
        <aside className="app-settings-rail">
          <div className="app-settings-rail-header">
            <DialogTitle className="app-settings-rail-title">
              Settings
            </DialogTitle>
            <DialogDescription className="sr-only">
              Manage appearance, providers, subagents, and agent memory.
            </DialogDescription>
          </div>
          <nav className="app-settings-nav" aria-label="Settings sections">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={cn(
                  "app-settings-nav-item",
                  tab === id && "app-settings-nav-item-active",
                )}
                onClick={() => {
                  setTab(id);
                  closeProvider();
                }}
                aria-current={tab === id ? "true" : undefined}
              >
                <Icon className="size-4" />
                <span>{label}</span>
                {id === "providers" &&
                  providers.length + embeddingProviders.length > 0 && (
                    <span className="app-settings-nav-count">
                      {providers.length + embeddingProviders.length}
                    </span>
                  )}
              </button>
            ))}
          </nav>
        </aside>

        <section className="app-settings-main">
          {tab === "appearance" ? (
            <div className="app-settings-panel">
              <header className="app-settings-header">
                <h2 className="app-settings-title">Appearance</h2>
                <p className="app-settings-note">
                  Choose how Charles looks while you work.
                </p>
              </header>
              <div className="app-settings-card">
                <div className="app-settings-card-text">
                  <p className="app-settings-card-title">Theme</p>
                  <p className="app-settings-card-note">
                    Switch between light and dark mode.
                  </p>
                </div>
                <div
                  className="app-theme-switch"
                  role="group"
                  aria-label="Theme"
                >
                  <button
                    type="button"
                    className={cn(
                      "app-theme-option",
                      theme === "light" && "app-theme-option-active",
                    )}
                    onClick={() => setTheme("light")}
                    aria-pressed={theme === "light"}
                  >
                    <SunIcon className="size-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "app-theme-option",
                      theme === "dark" && "app-theme-option-active",
                    )}
                    onClick={() => setTheme("dark")}
                    aria-pressed={theme === "dark"}
                  >
                    <MoonIcon className="size-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
              <div className="app-settings-card app-invisibility-card">
                <div className="app-settings-card-text">
                  <p className="app-settings-card-title">Invisibility</p>
                  <p className="app-settings-card-note">
                    Choose what stays hidden from screen capture and the OS.
                  </p>
                </div>
                <div className="app-invisibility-list">
                  {invisibilityOptions.map(({ key, label, note }) => (
                    <div className="app-invisibility-row" key={key}>
                      <div className="app-settings-card-text">
                        <p className="app-settings-card-title">{label}</p>
                        <p className="app-settings-card-note">{note}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={invisibility[key]}
                        aria-label={`Hide ${label}`}
                        className={cn(
                          "app-switch",
                          invisibility[key] && "app-switch-on",
                        )}
                        disabled={!invisibilitySupported}
                        onClick={() =>
                          updateInvisibility(key, !invisibility[key])
                        }
                      >
                        <span className="app-switch-thumb" />
                      </button>
                    </div>
                  ))}
                </div>
                {!invisibilitySupported && (
                  <p className="app-settings-card-note">
                    Screen capture protection and taskbar hiding are not
                    available on Linux.
                  </p>
                )}
              </div>
            </div>
          ) : tab === "memory" ? (
            <div className="app-settings-panel">
              <header className="app-settings-header">
                <h2 className="app-settings-title">Agent memory</h2>
              </header>
              <section className="app-settings-card app-memory-section">
                <div className="app-settings-card-text">
                  <p className="app-settings-card-title">
                    Additional instructions
                  </p>
                  <p className="app-settings-card-note">
                    Edit the instructions Charles follows in every conversation.
                  </p>
                </div>
                <textarea
                  className="app-memory-textarea"
                  aria-label="Additional instructions"
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  placeholder="Add instructions for Charles."
                  disabled={!memoryLoaded || memoryLoading || memorySaving}
                  rows={8}
                />
                <div className="app-memory-actions">
                  <span className="app-memory-status">
                    {memoryLoading
                      ? "Loading…"
                      : memoryError
                        ? ""
                        : instructionsDirty
                          ? "Unsaved changes."
                          : memoryNotice || "Instructions apply to the next response."}
                  </span>
                  <button
                    type="button"
                    className="app-dialog-btn app-dialog-btn-primary"
                    onClick={() => void saveInstructions()}
                    disabled={
                      !memoryLoaded ||
                      !instructionsDirty ||
                      memoryLoading ||
                      memorySaving
                    }
                  >
                    {memorySaving ? "Saving…" : "Save instructions"}
                  </button>
                </div>
                {memoryError && (
                  <p className="app-settings-error">{memoryError}</p>
                )}
              </section>
            </div>
          ) : tab === "subagents" ? (
            <div className="app-settings-panel">
              <header className="app-settings-header">
                <h2 className="app-settings-title">Subagents</h2>
                <p className="app-settings-note">
                  Choose which subagents Charles can use.
                </p>
              </header>
              <div className="app-subagent-list">
                {SUBAGENTS.map(({ id, name }) => {
                  const enabled =
                    subagents.find((item) => item.subagent === id)?.enabled ??
                    true;
                  return (
                    <div className="app-settings-card" key={id}>
                      <span className="app-subagent-name">{name}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${name}`}
                        className={cn(
                          "app-switch",
                          enabled && "app-switch-on",
                        )}
                        disabled={subagentSaving !== null}
                        onClick={() => void toggleSubagent(id, !enabled)}
                      >
                        <span className="app-switch-thumb" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {subagentError && (
                <p className="app-settings-error">{subagentError}</p>
              )}
            </div>
          ) : activeProvider ? (
            <div className="app-settings-panel">
              <button
                type="button"
                className="app-settings-back"
                onClick={closeProvider}
              >
                <ArrowLeftIcon className="size-3.5" />
                <span>All providers</span>
              </button>
              <header className="app-settings-header">
                <h2 className="app-settings-title">{activeProvider.label}</h2>
                <p className="app-settings-note">
                  {activeProviderType === "chat"
                    ? "Chat provider"
                    : "Embedding provider"}
                </p>
              </header>
              <form
                className="app-settings-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveProvider();
                }}
              >
                <div className="app-field">
                  <label className="app-field-label" htmlFor="provider-model">
                    Model name
                  </label>
                  <input
                    id="provider-model"
                    autoFocus
                    className="app-field-input"
                    value={draftModel}
                    onChange={(event) => setDraftModel(event.target.value)}
                    placeholder={activeProvider.defaultModel}
                    autoComplete="off"
                  />
                </div>
                <div className="app-field">
                  <label className="app-field-label" htmlFor="provider-key">
                    API key
                    {activeProvider.keyOptional ? " (optional)" : ""}
                  </label>
                  <span className="app-field-row">
                    <input
                      id="provider-key"
                      className="app-field-row-input"
                      type={keyVisible ? "text" : "password"}
                      value={draftKey}
                      onChange={(event) => setDraftKey(event.target.value)}
                      placeholder={
                        activeProvider.keyOptional
                          ? "Not required"
                          : savedConfig
                            ? "Leave blank to keep saved key"
                            : "sk-..."
                      }
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="app-field-eye"
                      onClick={() => setKeyVisible((current) => !current)}
                      aria-label={
                        keyVisible ? "Hide API key" : "Show API key"
                      }
                    >
                      {keyVisible ? (
                        <EyeOffIcon className="size-3.5" />
                      ) : (
                        <EyeIcon className="size-3.5" />
                      )}
                    </button>
                  </span>
                </div>
                {saveError && (
                  <p className="app-settings-error">{saveError}</p>
                )}
                <div className="app-settings-actions">
                  {savedConfig && (
                    <button
                      type="button"
                      className="app-dialog-btn app-settings-remove"
                      onClick={() => void removeProvider()}
                      disabled={saving}
                    >
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    className="app-dialog-btn"
                    onClick={closeProvider}
                  >
                    Cancel
                  </button>
                  {savedConfig && !savedConfig.active && (
                    <button
                      type="button"
                      className="app-dialog-btn app-dialog-btn-primary"
                      onClick={() => void activateSavedProvider()}
                      disabled={saving}
                    >
                      Use
                    </button>
                  )}
                  <button
                    type="submit"
                    className={cn(
                      "app-dialog-btn",
                      (!savedConfig || savedConfig.active) &&
                        "app-dialog-btn-primary",
                    )}
                    disabled={!canSave || saving}
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="app-settings-panel">
              <header className="app-settings-header">
                <h2 className="app-settings-title">Providers</h2>
                <p className="app-settings-note">
                  Choose models for chat and embeddings.
                </p>
              </header>
              <section className="app-provider-section">
                <div className="app-provider-section-heading">
                  <h3 className="app-provider-section-title">Chat</h3>
                  <p className="app-provider-section-note">
                    Used for conversations and subagents.
                  </p>
                </div>
                {renderProviderGrid(FEATURED_PROVIDERS, providers, "chat")}
              </section>
              <section className="app-provider-section">
                <div className="app-provider-section-heading">
                  <h3 className="app-provider-section-title">Embedding</h3>
                  <p className="app-provider-section-note">
                    Used for document retrieval and memory.
                  </p>
                </div>
                {renderProviderGrid(
                  EMBEDDING_PROVIDERS,
                  embeddingProviders,
                  "embedding",
                )}
              </section>
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
