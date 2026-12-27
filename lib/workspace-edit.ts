import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isCredentialPath } from "./credential-paths";
import { isGitName } from "./file-upload";
import { TEXT_PREVIEW_MAX_BYTES } from "./file-types";
import { hasParentDirectorySegment, hasWindowsStreamSegment, isPathWithinRoots, resolveRealRoots } from "./path-security";
import { samePath } from "./paths";

function unsafe(target: string) {
  return !path.isAbsolute(target) || hasParentDirectorySegment(target) ||
    hasWindowsStreamSegment(target) || target.split(/[\\/]/).some(isGitName);
}

// The editor only replaces existing project files. A session reference grants
// read access alone and must never participate in this authorization.
export function saveWorkspaceEdit(file: string, input: unknown, roots: Set<string>, excluded: Set<string>): number {
  if (!input || typeof input !== "object") return 400;
  const { cwd, original, content } = input as Record<string, unknown>;
  if (typeof cwd !== "string" || typeof original !== "string" || typeof content !== "string" ||
      original.includes("\0") || content.includes("\0")) return 400;
  if (Buffer.byteLength(original) > TEXT_PREVIEW_MAX_BYTES || Buffer.byteLength(content) > TEXT_PREVIEW_MAX_BYTES) return 413;
  if (unsafe(file) || unsafe(cwd) || ![...roots].some(root => samePath(root, cwd)) ||
      !isPathWithinRoots(file, new Set([cwd])) || isPathWithinRoots(file, excluded)) return 403;

  try {
    const target = fs.realpathSync(file);
    const root = fs.realpathSync(cwd);
    if (unsafe(target) || !isPathWithinRoots(target, new Set([root])) ||
        isPathWithinRoots(target, resolveRealRoots(excluded)) || isCredentialPath(file) ||
        isCredentialPath(target) || fs.lstatSync(file).isSymbolicLink()) return 403;

    const stat = fs.statSync(target);
    if (!stat.isFile() || stat.nlink !== 1 || !(stat.mode & 0o222)) return 403;
    fs.accessSync(target, fs.constants.W_OK);
    const expected = Buffer.from(original);
    if (stat.size !== expected.length) return 409;
    const temp = path.join(path.dirname(target), ".pi-edit-" + randomUUID());
    const fd = fs.openSync(temp, "wx", 0o600);
    try {
      try {
        fs.writeFileSync(fd, content);
        fs.fchmodSync(fd, stat.mode & 0o777);
      } finally {
        fs.closeSync(fd);
      }
      // Keep the comparison and rename synchronous so competing saves in
      // this server cannot interleave. Compare bytes even for equal mtimes.
      const current = fs.lstatSync(target);
      if (current.ino !== stat.ino || current.dev !== stat.dev || current.size !== expected.length ||
          !fs.readFileSync(target).equals(expected)) return 409;
      fs.renameSync(temp, target);
      return 200;
    } finally {
      fs.rmSync(temp, { force: true });
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" ? 409 : code === "EACCES" || code === "EPERM" ? 403 : 500;
  }
}
