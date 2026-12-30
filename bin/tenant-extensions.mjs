import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";

function read(file) {
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid " + file);
    return data;
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

function save(file, data) {
  const temp = file + "." + randomUUID();
  writeFileSync(temp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  renameSync(temp, file);
}

// Only code is shared (read-only image). Pi settings, credentials and data
// stay in each user's home volume. Remember removals across container restarts.
export function seedTenantExtensions(agent, root = "/app/tenant-extensions") {
  const defaults = read(join(root, "package.json")).dependencies;
  if (!defaults) throw new Error("Missing tenant extensions");
  const marker = join(agent, ".pi-default-extensions.json");
  const seeded = read(marker);
  const pending = Object.keys(defaults).filter(name => !Object.hasOwn(seeded, name));
  const retired = "pi-cursor-sdk";
  const migrate = Object.hasOwn(seeded, retired) && !Object.hasOwn(defaults, retired);
  if (!pending.length && !migrate) return;
  const settingsFile = join(agent, "settings.json");
  const manifest = join(agent, "npm", "package.json");
  const settings = read(settingsFile);
  const pkg = existsSync(manifest) ? read(manifest) : { private: true };
  const packages = settings.packages ??= [];
  const deps = pkg.dependencies ??= {};
  if (!Array.isArray(packages) || typeof deps !== "object" || Array.isArray(deps)) {
    throw new Error("Invalid Pi package configuration");
  }
  let changed = false;
  if (migrate) {
    // The old image may be gone, so inspect the link itself, not its destination.
    // A seed marker alone is insufficient: we also mark personal installations.
    const target = join(root, "node_modules", retired);
    const link = join(agent, "npm", "node_modules", retired);
    const info = lstatSync(link, { throwIfNoEntry: false });
    if (deps[retired] === "file:" + target &&
        (!info || (info.isSymbolicLink() && resolve(dirname(link), readlinkSync(link)) === resolve(target)))) {
      if (info) unlinkSync(link);
      delete deps[retired];
      for (let i = packages.length - 1; i >= 0; i--) {
        const item = packages[i];
        if ((typeof item === "string" ? item : item?.source) === "npm:" + retired) packages.splice(i, 1);
      }
      changed = true;
    }
    delete seeded[retired];
  }
  for (const name of pending) {
    const source = "npm:" + name;
    const configured = packages.some(item => {
      const spec = typeof item === "string" ? item : item?.source;
      return spec === source || spec?.startsWith(source + "@");
    });
    const target = join(root, "node_modules", name);
    const link = join(agent, "npm", "node_modules", name);
    const spec = "file:" + target;
    if (!configured && (!Object.hasOwn(deps, name) || deps[name] === spec)) {
      if (!existsSync(join(target, "package.json"))) throw new Error("Missing extension: " + name);
      mkdirSync(dirname(link), { recursive: true });
      if (!lstatSync(link, { throwIfNoEntry: false })) symlinkSync(target, link, "junction");
      if (!existsSync(join(link, "package.json"))) throw new Error("Invalid extension: " + name);
      deps[name] ??= spec;
      packages.push(source);
      changed = true;
    }
    seeded[name] = defaults[name];
  }
  if (changed) {
    save(settingsFile, settings);
    save(manifest, pkg);
  }
  save(marker, seeded);
}
