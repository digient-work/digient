"use client";

import { useMemo } from "react";
import { AnsiUp } from "ansi_up";
import { wrapTerminalCells } from "@/lib/ansi";

/**
 * Renders ANSI SGR escape sequences (as emitted by pi extension widgets such
 * as pi-lens / nano-context / rpiv-todo) as colored/styled HTML.
 *
 * Uses the battle-tested `ansi_up` library, which supports the full SGR
 * set (16/256/24-bit colors, bold/italic/underline/strikethrough, links,
 * reset codes) so any extension's widget output renders faithfully.
 * `ansi_up` escapes HTML entities by default, so widget text cannot inject
 * markup.
 *
 * Palette colors 0-15 become `ansi-*` classes (app/globals.css), so they follow
 * the app's light or dark scheme. Links open in a new tab. `cells` keeps wide
 * characters and symbols on pi's terminal columns, for text laid out in them.
 */

export function AnsiText({ text, cells = false }: { text: string; cells?: boolean }) {
  const html = useMemo(() => {
    const ansiUp = new AnsiUp();
    ansiUp.use_classes = true;
    const drawn = ansiUp.ansi_to_html(text)
      .replaceAll('<a href="', '<a target="_blank" rel="noopener noreferrer" href="');
    return cells ? wrapTerminalCells(drawn) : drawn;
  }, [text, cells]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
