import type { NextRequest } from "next/server";
import { getVerifiedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isUuid, noStoreJson, validateSameOrigin } from "@/lib/security/http";

export async function POST(request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  if (!validateSameOrigin(request).ok) return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  const { assetId } = await context.params;
  if (!isUuid(assetId)) return noStoreJson({ error: "Upload not found." }, { status: 404 });
  try {
    const user = await getVerifiedUser();
    if (!user) return noStoreJson({ error: "Authentication required." }, { status: 401 });
    const { data, error } = await createSupabaseAdminClient().rpc("cancel_upload_publication", {
      p_user: user.id, p_asset: assetId,
    });
    if (error) return noStoreJson({ error: "Could not cancel upload." }, { status: 503 });
    if (!data) return noStoreJson({ error: "Upload not found." }, { status: 404 });
    if (data === "complete") return noStoreJson({ error: "Upload is already complete." }, { status: 409 });
    return noStoreJson({ state: data }, { status: data === "cancel_pending" ? 202 : 200 });
  } catch {
    return noStoreJson({ error: "Could not cancel upload." }, { status: 503 });
  }
}
