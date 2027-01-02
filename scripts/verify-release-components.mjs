import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  compareVersions,
  createComponentManifest,
  componentRepositories,
  fetchLatestRelease,
  readLocalComponentVersions,
  rootDir,
} from "./release-components.mjs";

const local = await readLocalComponentVersions();
const problems = [];
const notesPath = `docs/releases/v${local["digient-desktop"]}.md`;
const notes = await readFile(join(rootDir, notesPath), "utf8").catch(error => {
  if (error.code === "ENOENT") return "";
  throw error;
});
if (!/^## 变更说明\s+[-*] +\S/m.test(notes)) {
  problems.push(`Add release notes under "## 变更说明" in ${notesPath}`);
}
if (!process.argv.includes("--offline")) {
  const latest = await fetchLatestRelease(componentRepositories["digient-desktop"], { allowMissing: true });
  if (latest && compareVersions(local["digient-desktop"], latest.version) <= 0) {
    problems.push("Desktop must be newer than the latest release " + latest.version);
  }
}

const expectedManifest = createComponentManifest(local);
const actualManifest = JSON.parse(await readFile(
  join(rootDir, "src-tauri", "resources", "component-versions.json"),
  "utf8",
));
if (JSON.stringify(actualManifest) !== JSON.stringify(expectedManifest)) {
  problems.push("component-versions.json does not match the bundled package versions");
}

if (problems.length > 0) {
  throw new Error(`Release verification failed:\n- ${problems.join("\n- ")}`);
}
console.log("Verified bundled components", local);
