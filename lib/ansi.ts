import { eastAsianWidth } from "get-east-asian-width";

const ANSI_ESCAPE_RE = /\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~]|\][^\x07]*(?:\x07|\x1B\\))/g;
const ANSI_ESCAPE_AT_START_RE = /^\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~]|\][^\x07]*(?:\x07|\x1B\\))/;
const TUI_CURSOR_MARKER_RE = /\x1B_pi:c\x07/g;
/** The cell pi's TUI draws its own cursor in: FAKE_CURSOR_START, the character, FAKE_CURSOR_END. */
const TUI_FAKE_CURSOR_RE = /\x1B_pi:fc\x07(.*?)(?:\x1B_pi:\/fc\x07|$)/g;
const TUI_CURSOR_MARKERS_RE = /\x1B_pi:(?:c|\/?fc)\x07/g;

export function stripAnsi(text: string): string {
  // Called on whole streamed replies: text with no ESC skips both scans.
  if (!text.includes("\x1B")) return text;
  return text.replace(TUI_CURSOR_MARKERS_RE, "").replace(ANSI_ESCAPE_RE, "");
}

function visibleCharPositions(text: string): Array<{ start: number; end: number; char: string }> {
  const positions: Array<{ start: number; end: number; char: string }> = [];
  let i = 0;
  while (i < text.length) {
    if (text.charCodeAt(i) === 0x1b) {
      const match = text.slice(i).match(ANSI_ESCAPE_AT_START_RE);
      if (match) {
        i += match[0].length;
        continue;
      }
    }
    const codePoint = text.codePointAt(i);
    if (codePoint === undefined) break;
    const char = String.fromCodePoint(codePoint);
    positions.push({ start: i, end: i + char.length, char });
    i += char.length;
  }
  return positions;
}

function removeVisibleCharAt(text: string, index: number): string {
  const positions = visibleCharPositions(text);
  const pos = positions[index];
  if (!pos) return text;
  return text.slice(0, pos.start) + text.slice(pos.end);
}

function firstVisibleChar(text: string): string | undefined {
  return visibleCharPositions(text)[0]?.char;
}

function lastNonSpaceVisibleCharIndex(text: string): number {
  const positions = visibleCharPositions(text);
  for (let i = positions.length - 1; i >= 0; i--) {
    if (positions[i].char.trim() !== "") return i;
  }
  return -1;
}

function trimEndVisibleSpaces(text: string): string {
  let next = text;
  while (true) {
    const positions = visibleCharPositions(next);
    const last = positions[positions.length - 1];
    if (!last || last.char.trim() !== "") return next;
    next = next.slice(0, last.start) + next.slice(last.end);
  }
}

/**
 * Draws pi's fake cursor in what AnsiText can show, one character for one: ansi_up has no
 * inverse video, and a cursor on a space would be trimmed with the padding behind it.
 */
function drawFakeCursor(line: string): string {
  return line.replace(TUI_FAKE_CURSOR_RE, (_match, cell: string) => (
    stripAnsi(cell).trim() === "" ? "▏" : `\x1B[4m${cell}\x1B[24m`
  ));
}

export interface CustomPanelLine {
  text: string;
  /** Index of the line the component rendered. */
  row: number;
  /** Visible characters dropped from its start (the left border and its padding). */
  dropped: number;
}

