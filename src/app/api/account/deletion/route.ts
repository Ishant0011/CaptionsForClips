import { getVerifiedUser, createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { noStoreJson, readBoundedJson, validateSameOrigin } from "@/lib/security/http";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!validateSameOrigin(request).ok) {
    return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const user = await getVerifiedUser();
  if (!user) return noStoreJson({ error: "Sign in to continue." }, { status: 401 });
  if (user.id === process.env.OWNER_ADMIN_USER_ID?.trim()) {
    return noStoreJson({ error: "Contact the operator to remove the owner account." }, { status: 403 });
  }
  const input = await readBoundedJson<{ confirmation?: string }>(request, 1024);
  if (!input.ok || input.data.confirmation !== "DELETE MY ACCOUNT") {
    return noStoreJson({ error: "Type DELETE MY ACCOUNT to confirm." }, { status: 400 });
  }
  const supabase = await createSupabaseServerClient();
  const { data: session, error: claimsError } = await supabase.auth.getClaims();
  const now = Math.floor(Date.now() / 1000);
  const methods = session?.claims.amr;
  if (claimsError || session?.claims.sub !== user.id || !Array.isArray(methods) ||
    !methods.some((method) => typeof method === "object" && method !== null && typeof method.timestamp === "number" &&
      method.timestamp <= now && method.timestamp > now - 900)) {
    return noStoreJson({ error: "Sign in again before deleting your account.", reauthenticate: true }, { status: 403 });
  }
  try {
    const rate = await checkRateLimit({ policy: RATE_LIMIT_POLICIES.privacyDeletion, subjectKey: user.id, request, actorUserId: user.id });
    if (!rate.ok) return rate.response;
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("request_erasure", { p_user: user.id, p_project: null });
    if (error || data !== true) throw new Error();
  } catch {
    return noStoreJson({ error: "Unable to queue deletion. Please try again." }, { status: 503 });
  }
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return noStoreJson({ queued: true }, { status: 202 });
}
