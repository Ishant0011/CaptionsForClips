import crypto from "node:crypto";
import { getBillingMode, type PlanId } from "./catalog";

export type SubscriptionStatus =
  | "created"
  | "authenticated"
  | "active"
  | "pending"
  | "halted"
  | "cancelled"
  | "completed"
  | "expired";

export interface RazorpayWebhookPayload {
  event?: string;
  created_at?: number;
  payload?: {
    subscription?: {
      entity?: {
        id?: string;
        plan_id?: string;
        status?: string;
        current_start?: number | null;
        current_end?: number | null;
        ended_at?: number | null;
        charge_at?: number | null;
        notes?: Record<string, string>;
      };
    };
  };
}

export interface MappedWebhookTransition {
  eventType: string;
  providerSubscriptionId: string;
  newStatus: SubscriptionStatus;
  cancelAtCycleEnd: boolean | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  paidThroughAt: string | null;
  eventCreatedAt: number;
}

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

/**
 * Verifies Razorpay webhook HMAC-SHA256 signature strictly against the raw UTF-8 body.
 * Never parses JSON before signature verification.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  webhookSecret: string | undefined = process.env.RAZORPAY_WEBHOOK_SECRET
): boolean {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(signatureHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sha256Hex(rawBody: string): string {
  return crypto.createHash("sha256").update(rawBody, "utf8").digest("hex");
}

function unixToIso(seconds: number | null | undefined): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return new Date(seconds * 1000).toISOString();
}

/**
 * Maps a verified Razorpay Subscription webhook payload into a deterministic
 * server state transition. Note: `subscription.authenticated` (mandate approved)
 * NEVER activates paid entitlements — only verified charge/activation events
 * (`subscription.activated`, `subscription.charged`) grant paid access.
 */
export function mapRazorpayWebhookEvent(
  payload: RazorpayWebhookPayload
): MappedWebhookTransition | null {
  const eventType = typeof payload.event === "string" ? payload.event : "";
  const sub = payload.payload?.subscription?.entity;
  const providerSubscriptionId =
    typeof sub?.id === "string" ? sub.id.trim() : "";

  if (!eventType || !providerSubscriptionId) return null;

  const eventCreatedAt =
    typeof payload.created_at === "number" && Number.isFinite(payload.created_at)
      ? Math.floor(payload.created_at)
      : Math.floor(Date.now() / 1000);

  const periodStart = unixToIso(sub?.current_start);
  const periodEnd = unixToIso(sub?.current_end);

  switch (eventType) {
    case "subscription.authenticated":
      // Mandate approved, NOT yet charged — keep as authenticated (no paid access yet)
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "authenticated",
        cancelAtCycleEnd: null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: null,
        eventCreatedAt,
      };
    case "subscription.activated":
    case "subscription.charged":
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "active",
        cancelAtCycleEnd: false,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: periodEnd,
        eventCreatedAt,
      };
    case "subscription.pending":
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "pending",
        cancelAtCycleEnd: null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: null,
        eventCreatedAt,
      };
    case "subscription.halted":
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "halted",
        cancelAtCycleEnd: null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: null,
        eventCreatedAt,
      };
    case "subscription.cancelled":
      // Preserve paid_through_at when Razorpay reports a future current_end
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "cancelled",
        cancelAtCycleEnd: true,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: periodEnd,
        eventCreatedAt,
      };
    case "subscription.completed":
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "completed",
        cancelAtCycleEnd: true,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: periodEnd,
        eventCreatedAt,
      };
    case "subscription.expired":
      return {
        eventType,
        providerSubscriptionId,
        newStatus: "expired",
        cancelAtCycleEnd: true,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        paidThroughAt: null,
        eventCreatedAt,
      };
    default:
      return null;
  }
}

function getRazorpayTestAuthHeader(): { keyId: string; authHeader: string } {
  if (getBillingMode() !== "test") {
    throw new Error("Razorpay Test Mode billing is disabled.");
  }
  const keyId = process.env.RAZORPAY_KEY_ID!.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET!.trim();
  const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return { keyId, authHeader: `Basic ${token}` };
}

export interface RazorpaySubscriptionCreateResult {
  id: string;
  status: string;
  short_url?: string;
  plan_id: string;
}

export async function createRazorpayTestSubscription(params: {
  providerPlanId: string;
  userId: string;
  planId: PlanId;
}): Promise<{ keyId: string; subscription: RazorpaySubscriptionCreateResult }> {
  const { keyId, authHeader } = getRazorpayTestAuthHeader();
  const res = await fetch(`${RAZORPAY_API_BASE}/subscriptions`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: params.providerPlanId,
      total_count: 12,
      customer_notify: 1,
      notes: {
        app_user_id: params.userId,
        app_plan_id: params.planId,
        env: "test",
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Razorpay subscription create failed (${res.status}).`);
  }

  const subscription = (await res.json()) as RazorpaySubscriptionCreateResult;
  return { keyId, subscription };
}

export async function fetchRazorpayTestSubscription(
  providerSubscriptionId: string
): Promise<{
  id: string;
  status: SubscriptionStatus;
  current_start?: number | null;
  current_end?: number | null;
}> {
  const { authHeader } = getRazorpayTestAuthHeader();
  const res = await fetch(
    `${RAZORPAY_API_BASE}/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
    {
      method: "GET",
      headers: { Authorization: authHeader },
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`Razorpay subscription fetch failed (${res.status}).`);
  }
  return (await res.json()) as {
    id: string;
    status: SubscriptionStatus;
    current_start?: number | null;
    current_end?: number | null;
  };
}

export async function cancelRazorpayTestSubscription(
  providerSubscriptionId: string,
  cancelAtCycleEnd = true
): Promise<{
  id: string;
  status: SubscriptionStatus;
  current_end?: number | null;
}> {
  const { authHeader } = getRazorpayTestAuthHeader();
  const res = await fetch(
    `${RAZORPAY_API_BASE}/subscriptions/${encodeURIComponent(providerSubscriptionId)}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Razorpay subscription cancel failed (${res.status}).`);
  }
  return (await res.json()) as {
    id: string;
    status: SubscriptionStatus;
    current_end?: number | null;
  };
}
