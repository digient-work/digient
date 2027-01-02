import { realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { DefaultPackageManager, SettingsManager } from "@earendil-works/pi-coding-agent";
import { readRegularFileText } from "./regular-file";

import { randomInt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

// Only read a fixed package-local data file. No extension imports or custom SQL.
function randomPoem(root: string) {
  try {
    const path = realpathSync(resolve(root, ".cache/poems.sqlite"));
    const rel = relative(root, path);
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep) || !statSync(path).isFile()) return;
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      db.exec("PRAGMA trusted_schema=OFF");
      if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE name='poems' AND type='table' AND sql LIKE 'CREATE TABLE %'").get()) return;
      const n = db.prepare("SELECT max(rowid) AS n FROM poems").get()?.n;
      if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1 || n > 10000000) return;
      const row = db.prepare("SELECT markdown FROM poems WHERE rowid=? AND length(CAST(markdown AS BLOB)) <= 16384").get(randomInt(1, n + 1));
      if (typeof row?.markdown === "string") return row.markdown.trim();
    } finally {
      db.close();
    }
  } catch {
    // Missing or unavailable database: keep the static notice.
  }
}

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
        const markdown = (spec.randomPoem === true && randomPoem(root)) ||
          packageFile(root, file, 16 * 1024);
        if (markdown) blocks.push({ order: Number.isFinite(spec.order) ? spec.order : 0, markdown });
      } catch {
        // A missing, oversized or malformed package must not hide other notices.
      }
    }
  }
  return blocks.sort((a, b) => a.order - b.order).slice(0, 8).map(block => block.markdown);
}
