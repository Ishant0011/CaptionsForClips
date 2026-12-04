import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PRIVATE_PAGE_ROBOTS } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getUserBillingSummary } from "@/lib/billing/entitlements";
import { isPlanId } from "@/lib/billing/catalog";
import { BillingAccountView } from "@/components/BillingAccountView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Account Billing | ClipCaptions",
  robots: PRIVATE_PAGE_ROBOTS,
};

export default async function BillingPage(props: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const user = await getVerifiedUser();
  if (!user) {
    redirect("/login?mode=signin&next=/billing");
  }

  const searchParams = await props.searchParams;
  const preselectedPlanId = isPlanId(searchParams.plan)
    ? searchParams.plan
    : null;
  const summary = await getUserBillingSummary(user.id);

  return (
    <main className="min-h-screen bg-[#100E13]">
      <BillingAccountView
        initialSummary={summary}
        preselectedPlanId={preselectedPlanId}
      />
    </main>
  );
}
