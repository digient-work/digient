import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SettingsManager } from "@earendil-works/pi-coding-agent";
import { isDesktopServer } from "./desktop-server-token";
import { getGlobalSettingsPath, parseSettings, readGlobalSettings, updateGlobalSettings } from "./global-settings-file";
import { defaultAgentDir } from "./agent-dir";
import { parseNpmSource } from "./npm-source";

type Entry = { name: string; version: string; entries: string[]; enabled: boolean };
type Packages = Pick<SettingsManager, "getPackages">;

function bundle() {
  if (!isDesktopServer() || !process.env.PI_WEB_PARENT_PID) return;
  const base = join(process.cwd(), "node_modules", "digient-extensions");
  const file = join(base, "manifest.json");
  if (!existsSync(file)) return;
  return { base, entries: JSON.parse(readFileSync(file, "utf8")) as Entry[] };
}

const preferences = (agentDir: string) => join(agentDir, "digient-bundled-extensions.json");

// Management APIs must never resolve code from the selected project.
export async function globalExtension(name: "pi-knowledge" | "@kismet2496/pi-feishu-bridge") {
  const agent = defaultAgentDir();
  const entry = await readGlobalSettings(getGlobalSettingsPath(agent), ({ packages }) =>
    Array.isArray(packages) && packages.find(item => {
      const source = typeof item === "string" ? item : item?.source;
      return typeof source === "string" && parseNpmSource(source)?.name === name;
    }));
  if (entry) return { root: join(agent, "npm", "node_modules", name), entry, bundled: false };
  const installed = bundle();
  const pkg = installed?.entries.find(item => item.name === name);
  if (!installed || !pkg) return;
  const enabled = parseSettings(preferences(agent))[name] ?? pkg.enabled;
  return { root: join(installed.base, "node_modules", name), entry: enabled === true ? {} : { extensions: [] }, bundled: true };
}

export function bundledWechatEntry() {
  const installed = bundle();
  const pkg = installed?.entries.find(item => item.name === "@wechatbot/pi-agent");
  return installed && pkg ? join(installed.base, "node_modules", pkg.name, pkg.entries[0]) : undefined;
}

function resolved(agentDir: string, settings: Packages) {
  const installed = bundle();
  if (!installed) return [];
  const overrides = parseSettings(preferences(agentDir));
  // An explicit npm package, including a disabled one, takes precedence.
  const configured = new Set(settings.getPackages().map(pkg =>
    parseNpmSource(typeof pkg === "string" ? pkg : pkg.source)?.name));
  return installed.entries.map(({ name, version, enabled, entries }) => ({
    name, version, shadowed: configured.has(name),
    enabled: typeof overrides[name] === "boolean" ? overrides[name] : enabled,
    paths: entries.map(entry => join(installed.base, "node_modules", name, entry)),
  }));
}

export function listBundledExtensions(agentDir: string, settings: Packages) {
  return resolved(agentDir, settings).map(({ name, version, enabled, shadowed }) =>
    ({ name, version, enabled, shadowed }));
}

export function bundledExtensionPaths(agentDir: string, settings: Packages) {
  return resolved(agentDir, settings)
    .filter(item => item.enabled && !item.shadowed)
    .flatMap(item => item.paths);
}

export async function toggleBundledExtension(agentDir: string, name: string, enabled: boolean) {
  if (!bundle()?.entries.some(entry => entry.name === name)) return false;
  await updateGlobalSettings(preferences(agentDir), settings => { settings[name] = enabled; });
  return true;
}
