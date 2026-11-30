import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isUuid, noStoreJson, readBoundedJson, validateSameOrigin } from "@/lib/security/http";

async function handle(request: NextRequest) {
  const mutation = request.method === "POST";
  if (mutation && !validateSameOrigin(request).ok) return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });

  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    // This path intentionally authenticates without requiring an active account.
    if (error || !user) return noStoreJson({ error: "Authentication required." }, { status: 401 });
    const project = request.nextUrl.searchParams.get("project");
    if (project !== null && !isUuid(project)) return noStoreJson({ error: "Invalid project." }, { status: 400 });

    const admin = createSupabaseAdminClient();
    const args = { p_user: user.id, p_project: project };
    if (mutation) {
      const body = await readBoundedJson<{ confirmation?: string }>(request, 1024);
      if (!body.ok || body.data?.confirmation !== (project ? "DELETE PROJECT" : "DELETE ACCOUNT")) {
        return noStoreJson({ error: "Explicit deletion confirmation required." }, { status: 400 });
      }
      if (!project) {
        const claims = await supabase.auth.getClaims();
        const now = Math.floor(Date.now() / 1000);
        const recent = claims.data?.claims.sub === user.id && Array.isArray(claims.data.claims.amr) &&
          claims.data.claims.amr.some((entry) =>
            typeof entry === "object" && entry !== null &&
            ["password", "oauth", "otp"].includes(String(entry.method)) &&
            typeof entry.timestamp === "number" && entry.timestamp <= now && now - entry.timestamp <= 300
          );
        if (!recent) return noStoreJson({ error: "Sign out and sign back in, then request deletion within five minutes." }, { status: 403 });
      }
    }
    const result = await admin.rpc(mutation ? "begin_private_deletion" : "private_deletion_status", args);
    if (result.error) return noStoreJson({ error: "Deletion service is temporarily unavailable." }, { status: 503 });
    if (mutation && !result.data) return noStoreJson({ error: "Project not found." }, { status: 404 });
    return noStoreJson({ job: result.data }, { status: mutation && result.data?.state !== "completed" ? 202 : 200 });
  } catch {
    return noStoreJson({ error: "Deletion service is temporarily unavailable." }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;
