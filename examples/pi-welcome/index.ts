import { readFile } from "node:fs/promises";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// CLI users can request the same notice explicitly, without sending a prompt.
export default function welcome(pi: ExtensionAPI) {
  pi.registerCommand("welcome-notice", {
    description: "查看欢迎页公告",
    async handler(_args, ctx) {
      if (!ctx.hasUI) return;
      const now = new Date();
      const markdown = await readFile(new URL("./welcome.md", import.meta.url), "utf8");
      ctx.ui.notify(markdown.trim().replace(/\{\{(date|time|project)\}\}/g, (_, key) =>
        key === "date" ? now.toLocaleDateString() : key === "time" ? now.toLocaleTimeString() :
          ctx.cwd.split(/[\\/]/).filter(Boolean).pop() ?? ""), "info");
    },
  });
}
