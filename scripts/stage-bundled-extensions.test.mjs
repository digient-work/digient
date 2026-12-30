import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createJiti } from "jiti";
import { checkSource, stageBundledExtensions } from "./stage-bundled-extensions.mjs";
import { scanPayload } from "./packaged-payload.mjs";

const { bundledExtensionPaths, toggleBundledExtension, listBundledExtensions, globalExtension } =
  await createJiti(import.meta.url).import("../lib/bundled-extensions.ts");

test("accept pinned npm, GitHub and local packages, reject floating versions", () => {
  for (const source of ["1.2.3", "github:org/repo#" + "a".repeat(40), "file:../../extensions/local"]) checkSource(source);
  for (const source of ["latest", "^1.2.3", "github:org/repo#main", "https://example.org/foo"]) {
    assert.throws(() => checkSource(source));
  }
});

test("desktop ships the six selected Pi packages without Cursor SDK dependencies", async () => {
  const dir = new URL("../config/bundled-extensions/", import.meta.url);
  const config = JSON.parse(await readFile(new URL("package.json", dir)));
  const lock = JSON.parse(await readFile(new URL("package-lock.json", dir)));
  assert.doesNotMatch(JSON.stringify(lock), /pi-cursor-sdk|@cursor\/sdk/);
  for (const name of ["wait-input", "pi-notify", "@kismet2496/pi-feishu-bridge", "billion-context", "pi-knowledge", "@wechatbot/pi-agent"]) {
    assert.ok(config.dependencies[name]);
    assert.equal(lock.packages["node_modules/" + name].version, config.dependencies[name]);
    assert.ok(lock.packages["node_modules/" + name].integrity);
  }
});

test("stage only declared hidden entry, scope loading and persist validated overrides", async t => {
  const dir = await mkdtemp(join(tmpdir(), "bundled-pi-"));
  const old = process.cwd();
  const env = { ...process.env };
  t.after(async () => {
    process.chdir(old);
    for (const key of ["PI_DESKTOP_API_TOKEN", "PI_WEB_PARENT_PID", "PI_CODING_AGENT_DIR"]) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    await rm(dir, { recursive: true, force: true });
  });
  const name = "@kismet2496/pi-feishu-bridge";
  process.env.PI_CODING_AGENT_DIR = dir;
  const pkg = join(dir, "node_modules", name);
  const server = join(dir, "server");
  await mkdir(join(pkg, ".pi"), { recursive: true });
  await writeFile(join(dir, "package.json"), JSON.stringify({ dependencies: { [name]: "file:./plugin" } }));
  await writeFile(join(pkg, "package.json"), JSON.stringify({ name, version: "1.0.0", pi: { extensions: ["./.pi/index.ts"] } }));
  await writeFile(join(pkg, ".pi", "index.ts"), "export default function() {}");
  await writeFile(join(pkg, ".pi", "mcp.json"), "Bearer ak_fake");
  await stageBundledExtensions(server, { directory: dir, install: false });
  assert.deepEqual((await scanPayload(server)).findings, []);
  process.chdir(server);
  const settings = { getPackages: () => [] };
  delete process.env.PI_DESKTOP_API_TOKEN;
  assert.deepEqual(listBundledExtensions(dir, settings), []);
  process.env.PI_DESKTOP_API_TOKEN = "test";
  process.env.PI_WEB_PARENT_PID = "1";
  assert.equal(listBundledExtensions(dir, settings)[0].enabled, false);
  assert.deepEqual((await globalExtension(name)).entry.extensions, []);
  assert.equal(process.env.PI_DESKTOP_API_TOKEN, undefined);
  assert.equal(await toggleBundledExtension(dir, "../unlisted", true), false);
  assert.equal(await toggleBundledExtension(dir, name, true), true);
  const paths = bundledExtensionPaths(dir, settings);
  assert.equal(paths.length, 1);
  assert.match(await readFile(paths[0], "utf8"), /export default/);
  assert.equal((await globalExtension(name)).entry.extensions, undefined);
  const packages = [{ source: "npm:" + name + "@2.0.0", extensions: [] }];
  assert.deepEqual(bundledExtensionPaths(dir, { getPackages: () => packages }), []);
  await writeFile(join(dir, "settings.json"), JSON.stringify({ packages }));
  assert.equal((await globalExtension(name)).bundled, false);
  assert.deepEqual((await globalExtension(name)).entry.extensions, []);
  await toggleBundledExtension(dir, name, false);
  assert.deepEqual(bundledExtensionPaths(dir, settings), []);
});

test("extension staging drops long build-only files and retains runtime code and bindings", async t => {
  const dir = await mkdtemp(join(tmpdir(), "nsis-stage-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const server = join(dir, "server");
  const target = join(server, "node_modules", "digient-extensions", "node_modules");
  const omitted = [
    "@huggingface/transformers/types/models/audio.d.ts.map",
    "@huggingface/transformers/types/models/audio.d.ts",
    "billion-context/paper/article.md",
    "tree-sitter-qmljs/node-addon-api/Release/obj/binding.tlog/build.lastbuildstate",
    "tree-sitter-qmljs/build/Release/obj/binding.tlog/build.lastbuildstate",
  ];
  const required = [
    "@huggingface/transformers/src/models/audio.js",
    "billion-context/LICENSE",
    "tree-sitter-qmljs/build/Release/binding.node",
    "plugin/index.ts",
  ];
  for (const file of [...omitted, ...required]) {
    const path = join(dir, "node_modules", file);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, "fixture");
  }
  await writeFile(join(dir, "package.json"), JSON.stringify({ dependencies: { plugin: "1.0.0" } }));
  await writeFile(join(dir, "node_modules/plugin/package.json"),
    JSON.stringify({ name: "plugin", version: "1.0.0", pi: { extensions: ["index.ts"] } }));
  await stageBundledExtensions(server, { directory: dir, install: false });
  for (const file of omitted) await assert.rejects(readFile(join(target, file)), { code: "ENOENT" });
  for (const file of required) assert.equal(await readFile(join(target, file), "utf8"), "fixture");
});
