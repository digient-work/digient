import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { getAllowedFileRoots, isExistingFilePathAllowed } from "@/lib/file-access";
import { getProjectTrustStatus } from "@/lib/project-trust";
import { welcomeMarkdown } from "@/lib/plugin-welcome";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cwd = new URL(req.url).searchParams.get("cwd");
  if (cwd && !isExistingFilePathAllowed(cwd, await getAllowedFileRoots())) {
    return Response.json([], { status: 403 });
  }
  const agentDir = getAgentDir();
  const trusted = !!cwd && getProjectTrustStatus(cwd, agentDir).trusted;
  return Response.json(welcomeMarkdown(cwd || agentDir, agentDir, trusted), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
