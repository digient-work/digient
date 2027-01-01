import { candidates, iconKeys, type IconTheme, type ThemeIcon } from "./icon-theme";
import { iconFiles, readIconFile, resolveIconPath, type IconFiles } from "./icon-theme-archive";

function sections(text: string) {
  const groups = new Map<string, Map<string, string>>();
  let group: Map<string, string> | undefined;
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim().match(/^\[(.+)\]$/)?.[1];
    if (name) {
      group = new Map();
      groups.set(name, group);
    } else if (group && !line.startsWith("#")) {
      const i = line.indexOf("=");
      if (i > 0) group.set(line.slice(0, i).trim(), line.slice(i + 1).trim());
    }
  }
  return groups;
}

const split = (s = "") => s.split(/[,;]/).map(v => v.trim()).filter(Boolean);
const wanted = new Set(iconKeys.flatMap(candidates));

export async function themeIndex(files: IconFiles, path: string) {
  const source = await readIconFile(files, path);
  if (!source) return;
  const ini = sections(await source.text());
  const header = ini.get("Icon Theme");
  const name = header?.get("Name");
  if (!header || !name) return;
  const root = path.slice(0, -"index.theme".length);
  const id = root.split("/").at(-2) || name;
  const inherits = split(header.get("Inherits"));
  const dirs = new Set([...split(header.get("Directories")), ...split(header.get("ScaledDirectories"))]);
  // A light/dark variant can link a whole size directory to its base theme.
  const physicalDirs = new Map<string, string>();
  for (const dir of dirs) {
    const resolved = resolveIconPath(files, root + dir);
    if (resolved && !physicalDirs.has(resolved)) physicalDirs.set(resolved, dir);
  }
  const index = new Map<string, { path: string; score: number; symbolic: boolean }[]>();
  for (const full of files.keys()) {
    const parent = full.slice(0, full.lastIndexOf("/"));
    const dir = dirs.size ? physicalDirs.get(parent) : full.startsWith(root) ? parent.slice(root.length) : undefined;
    if (dir === undefined) continue;
    const file = full.slice(full.lastIndexOf("/") + 1);
    const match = file.match(/^(.+?)(-symbolic)?\.(svg|png)$/i);
    if (!match || !wanted.has(match[1])) continue;
    const group = ini.get(dir);
    const size = Number(group?.get("Size")) || parseInt(dir, 10) || 16;
    const scale = Number(group?.get("Scale")) || 1;
    const scalable = group?.get("Type") === "Scalable" || dir.startsWith("scalable/");
    const delta = scalable ? 1 : Math.abs(16 - size);
    const symbolic = !!match[2] || dir.startsWith("symbolic/");
    // Most UI glyphs are 14–18 logical pixels. Prefer small vector artwork,
    // then HiDPI bitmaps. Don't turn a full-color folder into a silhouette.
    const score = delta + (match[3] === "png" ? Math.max(0, 32 - scale * size) : 0)
      + (symbolic ? 3 : 0) + (/\/apps$/.test(dir) ? 4 : 0);
    const list = index.get(match[1]) ?? [];
    list.push({ path: full, score, symbolic });
    index.set(match[1], list);
  }
  for (const list of index.values()) list.sort((a, b) => a.score - b.score);
  return { name, id, inherits, index };
}

// Never mount third-party SVG markup. Decode it as an isolated image, then
// keep only a small PNG. Symbolic glyphs use the button's current text color.
async function rasterize(blob: Blob, symbolic: boolean): Promise<ThemeIcon | undefined> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  if (png) {
    const header = new DataView(bytes.buffer);
    if (bytes.length < 24 || header.getUint32(16) > 2048 || header.getUint32(20) > 2048) return;
  } else {
    const text = new TextDecoder().decode(bytes);
    if (!/<svg[\s>]/i.test(text) || /<!ENTITY|<script\b|<foreignObject\b|<image\b|@import|<animate|<set\b/i.test(text)) return;
    if (/(?:href\s*=\s*["']|url\(\s*["']?)(?!#)[a-z./]/i.test(text)) return;
  }
  const image = new Image();
  const url = URL.createObjectURL(new Blob([bytes], { type: png ? "image/png" : "image/svg+xml" }));
  try {
    image.src = url;
    await image.decode();
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = image.naturalWidth / image.naturalHeight || 1;
    const w = Math.min(size, size * ratio), h = Math.min(size, size / ratio);
    ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    let gray = true, visible = false;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 24) continue;
      visible = true;
      if (Math.abs(pixels[i] - pixels[i + 1]) + Math.abs(pixels[i + 1] - pixels[i + 2]) > 18) gray = false;
    }
    if (!visible) return;
    const transparentCorner = pixels[3] < 16;
    return { png: canvas.toDataURL(), mono: symbolic || (gray && transparentCorner) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function importIconThemes(input: File[]) {
  const files = await iconFiles(input);
  const roots = [...files.keys()].filter(path => /(^|\/)index\.theme$/.test(path));
  if (!roots.length || roots.length > 32) throw Error("Missing or excessive theme indexes");
  const themes: IconTheme[] = [];
  for (const root of roots) {
    const theme = await themeIndex(files, root);
    if (!theme) continue;
    const { id, name, inherits, index } = theme;
    const icons: Record<string, ThemeIcon> = {};
    const cache = new Map<string, ThemeIcon | undefined>();
    for (const key of iconKeys) {
      search: for (const candidate of candidates(key)) {
        for (const entry of index.get(candidate) ?? []) {
          if (!cache.has(entry.path)) {
            const blob = await readIconFile(files, entry.path);
            cache.set(entry.path, blob ? await rasterize(blob, entry.symbolic).catch(() => undefined) : undefined);
          }
          const icon = cache.get(entry.path);
          if (icon) {
            icons[key] = icon;
            break search;
          }
        }
      }
    }
    if (Object.keys(icons).length) themes.push({ id, name, inherits, icons });
  }
  if (!themes.length) throw Error("No compatible icons");
  return themes;
}
