"use client";

import { useState } from "react";
import Link from "next/link";
import { BILLING_PLANS, type PlanId } from "@/lib/billing/catalog";
import type { UserBillingSummary } from "@/lib/billing/entitlements";

interface BillingAccountViewProps {
  initialSummary: UserBillingSummary;
  preselectedPlanId?: PlanId | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function BillingAccountView({
  initialSummary,
  preselectedPlanId = null,
}: BillingAccountViewProps) {
  const [summary, setSummary] = useState<UserBillingSummary>(initialSummary);
  const [selectedPlan, setSelectedPlan] = useState<Exclude<PlanId, "first_cut">>(
    preselectedPlanId && preselectedPlanId !== "first_cut"
      ? preselectedPlanId
      : "match_cut"
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isTestMode = summary.billingMode === "test";
  const paidPlans = BILLING_PLANS.filter((p) => p.id !== "first_cut");
  const chosenPlan =
    paidPlans.find((p) => p.id === selectedPlan) ?? paidPlans[1];
  const usagePct = Math.min(
    100,
    Math.round(
      (summary.usedSeconds / Math.max(1, summary.effectivePlan.captionSeconds)) *
        100
    )
  );

  async function refreshSummary() {
    const res = await fetch("/api/billing/summary", { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as UserBillingSummary;
      setSummary(next);
    }
  }

  async function handleStartTestCheckout() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: chosenPlan.id }),
      });
      const data = (await res.json()) as {
        error?: string;
        hostedCheckoutUrl?: string | null;
        subscriptionId?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not start Test Mode checkout.");
        return;
      }
      if (data.hostedCheckoutUrl) {
        window.location.assign(data.hostedCheckoutUrl);
        return;
      }
      setMessage(
        `Test subscription ${data.subscriptionId ?? ""} created. Complete payment in Razorpay hosted checkout to activate.`
      );
      await refreshSummary();
    } catch {
      setError("Network error starting test checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelSubscription() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = (await res.json()) as {
        error?: string;
        paidThroughAt?: string | null;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not cancel test subscription.");
        return;
      }
      setMessage(
        data.paidThroughAt
          ? `Test subscription cancelled. Paid access stays active through ${formatDate(data.paidThroughAt)}.`
          : "Test subscription cancelled."
      );
      await refreshSummary();
    } catch {
      setError("Network error cancelling test subscription.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReconcile() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/reconcile", { method: "POST" });
      const data = (await res.json()) as { error?: string; status?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not reconcile subscription status.");
        return;
      }
      setMessage(`Synced status from Razorpay Test Mode: ${data.status ?? "ok"}.`);
      await refreshSummary();
    } catch {
      setError("Network error reconciling subscription.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-10 text-[#FEF8E8]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#383043] pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#B59ED8]">
            Account Billing
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Plan &amp; Caption Minutes
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/pricing"
            className="rounded-xl border border-[#383043] bg-[#1B1722] px-4 py-2 text-xs font-semibold text-[#D6C9EE] transition hover:border-[#B59ED8]"
          >
            View plans
          </Link>
          <Link
            href="/projects"
            className="rounded-xl border border-[#383043] bg-[#1B1722] px-4 py-2 text-xs font-semibold text-[#FEF8E8] transition hover:border-[#B59ED8]"
          >
            Back to Projects
          </Link>
        </div>
      </div>

      {/* Current Plan & Monthly Usage */}
      <section className="rounded-2xl border border-[#383043] bg-[#1B1722] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider text-[#CAC4CD]">
              Current Plan
            </span>
            <h2 className="mt-1 text-xl font-bold text-[#FEF8E8]">
              {summary.effectivePlan.name}{" "}
              <span className="text-sm font-medium text-[#B59ED8]">
                ({summary.effectivePlan.priceLabelInr}
                {summary.effectivePlan.id !== "first_cut" ? "/month" : ""})
              </span>
            </h2>
            <p className="mt-1 text-sm text-[#CAC4CD]">
              {summary.effectivePlan.maxExportLabel} &middot;{" "}
              {summary.effectivePlan.allowSavedPresets
                ? "Saved presets enabled"
                : "Built-in presets"}
              {summary.effectivePlan.allowTransparentMov
                ? " · Transparent MOV enabled"
                : ""}
            </p>
          </div>

          {summary.subscription && (
            <div className="text-right text-xs text-[#CAC4CD]">
              <div>
                Status:{" "}
                <strong className="uppercase text-[#FEF8E8]">
                  {summary.subscription.status}
                </strong>
              </div>
              <div className="mt-1">
                {summary.subscription.cancelAtCycleEnd
                  ? `Ends on ${formatDate(summary.subscription.paidThroughAt ?? summary.subscription.currentPeriodEnd)}`
                  : `Renews on ${formatDate(summary.subscription.currentPeriodEnd)}`}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs text-[#CAC4CD]">
            <span>
              Caption minutes used ({summary.periodKey}):{" "}
              <strong className="text-[#FEF8E8]">
                {summary.usedMinutes} / {summary.allowanceMinutes} min
              </strong>
            </span>
            <span>
              <strong className="text-[#B59ED8]">
                {summary.remainingMinutes} min
              </strong>{" "}
              remaining
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#120F14]">
            <div
              className="h-full rounded-full bg-[#B59ED8] transition-all"
              style={{ width: `${usagePct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[#CAC4CD]">
            Caption minutes are measured from media submitted for transcription.
            The guest sample editor does not count against this allowance.
          </p>
        </div>

        {summary.subscription && isTestMode && (
          <div className="mt-5 flex flex-wrap gap-3 border-t border-[#383043] pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleReconcile}
              className="rounded-xl border border-[#4A4059] bg-[#241E2C] px-4 py-2 text-xs font-semibold text-[#FEF8E8] transition hover:border-[#B59ED8] disabled:opacity-50"
            >
              Sync Razorpay status
            </button>
            {summary.subscription.status === "active" &&
              !summary.subscription.cancelAtCycleEnd && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancelSubscription}
                  className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  Cancel test subscription
                </button>
              )}
          </div>
        )}
      </section>

      {/* India Test Mode Upgrade / Pre-Checkout Disclosure */}
      <section className="rounded-2xl border border-[#383043] bg-[#1B1722] p-6">
        <h2 className="text-lg font-bold text-[#FEF8E8]">
          India Monthly Plans (Razorpay Test Mode)
        </h2>
        <p className="mt-1 text-sm text-[#CAC4CD]">
          {isTestMode
            ? "Select a monthly INR plan below to open Razorpay hosted Test Mode checkout. Paid entitlements activate only after verified Razorpay billing confirmation."
            : "India Test Mode checkout is currently disabled on this environment. Plan tiers below are shown for reference only; live charging is off."}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {paidPlans.map((plan) => {
            const active = selectedPlan === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setSelectedPlan(plan.id as Exclude<PlanId, "first_cut">)
                }
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-[#B59ED8] bg-[#241E2C]"
                    : "border-[#383043] bg-[#14111B] hover:border-[#554262]"
                }`}
              >
                <span className="text-sm font-bold text-[#FEF8E8]">
                  {plan.name}
                </span>
                <span className="mt-1 text-lg font-extrabold text-[#B59ED8]">
                  {plan.priceLabelInr}
                  <span className="text-xs font-normal text-[#CAC4CD]">
                    {" "}
                    / month
                  </span>
                </span>
                <span className="mt-1 text-xs text-[#CAC4CD]">
                  {plan.captionMinutes} min &middot; {plan.maxExportLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pre-checkout disclosure */}
        <div className="mt-5 rounded-xl border border-[#383043] bg-[#120F17] p-4 text-xs leading-relaxed text-[#CAC4CD]">
          <strong className="text-[#FEF8E8]">Before you check out:</strong>{" "}
          {chosenPlan.name} is{" "}
          <strong className="text-[#FEF8E8]">
            {chosenPlan.priceLabelInr}/month (INR)
          </strong>
          , billed monthly via Razorpay hosted checkout until cancelled. You can
          cancel anytime from this <code className="text-[#D6C9EE]">/billing</code>{" "}
          page; paid access continues through your verified paid-through date.
        </div>

        {message && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-[#B59ED8]/40 bg-[#B59ED8]/10 px-4 py-2.5 text-xs text-[#FEF8E8]"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
          >
            {error}
          </p>
        )}

        <div className="mt-5">
          {isTestMode ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartTestCheckout}
              className="rounded-xl bg-[#B59ED8] px-5 py-2.5 text-sm font-bold text-[#151019] transition hover:bg-[#C4B0E3] disabled:opacity-50"
            >
              {busy ? "Starting test checkout..." : `Test checkout — ${chosenPlan.name}`}
            </button>
          ) : (
            <span className="inline-flex rounded-xl border border-[#383043] bg-[#14111B] px-4 py-2.5 text-xs font-semibold text-[#CAC4CD]">
              Test checkout disabled (configure Razorpay Test Mode keys to enable)
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
