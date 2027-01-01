"use client";

import { useSyncExternalStore } from "react";
import { hasPreferenceStorage } from "@/lib/preference-storage";
import { defaultIcons, isIconLibrary, maxLibraryBytes, type IconLibrary } from "@/lib/icon-theme";

const url = "/api/appearance/icon-themes";
const initial = { library: defaultIcons, status: "initial" as "initial" | "loading" | "ready" | "saving" | "loadError" | "saveError" };
let state = initial;
const listeners = new Set<() => void>();

function publish(status: typeof state.status, library = state.library) {
  state = { status, library };
  listeners.forEach(listener => listener());
}

// Web themes can exceed the localStorage quota. The desktop uses its private
// preferences directory so icons survive server port changes.
async function browserStore(value?: IconLibrary): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("digient-icons", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("themes");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("themes", value ? "readwrite" : "readonly");
      const store = tx.objectStore("themes");
      const request = value ? store.put(value, "library") : store.get("library");
      tx.oncomplete = () => resolve(request.result ?? defaultIcons);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export async function loadIconThemes() {
  if (state.status !== "initial" && state.status !== "loadError") return;
  publish("loading");
  try {
    let library: unknown;
    if (await hasPreferenceStorage()) {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw Error();
      library = await res.json();
    } else library = await browserStore();
    if (!isIconLibrary(library)) throw Error();
    publish("ready", library);
  } catch {
    publish("loadError");
  }
}

export async function saveIconThemes(library: IconLibrary) {
  if (state.status !== "ready" && state.status !== "saveError") return false;
  const before = state.library;
  try {
    const body = JSON.stringify(library);
    if (!isIconLibrary(library) || new Blob([body]).size > maxLibraryBytes) throw Error();
    publish("saving", library);
    if (await hasPreferenceStorage()) {
      const res = await fetch(url, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw Error();
    } else await browserStore(library);
    publish("ready", library);
    return true;
  } catch {
    publish("saveError", before);
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadIconThemes();
  return () => { listeners.delete(listener); };
}

export function useIconThemes() {
  return useSyncExternalStore(subscribe, () => state, () => initial);
}
