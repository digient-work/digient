// Text-based controls keep their original glyph when no themed icon matches.
const keys = {
  "▾": "pan-down", "▸": "pan-end", "＋": "list-add", "↑": "go-up", "↓": "go-down",
  "←": "go-previous", "↗": "insert-link", "×": "window-close", "✕": "window-close", "✓": "emblem-ok",
};

export function IconGlyph({ glyph }: { glyph: keyof typeof keys }) {
  return <span className="icon-glyph" data-ui-icon={keys[glyph]} aria-hidden="true"><span>{glyph}</span></span>;
}
