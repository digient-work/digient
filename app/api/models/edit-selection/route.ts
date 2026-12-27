import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { createAppModelRuntime } from "@/lib/app-model-runtime";
import { defaultAgentDir } from "@/lib/agent-dir";
import { isChatWorkspacePath } from "@/lib/chat-workspace";
import { createEnabledModelsSettingsManager } from "@/lib/enabled-models-runtime";
import { isCwdAllowed } from "@/lib/file-access";
import { fileAiPrompt, validFileAiRequest } from "@/lib/file-ai";
import { resolveVisibleModels } from "@/lib/model-scope";
import { samePath } from "@/lib/paths";
import { hasJsonContentType, isApiRequestAllowed } from "@/lib/request-security";
import { getLiveRpcSession } from "@/lib/rpc-manager";

const timeoutMs = 90_000;
const fail = (status: number) => new Response(null, { status });

export async function POST(request: Request) {
  if (!isApiRequestAllowed(request)) return fail(403);
  if (!hasJsonContentType(request)) return fail(415);
  const input = await request.json().catch(() => null);
  if (!validFileAiRequest(input)) return fail(400);
  const { cwd, sessionId, provider, modelId } = input;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]);
  try {
    if (isChatWorkspacePath(cwd) || !await isCwdAllowed(cwd)) return fail(403);
    const live = sessionId ? getLiveRpcSession(sessionId) : undefined;
    if (live && !samePath(live.cwd, cwd)) return fail(403);
    // Reuse registered providers, never the session prompt, tools or transcript.
    // A dormant session stays dormant. Never silently switch providers.
    const agentDir = defaultAgentDir();
    const runtime = live ? live.inner.modelRuntime as ModelRuntime : await createAppModelRuntime({
      authPath: join(agentDir, "auth.json"), modelsPath: join(agentDir, "models.json"), signal,
    });
    const settings = live?.inner.settingsManager ?? createEnabledModelsSettingsManager(cwd, agentDir);
    const { visible } = await resolveVisibleModels(runtime, settings.getEnabledModels());
    const model = visible.find(m => m.provider === provider && m.id === modelId);
    if (!model) return fail(422);
    signal.throwIfAborted();
    const result = await runtime.completeSimple(model, fileAiPrompt(input), {
      sessionId: randomUUID(), signal, maxRetries: 0, cacheRetention: "none",
      timeoutMs, maxTokens: Math.min(8192, model.maxTokens || 8192),
    });
    if (signal.aborted) return fail(504);
    if (result.stopReason === "length") return fail(413);
    if (result.stopReason !== "stop") return fail(502);
    const text = result.content.filter(block => block.type === "text").map(block => block.text).join("");
    if (!text.trim() || text.includes("\0")) return fail(502);
    return Response.json({ text }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // Provider errors may echo credentials or the supplied document.
    return fail(signal.aborted ? 504 : 502);
  }
}
