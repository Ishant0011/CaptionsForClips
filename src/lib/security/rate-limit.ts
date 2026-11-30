import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAuditEvent } from "@/lib/security/audit";
import { getClientIpHash, noStoreJson } from "@/lib/security/http";
import type { NextResponse } from "next/server";

export interface RateLimitPolicy {
  scope: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export const RATE_LIMIT_POLICIES = {
  authSignIn: { scope: "auth_signin", limit: 15, windowSeconds: 300 },
  authSignUp: { scope: "auth_signup", limit: 8, windowSeconds: 600 },
  authMagicLink: { scope: "auth_magic_link", limit: 6, windowSeconds: 600 },
  authRecovery: { scope: "auth_recovery", limit: 5, windowSeconds: 600 },
  authResend: { scope: "auth_resend", limit: 5, windowSeconds: 600 },
  uploadInit: { scope: "upload_init", limit: 20, windowSeconds: 300 },
  uploadChunk: { scope: "upload_chunk", limit: 240, windowSeconds: 60 },
  uploadComplete: { scope: "upload_complete", limit: 30, windowSeconds: 300 },
  processJob: { scope: "process_job", limit: 20, windowSeconds: 300 },
  exportCreate: { scope: "export_create", limit: 30, windowSeconds: 300 },
  aiAssist: { scope: "ai_assist", limit: 20, windowSeconds: 300 },
  adminRead: { scope: "admin_read", limit: 30, windowSeconds: 60 },
  adminWrite: { scope: "admin_write", limit: 10, windowSeconds: 300 },
} as const satisfies Record<string, RateLimitPolicy>;

export async function checkRateLimit(input: {
  policy: RateLimitPolicy;
  subjectKey: string;
  request?: Request;
  actorUserId?: string | null;
}): Promise<{ ok: true; result: RateLimitResult } | { ok: false; response: NextResponse }> {
  const bucketKey = `${input.policy.scope}:${input.subjectKey}`.slice(0, 200);
  let result: RateLimitResult | null = null;

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("check_and_increment_rate_limit", {
      p_bucket_key: bucketKey,
      p_limit: input.policy.limit,
      p_window_seconds: input.policy.windowSeconds,
    });
    const candidate = data as RateLimitResult | null;
    if (
      !error &&
      typeof candidate?.allowed === "boolean" &&
      Number.isInteger(candidate.count) &&
      Number.isInteger(candidate.limit) &&
      Number.isInteger(candidate.remaining) &&
      Number.isInteger(candidate.retryAfterSeconds) &&
      candidate.retryAfterSeconds >= 0
    ) {
      result = candidate;
    }
  } catch {
    // Client initialization and transport failures use the same private response.
  }

  if (!result) {
    return {
      ok: false,
      response: noStoreJson(
        { error: "Service temporarily unavailable. Please retry shortly." },
        { status: 503 }
      ),
    };
  }

  if (!result.allowed) {
    await recordAuditEvent({
      eventType: `rate_limit.${input.policy.scope}`,
      outcome: "denied",
      actorUserId: input.actorUserId ?? null,
      targetResource: input.policy.scope,
      request: input.request,
      metadata: {
        count: result.count,
        limit: result.limit,
        retryAfterSeconds: result.retryAfterSeconds,
      },
    });

    return {
      ok: false,
      response: noStoreJson(
        {
          error: "Too many requests. Please wait a moment and try again.",
          retryAfterSeconds: result.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(result.retryAfterSeconds) },
        }
      ),
    };
  }

  return { ok: true, result };
}

export function buildIpSubject(request: Request, suffix?: string): string {
  const ipHash = getClientIpHash(request);
  return suffix ? `${ipHash}:${suffix}` : ipHash;
}
