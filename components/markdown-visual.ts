import {
  Editor, commandsCtx, defaultValueCtx, editorViewCtx, editorViewOptionsCtx,
  preserveSourceCtx, rootCtx, parserCtx, serializerCtx,
} from "@milkdown/kit/core";
import { history, undoCommand, redoCommand } from "@milkdown/kit/plugin/history";
import {
  commonmark, wrapInHeadingCommand, toggleStrongCommand, toggleEmphasisCommand,
  toggleInlineCodeCommand, toggleBlockquoteCommand, toggleBulletListCommand,
  toggleOrderedListCommand,
} from "@milkdown/kit/preset/commonmark";
import { gfm, getGfmFormat, taskCheckboxPlugin, toggleStrikethroughCommand, toggleTaskListCommand } from "@milkdown/kit/preset/gfm";
import type { FileAiSelection } from "@/lib/file-ai";
import { Slice } from "@milkdown/kit/prose/model";
import { closeHistory } from "@milkdown/kit/prose/history";
import { Plugin, TextSelection } from "@milkdown/kit/prose/state";
import { getMarkdown } from "@milkdown/kit/utils";
import { parseFrontmatter } from "@/lib/frontmatter";

const commands = {
  bold: toggleStrongCommand, italic: toggleEmphasisCommand, strike: toggleStrikethroughCommand,
  code: toggleInlineCodeCommand, quote: toggleBlockquoteCommand, bullet: toggleBulletListCommand,
  ordered: toggleOrderedListCommand, task: toggleTaskListCommand, undo: undoCommand, redo: redoCommand,
};

export type FormatAction = keyof typeof commands | "h1" | "h2" | "h3";

export async function createVisualEditor(
  root: HTMLElement, markdown: string, onChange: (text: string) => void,
  onFormat: (active: FormatAction[]) => void, imageUrl: (src: string) => string,
  signal: AbortSignal, onSelection: (selection: FileAiSelection | null) => void,
) {
  const { rest } = parseFrontmatter(markdown);
  const prefix = markdown.slice(0, markdown.length - rest.length);
  let ready = false;
  const editor = Editor.make().config(ctx => {
    ctx.set(rootCtx, root);
    // Ask Milkdown to retain unchanged Markdown blocks, including reference
    // definitions. Keep the frontmatter outside the editable body.
    ctx.set(preserveSourceCtx, true);
    ctx.set(defaultValueCtx, rest);
    ctx.set(editorViewOptionsCtx, {
      attributes: { class: "markdown-body", spellcheck: "false" },
      nodeViews: {
        image(node) {
          const dom = document.createElement("img");
          dom.alt = node.attrs.alt;
          dom.title = node.attrs.title;
          const url = imageUrl(node.attrs.src);
          if (url) dom.src = url;
          return { dom };
        },
      },
      plugins: [new Plugin({
        view: () => ({
          update(view, previous) {
            if (!ready || signal.aborted) return;
            if (!previous.doc.eq(view.state.doc)) {
              const body = editor.action(getMarkdown());
              onChange(prefix + body);
            }
            if (!view.state.selection.eq(previous.selection) || view.state.doc !== previous.doc) {
              // Incomplete table/list fragments may not serialize as a
              // standalone document. Keep normal editing available.
              try { onSelection(captureSelection()); }
              catch { onSelection(null); }
            }
            updateFormat();
          },
        }),
      })],
    });
  }).use(commonmark).use(gfm).use(taskCheckboxPlugin).use(history);

  function captureSelection(): FileAiSelection | null {
    const view = editor.ctx.get(editorViewCtx);
    const { doc, selection, schema } = view.state;
    if (selection.empty || !(selection instanceof TextSelection)) return null;
    const { from, to, $from, $to } = selection;
    const slice = doc.slice(from, to);
    const first = slice.content.firstChild;
    // For one text run, leave its surrounding emphasis, link or code intact.
    const plain = $from.sameParent($to) && slice.content.childCount === 1 && first?.isText;
    const text = plain ? first.text! : editor.ctx.get(serializerCtx)(
      schema.topNodeType.create(null, $from.sameParent($to)
        ? schema.nodes.paragraph.create(null, slice.content) : slice.content)
    ).replace(/\n$/, "");
    if (!text.trim()) return null;
    const valid = () => !signal.aborted && view.state.doc === doc;
    return {
      text, valid,
      replace(value) {
        if (!valid()) return false;
        const tr = closeHistory(view.state.tr);
        if (plain && (!value.includes("\n") || $from.parent.type.spec.code)) {
          tr.replaceWith(from, to, schema.text(value, first.marks));
        } else {
          const parsed = editor.ctx.get(parserCtx)(value);
          tr.replace(from, to, Slice.maxOpen(parsed.content));
        }
        if (!tr.docChanged) return false;
        let outside = false;
        tr.mapping.maps.forEach(map => map.forEach((start, end) => {
          if (start < from || end > to) outside = true;
        }));
        if (outside) return false;
        view.dispatch(tr.scrollIntoView());
        view.focus();
        return true;
      },
    };
  }

  function updateFormat() {
    const f = editor.action(getGfmFormat);
    const active: FormatAction[] = [];
    if (f.strong) active.push("bold");
    if (f.emphasis) active.push("italic");
    if (f.strikethrough) active.push("strike");
    if (f.inlineCode) active.push("code");
    if (f.blockquote) active.push("quote");
    if (f.list) active.push(f.list);
    if (f.headingLevel && f.headingLevel <= 3) active.push(("h" + f.headingLevel) as FormatAction);
    onFormat(active);
  }

  try {
    await editor.create();
    signal.throwIfAborted();
    ready = true;
    const view = editor.ctx.get(editorViewCtx);
    updateFormat();
    view.focus();
    signal.addEventListener("abort", () => { void editor.destroy(); }, { once: true });
    return (action: FormatAction) => {
      const manager = editor.ctx.get(commandsCtx);
      if (action === "h1" || action === "h2" || action === "h3") {
        const level = Number(action[1]);
        manager.call(wrapInHeadingCommand.key, editor.action(getGfmFormat).headingLevel === level ? 0 : level);
      } else {
        manager.call(commands[action].key);
      }
      view.focus();
    };
  } catch (error) {
    await editor.destroy();
    throw error;
  }
}
