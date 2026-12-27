import test from "node:test";
import assert from "node:assert/strict";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import reviewMarks from "./index.ts";

function fixture() {
  const sessionManager = SessionManager.inMemory();
  const commands = new Map();
  const events = new Map();
  const sent = [];
  const ui = {
    setStatus(key, text) { assert.equal(key, "pi-review-marks/v1"); ui.status = text; },
    notify() {},
    select: async () => undefined,
    confirm: async () => false,
  };
  const ctx = { sessionManager, ui, hasUI: true };
  reviewMarks({
    on: (name, handler) => events.set(name, handler),
    registerCommand: (name, command) => commands.set(name, command),
    appendEntry: (type, data) => sessionManager.appendCustomEntry(type, data),
    sendMessage: (...args) => sent.push(args),
  });
  return {
    ui, ctx, sent, sessionManager,
    run: (name, args = "") => commands.get(name).handler(args, ctx),
    fire: name => events.get(name)({}, ctx),
  };
}

test("bookmarks follow real session branches and ignore stale IDs", async () => {
  const { ui, sessionManager: sm, run, fire } = fixture();
  const first = sm.appendMessage({ role: "user", content: "one", timestamp: 1 });
  const second = sm.appendMessage({ role: "user", content: "two", timestamp: 2 });
  fire("session_start");
  assert.match(ui.status, /★ 0/);
  ui.select = async (_, options) => options[0];
  await run("review-marks");
  assert.deepEqual(sm.getLeafEntry().data, { id: second, marked: true });
  assert.match(ui.status, /★ 1/);
  await run("review-marks", second);
  assert.match(ui.status, /★ 0/);
  await run("review-marks", second);
  sm.branch(first);
  fire("session_tree");
  assert.match(ui.status, /★ 0/);
  await run("review-marks", second);
  assert.equal(sm.getLeafId(), first);
});

test("settings replay, cancellation and headless operation", async () => {
  const { ui, ctx, run, fire, sessionManager: sm } = fixture();
  await run("review-settings");
  assert.equal(sm.getLeafId(), null);
  ui.select = async () => "隐藏";
  await run("review-settings");
  fire("session_start");
  assert.equal(ui.status, undefined);
  ui.select = async () => "显示";
  ctx.hasUI = false;
  await run("review-settings");
  assert.deepEqual(sm.getLeafEntry().data, { visible: false });
  ctx.hasUI = true;
  await run("review-settings");
  assert.match(ui.status, /★ 0/);
  fire("session_shutdown");
  assert.equal(ui.status, undefined);
});

test("README link is opt-in and does not start a turn", async () => {
  const { ui, sent, run } = fixture();
  await run("review-readme");
  assert.equal(sent.length, 0);
  ui.confirm = async () => true;
  await run("review-readme");
  assert.deepEqual(sent, [[{
    customType: "review-readme", display: true, content: "[README.md](./README.md)",
  }, { triggerTurn: false }]]);
});
