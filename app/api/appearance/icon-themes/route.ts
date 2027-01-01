import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getPiWebSettingsPath } from "@/lib/artifact-settings";
import { writePrivateFileAtomicSync } from "@/lib/atomic-file";
import { defaultIcons, isIconLibrary, maxLibraryBytes } from "@/lib/icon-theme";
import { hasInstanceAccess } from "@/lib/tenant-access";
import { hasJsonContentType, isApiRequestAllowed } from "@/lib/request-security";

// Only the selected, rasterized glyphs and theme metadata cross this boundary.
const file = () => join(dirname(getPiWebSettingsPath()), "icon-themes.json");

export async function GET(req: Request) {
  if (!hasInstanceAccess(req) || !isApiRequestAllowed(req)) return new Response(null, { status: 403 });
  try {
    const path = file();
    const library = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : defaultIcons;
    if (!isIconLibrary(library)) throw Error("Invalid icon library");
    return Response.json(library, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!hasInstanceAccess(req) || !isApiRequestAllowed(req)) return new Response(null, { status: 403 });
  if (!hasJsonContentType(req)) return new Response(null, { status: 415 });
  if (Number(req.headers.get("content-length")) > maxLibraryBytes) return new Response(null, { status: 413 });
  const input = await req.json().catch(() => null);
  if (!isIconLibrary(input)) return new Response(null, { status: 400 });
  const body = JSON.stringify(input);
  if (Buffer.byteLength(body) > maxLibraryBytes) return new Response(null, { status: 413 });
  try {
    const path = file();
    mkdirSync(dirname(path), { recursive: true });
    writePrivateFileAtomicSync(path, body);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 500 });
  }
}
