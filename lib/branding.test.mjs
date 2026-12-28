import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createJiti } from "jiti";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url);
const {
  APP_DISTRIBUTION_NAME,
  APP_VERSION,
  APP_VERSION_DISPLAY,
  PRODUCT_NAME,
  WEB_NAME,
} = await jiti.import("./branding.ts");

const userFacingFiles = [
  "app/layout.tsx",
  "components/AppShell.tsx",
  "components/ChatWindow.tsx",
  "components/SessionSidebar.tsx",
  "components/UpdateReminder.tsx",
];

test("locks the local user-facing product name", () => {
  assert.equal(PRODUCT_NAME, "Digient Works");
  assert.equal(WEB_NAME, "Digient Web");
  assert.equal(APP_DISTRIBUTION_NAME, "Digient Desktop");
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(APP_VERSION_DISPLAY, APP_VERSION);
  for (const relativePath of userFacingFiles) {
    const source = readFileSync(join(root, relativePath), "utf8");
    assert.doesNotMatch(source, /Pi Web|Pi Agent/, `${relativePath} must use PRODUCT_NAME`);
  }

  const desktopSource = readFileSync(join(root, "src-tauri/src/lib.rs"), "utf8");
  const windowSource = readFileSync(join(root, "src-tauri/src/shell/window.rs"), "utf8");
  assert.doesNotMatch(desktopSource, /\.title\("(?!Digient Desktop)/);
  assert.match(windowSource, /\.title\("Digient Desktop"\)/);
});

test("keeps build versions out of the interface", () => {
  const files = [
    "next.config.ts",
    "components/ChatWindow.tsx",
    "components/SessionSidebar.tsx",
  ];
  for (const relativePath of files) {
    const source = readFileSync(join(root, relativePath), "utf8");
    assert.doesNotMatch(source, /NEXT_PUBLIC_(?:APP|PI)_VERSION/, `${relativePath} exposes a version badge`);
  }
});

test("ships the original MIT notice with Digient Works distributions", () => {
  const read = (file) => readFileSync(join(root, file), "utf8").replaceAll("\r\n", "\n");
  const license = read("LICENSE").trim();
  assert.ok(license.includes("Copyright (c) 2026 agegr"));
  assert.ok(read("NOTICE.md").includes(license));
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.name, "digient");
  assert.deepEqual(pkg.bin, { digient: "bin/pi-web.js", dg: "bin/pi-web.js" });
  const desktop = JSON.parse(read("src-tauri/tauri.conf.json"));
  assert.equal(desktop.productName, APP_DISTRIBUTION_NAME);
  assert.equal(desktop.identifier, "work.digient.digient-works");
  assert.deepEqual(desktop.plugins.updater.endpoints, [
    "https://github.com/digient-work/digient/releases/latest/download/latest.json",
  ]);
  for (const file of ["LICENSE", "NOTICE.md"]) {
    assert.ok(pkg.files.includes(file));
    assert.ok(read("Dockerfile").includes("/app/" + file));
    for (const config of ["tauri", "tauri.windows", "tauri.linux"]) {
      const { bundle } = JSON.parse(read("src-tauri/" + config + ".conf.json"));
      assert.ok(bundle.resources.includes("../" + file), config);
    }
  }
});
