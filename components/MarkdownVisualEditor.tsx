import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { FileAiSelection } from "@/lib/file-ai";
import type { FormatAction } from "./markdown-visual";

const icons = {
  undo: "M9 4 4 9l5 5 M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 4 5 5-5 5 M20 9H10a6 6 0 0 0 0 12h3",
  bold: "M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z",
  italic: "M10 4h9M5 20h9M15 4 9 20",
  strike: "M18 7c-1-5-13-5-12 1 0 2 3 3 6 4s6 2 6 4c0 6-12 6-13 1M3 12h18",
  code: "m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16",
  quote: "M5 6h5v7q0 5-5 5m0-12v7h5m4-7h5v7q0 5-5 5m0-12v7h5",
  bullet: "M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1",
  ordered: "M10 7h11M10 17h11M3 5l2-1v6m-2 0h4m-4 5c1-3 5-2 3 1l-3 4h4",
  task: "M19 12v7H4V4h10M9 10l3 3 9-10",
};
const controls = [
  "undo", "redo", "h1", "h2", "h3", "bold", "italic", "strike",
  "code", "quote", "bullet", "ordered", "task",
] as const satisfies readonly FormatAction[];

interface Props {
  markdown: string;
  onSelection: (selection: FileAiSelection | null) => void;
  imageUrl: (src: string) => string;
  onChange: (markdown: string) => void;
}

export function MarkdownVisualEditor(props: Props) {
  const { t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const run = useRef<((action: FormatAction) => void) | null>(null);
  const [active, setActive] = useState<FormatAction[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  // Milkdown owns the document until we leave visual mode. Feeding its own
  // changes back through React would reset the selection and undo history.
  const [initial] = useState(props);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const root = document.createElement("div");
    container.current!.appendChild(root);
    void import("./markdown-visual").then(async ({ createVisualEditor }) => {
      if (signal.aborted) return;
      const action = await createVisualEditor(root, initial.markdown, initial.onChange,
        setActive, initial.imageUrl, signal, initial.onSelection);
      if (!signal.aborted) {
        run.current = action;
        setStatus("ready");
      }
    }).catch(() => {
      if (signal.aborted) return;
      setStatus("failed");
    });
    return () => {
      controller.abort();
      run.current = null;
      root.remove();
    };
  }, [initial]);

  return <>
    <div className="markdown-format-bar" role="group" aria-label={t("fileEdit.format")}>
      {controls.map(action => (
        <button type="button" key={action} disabled={status !== "ready"}
          aria-label={t(`fileEdit.${action}`)} title={t(`fileEdit.${action}`)}
          aria-pressed={action === "undo" || action === "redo" ? undefined : active.includes(action)}
          onMouseDown={event => event.preventDefault()} onClick={() => run.current?.(action)}>
          {action === "h1" || action === "h2" || action === "h3" ? action.toUpperCase() : (
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
              fill="none" stroke="currentColor" strokeWidth={action === "bold" ? 3 : 1.8}
              strokeLinecap="round" strokeLinejoin="round" data-ui-icon={"format-" + action}><path d={icons[action]} /></svg>
          )}
        </button>
      ))}
    </div>
    {status === "failed" && <div role="alert">{t("fileEdit.visualFailed")}</div>}
    {status === "loading" && <div role="status">{t("i18n.loading")}</div>}
    <div ref={container} className="workspace-editor-body markdown-visual" hidden={status === "failed"} />
  </>;
}
