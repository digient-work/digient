import { createServer } from "node:http";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, interopDefault: true });
const { POST } = await jiti.import("./route.ts");
const cwd = process.cwd();
const body = {
  cwd, provider: "fixture", modelId: "editor", sessionId: "editor-test",
  selection: "Only this paragraph", action: "polish", instruction: "", locale: "en",
};

function submit(overrides = {}, headers = {}, signal) {
  return POST(new Request("http://localhost/api/models/edit-selection", {
    method: "POST", signal, headers: {
      host: "localhost", origin: "http://localhost", "content-type": "application/json", ...headers,
    }, body: JSON.stringify({ ...body, ...overrides }),
  }));
}

function fixture(t, completeSimple) {
  const previous = globalThis.__piSessions;
  const roots = globalThis.__piAllowedRootsCache;
  globalThis.__piAllowedRootsCache = { roots: new Set([cwd]), expiresAt: Date.now() + 60000 };
  globalThis.__piSessions = new Map([[body.sessionId, {
    isAlive: () => true, cwd, inner: {
      settingsManager: { getEnabledModels: () => [] },
      modelRuntime: { getAvailable: async () => [{ provider: "fixture", id: "editor", maxTokens: 1000 }], completeSimple },
    },
  }]]);
  t.after(() => {
    globalThis.__piSessions = previous;
    globalThis.__piAllowedRootsCache = roots;
  });
}

test("selection completion sends one isolated prompt without files, tools or session history", async t => {
  let call;
  fixture(t, async (...args) => {
    call = args;
    return { stopReason: "stop", content: [{ type: "thinking", thinking: "private" }, { type: "text", text: "  Edited\n" }] };
  });
  const response = await submit({ path: "ignored", transcript: "ignored", tools: ["write"] });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: "  Edited\n" });
  const [model, prompt, options] = call;
  assert.equal(model.id, "editor");
  assert.equal(prompt.messages.length, 1);
  assert.equal(JSON.parse(prompt.messages[0].content).selection, body.selection);
  assert.equal(prompt.tools, undefined);
  assert.ok(!JSON.stringify(prompt).includes("ignored"));
  assert.notEqual(options.sessionId, body.sessionId);
  assert.equal(options.maxRetries, 0);
  assert.equal(options.cacheRetention, "none");
});

test("rejects invalid requests, model fallback and aborted work before calling the provider", async t => {
  let calls = 0;
  fixture(t, async () => { calls++; });
  assert.equal((await submit({}, { origin: "https://other.example" })).status, 403);
  assert.equal((await submit({}, { "content-type": "text/plain" })).status, 415);
  for (const request of [{ selection: " " }, { selection: "a".repeat(16001) }, { action: "unknown" },
    { action: "translate" }, { action: "ask" }, { instruction: "a".repeat(2001) }]) {
    assert.equal((await submit(request)).status, 400);
  }
  assert.equal((await submit({ modelId: "missing" })).status, 422);
  assert.equal((await submit({ cwd: cwd + "-unrelated" })).status, 403);
  assert.equal((await submit({}, {}, AbortSignal.abort())).status, 504);
  assert.equal(calls, 0);
});

test("truncated output, provider failures and tool calls never become suggestions", async t => {
  const results = ["length", "toolUse", "error", "throw"];
  fixture(t, async () => {
    const stopReason = results.shift();
    if (stopReason === "throw") throw new Error("secret");
    return { stopReason, content: [{ type: "text", text: "secret" }] };
  });
  for (const status of [413, 502, 502, 502]) {
    const response = await submit();
    assert.equal(response.status, status);
    assert.equal(await response.text(), "");
  }
});

test("a new project uses the configured model without creating a session", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pi-selection-test-"));
  const oldAgent = process.env.PI_CODING_AGENT_DIR;
  const oldRoots = globalThis.__piAllowedRootsCache;
  const calls = [];
  const server = createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    calls.push({ url: req.url, body: JSON.parse(data) });
    res.writeHead(200, { "content-type": "text/event-stream" });
    const chunk = {
      id: "test", object: "chat.completion.chunk", created: 1, model: "editor",
      choices: [{ index: 0, delta: { role: "assistant", content: "Revised" }, finish_reason: "stop" }],
    };
    res.end("data: " + JSON.stringify(chunk) + "\n\ndata: [DONE]\n\n");
  });
  t.after(async () => {
    if (oldAgent === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = oldAgent;
    globalThis.__piAllowedRootsCache = oldRoots;
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  process.env.PI_CODING_AGENT_DIR = dir;
  globalThis.__piAllowedRootsCache = { roots: new Set([dir]), expiresAt: Date.now() + 60000 };
  await writeFile(join(dir, "models.json"), JSON.stringify({ providers: { fixture: {
    api: "openai-completions", apiKey: "test-only", models: [{ id: "editor" }],
    baseUrl: "http://127.0.0.1:" + server.address().port + "/v1",
  } } }));
  const response = await submit({ sessionId: undefined, cwd: dir, action: "translate", instruction: "English" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: "Revised" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/v1/chat/completions");
  assert.equal(calls[0].body.tools, undefined);
  assert.equal(calls[0].body.messages.length, 2);
  assert.equal(JSON.stringify(calls[0].body.messages).includes("pi-selection-test-"), false);
});
