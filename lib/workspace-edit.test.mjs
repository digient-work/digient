import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const { saveWorkspaceEdit } = await createJiti(import.meta.url).import("./workspace-edit.ts");

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "pi-edit-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const file = path.join(cwd, "example.md");
  const input = { cwd, original: "\uFEFF# 中文\r\n", content: "\uFEFF# 编辑\r\n" };
  fs.writeFileSync(file, input.original, { mode: 0o750 });
  const save = (target = file, changes = {}) => saveWorkspaceEdit(target, { ...input, ...changes },
    new Set([cwd]), new Set([path.join(cwd, "chats")]));
  return { cwd, file, input, save };
}

test("replaces UTF-8 bytes, retains permissions and refuses competing saves", t => {
  const { cwd, file, input, save } = fixture(t);
  assert.equal(save(), 200);
  assert.equal(save(file, { content: "stale" }), 409);
  assert.equal(fs.readFileSync(file, "utf8"), input.content);
  if (process.platform !== "win32") assert.equal(fs.statSync(file).mode & 0o777, 0o750);
  assert.deepEqual(fs.readdirSync(cwd), ["example.md"]);
});

test("rejects invalid, oversized, deleted and lossy files", t => {
  const { file, save } = fixture(t);
  assert.equal(save(file, { content: "\0" }), 400);
  assert.equal(save(file, { content: "界".repeat(100000) }), 413);
  fs.writeFileSync(file, Buffer.from([255]));
  assert.equal(save(file, { original: "\uFFFD" }), 409);
  fs.unlinkSync(file);
  assert.equal(save(), 409);
  assert.equal(fs.existsSync(file), false);
});

test("denies other roots, linked escapes, chat storage, git metadata and hard links", t => {
  const { cwd, file, save } = fixture(t);
  const other = fixture(t);
  assert.equal(save(other.file), 403);
  assert.equal(save(other.file, { cwd: other.cwd }), 403);
  for (const dir of [".git", "GIT~1", "chats"]) {
    fs.mkdirSync(path.join(cwd, dir), { recursive: true });
    const target = path.join(cwd, dir, "config");
    fs.copyFileSync(file, target);
    assert.equal(save(target), 403);
  }
  const link = path.join(cwd, "link");
  fs.symlinkSync(other.cwd, link, process.platform === "win32" ? "junction" : "dir");
  assert.equal(save(path.join(link, "example.md")), 403);
  fs.linkSync(file, path.join(cwd, "hardlink"));
  assert.equal(save(), 403);
});
