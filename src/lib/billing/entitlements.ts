import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getBillingMode,
  getPlanById,
  getUtcMonthPeriodKey,
  isPlanId,
  type BillingMode,
  type BillingPlan,
  type PlanId,
} from "./catalog";
import type { SubscriptionStatus } from "./razorpay";
import type { ExportFormat, ExportResolutionTier } from "@/lib/exports";

export interface SubscriptionSnapshot {
  id: string;
  planId: PlanId;
  providerSubscriptionId: string;
  status: SubscriptionStatus;
  cancelAtCycleEnd: boolean;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  paidThroughAt: string | null;
}

export interface UserBillingSummary {
  billingMode: BillingMode;
  effectivePlan: BillingPlan;
  subscription: SubscriptionSnapshot | null;
  periodKey: string;
  usedSeconds: number;
  usedMinutes: number;
  remainingMinutes: number;
  allowanceMinutes: number;
}

/**
 * Determines whether a subscription grants paid entitlements at `now`.
 * - `active` always grants paid access.
 * - `cancelled` or `completed` retains paid access ONLY through a verified future `paidThroughAt`.
 * - `created`, `authenticated`, `pending`, `halted`, `expired` NEVER grant paid access.
 */
export function resolveEffectivePlanId(
  subscription: SubscriptionSnapshot | null,
  now: Date = new Date()
): PlanId {
  if (!subscription) return "first_cut";
  if (subscription.status === "active") {
    return subscription.planId;
  }
  if (
    (subscription.status === "cancelled" ||
      subscription.status === "completed") &&
    subscription.paidThroughAt
  ) {
    const paidThrough = Date.parse(subscription.paidThroughAt);
    if (Number.isFinite(paidThrough) && paidThrough > now.getTime()) {
      return subscription.planId;
    }
  }
  return "first_cut";
}

export function checkExportEntitlement(params: {
  plan: BillingPlan;
  format: ExportFormat;
  resolutionTier: ExportResolutionTier;
  resolvedShortEdgePx: number;
}): { ok: true } | { ok: false; error: string; status: number } {
  if (params.format === "mov_alpha" && !params.plan.allowTransparentMov) {
    return {
      ok: false,
      status: 403,
      error: `Transparent MOV export requires Master Cut (current plan: ${params.plan.name}).`,
    };
  }

  if (
    params.format === "mp4" &&
    params.resolvedShortEdgePx > params.plan.maxExportShortEdgePx
  ) {
    return {
      ok: false,
      status: 403,
      error: `${params.plan.name} supports MP4 exports up to ${params.plan.maxExportShortEdgePx}p. Requested ${params.resolutionTier} exceeds your plan ceiling.`,
    };
  }

  return { ok: true };
}

export function checkSavedPresetEntitlement(
  plan: BillingPlan
): { ok: true } | { ok: false; error: string; status: number } {
  if (!plan.allowSavedPresets) {
    return {
      ok: false,
      status: 403,
      error: `Saved caption presets require Match Cut or Master Cut (current plan: ${plan.name}).`,
    };
  }
  return { ok: true };
}

export async function getUserBillingSummary(
  userId: string
): Promise<UserBillingSummary> {
  const billingMode = getBillingMode();
  const periodKey = getUtcMonthPeriodKey();
  let subscription: SubscriptionSnapshot | null = null;
  let usedSeconds = 0;

  try {
    const admin = createSupabaseAdminClient();
    const { data: subRow, error: subErr } = await admin
      .from("billing_subscriptions")
      .select(
        "id, plan_id, provider_subscription_id, status, cancel_at_cycle_end, current_period_start, current_period_end, paid_through_at"
      )
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!subErr && subRow && isPlanId(subRow.plan_id)) {
      subscription = {
        id: subRow.id,
        planId: subRow.plan_id,
        providerSubscriptionId: subRow.provider_subscription_id,
        status: subRow.status as SubscriptionStatus,
        cancelAtCycleEnd: Boolean(subRow.cancel_at_cycle_end),
        currentPeriodStart: subRow.current_period_start,
        currentPeriodEnd: subRow.current_period_end,
        paidThroughAt: subRow.paid_through_at,
      };
    }

    const { data: ledgerRows, error: ledgerErr } = await admin
      .from("caption_minute_ledger")
      .select("status, reserved_seconds, committed_seconds")
      .eq("user_id", userId)
      .eq("period_key", periodKey)
      .in("status", ["reserved", "committed"]);

    if (!ledgerErr && Array.isArray(ledgerRows)) {
      for (const row of ledgerRows) {
        if (row.status === "committed") {
          usedSeconds += Number(row.committed_seconds ?? row.reserved_seconds ?? 0);
        } else if (row.status === "reserved") {
          usedSeconds += Number(row.reserved_seconds ?? 0);
        }
      }
    }
  } catch {
    // Graceful fallback to First Cut when billing tables are not yet migrated in a staging DB
  }

  const effectivePlan = getPlanById(resolveEffectivePlanId(subscription));
  const usedMinutes = Math.round((usedSeconds / 60) * 10) / 10;
  const remainingMinutes = Math.max(
    0,
    Math.round(((effectivePlan.captionSeconds - usedSeconds) / 60) * 10) / 10
  );

  return {
    billingMode,
    effectivePlan,
    subscription,
    periodKey,
    usedSeconds,
    usedMinutes,
    remainingMinutes,
    allowanceMinutes: effectivePlan.captionMinutes,
  };
}

/**
 * Reserves caption minutes atomically at the protected ingest boundary.
 * - Uses Postgres advisory transaction lock via `reserve_caption_minutes` RPC so
 *   concurrent requests cannot overspend the monthly allowance.
 * - Idempotent on `jobKey` so retries of the same job never double-consume.
 * - Releases reserved minutes if the subsequent enqueue fails.
 */
export async function reserveTranscriptionMinutes(params: {
  userId: string;
  jobKey: string;
  projectId: string;
  assetId: string;
  durationSeconds: number;
}): Promise<
  | { ok: true; enforced: boolean }
  | { ok: false; status: number; error: string }
> {
  const summary = await getUserBillingSummary(params.userId);
  const requestedSeconds = Math.max(1, Math.ceil(params.durationSeconds));

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("reserve_caption_minutes", {
      p_user_id: params.userId,
      p_period_key: summary.periodKey,
      p_job_key: params.jobKey,
      p_project_id: params.projectId,
      p_asset_id: params.assetId,
      p_requested_seconds: requestedSeconds,
      p_allowance_seconds: summary.effectivePlan.captionSeconds,
    });

    if (error) {
      // If migration is not yet applied in this environment, do not break existing ingest
      if (error.code === "42883" || error.message?.includes("reserve_caption_minutes")) {
        return { ok: true, enforced: false };
      }
      return {
        ok: false,
        status: 503,
        error: "Could not verify caption-minute allowance right now.",
      };
    }

    const result = data as { ok?: boolean; reason?: string } | null;
    if (result && result.ok === false && result.reason === "allowance_exceeded") {
      return {
        ok: false,
        status: 403,
        error: `This clip exceeds your remaining ${summary.effectivePlan.name} allowance (${summary.remainingMinutes} of ${summary.allowanceMinutes} caption minutes left this month).`,
      };
    }

    return { ok: true, enforced: true };
  } catch {
    return { ok: true, enforced: false };
  }
}

export async function releaseTranscriptionReservation(
  userId: string,
  jobKey: string,
  reason: string
): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    await admin.rpc("release_caption_minute_reservation", {
      p_user_id: userId,
      p_job_key: jobKey,
      p_reason: reason,
    });
  } catch {
    // Best-effort release
  }
}
