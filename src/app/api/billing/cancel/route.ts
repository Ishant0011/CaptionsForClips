import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { noStoreJson, validateSameOrigin } from "@/lib/security/http";
import { getBillingMode } from "@/lib/billing/catalog";
import { cancelRazorpayTestSubscription } from "@/lib/billing/razorpay";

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
      { error: "Test billing cancellation is unavailable while billing is disabled." },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: sub } = await admin
    .from("billing_subscriptions")
    .select("id, provider_subscription_id, status, current_period_end, paid_through_at")
    .eq("user_id", user.id)
    .in("status", ["active", "authenticated", "pending"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sub) {
    return noStoreJson(
      { error: "No active test subscription found for your account." },
      { status: 404 }
    );
  }

  try {
    const providerResult = await cancelRazorpayTestSubscription(
      sub.provider_subscription_id,
      true
    );

    const paidThroughIso =
      typeof providerResult.current_end === "number" &&
      providerResult.current_end > 0
        ? new Date(providerResult.current_end * 1000).toISOString()
        : sub.paid_through_at ?? sub.current_period_end;

    await admin
      .from("billing_subscriptions")
      .update({
        status: providerResult.status === "cancelled" ? "cancelled" : sub.status,
        cancel_at_cycle_end: true,
        paid_through_at: paidThroughIso,
        updated_at: new Date().toISOString(),
      })
      .eq("id", sub.id);

    return noStoreJson(
      {
        cancelled: true,
        cancelAtCycleEnd: true,
        paidThroughAt: paidThroughIso,
      },
      { status: 200 }
    );
  } catch {
    return noStoreJson(
      { error: "Could not cancel the test subscription with Razorpay." },
      { status: 502 }
    );
  }
}
