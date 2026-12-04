import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { noStoreJson } from "@/lib/security/http";
import { getUserBillingSummary } from "@/lib/billing/entitlements";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  const summary = await getUserBillingSummary(user.id);
  return noStoreJson(summary, { status: 200 });
}
