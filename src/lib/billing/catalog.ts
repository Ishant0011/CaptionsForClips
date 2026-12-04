export type PlanId = "first_cut" | "jump_cut" | "match_cut" | "master_cut";

export type BillingMode = "disabled" | "test";

export interface BillingPlan {
  id: PlanId;
  name: string;
  /** Integer INR minor units (paise). 0 for Free. */
  amountInrPaise: number;
  /** Formatted monthly INR display label (India checkout flow only). */
  priceLabelInr: string;
  interval: "monthly";
  captionMinutes: number;
  captionSeconds: number;
  maxExportShortEdgePx: 720 | 1080 | 2160;
  maxExportLabel: string;
  allowSavedPresets: boolean;
  allowTransparentMov: boolean;
  emphasized?: boolean;
  emphasisNote?: string;
  providerPlanEnvKey?: string;
  highlights: readonly string[];
}

/**
 * Single server-owned pricing and entitlement catalog.
 * Browsers may submit only a `planId`; prices, allowances, export caps,
 * and provider plan IDs are resolved strictly on the server.
 */
export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "first_cut",
    name: "First Cut",
    amountInrPaise: 0,
    priceLabelInr: "Free",
    interval: "monthly",
    captionMinutes: 5,
    captionSeconds: 5 * 60,
    maxExportShortEdgePx: 720,
    maxExportLabel: "MP4 up to 720p",
    allowSavedPresets: false,
    allowTransparentMov: false,
    highlights: [
      "5 caption minutes / month",
      "MP4 export up to 720p (source ceiling)",
      "Editable SRT download included",
    ],
  },
  {
    id: "jump_cut",
    name: "Jump Cut",
    amountInrPaise: 49900,
    priceLabelInr: "₹499",
    interval: "monthly",
    captionMinutes: 60,
    captionSeconds: 60 * 60,
    maxExportShortEdgePx: 1080,
    maxExportLabel: "MP4 up to 1080p",
    allowSavedPresets: false,
    allowTransparentMov: false,
    providerPlanEnvKey: "RAZORPAY_PLAN_JUMP_CUT",
    highlights: [
      "60 caption minutes / month",
      "MP4 export up to 1080p (source ceiling)",
      "Editable SRT download included",
    ],
  },
  {
    id: "match_cut",
    name: "Match Cut",
    amountInrPaise: 79900,
    priceLabelInr: "₹799",
    interval: "monthly",
    captionMinutes: 120,
    captionSeconds: 120 * 60,
    maxExportShortEdgePx: 1080,
    maxExportLabel: "MP4 up to 1080p",
    allowSavedPresets: true,
    allowTransparentMov: false,
    emphasized: true,
    emphasisNote: "Twice the minutes of Jump Cut",
    providerPlanEnvKey: "RAZORPAY_PLAN_MATCH_CUT",
    highlights: [
      "120 caption minutes / month",
      "MP4 export up to 1080p (source ceiling)",
      "Saved caption presets across projects",
    ],
  },
  {
    id: "master_cut",
    name: "Master Cut",
    amountInrPaise: 119900,
    priceLabelInr: "₹1,199",
    interval: "monthly",
    captionMinutes: 180,
    captionSeconds: 180 * 60,
    maxExportShortEdgePx: 2160,
    maxExportLabel: "MP4 up to 4K",
    allowSavedPresets: true,
    allowTransparentMov: true,
    providerPlanEnvKey: "RAZORPAY_PLAN_MASTER_CUT",
    highlights: [
      "180 caption minutes / month",
      "MP4 up to 4K where source & pipeline support it",
      "Saved presets + transparent ProRes 4444 MOV",
    ],
  },
] as const;

export const BILLING_PLAN_MAP: Record<PlanId, BillingPlan> = {
  first_cut: BILLING_PLANS[0],
  jump_cut: BILLING_PLANS[1],
  match_cut: BILLING_PLANS[2],
  master_cut: BILLING_PLANS[3],
};

export function isPlanId(value: unknown): value is PlanId {
  return (
    value === "first_cut" ||
    value === "jump_cut" ||
    value === "match_cut" ||
    value === "master_cut"
  );
}

export function isPaidPlanId(
  value: unknown
): value is Exclude<PlanId, "first_cut"> {
  return value === "jump_cut" || value === "match_cut" || value === "master_cut";
}

export function getPlanById(planId: PlanId): BillingPlan {
  return BILLING_PLAN_MAP[planId];
}

/**
 * Live charging is strictly off by default.
 * Only explicit `RAZORPAY_BILLING_MODE=test` with a verified `rzp_test_*` key ID
 * and server secret enables India Test Mode checkout.
 */
export function getBillingMode(): BillingMode {
  const mode = process.env.RAZORPAY_BILLING_MODE?.trim().toLowerCase();
  if (mode !== "test") return "disabled";
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keyId.startsWith("rzp_test_") || !keySecret) {
    return "disabled";
  }
  return "test";
}

export function getProviderPlanId(
  planId: Exclude<PlanId, "first_cut">
): string | null {
  const envKey = BILLING_PLAN_MAP[planId].providerPlanEnvKey;
  if (!envKey) return null;
  const val = process.env[envKey]?.trim();
  return val ? val : null;
}

export function getUtcMonthPeriodKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
