import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { iconFiles, readIconFile } = await jiti.import("./icon-theme-archive.ts");
const { themeIndex } = await jiti.import("./icon-theme-import.ts");
const { resolvedIcons, candidates } = await jiti.import("./icon-theme.ts");

function entry(path, body, link = "") {
  const header = Buffer.alloc(512);
  header.write(path);
  header.write(body.length.toString(8).padStart(11, "0"), 124);
  header.fill(32, 148, 156);
  header.write(link ? "2" : "0", 156);
  header.write(link, 157);
  header.write(header.reduce((n, b) => n + b, 0).toString(8).padStart(6, "0") + "\0 ", 148);
  return Buffer.concat([header, Buffer.from(body), Buffer.alloc((512 - body.length % 512) % 512)]);
}

test("TAR.GZ resolves linked directories and symbolic names inside the archive only", async () => {
  const tar = Buffer.concat([
    entry("Gray/index.theme", "[Icon Theme]\nName=Gray Dark\nScaledDirectories=16@2x/actions\nInherits=Base,hicolor"),
    entry("Gray/16@2x", "", "../Base/16"),
    entry("Base/16/actions/edit-copy-symbolic.svg", "", "copy.svg"),
    entry("Base/16/actions/copy.svg", "<svg/>"),
    entry("Gray/bad.svg", "", "../../Base/16/actions/copy.svg"),
    entry("Gray/loop.svg", "", "loop2.svg"),
    entry("Gray/loop2.svg", "", "loop.svg"),
    entry("Gray/install.sh", "ignored"),
    Buffer.alloc(1024),
  ]);
  const files = await iconFiles([new File([gzipSync(tar)], "Gray.tar.gz")]);
  const theme = await themeIndex(files, "Gray/index.theme");
  assert.deepEqual(theme.inherits, ["Base", "hicolor"]);
  assert.equal(theme.index.get("edit-copy")[0].symbolic, true);
  assert.equal(await (await readIconFile(files, "Gray/16@2x/actions/edit-copy-symbolic.svg")).text(), "<svg/>");
  for (const path of ["Gray/bad.svg", "Gray/loop.svg", "Gray/install.sh"]) {
    assert.equal(await readIconFile(files, path), undefined);
  }
});

test("folder imports match aliases and respect the declared directories", async () => {
  const file = (path, body) => Object.assign(new File([body], path.split("/").pop()), { webkitRelativePath: path });
  const files = await iconFiles([
    file("Test/index.theme", "[Icon Theme]\nName=Test\nDirectories=actions"),
    file("Test/actions/format-text-blockquote.svg", "<svg/>"),
    file("Test/extra/edit-copy.png", "ignored"),
  ]);
  const theme = await themeIndex(files, "Test/index.theme");
  assert.ok(candidates("format-quote").some(key => theme.index.has(key)));
  assert.equal(theme.index.has("edit-copy"), false);
});

test("children override cyclic parents and reset bypasses even hicolor", () => {
  const library = { themes: [
    { id: "child", icons: { folder: 1 }, inherits: ["base"] },
    { id: "base", icons: { folder: 2, pin: 3 }, inherits: ["child"] },
    { id: "hicolor", icons: { starred: 4 }, inherits: [] },
  ] };
  assert.deepEqual(resolvedIcons(library, "child"), { folder: 1, pin: 3, starred: 4 });
  assert.deepEqual(resolvedIcons(library, ""), {});
  assert.deepEqual(resolvedIcons(library, "missing"), {});
});
