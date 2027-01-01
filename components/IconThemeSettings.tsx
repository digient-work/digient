"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { useTheme } from "@/hooks/useTheme";
import { useIconThemes, loadIconThemes, saveIconThemes } from "@/hooks/useIconThemes";
import { iconKeys, resolvedIcons } from "@/lib/icon-theme";
import { AppSelect } from "./AppSelect";
import { ConfigButton } from "./SettingsUi";
import { FolderIcon, GenericFileIcon } from "./FileIcons";

export function IconThemeSettings() {
  const { t } = useI18n();
  const { theme } = useTheme();
  const { library, status } = useIconThemes();
  const [importing, setImporting] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [deleting, setDeleting] = useState("");
  const archive = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const busy = importing || (status !== "ready" && status !== "saveError");
  const options = [
    { value: "", label: t("icons.builtin") },
    ...library.themes.map(item => ({ value: item.id, label: item.name })),
  ];
  const active = library[theme];
  const count = Object.keys(resolvedIcons(library, active)).length;

  async function importFiles(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length || busy) return;
    setInvalid(false);
    setDeleting("");
    setImporting(true);
    try {
      const { importIconThemes } = await import("@/lib/icon-theme-import");
      const added = await importIconThemes(files);
      const themes = new Map(library.themes.map(item => [item.id, item]));
      for (const item of added) themes.set(item.id, item);
      // A single import is immediately visible in the current color mode.
      const selected = added.find(item => item.name.toLowerCase().includes(theme)) ?? added[0];
      await saveIconThemes({ ...library, [theme]: selected.id, themes: [...themes.values()] });
    } catch {
      setInvalid(true);
    } finally {
      setImporting(false);
    }
  }

  function remove(id: string) {
    setDeleting("");
    setInvalid(false);
    void saveIconThemes({
      light: library.light === id ? "" : library.light,
      dark: library.dark === id ? "" : library.dark,
      themes: library.themes.filter(item => item.id !== id),
    });
  }

  return (
    <section className="settings-general-section icon-theme-settings" aria-busy={busy}>
      <div className="icon-theme-heading">
        <h3 className="settings-general-heading">{t("icons.title")}</h3>
        <ConfigButton size="small" disabled={busy || !(library.light || library.dark)}
          onClick={() => {
            setInvalid(false);
            setDeleting("");
            void saveIconThemes({ ...library, light: "", dark: "" });
          }}>{t("icons.reset")}</ConfigButton>
      </div>
      <p className="settings-general-description">{t("icons.hint")}</p>
      <div className="icon-theme-controls">
        {(["light", "dark"] as const).map(mode => {
          const label = t(mode === "light" ? "icons.light" : "icons.dark");
          return <div className="icon-theme-choice" key={mode}>
            <span>{label}</span>
            <AppSelect aria-label={label} options={options} value={library[mode]} disabled={busy}
              onValueChange={value => {
                setInvalid(false);
                setDeleting("");
                void saveIconThemes({ ...library, [mode]: value });
              }} />
          </div>;
        })}
      </div>
      <div className="icon-theme-preview" aria-label={t("icons.preview")} role="group">
        <FolderIcon size={19} />
        <GenericFileIcon size={19} />
        <svg data-ui-icon="edit-find" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <svg data-ui-icon="edit-copy" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
        <svg data-ui-icon="mail-send" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V3m-7 7 7-7 7 7"/></svg>
        <svg data-ui-icon="utilities-terminal" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 5 7 7-7 7m10 0h6"/></svg>
        <span>{active ? t("icons.coverage", { count, total: iconKeys.length }) : t("icons.builtin")}</span>
      </div>
      <div className="icon-theme-actions">
        <input ref={archive} hidden type="file" accept=".zip,.tar,.tar.gz,.tgz,.tar.xz,.txz"
          onChange={e => void importFiles(e.currentTarget)} />
        <input ref={folder} hidden type="file" multiple {...{ webkitdirectory: "" }}
          onChange={e => void importFiles(e.currentTarget)} />
        <ConfigButton size="small" disabled={busy} onClick={() => archive.current?.click()}>{t("icons.archive")}</ConfigButton>
        <ConfigButton size="small" disabled={busy} onClick={() => folder.current?.click()}>{t("icons.folder")}</ConfigButton>
        {importing && <span role="status">{t("icons.importing")}</span>}
      </div>
      {library.themes.map(item => (
        <div className="icon-theme-item" key={item.id}>
          <span title={item.id}>{item.name}</span>
          {deleting === item.id && <ConfigButton size="small" onClick={() => setDeleting("")}>{t("phrases.cancel")}</ConfigButton>}
          <ConfigButton size="small" disabled={busy} onClick={() => deleting === item.id ? remove(item.id) : setDeleting(item.id)}>
            {t(deleting === item.id ? "phrases.confirm" : "phrases.delete")}
          </ConfigButton>
        </div>
      ))}
      {status === "loadError" && <ConfigButton onClick={() => void loadIconThemes()}>{t("icons.retry")}</ConfigButton>}
      {(invalid || status === "saveError") && <p role="alert" className="settings-general-error">
        {t(invalid ? "icons.invalid" : "icons.saveError")}
      </p>}
    </section>
  );
}
