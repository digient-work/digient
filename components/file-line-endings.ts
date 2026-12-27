import { invertedEffects } from "@codemirror/commands";
import { StateEffect, StateField, type EditorState } from "@codemirror/state";

// CodeMirror represents every line break as one position. Keep a parallel
// string with one character per break, using W for the two-byte CRLF pair.
export function fileLineEndings(text: string) {
  const original = (text.match(/\r\n|[\r\n]/g) ?? []).map(eol => eol === "\r\n" ? "W" : eol).join("");
  const restore = StateEffect.define<string>();
  const endings = StateField.define<string>({
    create: () => original,
    update(previous, transaction) {
      for (const effect of transaction.effects.slice().reverse()) {
        if (effect.is(restore)) return effect.value;
      }
      if (!transaction.docChanged) return previous;
      const doc = transaction.startState.doc;
      let result = "";
      let cursor = 0;
      transaction.changes.iterChanges((from, to, _fromB, _toB, inserted) => {
        const first = doc.lineAt(from).number - 1;
        const last = doc.lineAt(to).number - 1;
        const count = inserted.lines - 1;
        const nearby = previous[first] ?? previous[first - 1] ?? original[0] ?? "\n";
        result += previous.slice(cursor, first);
        result += previous.slice(first, Math.min(last, first + count)).padEnd(count, nearby);
        cursor = last;
      });
      return result + previous.slice(cursor);
    },
  });
  return {
    extension: [endings, invertedEffects.of(tr =>
      tr.docChanged && tr.startState.field(endings) !== tr.state.field(endings)
        ? [restore.of(tr.startState.field(endings))] : [])],
    serialize(state: EditorState) {
      const breaks = state.field(endings);
      if (!breaks.includes("W") && !breaks.includes("\r")) return state.doc.toString();
      let i = 0;
      return state.doc.toString().replace(/\n/g, () => {
        const kind = breaks[i++];
        return kind === "W" ? "\r\n" : kind;
      });
    },
  };
}
