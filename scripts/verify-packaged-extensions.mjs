import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const resources = fileURLToPath(new URL("../src-tauri/resources/", import.meta.url));
const node = ["node/node.exe", "node/node", "Digient Web.app/Contents/MacOS/node"]
  .map(file => join(resources, file)).find(file => existsSync(file));
if (!node) throw new Error("Run npm run desktop:prepare first");

// Executed inside the packaged server with a blank profile and no inherited
// credentials. Only load factories, never start a session or a bridge.
async function verify() {
  const { readFileSync } = await import("node:fs");
  const { resolve, join } = await import("node:path");
  const { createRequire } = await import("node:module");
  const { DefaultResourceLoader, SettingsManager } = await import("@earendil-works/pi-coding-agent");
  const base = resolve("node_modules/digient-extensions");
  const manifest = JSON.parse(readFileSync(join(base, "manifest.json"), "utf8"));
  const paths = manifest.flatMap(pkg => pkg.entries.map(file => join(base, "node_modules", pkg.name, file)));
  const cwd = process.env.PI_CODING_AGENT_DIR;
  const loader = new DefaultResourceLoader({
    cwd, agentDir: cwd, settingsManager: SettingsManager.inMemory(), additionalExtensionPaths: paths,
    noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true,
  });
  await loader.reload();
  const { extensions, errors } = loader.getExtensions();
  if (errors.length) throw new Error(JSON.stringify(errors));
  for (const path of paths) {
    if (!extensions.some(item => item.path === path)) throw new Error("Not loaded: " + path);
  }
  const wechat = extensions.find(item => item.path.includes("@wechatbot"));
  if (wechat && wechat.commands.get("wechat")?.sourceInfo.path !== wechat.path) {
    throw new Error("WeChat command does not match its bundled entry");
  }
  if (manifest.some(pkg => pkg.name === "pi-knowledge")) {
    const require = createRequire(join(base, "node_modules/pi-knowledge/package.json"));
    const Database = require("better-sqlite3");
    new Database(":memory:").close();
    require("tree-sitter");
  }
  console.log("Verified packaged Pi extensions:", manifest.map(pkg => pkg.name).join(", "));
}

const scratch = mkdtempSync(join(tmpdir(), "digient-pi-"));
try {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT)$/i.test(key)));
  execFileSync(node, ["--input-type=module", "-e", "await (" + verify.toString() + ")();process.exit(0)"], {
    cwd: join(resources, "server"), stdio: "inherit", timeout: 120000,
    env: { ...env, HOME: scratch, USERPROFILE: scratch, PI_CODING_AGENT_DIR: scratch, PI_OFFLINE: "1" },
  });
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
