// Run only inside the disposable release container, never against a user's settings.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

const dir = process.env.PI_CODING_AGENT_DIR;
assert.equal(dir, "/tmp/digient-welcome-smoke");
assert.ok(process.env.PI_WEB_PASSWORD);
const endpoint = "http://127.0.0.1:30141/api/plugins/welcome";
const authorization = "Basic " + Buffer.from("pi:" + process.env.PI_WEB_PASSWORD).toString("base64");
async function check(expected) {
  const res = await fetch(endpoint, { headers: { authorization } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await res.json(), expected);
}

assert.equal((await fetch(endpoint)).status, 401);
const pkg = dir + "/notice";
await mkdir(pkg + "/.cache", { recursive: true });
await writeFile(pkg + "/package.json", JSON.stringify({
  name: "welcome-smoke",
  piDesktop: { welcome: { markdown: "./welcome.md", randomPoem: true } },
}));
await writeFile(pkg + "/welcome.md", "**fallback**");
await writeFile(dir + "/settings.json", JSON.stringify({ packages: [pkg] }), { flag: "wx" });
await check(["**fallback**"]);
const db = new DatabaseSync(pkg + "/.cache/poems.sqlite");
try {
  db.exec("CREATE TABLE poems(markdown TEXT); INSERT INTO poems VALUES ('**test poem**')");
} finally {
  db.close();
}
await check(["**test poem**"]);
await writeFile(dir + "/settings.json", JSON.stringify({ packages: [] }));
await check([]);
// Use the real tenant package in this disposable home. Never sync over the network.
const { seedTenantExtensions } = await import("./bin/tenant-extensions.mjs");
seedTenantExtensions(dir);
const poetry = dir + "/npm/node_modules/pi-chinese-poetry";
const { setPreference, preference, cacheDir } = await import(poetry + "/start.mjs");
await import(poetry + "/worker.mjs");
assert.ok(cacheDir.startsWith(dir + "/"));
setPreference("繁体");
assert.equal(preference(), "繁体");
const poems = new DatabaseSync(cacheDir + "/poems.sqlite");
try {
  poems.exec("CREATE TABLE poems(markdown TEXT); INSERT INTO poems VALUES ('春眠不觉晓')");
} finally {
  poems.close();
}
await check(["春眠不觉晓"]);
console.log("Tenant poetry package, writable cache, OpenCC and welcome endpoint verified.");
console.log("Welcome endpoint passed authentication, Markdown fallback, SQLite and removal checks.");
