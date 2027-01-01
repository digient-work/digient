// A virtual read-only file tree. No archive paths are ever written to disk.
const MiB = 1024 * 1024;
const limit = 768 * MiB;
const decoder = new TextDecoder();
type Entry = Blob | string | (() => Promise<Blob>);
export type IconFiles = Map<string, Entry>;
const useful = /(?:^|\/)index\.theme$|\.(?:svg|png)$/i;

function normalize(path: string) {
  if (path.length > 2048 || /^(?:[\\/]|[a-z]:)|[\0\r\n]/i.test(path)) return "";
  const result: string[] = [];
  for (const part of path.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!result.pop()) return "";
    } else result.push(part);
  }
  return result.join("/");
}

export function resolveIconPath(files: IconFiles, path: string) {
  for (let depth = 0; depth < 24 && path; depth++) {
    const entry = files.get(path);
    if (entry && typeof entry !== "string") return path;
    const parts = path.split("/");
    let target = "";
    // A directory can itself be an alias (for instance 16@2x -> 16).
    for (let i = parts.length; i > 0; i--) {
      const link = files.get(parts.slice(0, i).join("/"));
      if (typeof link === "string") {
        target = normalize([link, ...parts.slice(i)].join("/"));
        break;
      }
    }
    if (!target) return path;
    path = target;
  }
  return undefined;
}

export async function readIconFile(files: IconFiles, path: string) {
  const entry = files.get(resolveIconPath(files, path) ?? "");
  if (entry instanceof Blob) return entry;
  if (typeof entry === "function") return entry();
}

function linkTo(files: IconFiles, path: string, raw: string, hard = false) {
  if (!raw || /^[\\/]|^[a-z]:/i.test(raw)) return;
  const target = normalize((hard ? "" : path.slice(0, path.lastIndexOf("/") + 1)) + raw);
  if (target && path !== target) files.set(path, target);
}

async function readTar(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  let chunk: Uint8Array = new Uint8Array();
  let total = 0;
  async function take(size: number, keep = true) {
    total += size;
    if (total > limit || !Number.isSafeInteger(size) || size < 0) throw Error("Archive limit");
    const bytes = new Uint8Array(keep ? size : 0);
    for (let pos = 0; pos < size;) {
      if (!chunk.length) {
        const next = await reader.read();
        if (next.done) throw Error("Truncated TAR");
        chunk = next.value;
      }
      const count = Math.min(size - pos, chunk.length);
      if (keep) bytes.set(chunk.subarray(0, count), pos);
      chunk = chunk.subarray(count);
      pos += count;
    }
    return bytes;
  }
  const files: IconFiles = new Map();
  let longPath = "", longLink = "";
  try {
    for (let i = 0; i < 150000; i++) {
      const h = await take(512);
      if (h.every(v => v === 0)) return files;
      const text = (start: number, n: number) => decoder.decode(h.subarray(start, start + n)).split("\0")[0];
      const size = parseInt(text(124, 12).trim(), 8);
      const kind = text(156, 1);
      const prefix = text(257, 6) === "ustar" ? text(345, 155) : "";
      const path = normalize(longPath || (prefix ? prefix + "/" : "") + text(0, 100));
      const meta = ["L", "K", "x"].includes(kind);
      const wanted = !!path && useful.test(path) && (!kind || kind === "0");
      const data = await take(size, (wanted || meta) && size <= MiB);
      await take((512 - size % 512) % 512, false);
      if (meta) {
        const value = decoder.decode(data).split("\0")[0];
        if (kind === "L") longPath = value;
        if (kind === "K") longLink = value;
        if (kind === "x") {
          longPath = value.match(/^\d+ path=(.+)$/m)?.[1] ?? "";
          longLink = value.match(/^\d+ linkpath=(.+)$/m)?.[1] ?? "";
        }
        continue;
      }
      if (wanted && data.length) files.set(path, new Blob([data]));
      if (path && (kind === "2" || kind === "1")) linkTo(files, path, longLink || text(157, 100), kind === "1");
      longPath = longLink = "";
    }
    throw Error("Too many entries");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function readZip(file: File) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const files: IconFiles = new Map();
  const entries = Object.values(zip.files);
  if (entries.length > 150000) throw Error("Too many entries");
  let total = 0;
  for (const item of entries) {
    const path = normalize(item.name);
    if (!path || item.dir) continue;
    const link = (Number(item.unixPermissions) & 0o170000) === 0o120000;
    if (!link && !useful.test(path)) continue;
    // JSZip checks the expanded length only at the end. Cap the stream first.
    const read = () => new Promise<Blob>((resolve, reject) => {
      const chunks: BlobPart[] = [];
      let length = 0;
      const stream = (item as typeof item & {
        internalStream(type: "uint8array"): import("jszip").JSZipStreamHelper<Uint8Array>;
      }).internalStream("uint8array");
      stream.on("data", bytes => {
        length += bytes.length;
        total += bytes.length;
        if (total > limit || length > (link ? 2048 : MiB)) {
          stream.pause();
          reject(Error("ZIP entry limit"));
        } else chunks.push(new Uint8Array(bytes));
      }).on("error", reject).on("end", () => resolve(new Blob(chunks))).resume();
    });
    if (link) linkTo(files, path, await (await read()).text());
    else files.set(path, read);
  }
  return files;
}

export async function iconFiles(input: File[]) {
  if (!input.length || input.length > 150000) throw Error("File count");
  const first = input[0];
  if (first.webkitRelativePath || input.length > 1 || first.name === "index.theme") {
    const files: IconFiles = new Map();
    for (const file of input) {
      const path = normalize(file.webkitRelativePath || file.name);
      if (file.size <= MiB && useful.test(path)) files.set(path, file);
    }
    return files;
  }
  if (first.size > 128 * MiB) throw Error("File size");
  if (/\.zip$/i.test(first.name)) return readZip(first);
  if (/\.t?xz$/i.test(first.name)) {
    const { XzReadableStream } = await import("xz-decompress");
    return readTar(new XzReadableStream(first.stream()));
  }
  if (/\.(tgz|gz)$/i.test(first.name)) return readTar(first.stream().pipeThrough(new DecompressionStream("gzip")));
  return readTar(first.stream());
}
