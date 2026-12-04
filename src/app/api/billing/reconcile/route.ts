import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { noStoreJson, validateSameOrigin } from "@/lib/security/http";
import { getBillingMode } from "@/lib/billing/catalog";
import { fetchRazorpayTestSubscription } from "@/lib/billing/razorpay";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return noStoreJson(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const originCheck = validateSameOrigin(request);
  if (!originCheck.ok) {
    return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return noStoreJson({ error: "Authentication required." }, { status: 401 });
  }

  if (getBillingMode() !== "test") {
    return noStoreJson(
      { error: "Razorpay Test Mode billing is disabled." },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: sub } = await admin
    .from("billing_subscriptions")
    .select("id, provider_subscription_id")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sub) {
    return noStoreJson({ error: "No subscription found to reconcile." }, { status: 404 });
  }

  try {
    const live = await fetchRazorpayTestSubscription(sub.provider_subscription_id);
    const periodStart =
      typeof live.current_start === "number" && live.current_start > 0
        ? new Date(live.current_start * 1000).toISOString()
        : null;
    const periodEnd =
      typeof live.current_end === "number" && live.current_end > 0
        ? new Date(live.current_end * 1000).toISOString()
        : null;

    await admin
      .from("billing_subscriptions")
      .update({
        status: live.status,
        current_period_start: periodStart,
        current_period_end: periodEnd,
        paid_through_at:
          live.status === "active" || live.status === "cancelled"
            ? periodEnd
            : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", sub.id);

    return noStoreJson({ reconciled: true, status: live.status }, { status: 200 });
  } catch {
    return noStoreJson(
      { error: "Could not reconcile subscription state with Razorpay." },
      { status: 502 }
    );
  }
}
