/**
 * The set of `@earendil-works/*` packages this app bundles, derived from
 * package.json so it cannot drift when a pi package is added or removed.
 *
 * CLI:
 *   npm run sdk:upgrade -- 1.10.0
 *   node scripts/pi-packages.mjs --install-spec 0.82.1  # npm install arguments
 *   node scripts/pi-packages.mjs --names                # bare package names
 */

import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const SCOPE = "@earendil-works/";

/** Fully scoped package names, e.g. `@earendil-works/pi-ai`. */
export async function piPackageNames() {
  const pkg = JSON.parse(await readFile(join(rootDir, "package.json"), "utf8"));
  const names = Object.keys(pkg.dependencies ?? {})
    .filter((name) => name.startsWith(SCOPE))
    .sort();

  if (names.length === 0) {
    throw new Error("No @earendil-works/* dependencies found in package.json.");
  }
  return names;
}

/** Unscoped names, matching the directory layout under node_modules/@earendil-works. */
export async function piPackageDirNames() {
  return (await piPackageNames()).map((name) => name.slice(SCOPE.length));
}

async function main() {
  const [flag, version] = process.argv.slice(2);

  if (flag === "--names") {
    console.log((await piPackageNames()).join("\n"));
    return;
  }

  if (flag === "--install-spec" || flag === "--upgrade") {
    if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
      console.error("Expected a specific Pi SDK version (X.Y.Z)");
      process.exitCode = 2;
      return;
    }
    const specs = (await piPackageNames()).map((name) => name + "@" + version);
    if (flag === "--install-spec") return console.log(specs.join(" "));
    const npm = process.env.npm_execpath;
    if (!npm) throw new Error("Use npm run sdk:upgrade -- X.Y.Z");
    const run = (...args) => execFileSync(process.execPath, args, { cwd: rootDir, stdio: "inherit" });
    run(npm, "install", "--save-exact", ...specs);
    run("--test", "lib/pi-packages.test.mjs");
    run("scripts/write-component-versions.mjs");
    return;
  }

  console.error("usage: node scripts/pi-packages.mjs --install-spec <version> | --names");
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
