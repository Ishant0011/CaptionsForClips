import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/security/http";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "magiclink",
  "recovery",
  "invite",
  "email_change",
  "email",
]);

function resolveCallbackOrigin(request: Request): string {
  const reqUrl = new URL(request.url);
  const rawHost = (request.headers.get("host") || "").split(",")[0].trim();
  const forwardedHost = (request.headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim();
  const useRawLoopback =
    rawHost.startsWith("127.0.0.1") && forwardedHost.startsWith("localhost");
  const host = (useRawLoopback ? rawHost : forwardedHost || rawHost) || "";
  if (!host) return reqUrl.origin;
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto =
    (forwardedProto
      ? forwardedProto.split(",")[0].trim()
      : reqUrl.protocol.replace(":", "")) || "http";
  return `${proto}://${host}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveCallbackOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const providerError = searchParams.get("error");
  const providerErrorCode = searchParams.get("error_code");
  const safeNext = sanitizeNextPath(searchParams.get("next"), "/projects");

  if (providerError === "access_denied") {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", "auth_cancelled");
    loginUrl.searchParams.set("next", safeNext);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "no-store, private");
    return response;
  }

  if (providerErrorCode === "otp_expired") {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", "auth_link_expired");
    loginUrl.searchParams.set("next", safeNext);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "no-store, private");
    return response;
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target =
        rawType === "recovery" ? "/reset-password" : safeNext;
      const response = NextResponse.redirect(new URL(target, origin));
      response.headers.set("Cache-Control", "no-store, private");
      return response;
    }
  } else if (
    tokenHash &&
    rawType &&
    ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      const target =
        rawType === "recovery" ? "/reset-password" : safeNext;
      const response = NextResponse.redirect(new URL(target, origin));
      response.headers.set("Cache-Control", "no-store, private");
      return response;
    }
  }

  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set(
    "error",
    tokenHash || rawType ? "auth_link_expired" : "auth_callback_failed"
  );
  loginUrl.searchParams.set("next", safeNext);
  const response = NextResponse.redirect(loginUrl);
  response.headers.set("Cache-Control", "no-store, private");
  return response;
}
