import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const key = "pi-review-marks/v1";

// Replay the current branch only. No message bodies are duplicated in the log.
function readState(ctx: ExtensionContext) {
  const marks = new Set<string>();
  const messages = new Map<string, string>();
  let visible = true;
  for (const entry of ctx.sessionManager.getBranch()) {
    if (entry.type === "message") {
      const { role } = entry.message;
      if (role !== "user" && role !== "assistant") continue;
      const { content } = entry.message;
      const text = typeof content === "string" ? content :
        content.map(part => part.type === "text" ? part.text : "").join(" ");
      const preview = text.replace(/[\x00-\x1f\x7f-\x9f\s]+/g, " ").trim().slice(0, 64);
      if (preview) messages.set(entry.id, role + " · " + preview);
    }
    if (entry.type !== "custom" || entry.customType !== key) continue;
    const data = entry.data;
    if (!data || typeof data !== "object") continue;
    if ("visible" in data && typeof data.visible === "boolean") visible = data.visible;
    if ("id" in data && typeof data.id === "string" && messages.has(data.id) &&
        "marked" in data && typeof data.marked === "boolean") {
      if (data.marked) marks.add(data.id);
      else marks.delete(data.id);
    }
  }
  return { marks, messages, visible };
}

export default function reviewMarks(pi: ExtensionAPI) {
  function refresh(ctx: ExtensionContext) {
    if (!ctx.hasUI) return;
    const { visible, marks } = readState(ctx);
    ctx.ui.setStatus(key, visible ? "★ " + marks.size + " · /review-marks" : undefined);
  }
  pi.on("session_start", (_event, ctx) => refresh(ctx));
  pi.on("session_tree", (_event, ctx) => refresh(ctx));
  pi.on("session_shutdown", (_event, ctx) => {
    if (ctx.hasUI) ctx.ui.setStatus(key, undefined);
  });

  pi.registerCommand("review-marks", {
    description: "选择当前分支的消息切换书签，或传入消息条目 ID",
    async handler(args, ctx) {
      if (!ctx.hasUI) return;
      const { marks, messages } = readState(ctx);
      let id = args.trim();
      if (!id) {
        if (!messages.size) return ctx.ui.notify("当前分支没有文本消息", "info");
        const choices = new Map([...messages].reverse().map(([entryId, text]) =>
          [(marks.has(entryId) ? "★ " : "☆ ") + entryId + " · " + text, entryId]));
        const choice = await ctx.ui.select("切换消息书签", [...choices.keys()]);
        if (!choice || !choices.has(choice)) return;
        id = choices.get(choice)!;
      }
      const current = readState(ctx);
      if (!current.messages.has(id)) return ctx.ui.notify("当前分支找不到该文本消息", "warning");
      const marked = !current.marks.has(id);
      pi.appendEntry(key, { id, marked });
      refresh(ctx);
      ctx.ui.notify(marked ? "已添加书签" : "已移除书签", "info");
    },
  });

  pi.registerCommand("review-settings", {
    description: "配置当前分支的书签状态栏",
    async handler(_args, ctx) {
      if (!ctx.hasUI) return;
      const choice = await ctx.ui.select("书签状态栏", ["显示", "隐藏"]);
      if (choice !== "显示" && choice !== "隐藏") return;
      pi.appendEntry(key, { visible: choice === "显示" });
      refresh(ctx);
    },
  });

  pi.registerCommand("review-readme", {
    description: "在对话中插入项目 README.md 链接",
    async handler(_args, ctx) {
      if (!ctx.hasUI) return;
      if (!await ctx.ui.confirm("插入 README.md 链接？", "链接将写入会话并进入模型上下文。请在包含 README.md 的项目中使用。")) return;
      pi.sendMessage({
        customType: "review-readme",
        display: true,
        content: "[README.md](./README.md)",
      }, { triggerTurn: false });
    },
  });
}
