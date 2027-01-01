"use client";

import { useSyncExternalStore } from "react";
import { APP_PREF_KEYS } from "@/lib/app-prefs";
import { hasPreferenceStorage } from "@/lib/preference-storage";
import { isPhraseList, type Phrase } from "@/lib/phrases";

type State = { items: Phrase[]; status: "initial" | "loading" | "ready" | "saving" | "loadError" | "saveError" };
const initial: State = { items: [], status: "initial" };
let state = initial;
const listeners = new Set<() => void>();

function publish(status: State["status"], items = state.items) {
  state = { items, status };
  listeners.forEach(listener => listener());
}

let loading: Promise<void> | undefined;

export function loadPhrases() {
  return loading ??= readPhrases().finally(() => { loading = undefined; });
}

async function readPhrases() {
  if (state.status !== "initial" && state.status !== "loadError") return;
  publish("loading");
  try {
    let items: unknown;
    if (await hasPreferenceStorage()) {
      const response = await fetch("/api/phrases", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error();
      items = await response.json();
    } else {
      items = JSON.parse(localStorage.getItem(APP_PREF_KEYS.phrases) ?? "[]");
    }
    if (!isPhraseList(items)) throw new Error();
    publish("ready", items);
  } catch {
    publish("loadError");
  }
}

export async function savePhrases(items: Phrase[]) {
  if (!isPhraseList(items) || (state.status !== "ready" && state.status !== "saveError")) return false;
  publish("saving");
  try {
    const body = JSON.stringify(items);
    if (await hasPreferenceStorage()) {
      const response = await fetch("/api/phrases", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
    } else {
      localStorage.setItem(APP_PREF_KEYS.phrases, body);
    }
    publish("ready", items);
    return true;
  } catch {
    publish("saveError");
    return false;
  }
}

export async function addMessagePhrase(text: string) {
  await loadPhrases();
  if (!text.trim() || (state.status !== "ready" && state.status !== "saveError")) return "failed";
  if (state.items.some(item => item.text === text)) return "exists";
  const firstLine = Array.from(text.trim().split(/[\r\n]/, 1)[0].trim());
  const title = firstLine.slice(0, 32).join("") + (firstLine.length > 32 ? "…" : "");
  return await savePhrases([...state.items, { title, text }]) ? "added" : "failed";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadPhrases();
  return () => { listeners.delete(listener); };
}

export function usePhrases() {
  return useSyncExternalStore(subscribe, () => state, () => initial);
}
