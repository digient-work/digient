import { useSyncExternalStore } from "react";

export interface FileDraft {
  cwd: string;
  original: string;
  text: string;
  saving?: boolean;
  error?: "fileEdit.conflict" | "fileEdit.failed" | "fileEdit.denied" | "fileEdit.large";
}

// A tab's viewer unmounts when another file, terminal or project is selected.
const drafts = new Map<string, FileDraft>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useFileDraft(path: string) {
  return useSyncExternalStore(subscribe, () => drafts.get(path), () => undefined);
}

export function dirty(draft: FileDraft) {
  return draft.original !== draft.text;
}

function beforeUnload(event: BeforeUnloadEvent) {
  if ([...drafts.values()].some(d => dirty(d) || d.saving)) {
    event.preventDefault();
    event.returnValue = true;
  }
}

export function setDraft(path: string, draft: FileDraft) {
  if (!drafts.size) window.addEventListener("beforeunload", beforeUnload);
  drafts.set(path, draft);
  listeners.forEach(listener => listener());
}

export function changeText(path: string, text: string) {
  const draft = drafts.get(path);
  if (draft) setDraft(path, { ...draft, text });
}

export function closeDraft(path: string, message: string) {
  const draft = drafts.get(path);
  if (!draft) return true;
  if (draft.saving || (dirty(draft) && !window.confirm(message))) return false;
  drafts.delete(path);
  if (!drafts.size) window.removeEventListener("beforeunload", beforeUnload);
  listeners.forEach(listener => listener());
  return true;
}

export async function saveDraft(path: string, url: string, refresh: () => Promise<void>) {
  const draft = drafts.get(path);
  if (!draft || draft.saving || !dirty(draft)) return;
  const { cwd, original, text } = draft;
  setDraft(path, { ...draft, saving: true, error: undefined });
  const status = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cwd, original, content: text }),
  }).then(response => response.status, () => 0);
  // Refresh the watched snapshot before advancing the baseline, otherwise
  // the previous file contents briefly look like a conflicting edit.
  if (status === 200) await refresh();
  // Typing while the request was in flight must stay dirty.
  const latest = drafts.get(path)!;
  setDraft(path, {
    ...latest, saving: false,
    original: status === 200 ? text : original,
    error: status === 200 ? undefined : status === 409 ? "fileEdit.conflict"
      : status === 413 ? "fileEdit.large" : status === 403 ? "fileEdit.denied" : "fileEdit.failed",
  });
}
