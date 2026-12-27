"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { fileLineEndings } from "./file-line-endings";
import { minimalSetup } from "codemirror";
import { EditorView, lineNumbers, highlightActiveLine } from "@codemirror/view";
import { Compartment } from "@codemirror/state";
import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import { useTheme } from "@/hooks/useTheme";
import { useI18n } from "@/hooks/useI18n";
import { getFileName } from "@/lib/file-paths";
import { changeText, closeDraft, dirty, saveDraft, type FileDraft } from "./file-edit-drafts";

interface Props {
  path: string;
  url: string;
  draft: FileDraft;
  preview?: ReactNode;
  refresh: (saved: boolean) => Promise<void>;
  changed: boolean;
}

export default function FileEditor({ path, url, draft, preview, refresh, changed }: Props) {
  const { t } = useI18n();
  const { isDark } = useTheme();
  const [showPreview, setShowPreview] = useState(false);
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const [theme] = useState(() => new Compartment());
  const [initial] = useState(draft.text);
  const modified = dirty(draft);

  useEffect(() => {
    const language = LanguageDescription.matchFilename(languages, getFileName(path));
    const syntax = new Compartment();
    const bom = initial.startsWith("\uFEFF") ? "\uFEFF" : "";
    const endings = fileLineEndings(initial);
    const editor = new EditorView({
      parent: parent.current!,
      doc: initial.slice(bom.length),
      extensions: [
        minimalSetup, endings.extension, theme.of([]), syntax.of([]),
        lineNumbers(), highlightActiveLine(),
        EditorView.lineWrapping,
        EditorView.updateListener.of(update => {
          if (update.docChanged) changeText(path, bom + endings.serialize(update.state));
        }),
      ],
    });
    view.current = editor;
    editor.focus();
    void language?.load().then(support => {
      if (view.current === editor) editor.dispatch({ effects: syntax.reconfigure(support) });
    }).catch(() => { /* Plain text remains editable offline. */ });
    return () => { view.current = null; editor.destroy(); };
  }, [path, initial, theme]);

  useEffect(() => {
    view.current?.dispatch({ effects: theme.reconfigure(isDark ? oneDark : []) });
  }, [isDark, theme]);

  async function save() {
    await saveDraft(path, url, () => refresh(true));
  }

  const error = draft.error ?? (changed && !draft.saving ? "fileEdit.conflict" : undefined);
  return (
    <div className="file-viewer-shell workspace-editor" onKeyDownCapture={event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        event.stopPropagation();
        void save();
      }
    }}>
      <div className="file-viewer-toolbar">
        <span className="file-viewer-path" title={path}>{modified && "● "}{getFileName(path)}</span>
        {preview && <button className="file-viewer-mode-button" onClick={() => {
          setShowPreview(!showPreview);
          if (showPreview) requestAnimationFrame(() => view.current?.focus());
        }}>{showPreview ? t("fileEdit.edit") : t("i18n.preview")}</button>}
        <button className="file-viewer-mode-button" disabled={draft.saving} onClick={() => {
          if (closeDraft(path, t("fileEdit.discard"))) void refresh(false);
        }}>{t("i18n.close")}</button>
        <button className="file-viewer-mode-button" disabled={!modified || draft.saving} onClick={save} title="Ctrl / ⌘ + S">
          {draft.saving ? t("i18n.saving") : modified ? t("i18n.save") : t("i18n.saved")}
        </button>
      </div>
      {error && <div role="alert">{t(error)}</div>}
      <div ref={parent} hidden={showPreview} className="workspace-editor-body" />
      {showPreview && <div className="workspace-editor-body" tabIndex={0}>{preview}</div>}
    </div>
  );
}
