import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { noStoreJson } from "@/lib/security/http";
import {
  mapRazorpayWebhookEvent,
  sha256Hex,
  verifyRazorpayWebhookSignature,
  type RazorpayWebhookPayload,
} from "@/lib/billing/razorpay";

const MAX_WEBHOOK_BYTES = 256 * 1024;

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return noStoreJson({ error: "Service unavailable." }, { status: 503 });
  }

  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return noStoreJson({ error: "Webhook verification not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  if (!rawBody || Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return noStoreJson({ error: "Invalid webhook payload size." }, { status: 400 });
  }

  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return noStoreJson({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let parsed: RazorpayWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return noStoreJson({ error: "Malformed JSON payload." }, { status: 400 });
  }

  const transition = mapRazorpayWebhookEvent(parsed);
  if (!transition) {
    // Acknowledge unhandled/non-subscription events cleanly after signature check
    return noStoreJson({ received: true, ignored: true }, { status: 200 });
  }

  const payloadHash = sha256Hex(rawBody);
  const eventId =
    request.headers.get("x-razorpay-event-id")?.trim() ||
    `${transition.eventType}:${transition.providerSubscriptionId}:${transition.eventCreatedAt}:${payloadHash.slice(0, 12)}`;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("apply_razorpay_webhook_event", {
    p_event_id: eventId,
    p_event_type: transition.eventType,
    p_provider_subscription_id: transition.providerSubscriptionId,
    p_payload_sha256: payloadHash,
    p_event_created_at: transition.eventCreatedAt,
    p_new_status: transition.newStatus,
    p_cancel_at_cycle_end: transition.cancelAtCycleEnd,
    p_current_period_start: transition.currentPeriodStart,
    p_current_period_end: transition.currentPeriodEnd,
    p_paid_through_at: transition.paidThroughAt,
  });

  if (error) {
    return noStoreJson({ error: "Webhook state update failed." }, { status: 500 });
  }

  return noStoreJson({ received: true, result: data }, { status: 200 });
}
