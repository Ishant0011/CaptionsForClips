import type { NextRequest } from "next/server";
import { isUuid, noStoreJson, validateSameOrigin } from "@/lib/security/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originCheck = validateSameOrigin(request);
  if (!originCheck.ok) {
    return noStoreJson(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!isUuid(id)) {
    return noStoreJson({ error: "Dictionary term not found." }, { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("brand_dictionary_terms")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return noStoreJson(
      { error: "Could not delete dictionary term." },
      { status: 500 }
    );
  }
  if (!data) {
    return noStoreJson({ error: "Dictionary term not found." }, { status: 404 });
  }

  return noStoreJson({ ok: true, id: data.id });
}
