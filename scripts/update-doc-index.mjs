import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { relative } from "node:path/posix";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const index = "docs/INDEX.md";
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const files = (...args) => git(...args).split("\0").filter(Boolean);
const paths = ["*.md", "*.mdx", "LICENSE", "public/THIRD_PARTY_NOTICES.txt"];
const docs = files("ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...paths)
  .filter(file => file !== index && existsSync(file)).sort();

// Keep the recorded edit time across commits and fresh checkouts.
const lastIndex = git("log", "-1", "--format=%H", "--", index).trim();
const previous = lastIndex ? git("show", lastIndex + ":" + index) : "";
const recorded = new Map([...previous.matchAll(/^\| .*? \| \[(.+?)\]\(.+?\) \| ([\d :-]+) \|$/gm)]
  .map(([, file, time]) => [file, time]));
const changed = new Set([...files("diff", "--name-only", "-z", "HEAD", "--", ...paths),
  ...files("ls-files", "-z", "--others", "--exclude-standard", "--", ...paths)]);
const newer = new Set(lastIndex ? files("diff", "--name-only", "-z", lastIndex, "HEAD", "--", ...paths) : []);
const committed = new Map();
if (docs.some(file => !recorded.has(file) || newer.has(file))) {
  let timestamp;
  for (const line of git("-c", "core.quotePath=false", "log", "--format=@%ct", "--name-only", "--", ...paths).split("\n")) {
    if (/^@\d+$/.test(line)) timestamp = Number(line.slice(1)) * 1000;
    else if (line && !committed.has(line)) committed.set(line, timestamp);
  }
}

function updated(file) {
  if (!changed.has(file) && !newer.has(file) && recorded.has(file)) return recorded.get(file);
  const ms = (!changed.has(file) && committed.get(file)) || statSync(file).mtimeMs;
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 19).replace("T", " ");
}

const groups = new Map(["项目根目录", "项目文档", "架构决策", "开发专题", "其他目录"].map(name => [name, []]));
for (const file of docs) {
  const group = !file.includes("/") ? "项目根目录" : file.startsWith("docs/adr/") ? "架构决策"
    : file.startsWith("docs/agents/") ? "开发专题" : file.startsWith("docs/") ? "项目文档" : "其他目录";
  const content = readFileSync(file, "utf8").trimStart();
  const title = (content.match(/^#[ \t]+(.+)$/m)?.[1] || content.split("\n")[0]).trim().replaceAll("|", "\\|");
  const link = relative("docs", file).split("/").map(encodeURIComponent).join("/");
  groups.get(group).push(`| ${title} | [${file}](${link}) | ${updated(file)} |`);
}

const lines = ["# Digient Works 文档索引", "",
  `共收录 ${docs.length} 份文档。点击文件名打开原文，路径以仓库根目录为准。`, "",
  "更新时间采用北京时间（UTC+8）。首次收录已有文档时取最近一次 Git 提交时间，新增或修改中的文档取文件修改时间。", "",
  "在仓库根目录运行 `node scripts/update-doc-index.mjs` 重新生成。本索引不收录自身。", ""];
for (const [name, rows] of groups) {
  if (rows.length) lines.push("## " + name, "", "| 文件标题 | 文件名 | 更新时间 |", "| --- | --- | --- |", ...rows, "");
}
const output = lines.join("\n");
const current = existsSync(index) ? readFileSync(index, "utf8").replaceAll("\r\n", "\n") : "";
if (current !== output) {
  if (process.argv.includes("--check")) throw new Error("文档索引需要更新，请运行 node scripts/update-doc-index.mjs");
  writeFileSync(index, output);
}
console.log(index, docs.length);
