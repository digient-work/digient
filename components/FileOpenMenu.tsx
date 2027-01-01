"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/hooks/useI18n";
import type { NativeMenuEntry } from "@/lib/desktop-menu-model";
import * as desktop from "@/lib/desktop-native";
import { getDesktopPlatform } from "@/lib/desktop-window";
import { getFileName } from "@/lib/file-paths";
import { appNotify } from "@/lib/notification-store";
import { MenuPanel } from "./DomContextMenuHost";

type Props = { filePath: string; downloadUrl: string; compact?: boolean };

export function FileOpenMenu({ filePath, downloadUrl, compact }: Props) {
  const { t } = useI18n();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState<desktop.FileOpenApp[] | null>(null);
  useEffect(() => { setAvailable(desktop.isTauriDesktop()); }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void desktop.listAppsForFileNative(filePath).catch(() => []).then(list => {
      if (active) setApps(list);
    });
    const dismiss = () => setOpen(false);
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) dismiss();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.stopPropagation();
      dismiss();
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("blur", dismiss);
    return () => {
      active = false;
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("blur", dismiss);
    };
  }, [open, filePath]);

  const place = useCallback(({ width, height }: { width: number; height: number }) => {
    const rect = trigger.current!.getBoundingClientRect();
    return {
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - height - 8)),
    };
  }, []);

  const entries = useMemo(() => {
    const item = (label: string, action: () => Promise<unknown>): NativeMenuEntry => ({
      label,
      onSelect: () => void action().catch((error: unknown) => {
        appNotify.error({ message: t("fileViewer.actionFailed", {
          error: error instanceof Error ? error.message : String(error),
        }) });
      }),
    });
    const items: NativeMenuEntry[] = [];
    if (!apps) items.push({ label: t("i18n.loading"), disabled: true });
    else if (!apps.some(app => app.isDefault)) {
      items.push(item(t("fileViewer.openDefaultApp"), () => desktop.openPathNative(filePath)));
    }
    for (const app of apps ?? []) {
      items.push(item(app.isDefault ? t("fileMenu.defaultApp", { name: app.name }) : app.name,
        () => desktop.openPathWithNative(filePath, app.path)));
    }
    items.push(
      { kind: "separator" },
      item(t("fileMenu.otherApp"), async () => {
        const app = getDesktopPlatform() === "macos" ? await desktop.selectApplicationNative() : "";
        if (app !== null) await desktop.openPathWithNative(filePath, app);
      }),
      item(t("fileMenu.folder"), () => desktop.revealItemInDirNative(filePath)),
      item(t("fileMenu.saveAs"), () => desktop.saveLocalFileAs(filePath, getFileName(filePath), downloadUrl)),
    );
    return items;
  }, [apps, filePath, downloadUrl, t]);

  if (!available) return null;
  const label = t("fileMenu.openWith");
  return <>
    <button type="button" className={compact ? "file-viewer-icon-button" : "file-viewer-mode-button"}
      ref={trigger} aria-haspopup="menu" aria-expanded={open} title={label} aria-label={label}
      onClick={() => { setApps(null); setOpen(!open); }}>
      {!compact && label}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" data-ui-icon="pan-down">
        <path d="m4 6 4 4 4-4" />
      </svg>
    </button>
    {open && createPortal(
      <MenuPanel entries={entries} place={place} panelRef={panel} label={label} autoFocus
        onItem={item => { setOpen(false); trigger.current?.focus(); item.onSelect?.(); }} />,
      document.body,
    )}
  </>;
}
