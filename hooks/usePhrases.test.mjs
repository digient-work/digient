import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

test("saving a message waits for existing phrases, survives a failed write and skips duplicates", async t => {
  const { addMessagePhrase, loadPhrases } = await createJiti(import.meta.url, { tsconfigPaths: true })
    .import("./usePhrases.ts");
  const existing = { title: "已有", text: "保留这条" };
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "/api/appearance/preferences") return Response.json({});
    assert.equal(url, "/api/phrases");
    if (options.method !== "PUT") return Response.json([existing]);
    writes.push(JSON.parse(options.body));
    return new Response(null, { status: writes.length === 1 ? 500 : 204 });
  });
  const loading = loadPhrases();
  const text = "安排一次会议\n缺少的信息请问我";
  assert.equal(await addMessagePhrase(text), "failed");
  await loading;
  assert.equal(await addMessagePhrase(text), "added");
  assert.equal(await addMessagePhrase(text), "exists");
  const expected = [existing, { title: "安排一次会议", text }];
  assert.deepEqual(writes, [expected, expected]);
});
