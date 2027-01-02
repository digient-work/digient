import assert from "node:assert/strict";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { seedTenantExtensions } from "../bin/tenant-extensions.mjs";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const write = (file, data) => writeFileSync(file, JSON.stringify(data));

test("tenant defaults are installed once and respect personal package settings", t => {
  const root = mkdtempSync(join(tmpdir(), "pi-extensions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const manifest = read(new URL("../deploy/tenants/extensions/package.json", import.meta.url));
  write(join(root, "package.json"), manifest);
  const names = Object.keys(manifest.dependencies);
  const lock = read(new URL("../deploy/tenants/extensions/package-lock.json", import.meta.url));
  assert.equal(names.length, 6);
  assert.equal(manifest.dependencies["pi-chinese-poetry"], "0.2.0");
  mkdirSync(join(root, "node_modules", "opencc-js"), { recursive: true });
  write(join(root, "node_modules", "opencc-js", "package.json"), { name: "opencc-js" });
  assert.deepEqual(lock.packages[""].dependencies, manifest.dependencies);
  assert.doesNotMatch(JSON.stringify(lock), /pi-cursor-sdk|@cursor\/sdk/);
  assert.equal(manifest.dependencies["wait-input"], "1.0.0");
  for (const name of names) {
    const path = join(root, "node_modules", name);
    mkdirSync(path, { recursive: true });
    write(join(path, "package.json"), { name });
  }
  const agent = join(root, "agent");
  const settings = join(agent, "settings.json");
  seedTenantExtensions(agent, root);
  assert.deepEqual(read(settings).packages, names.map(name => "npm:" + name));
  for (const name of names) {
    assert.equal(read(join(agent, "npm", "node_modules", name, "package.json")).name, name);
  }
  write(settings, { packages: [] });
  seedTenantExtensions(agent, root);
  assert.deepEqual(read(settings).packages, []);

  // Existing users get only the newly introduced package on upgrade.
  const marker = join(agent, ".pi-default-extensions.json");
  const installed = read(marker);
  delete installed["wait-input"];
  write(marker, installed);
  seedTenantExtensions(agent, root);
  seedTenantExtensions(agent, root);
  assert.deepEqual(read(settings).packages, ["npm:wait-input"]);

  const other = join(root, "other");
  mkdirSync(other);
  const saved = { source: "npm:@wechatbot/pi-agent@0.2.0", extensions: [] };
  write(join(other, "settings.json"), { theme: "light", packages: [saved, "npm:personal"] });
  seedTenantExtensions(other, root);
  assert.deepEqual(read(join(other, "settings.json")), {
    theme: "light", packages: [saved, "npm:personal", ...names.slice(1).map(name => "npm:" + name)],
  });
  const poetry = dir => join(dir, "npm", "node_modules", "pi-chinese-poetry");
  assert.equal(read(join(poetry(agent), "node_modules/opencc-js/package.json")).name, "opencc-js");
  mkdirSync(join(poetry(agent), ".cache"));
  write(join(poetry(agent), ".cache/status.json"), { count: 12 });
  seedTenantExtensions(agent, root);
  assert.equal(read(join(poetry(agent), ".cache/status.json")).count, 12);
  for (const dir of [poetry(other), join(root, "node_modules/pi-chinese-poetry")]) {
    assert.equal(lstatSync(join(dir, ".cache"), { throwIfNoEntry: false }), undefined);
  }

  for (const personal of [false, true]) {
    const dir = join(root, "upgrade-" + personal);
    mkdirSync(dir);
    const prior = { ...manifest.dependencies };
    delete prior["pi-chinese-poetry"];
    write(join(dir, ".pi-default-extensions.json"), prior);
    const disabled = { source: "npm:pi-chinese-poetry@0.1.0", extensions: [] };
    write(join(dir, "settings.json"), { packages: personal ? [disabled] : [] });
    seedTenantExtensions(dir, root);
    seedTenantExtensions(dir, root);
    assert.deepEqual(read(join(dir, "settings.json")).packages, personal ? [disabled] : ["npm:pi-chinese-poetry"]);
    assert.equal(Boolean(lstatSync(poetry(dir), { throwIfNoEntry: false })), !personal);
  }
});

test("upgrade retires only image-managed Cursor links and keeps personal packages", t => {
  const root = mkdtempSync(join(tmpdir(), "tenant-upgrade-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const name = "pi-cursor-sdk";
  const target = join(root, "node_modules", name);
  mkdirSync(target, { recursive: true });
  write(join(target, "package.json"), { name });
  write(join(root, "package.json"), { dependencies: { [name]: "0.5.71" } });
  const agent = join(root, "managed");
  const personal = join(root, "personal");
  const disabled = { source: "npm:" + name, extensions: [] };
  mkdirSync(join(personal, "npm"), { recursive: true });
  write(join(personal, "settings.json"), { packages: [disabled] });
  write(join(personal, "npm", "package.json"), { dependencies: { [name]: "0.5.71" } });
  seedTenantExtensions(agent, root);
  seedTenantExtensions(personal, root);
  write(join(agent, "settings.json"), { theme: "dark", packages: [disabled, "npm:personal"] });
  rmSync(target, { recursive: true });
  write(join(root, "package.json"), { dependencies: {} });
  for (const dir of [agent, personal]) {
    seedTenantExtensions(dir, root);
    seedTenantExtensions(dir, root);
    assert.deepEqual(read(join(dir, ".pi-default-extensions.json")), {});
  }
  assert.equal(lstatSync(join(agent, "npm", "node_modules", name), { throwIfNoEntry: false }), undefined);
  assert.deepEqual(read(join(agent, "settings.json")), { theme: "dark", packages: ["npm:personal"] });
  assert.deepEqual(read(join(agent, "npm", "package.json")).dependencies, {});
  assert.deepEqual(read(join(personal, "settings.json")).packages, [disabled]);
  assert.equal(read(join(personal, "npm", "package.json")).dependencies[name], "0.5.71");
});
