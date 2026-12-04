import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  noStoreJson,
  readBoundedJson,
  validateSameOrigin,
} from "@/lib/security/http";
import {
  getBillingMode,
  getPlanById,
  getProviderPlanId,
  isPaidPlanId,
} from "@/lib/billing/catalog";
import { createRazorpayTestSubscription } from "@/lib/billing/razorpay";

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
      {
        error: "India Test Mode checkout is currently disabled on this server.",
        code: "billing_disabled",
      },
      { status: 503 }
    );
  }

  const parsed = await readBoundedJson<Record<string, unknown>>(request, 4 * 1024);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }

  // Strictly reject client-supplied prices, amounts, or provider plan IDs
  const body = parsed.data;
  if (
    "amount" in body ||
    "amountInrPaise" in body ||
    "price" in body ||
    "providerPlanId" in body
  ) {
    return noStoreJson(
      { error: "Pricing and provider plans are controlled strictly by the server." },
      { status: 400 }
    );
  }

  if (!isPaidPlanId(body.planId)) {
    return noStoreJson(
      { error: "Select a valid paid plan (jump_cut, match_cut, or master_cut)." },
      { status: 400 }
    );
  }

  const plan = getPlanById(body.planId);
  const providerPlanId = getProviderPlanId(body.planId);
  if (!providerPlanId) {
    return noStoreJson(
      {
        error: `Test billing for ${plan.name} is temporarily unavailable (provider plan mapping not configured).`,
        code: "provider_plan_unconfigured",
      },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();

  // Prevent duplicate active or in-flight subscriptions for the same signed-in owner
  const { data: existingSub } = await admin
    .from("billing_subscriptions")
    .select("id, plan_id, status, provider_subscription_id")
    .eq("user_id", user.id)
    .in("status", ["created", "authenticated", "active", "pending"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingSub) {
    return noStoreJson(
      {
        error:
          existingSub.status === "active"
            ? "You already have an active subscription. Manage or cancel it in Account Billing first."
            : "A test checkout is already in progress for your account. Reconcile or complete it in Account Billing.",
        code: "duplicate_subscription",
        existingStatus: existingSub.status,
      },
      { status: 409 }
    );
  }

  try {
    const { keyId, subscription } = await createRazorpayTestSubscription({
      providerPlanId,
      userId: user.id,
      planId: plan.id,
    });

    const { error: insertError } = await admin
      .from("billing_subscriptions")
      .insert({
        user_id: user.id,
        plan_id: plan.id,
        provider: "razorpay",
        provider_subscription_id: subscription.id,
        provider_plan_id: providerPlanId,
        status: "created",
        cancel_at_cycle_end: false,
      });

    if (insertError) {
      return noStoreJson(
        { error: "Could not record test subscription state." },
        { status: 500 }
      );
    }

    // Paid access is NEVER granted here — only verified Razorpay webhooks/reconciliation activate entitlements.
    return noStoreJson(
      {
        mode: "test",
        keyId,
        subscriptionId: subscription.id,
        hostedCheckoutUrl: subscription.short_url ?? null,
        plan: {
          id: plan.id,
          name: plan.name,
          amountInrPaise: plan.amountInrPaise,
          priceLabelInr: plan.priceLabelInr,
          interval: plan.interval,
        },
        disclosure: {
          amountLabel: `${plan.priceLabelInr}/month (INR, Test Mode)`,
          renewalTerms: "Renews monthly in Razorpay Test Mode until cancelled.",
          cancellationRoute: "/billing",
        },
      },
      { status: 201 }
    );
  } catch {
    return noStoreJson(
      { error: "Unable to initialize Razorpay Test Mode checkout." },
      { status: 502 }
    );
  }
}
