import { useEffect, useMemo, useRef, useState } from "react";
import { diffChars } from "diff";
import { useI18n } from "@/hooks/useI18n";
import {
  fileAiActions, instructionLimit, selectionLimit,
  type FileAiAction, type FileAiModel, type FileAiSelection,
} from "@/lib/file-ai";
import { instanceUrl } from "@/lib/workspace-scope";

interface Props {
  cwd: string;
  model: FileAiModel | null;
  selection: FileAiSelection | null;
  hint: boolean;
  onClose: () => void;
}

function Comparison({ before, after }: { before: string; after: string }) {
  const { t } = useI18n();
  // Bound work for unrelated passages, especially translations.
  const parts = useMemo(() => diffChars(before, after, { maxEditLength: 512, timeout: 35 }), [before, after]);
  return <div className="file-ai-comparison">
    <div><strong>{t("fileAi.original")}</strong>
      <pre>{parts ? parts.map((p, i) => p.added ? null : p.removed ? <del key={i}>{p.value}</del> : p.value)
        : <del>{before}</del>}</pre>
    </div>
    <div><strong>{t("fileAi.proposal")}</strong>
      <pre>{parts ? parts.map((p, i) => p.removed ? null : p.added ? <ins key={i}>{p.value}</ins> : p.value)
        : <ins>{after}</ins>}</pre>
    </div>
  </div>;
}

export function FileAiPanel({ cwd, model, selection, hint, onClose }: Props) {
  const { t, locale } = useI18n();
  const [target, setTarget] = useState<FileAiSelection | null>(null);
  const [action, setAction] = useState<FileAiAction>("polish");
  const [instruction, setInstruction] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function dismiss() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setTarget(null);
    setResult("");
    setError("");
    onClose();
  }

  const current = target ?? selection;
  if (!current && !hint) return null;
  const stale = !!target && !target.valid();
  const tooLong = !!current && current.text.length > selectionLimit;
  const field = action === "ask" ? "fileAi.question" : action === "custom" ? "fileAi.instruction"
    : action === "translate" ? "fileAi.language" : null;
  const disabled = !model || stale || tooLong || busy || !!(field && !instruction.trim());

  async function generate() {
    if (disabled || !target || !model || request.current || !target.valid()) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(instanceUrl("/api/models/edit-selection"), {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ ...model, cwd, selection: target.text, action, instruction, locale }),
      });
      if (!response.ok) {
        if (!controller.signal.aborted) setError(t(response.status === 422 ? "fileAi.model" :
          response.status === 413 ? "fileAi.truncated" : "fileAi.failed"));
        return;
      }
      const { text } = await response.json();
      if (typeof text !== "string" || !text.trim()) throw new Error();
      if (!controller.signal.aborted) setResult(text.replace(/\r\n?/g, "\n"));
    } catch {
      if (!controller.signal.aborted) setError(t("fileAi.failed"));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function accept() {
    if (!target || !result || action === "ask") return;
    try {
      if (target.replace(result)) return dismiss();
    } catch { /* A structured selection may not accept this replacement. */ }
    setError(t("fileAi.incompatible"));
  }

  return <section className="file-ai" aria-label={t("fileAi.label")}
    onKeyDown={event => {
      if (event.key === "Escape" && !event.nativeEvent.isComposing) {
        event.stopPropagation();
        dismiss();
      }
    }}>
    {!target ? <div className="file-ai-row">
      <strong>✦ AI</strong>
      {!selection || tooLong ? <span>{t(tooLong ? "fileAi.limit" : "fileAi.hint")}</span>
        : fileAiActions.map(item => <button type="button" key={item}
          onMouseDown={e => e.preventDefault()}
          onClick={() => {
            setTarget(selection);
            setAction(item);
            setInstruction(item === "translate" ? (locale === "en" ? "English" : locale === "zh-TW" ? "繁體中文" : "简体中文") : "");
          }}>{t("fileAi." + item)}</button>)}
      {!selection && <button type="button" onClick={dismiss}>{t("i18n.close")}</button>}
    </div> : <>
      <div className="file-ai-row">
        <strong>✦ {t("fileAi." + action)}</strong>
        <span className="file-ai-model">{model && model.provider + "/" + model.modelId}</span>
        <button type="button" onClick={dismiss}>{t(busy ? "i18n.cancel" : result && action !== "ask" ? "fileAi.reject" : "i18n.close")}</button>
      </div>
      {!result && <form onSubmit={e => { e.preventDefault(); void generate(); }}>
        <pre className="file-ai-selection">{target.text}</pre>
        {field && <textarea rows={action === "translate" ? 1 : 2} aria-label={t(field)} placeholder={t(field)}
          maxLength={instructionLimit} value={instruction} disabled={busy} onChange={e => setInstruction(e.target.value)} />}
        <div className="file-ai-row">
          <span className="file-ai-model">{t("fileAi.scope")}</span>
          <button className="file-ai-primary" type="submit" disabled={disabled}>
            {t(busy ? "fileAi.working" : "fileAi.generate")}
          </button>
        </div>
      </form>}
      {result && (action === "ask" ? <pre>{result}</pre> :
        result === target.text ? <p>{t("fileAi.unchanged")}</p> :
          <Comparison before={target.text} after={result} />)}
      {(!model || stale || error) && <div role="alert">{!model ? t("fileAi.model") : stale ? t("fileAi.stale") : error}</div>}
      {result && <div className="file-ai-row">
        <button type="button" onClick={() => { setResult(""); setError(""); }}>{t("fileAi.revise")}</button>
        {action !== "ask" && result !== target.text && <button type="button" className="file-ai-primary"
          disabled={stale} onClick={accept}>{t("fileAi.accept")}</button>}
      </div>}
    </>}
  </section>;
}
