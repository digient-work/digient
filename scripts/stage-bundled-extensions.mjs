import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const config = fileURLToPath(new URL("../config/bundled-extensions/", import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

export function checkSource(source) {
  if (/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(source)) return;
  if (/^(?:github:|git\+https:\/\/github\.com\/)[\w.-]+\/[\w.-]+#[a-f\d]{40}$/i.test(source)) return;
  if (/^file:\.{1,2}\//.test(source)) return;
  throw new Error("Expected an exact npm version, GitHub commit or relative file: package");
}

export async function stageBundledExtensions(server, { directory = config, install = true } = {}) {
  const { dependencies, enabledByDefault } = await readJson(join(directory, "package.json"));
  for (const source of Object.values(dependencies)) checkSource(source);
  if (install) {
    // Use the same Node ABI as the packaged server. Only build the native addons
    // we need, without executing arbitrary extension install hooks.
    const npm = (args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args,
      "--legacy-peer-deps", "--install-links", "--no-audit", "--no-fund"], { cwd: directory, stdio: "inherit" });
    npm(["ci", "--ignore-scripts", "--omit=dev"]);
    const lock = await readJson(join(directory, "package-lock.json"));
    const native = Object.keys(lock.packages).filter(k => /^node_modules\/(better-sqlite3|tree-sitter(?:-[a-z]+)?)$/.test(k));
    if (native.length) npm(["rebuild", ...native.map(k => k.slice("node_modules/".length))]);
  }

  // Keep the tree inside node_modules so NSIS removes stale files on upgrade.
  const base = join(server, "node_modules", "digient-extensions");
  const modules = join(directory, "node_modules");
  const target = join(base, "node_modules");
  const manifest = [];
  for (const name of Object.keys(dependencies)) {
    const root = await realpath(join(modules, name));
    const pkg = await readJson(join(root, "package.json"));
    if (pkg.name !== name || !Array.isArray(pkg.pi?.extensions) || !pkg.pi.extensions.length) {
      throw new Error("Missing Pi extension entry points for " + name);
    }
    const entries = [];
    for (const entry of pkg.pi.extensions) {
      const file = await realpath(resolve(root, entry));
      const rel = relative(root, file).split(sep).join("/");
      if (isAbsolute(rel) || rel.startsWith("../") || !(await stat(file)).isFile() || !/\.[cm]?[jt]s$/.test(rel)) {
        throw new Error("Invalid extension entry for " + name);
      }
      // Feishu's bootstrap imports ../../../src. Preserve depth, never ship .pi.
      const staged = rel.replace(/^\.pi\//, "pi-entry/");
      if (staged !== rel) {
        const out = join(target, name, staged);
        await mkdir(dirname(out), { recursive: true });
        await cp(file, out);
      }
      entries.push(staged);
    }
    manifest.push({ name, version: pkg.version, entries, enabled: enabledByDefault?.includes(name) ?? false });
  }
  await cp(modules, target, {
    recursive: true,
    filter(path) {
      const rel = relative(modules, path).split(sep).join("/");
      if (/(^|\/)(\.bin|\.pi|\.git|\.env(?:\..*)?|\.npmrc|__image_snapshots__)(\/|$)/.test(rel)) return false;
      // Omit development artifacts that push NSIS source paths past MAX_PATH.
      // Keep the actual JS/TS entry points and build/Release/*.node bindings.
      if (/\.d\.[cm]?ts(?:\.map)?$/.test(rel) || rel === "billion-context/paper") return false;
      if (/\/(?:build|node-addon-api)\/(?:Release|Debug)\/obj$/.test(rel)) return false;
      const onnx = rel.match(/^onnxruntime-node\/bin\/napi-v3\/([^/]+)(?:\/([^/]+))?/);
      if (onnx && (onnx[1] !== process.platform || (onnx[2] && onnx[2] !== process.arch))) return false;
      return true;
    },
  });
  await writeFile(join(base, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}
