"use client";

import { MarkdownVisualEditor } from "./MarkdownVisualEditor";
import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from "react";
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
  imageUrl: (src: string) => string;
  refresh: (saved: boolean) => Promise<void>;
  changed: boolean;
}

export default function FileEditor({ path, url, draft, preview, imageUrl, refresh, changed }: Props) {
  const { t } = useI18n();
  const { isDark } = useTheme();
  const [mode, setMode] = useState<"source" | "visual" | "split" | "preview">("source");
  const deferredPreview = useDeferredValue(preview);
  const showSource = mode === "source" || mode === "split";
  const showPreview = mode === "preview" || mode === "split";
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

  // Keep CodeMirror as the single draft writer so BOM, mixed line endings
  // and source undo continue to work after a visual edit.
  function applyVisualEdit(next: string) {
    const editor = view.current;
    if (!editor) return;
    const previous = editor.state.doc.toString();
    if (previous === next) return;
    let from = 0;
    while (from < previous.length && previous[from] === next[from]) from++;
    let to = previous.length;
    let end = next.length;
    while (to > from && end > from && previous[to - 1] === next[end - 1]) { to--; end--; }
    editor.dispatch({ changes: { from, to, insert: next.slice(from, end) } });
  }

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
        <button className="file-viewer-mode-button" disabled={draft.saving} onClick={() => {
          if (closeDraft(path, t("fileEdit.discard"))) void refresh(false);
        }}>{t("i18n.close")}</button>
        <button className="file-viewer-mode-button" disabled={!modified || draft.saving} onClick={save} title="Ctrl / ⌘ + S">
          {draft.saving ? t("i18n.saving") : modified ? t("i18n.save") : t("i18n.saved")}
        </button>
      </div>
      {error && <div role="alert">{t(error)}</div>}
      {preview && <div className="markdown-modes">
        <div className="file-viewer-mode-switch" role="group" aria-label={t("i18n.fileViewMode")}>
          {(["source", "visual", "split", "preview"] as const).map(item => (
            <button type="button" className="file-viewer-mode-button" key={item}
              aria-pressed={mode === item} onClick={() => {
                setMode(item);
                if (item === "source" || item === "split") requestAnimationFrame(() => {
                  view.current?.requestMeasure();
                  view.current?.focus();
                });
              }}>
              {t(({ source: "i18n.source", visual: "fileEdit.visual", split: "fileEdit.split", preview: "i18n.preview" } as const)[item])}
            </button>
          ))}
        </div>
      </div>}
      {mode === "visual" && <MarkdownVisualEditor
        markdown={draft.text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")}
        imageUrl={imageUrl} onChange={applyVisualEdit} />}
      <div className="markdown-panes" hidden={mode === "visual"} data-split={mode === "split"}>
        <div ref={parent} hidden={!showSource} className="workspace-editor-body" />
        {showPreview && <div className="workspace-editor-body" tabIndex={0}>{deferredPreview}</div>}
      </div>
    </div>
  );
}
