import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

export const componentRepositories = {
  "digient-desktop": "digient-work/digient",
  pi: "earendil-works/pi",
  "digient-web": "digient-work/digient",
};

export function normalizeVersion(value) {
  const normalized = String(value).trim().replace(/^v/i, "");
  if (!/^\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(normalized)) {
    throw new Error(`Invalid release version: ${value}`);
  }
  return normalized;
}

function versionParts(value) {
  const normalized = normalizeVersion(value);
  const [withoutBuild] = normalized.split("+");
  const [core, prerelease = ""] = withoutBuild.split("-");
  const numbers = core.split(".").map(Number);
  while (numbers.length < 3) numbers.push(0);
  return { normalized, numbers, prerelease: prerelease ? prerelease.split(".") : [] };
}

export function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < 3; index++) {
    if (a.numbers[index] !== b.numbers[index]) return a.numbers[index] < b.numbers[index] ? -1 : 1;
  }
  if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0;
  if (a.prerelease.length === 0) return 1;
  if (b.prerelease.length === 0) return -1;
  for (let index = 0; index < Math.max(a.prerelease.length, b.prerelease.length); index++) {
    const l = a.prerelease[index];
    const r = b.prerelease[index];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    if (l === r) continue;
    const lNumeric = /^\d+$/.test(l);
    const rNumeric = /^\d+$/.test(r);
    if (lNumeric && rNumeric) return Number(l) < Number(r) ? -1 : 1;
    if (lNumeric !== rNumeric) return lNumeric ? -1 : 1;
    return l < r ? -1 : 1;
  }
  return 0;
}

export function nextPatchVersion(value) {
  const { numbers } = versionParts(value);
  return `${numbers[0]}.${numbers[1]}.${numbers[2] + 1}`;
}

/**
 * Choose the desktop version for the next release. A version that already has
 * a GitHub Release (stable or prerelease) must never be reused, while a local
 * version that has not been released yet stays as-is so repeated component
 * syncs do not skip a patch number.
 */
export function nextDesktopVersion(current, releasedVersions) {
  const normalizedCurrent = normalizeVersion(current);
  const released = (releasedVersions ?? []).map(normalizeVersion);
  if (!released.some((version) => compareVersions(version, normalizedCurrent) === 0)) {
    return normalizedCurrent;
  }
  const newest = released.reduce(
    (highest, version) => (compareVersions(version, highest) > 0 ? version : highest),
    normalizedCurrent,
  );
  return nextPatchVersion(newest);
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export async function readLocalComponentVersions() {
  const [desktopPackage, appPackage, piPackage, cargoManifest] = await Promise.all([
    readJson(join(rootDir, "src-tauri", "digient-desktop-package.json")),
    readJson(join(rootDir, "package.json")),
    readJson(join(rootDir, "node_modules", "@earendil-works", "pi-coding-agent", "package.json")),
    readFile(join(rootDir, "src-tauri", "Cargo.toml"), "utf8"),
  ]);
  const cargoVersion = /^version\s*=\s*"([^"]+)"/m.exec(cargoManifest)?.[1];
  const versions = {
    "digient-desktop": normalizeVersion(desktopPackage.version),
    pi: normalizeVersion(piPackage.version),
    "digient-web": normalizeVersion(appPackage.version),
  };
  if (cargoVersion !== versions["digient-desktop"]) {
    throw new Error(`Cargo version ${cargoVersion ?? "missing"} does not match digient-desktop ${versions["digient-desktop"]}.`);
  }
  const lock = await readJson(join(rootDir, "package-lock.json"));
  const cargoLock = await readFile(join(rootDir, "src-tauri", "Cargo.lock"), "utf8");
  const desktopLock = /name = "digient-desktop"\r?\nversion = "([^"]+)"/.exec(cargoLock)?.[1];
  if (desktopLock !== cargoVersion) throw new Error("Desktop version differs in Cargo.lock");
  if (lock.version !== appPackage.version || lock.packages[""].version !== appPackage.version) {
    throw new Error("Web version differs in package-lock.json");
  }
  for (const [name, spec] of Object.entries(appPackage.dependencies)) {
    if (!name.startsWith("@earendil-works/")) continue;
    const installed = await readJson(join(rootDir, "node_modules", name, "package.json"));
    if (spec !== installed.version || spec !== lock.packages["node_modules/" + name]?.version) {
      throw new Error("SDK version mismatch for " + name);
    }
  }
  return versions;
}

export async function fetchLatestRelease(repository, options = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "digient-desktop-release-automation",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await (options.fetcher ?? fetch)(
    `https://api.github.com/repos/${repository}/releases/latest`,
    { headers },
  );
  if (response.status === 404 && options.allowMissing) return null;
  if (!response.ok) throw new Error(`${repository} release request failed with HTTP ${response.status}.`);
  const release = await response.json();
  if (typeof release.tag_name !== "string" || typeof release.html_url !== "string") {
    throw new Error(`${repository} returned an invalid release payload.`);
  }
  return {
    version: normalizeVersion(release.tag_name),
    tag: release.tag_name,
    url: release.html_url,
  };
}

/** Every published release, including prereleases, newest first as returned by GitHub. */
export async function fetchRecentReleases(repository, options = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "digient-desktop-release-automation",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await (options.fetcher ?? fetch)(
    `https://api.github.com/repos/${repository}/releases?per_page=100`,
    { headers },
  );
  if (response.status === 404 && options.allowMissing) return [];
  if (!response.ok) throw new Error(`${repository} release list request failed with HTTP ${response.status}.`);
  const releases = await response.json();
  if (!Array.isArray(releases)) {
    throw new Error(`${repository} returned an invalid release list payload.`);
  }
  return releases.flatMap((release) => {
    if (!release || release.draft === true || typeof release.tag_name !== "string") return [];
    try {
      return [{
        version: normalizeVersion(release.tag_name),
        tag: release.tag_name,
        prerelease: release.prerelease === true,
        url: typeof release.html_url === "string" ? release.html_url : "",
      }];
    } catch {
      // A non-version tag is not one of this repository's release versions.
      return [];
    }
  });
}

export function createComponentManifest(versions) {
  return {
    schemaVersion: 1,
    appVersion: versions["digient-desktop"],
    components: ["digient-desktop", "pi", "digient-web"].map((id) => ({
      id,
      repository: componentRepositories[id],
      version: versions[id],
    })),
  };
}
