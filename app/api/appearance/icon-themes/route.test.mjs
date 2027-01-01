import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createJiti } from "jiti";

test("icon preferences round-trip and reject injected CSS and foreign origins", async t => {
  const before = process.env.PI_CODING_AGENT_DIR;
  const dir = await mkdtemp(join(tmpdir(), "pi-icons-"));
  process.env.PI_CODING_AGENT_DIR = dir;
  t.after(async () => {
    if (before === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = before;
    await rm(dir, { recursive: true, force: true });
  });
  const { GET, PUT } = await createJiti(import.meta.url, { tsconfigPaths: true }).import("./route.ts");
  const url = "http://localhost/api/appearance/icon-themes";
  const read = () => GET(new Request(url, { headers: { Host: "localhost" } }));
  const save = (value, headers = {}) => PUT(new Request(url, {
    method: "PUT", headers: { Host: "localhost", "Content-Type": "application/json", ...headers },
    body: JSON.stringify(value),
  }));

  const empty = { light: "", dark: "", themes: [] };
  assert.deepEqual(await (await read()).json(), empty);
  const icon = { mono: true, png: "data:image/png;base64,iVBORw0KGgoAAA==" };
  const theme = { id: "gray", name: "Gray", inherits: [], icons: { folder: icon } };
  const library = { ...empty, dark: "gray", themes: [theme] };
  assert.equal((await save(library)).status, 204);
  assert.equal((await save(empty, { Origin: "https://example.org" })).status, 403);
  assert.equal((await save(empty, { "Content-Type": "text/plain" })).status, 415);
  for (const icons of [{ bad: icon }, { folder: { ...icon, png: icon.png + '");}' } }]) {
    assert.equal((await save({ ...library, themes: [{ ...theme, icons }] })).status, 400);
  }
  assert.deepEqual(await (await read()).json(), library);
  assert.equal((await save(empty)).status, 204);
  assert.deepEqual(await (await read()).json(), empty);
});
