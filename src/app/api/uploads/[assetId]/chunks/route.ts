import type { NextRequest } from "next/server";
import { getVerifiedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isUuid, NO_STORE_HEADERS, validateSameOrigin } from "@/lib/security/http";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { TUS_CHUNK_SIZE_BYTES } from "@/lib/uploads";

type Context = { params: Promise<{ assetId: string }> };

function reply(status: number, extra?: Record<string, string>) {
  return new Response(null, { status, headers: { ...NO_STORE_HEADERS, "Tus-Resumable": "1.0.0", ...extra } });
}

async function handle(request: NextRequest, context: Context) {
  if (process.env.CLIPCAPTIONS_UPLOADS_ENABLED !== "true") return reply(503);
  if (request.headers.get("tus-resumable") !== "1.0.0") return reply(412);
  if (request.method !== "HEAD" && !validateSameOrigin(request).ok) return reply(403);
  const { assetId } = await context.params;
  if (!isUuid(assetId)) return reply(404);
  try {
    const user = await getVerifiedUser();
    if (!user) return reply(401);
    const admin = createSupabaseAdminClient();
    const args = { p_user: user.id, p_asset: assetId };
    const { data: session, error } = await admin.rpc("bounded_upload_step", {
      ...args, p_mode: "head", p_offset: 0, p_chunk: null,
    });
    if (error) return reply(503);
    if (!session) return reply(404);
    const headers = { "Upload-Length": String(session.length), "Upload-Offset": String(session.offset) };
    if (request.method === "HEAD") return reply(200, headers);
    if (request.method === "POST") {
      if (request.headers.get("upload-length") !== headers["Upload-Length"] || request.body) return reply(400);
      return reply(201, { ...headers, Location: `/api/uploads/${assetId}/chunks` });
    }

    if (request.headers.get("content-type") !== "application/offset+octet-stream") return reply(415);
    const offset = request.headers.get("upload-offset");
    if (offset !== headers["Upload-Offset"]) return reply(409, headers);
    const remaining = Math.min(TUS_CHUNK_SIZE_BYTES, session.length - session.offset);
    if (remaining <= 0 || !request.body) return reply(400);
    const declared = request.headers.get("content-length");
    if (declared !== null && declared !== String(remaining)) return reply(413);
    const rate = await checkRateLimit({
      policy: RATE_LIMIT_POLICIES.uploadChunk, subjectKey: user.id, request, actorUserId: user.id,
    });
    if (!rate.ok) {
      const retryAfter = rate.response.headers.get("retry-after");
      return reply(rate.response.status, retryAfter ? { "Retry-After": retryAfter } : undefined);
    }

    const reader = request.body.getReader();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      void reader.cancel().catch(() => undefined);
    }, 30_000);
    const bytes = Buffer.alloc(remaining);
    let used = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.byteLength > remaining - used) {
          await reader.cancel();
          return reply(413);
        }
        bytes.set(value, used);
        used += value.byteLength;
      }
    } finally {
      clearTimeout(timer);
      reader.releaseLock();
    }
    if (timedOut) return reply(408);
    if (used !== remaining) return reply(400);
    if (process.env.CLIPCAPTIONS_UPLOADS_ENABLED !== "true") return reply(503);
    const result = await admin.rpc("bounded_upload_step", {
      ...args, p_mode: "patch", p_offset: session.offset, p_chunk: bytes.toString("base64"),
    });
    if (result.error) return reply(result.error.code === "22023" ? 400 : 503);
    if (!result.data) return reply(404);
    return reply(result.data.conflict ? 409 : 204, { "Upload-Offset": String(result.data.offset) });
  } catch {
    return reply(503);
  }
}

export const POST = handle;
export const HEAD = handle;
export const PATCH = handle;
