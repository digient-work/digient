import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createJiti } from "jiti";
import { linkDirectory } from "../scripts/test-platform.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { welcomeMarkdown } = await jiti.import("./plugin-welcome.ts");
const { WelcomeMarkdown } = await jiti.import("../components/PluginWelcome.tsx");

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), "welcome-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const project = join(root, ".pi");
  await mkdir(project);
  const configure = (packages, dir = root) =>
    writeFile(join(dir, "settings.json"), JSON.stringify({ packages }));
  async function add(name, order, markdown = "./notice.md") {
    const path = join(root, name);
    await mkdir(path);
    await writeFile(join(path, "package.json"), JSON.stringify({
      piDesktop: { welcome: { markdown, order } }, pi: { extensions: ["./index.ts"] },
    }));
    await writeFile(join(path, "index.ts"), 'throw Error("welcome must not execute code")');
    await writeFile(join(path, "notice.md"), name);
    return path;
  }
  return { root, project, configure, add, read: (trusted = false) => welcomeMarkdown(root, root, trusted) };
}

test("Pi settings, trust, stable order, disable, refresh and removal", async t => {
  const { project, add, configure, read } = await setup(t);
  const first = await add("first", 10);
  const second = await add("second", 10);
  const local = await add("project", -1);
  await configure([first, second, first]);
  await configure([local], project);
  assert.deepEqual(read(), ["first", "second"]);
  assert.deepEqual(read(true), ["project", "first", "second"]);
  await configure([{ source: first, extensions: [], skills: [], themes: [], prompts: [] }, second]);
  await writeFile(join(second, "notice.md"), "updated");
  assert.deepEqual(read(), ["updated"]);
  await configure([]);
  assert.deepEqual(read(), []);
});

test("traversal, junctions, malformed and oversized files do not leak or break other notices", async t => {
  const { add, configure, read } = await setup(t);
  const outside = await add("outside", 1);
  const linked = await add("linked", 2, "./other/notice.md");
  await linkDirectory(outside, join(linked, "other"));
  const invalid = await add("invalid", 0);
  await writeFile(join(invalid, "package.json"), "{");
  const big = await add("big", 3);
  await writeFile(join(big, "notice.md"), "x".repeat(16385));
  await configure([linked, invalid, big, await add("up", 0, "../outside/notice.md"),
    await add("abs", 0, join(outside, "notice.md")), await add("safe", 1)]);
  assert.deepEqual(read(), ["safe"]);
});

test("example is discoverable, Markdown renders and template values cannot create links", async t => {
  const { configure, read } = await setup(t);
  await configure([resolve("examples/pi-welcome")]);
  const [sample] = read();
  assert.match(sample, /{{date}}/);
  const now = new Date();
  const html = renderToStaticMarkup(React.createElement(WelcomeMarkdown, {
    now, project: "[click](https://bad.test)",
    markdown: sample + "\n\n{{project}} ![alt](https://bad.test/img) [bad](javascript:alert) <script>bad()</script>",
  }));
  assert.ok(html.includes(now.toLocaleDateString()));
  assert.match(html, /<strong>/);
  assert.match(html, /href="https:\/\/commonmark.org\/help\/"/);
  assert.doesNotMatch(html, /<script|<img|href="(?:javascript|https:\/\/bad)/);
});
