import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { TEMPLATE_PATH, updateCask } from "./update-homebrew-cask.mjs";

const ARM = "a".repeat(64);
const NEXT_ARM = "b".repeat(64);

test("updateCask serves only the Apple Silicon DMG", async () => {
  const next = updateCask(await readFile(TEMPLATE_PATH, "utf8"), "9.8.7", ARM);
  assert.doesNotMatch(next, /intel|x64/i);
  assert.match(next, /^  version "9\.8\.7"$/m);
  assert.ok(next.includes(`  sha256 "${ARM}"\n`));
  assert.match(next, /releases\/download\/v#\{version\}\/Digient\.Desktop_#\{version\}_macOS_aarch64\.dmg"$/m);
  assert.match(next, /^  depends_on arch: :arm64$/m);
  assert.equal(next.match(/^  sha256 /gm).length, 1);
  assert.equal(next.match(/^  url /gm).length, 1);
});

test("updateCask is stable on a cask it already wrote", async () => {
  const once = updateCask(await readFile(TEMPLATE_PATH, "utf8"), "9.8.7", ARM);
  assert.equal(updateCask(once, "9.8.7", ARM), once);
  const bumped = updateCask(once, "9.8.8", NEXT_ARM);
  const before = once.split("\n");
  const changed = bumped.split("\n").filter((line, i) => line !== before[i]);
  assert.equal(changed.length, 2, "only the version and sha256 may change");
});

test("updateCask keeps the rest of the cask", async () => {
  const source = await readFile(TEMPLATE_PATH, "utf8");
  const next = updateCask(source, "9.8.7", ARM);
  const tail = (text) => text.slice(text.indexOf('  name "Digient Desktop"'));
  assert.equal(tail(next), tail(source).replaceAll("\r\n", "\n"));
});

test("the cask's fixed parts", async () => {
  const source = await readFile(TEMPLATE_PATH, "utf8");
  // `depends_on macos: ">= :big_sur"` is deprecated in Homebrew 5+, and any
  // versioned minimum at or below Big Sur is redundant under Homebrew's own
  // macOS 11 floor, so the bare form is the one Homebrew 7 asks for.
  assert.match(source, /^  depends_on :macos$/m);
  assert.doesNotMatch(
    source,
    /depends_on (?:macos|maximum_macos): "/,
    "depends_on macos: must not use the deprecated string comparison format",
  );
  assert.doesNotMatch(
    source,
    /depends_on macos: :(?:big_sur|catalina|mojave|high_sierra|sierra|el_capitan)/,
    "a minimum macOS at or below Homebrew's own floor is redundant",
  );
  assert.doesNotMatch(source, /auto_updates true/, "Keep the cask eligible for regular Homebrew upgrades");
  assert.doesNotMatch(source, /"~\/\.pi/, "zap must not delete ~/.pi, which the pi CLI shares");
});

test("updateCask rejects malformed input", async () => {
  const source = await readFile(TEMPLATE_PATH, "utf8");
  assert.throws(() => updateCask(source, "v1.2.3", ARM), /Invalid version/);
  assert.throws(() => updateCask(source, "1.2.3", "abc"), /Invalid arm64 sha256/);
  assert.throws(() => updateCask("cask \"x\" do\nend\n", "1.2.3", ARM), /no cask head/);
});
