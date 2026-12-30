#!/usr/bin/env node
// Points Casks/digient.rb at a published release.
//   node scripts/update-homebrew-cask.mjs <version> <arm64 sha256>
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const CASK_PATH = fileURLToPath(new URL("../Casks/digient.rb", import.meta.url));

export const TEMPLATE_PATH = CASK_PATH + ".in";

const SHA256 = /^[0-9a-f]{64}$/;

export function updateCask(source, version, armSha256) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Invalid version: ${version}`);
  if (!SHA256.test(armSha256)) throw new Error(`Invalid arm64 sha256: ${armSha256}`);
  source = source.replaceAll("\r\n", "\n");
  const head = /^(cask "digient" do\n)[\s\S]*?\n(  name "Digient Desktop"\n)/m;
  if (!head.test(source)) throw new Error("Casks/digient.rb has no cask head to update");
  return source
    .replace(head, (_, open, name) => [
      open,
      `  version "${version}"\n`,
      `  sha256 "${armSha256}"\n\n`,
      `  url "https://github.com/digient-work/digient/releases/download/v#{version}/Digient.Desktop_#{version}_macOS_aarch64.dmg"\n`,
      name,
    ].join(""));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [version, rawArm] = process.argv.slice(2);
  if (!version || !rawArm || process.argv.length !== 4) {
    console.error("usage: update-homebrew-cask.mjs <version> <arm64 sha256>");
    process.exit(2);
  }
  const arm = rawArm.replace(/^sha256:/, "");
  await writeFile(CASK_PATH, updateCask(await readFile(TEMPLATE_PATH, "utf8"), version, arm));
  console.log(`Casks/digient.rb -> ${version} (arm64 ${arm})`);
}