/** The lines a custom panel shows, each with its place in what the component rendered. */
export function layoutCustomPanelLines(lines: string[]): CustomPanelLine[] {
  const horizontalFrameLine = /^[┌├└╭╰][─┬┴┼]+[┐┤┘╮╯]$/;
  const normalized: CustomPanelLine[] = [];

  for (const [row, rawLine] of lines.entries()) {
    const lineWithoutCursor = drawFakeCursor(rawLine.replace(TUI_CURSOR_MARKER_RE, ""));
    const plain = stripAnsi(lineWithoutCursor).trimEnd();
    if (horizontalFrameLine.test(plain)) continue;

    let line = lineWithoutCursor;
    let dropped = 0;
    const first = firstVisibleChar(line);
    if (first === "│" || first === "┃") {
      line = removeVisibleCharAt(line, 0);
      dropped = 1;
      if (firstVisibleChar(line) === " ") {
        line = removeVisibleCharAt(line, 0);
        dropped = 2;
      }
    }

    const rightBorderIndex = lastNonSpaceVisibleCharIndex(line);
    const rightBorder = rightBorderIndex >= 0 ? visibleCharPositions(line)[rightBorderIndex]?.char : undefined;
    if (rightBorder === "│" || rightBorder === "┃") {
      line = removeVisibleCharAt(line, rightBorderIndex);
    }

    normalized.push({ text: trimEndVisibleSpaces(line), row, dropped });
  }

  while (normalized.length > 0 && stripAnsi(normalized[0].text).trim() === "") normalized.shift();
  while (normalized.length > 0 && stripAnsi(normalized[normalized.length - 1].text).trim() === "") normalized.pop();
  return normalized.length ? normalized : lines.map((text, row) => ({ text, row, dropped: 0 }));
}

// A wide character takes two terminal columns, but a page's monospace font
// draws it at its own width: a CJK fallback face gives 1em where two columns
// are 1.2em, so every CJK line of a boxed panel ends short of its border.
// Firefox ships Intl.Segmenter from 125 and the build targets 111 (package.json
// browserslist): there, code points stand in for graphemes, so a ZWJ emoji or a
// combining mark counts and boxes apart, and nothing throws at load.
let graphemeSegmenter: Intl.Segmenter | null | undefined;
function graphemes(text: string): Iterable<string> {
  if (graphemeSegmenter === undefined) {
    graphemeSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  }
  if (!graphemeSegmenter) return Array.from(text);
  return Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment);
}
const NON_ASCII_RE = /[^\x00-\x7E]/;
const LEADING_NON_PRINTING_RE = /^[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{M}]+/u;
const SYMBOL_RE = /^\p{S}/u;

/** Terminal columns of one grapheme, as pi-tui's `visibleWidth()` counts them for it. */
export function graphemeCells(grapheme: string): number {
  if (grapheme.length === 1) {
    const code = grapheme.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) return 1;
  }
  const base = grapheme.replace(LEADING_NON_PRINTING_RE, "");
  const cp = base.codePointAt(0);
  if (cp === undefined) return 0;
  // Emoji presentation, ZWJ sequences and regional indicators take two cells in pi-tui.
  if (base.includes("\uFE0F") || base.includes("\u200D") || (cp >= 0x1f1e6 && cp <= 0x1f1ff)) return 2;
  return eastAsianWidth(cp);
}

/**
 * The cells a grapheme must be boxed in to keep its terminal columns, or 0 to
 * leave it as text. Wide characters, and symbols a fallback face may draw at
 * its own width (☑, ✓). Letters stay text: the monospace font draws them at
 * one column, and a box would cut a word apart (right-to-left order, joining,
 * line breaks). Box drawing and arrows come from the "Terminal Drawing" faces
 * (app/globals.css), already sized to the column.
 */
function boxedCells(grapheme: string): number {
  const cells = graphemeCells(grapheme);
  if (cells === 2) return 2;
  if (cells !== 1 || !SYMBOL_RE.test(grapheme)) return 0;
  const cp = grapheme.codePointAt(0)!;
  return (cp >= 0x2190 && cp <= 0x21ff) || (cp >= 0x2500 && cp <= 0x259f) ? 0 : 1;
}

/**
 * Puts the characters of `ansi_up`'s HTML that a font may draw off the column
 * grid in a box of their terminal width (`.ansi-cell-1` / `.ansi-cell-2`), so
 * text laid out in pi's terminal columns keeps them. Tags and their attributes
 * are left alone; entities are ASCII and never wrapped.
 */
export function wrapTerminalCells(html: string): string {
  if (!NON_ASCII_RE.test(html)) return html;
  return html.split(/(<[^>]*>)/).map((part, index) => {
    if (index % 2 === 1 || !NON_ASCII_RE.test(part)) return part;
    let out = "";
    for (const segment of graphemes(part)) {
      const cells = NON_ASCII_RE.test(segment) ? boxedCells(segment) : 0;
      out += cells ? `<span class="ansi-cell-${cells}">${segment}</span>` : segment;
    }
    return out;
  }).join("");
}
