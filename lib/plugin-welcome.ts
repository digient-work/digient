import { realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { DefaultPackageManager, SettingsManager } from "@earendil-works/pi-coding-agent";
import { readRegularFileText } from "./regular-file";

function packageFile(root: string, file: string, limit: number) {
  const path = realpathSync(resolve(root, file));
  const rel = relative(root, path);
  if (!rel || isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep)) return;
  return readRegularFileText(path, limit)?.replace(/^\uFEFF/, "").trim();
}

// Read data only. Never import a package or start an AgentSession for a greeting.
export function welcomeMarkdown(cwd: string, agentDir: string, projectTrusted: boolean) {
  const settingsManager = SettingsManager.create(cwd, agentDir, { projectTrusted });
  const manager = new DefaultPackageManager({ cwd, agentDir, settingsManager });
  const blocks: { order: number; markdown: string }[] = [];
  const seen = new Set<string>();
  const scopes = ["user", "project"] as const;
  for (const scope of scopes) {
    if (scope === "project" && !projectTrusted) continue;
    const settings = scope === "user" ? settingsManager.getGlobalSettings() : settingsManager.getProjectSettings();
    for (const entry of settings.packages ?? []) {
      try {
        // Settings > Plugins disables a package by emptying all resource lists.
        if (typeof entry !== "string" && entry.extensions?.length === 0) continue;
        const path = manager.getInstalledPath(typeof entry === "string" ? entry : entry.source, scope);
        if (!path) continue;
        const root = realpathSync(path);
        if (seen.has(root)) continue;
        seen.add(root);
        const manifest = packageFile(root, "package.json", 256 * 1024);
        if (!manifest) continue;
        const spec = JSON.parse(manifest)?.piDesktop?.welcome;
        const file = spec?.markdown;
        if (typeof file !== "string" || !/\.md$/i.test(file) ||
            /[:\\\0]/.test(file) || isAbsolute(file) || file.split("/").includes("..")) continue;
        const markdown = packageFile(root, file, 16 * 1024);
        if (markdown) blocks.push({ order: Number.isFinite(spec.order) ? spec.order : 0, markdown });
      } catch {
        // A missing, oversized or malformed package must not hide other notices.
      }
    }
  }
  return blocks.sort((a, b) => a.order - b.order).slice(0, 8).map(block => block.markdown);
}
