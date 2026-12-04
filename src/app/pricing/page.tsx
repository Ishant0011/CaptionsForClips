import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { PricingSection } from "@/components/caption-poster/PricingSection";
import { getBillingMode } from "@/lib/billing/catalog";
import { SITE_NAME } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";
import "../caption-poster.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Pricing",
  description: `Monthly INR plans, caption minute allowances, and export quality ceilings for ${SITE_NAME}.`,
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const user = await getVerifiedUser();
  const billingMode = getBillingMode();

  return (
    <div className="cp cp-pricing-page">
      <header className="cp-pricing-nav">
        <nav className="cp-shell cp-pricing-nav-inner" aria-label="Pricing navigation">
          <div className="cp-pricing-nav-left">
            <Link
              className="cp-brand cp-footer-brand"
              href="/"
              prefetch={false}
              aria-label={`${SITE_NAME} home`}
            >
              <ClipCaptionsMark size={24} className="cp-footer-mark" />
              {SITE_NAME}
            </Link>
            <Link className="cp-pricing-back" href="/" prefetch={false}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to home</span>
            </Link>
          </div>
          <div className="cp-pricing-nav-right">
            <a href="/studio">Try the sample editor</a>
            {user ? (
              <>
                <a href="/projects">Projects</a>
                {user.email && (
                  <AccountMenu
                    userEmail={user.email}
                    compactMobile
                    compactDesktop
                  />
                )}
              </>
            ) : (
              <a className="cp-button" href="/login?mode=signin">
                Sign in
              </a>
            )}
          </div>
        </nav>
      </header>

      <main>
        <PricingSection
          billingMode={billingMode}
          isSignedIn={Boolean(user)}
          headingLevel="h1"
        />
      </main>

      <footer className="cp-footer">
        <div className="cp-shell cp-footer-grid">
          <div>
            <Link
              className="cp-brand cp-footer-brand"
              href="/"
              prefetch={false}
              aria-label={`${SITE_NAME} home`}
            >
              <ClipCaptionsMark size={24} className="cp-footer-mark" />
              {SITE_NAME}
            </Link>
            <p className="cp-footer-note">
              Word-timed captions styled for vertical clips and exported cleanly to MP4 or SRT.
            </p>
          </div>
          <nav className="cp-footer-col" aria-label="Product links">
            <h3>Product</h3>
            <Link href="/" prefetch={false}>Home</Link>
            <a href="/upload">Upload a clip</a>
            <a href="/studio">Try the sample editor</a>
            {user && <a href="/projects">Projects</a>}
            {user && <a href="/billing">Account billing</a>}
          </nav>
          <nav className="cp-footer-col" aria-label="Legal links">
            <h3>Policies</h3>
            <Link href="/privacy" prefetch={false}>Privacy</Link>
            <Link href="/terms" prefetch={false}>Terms</Link>
            <Link href="/copyright" prefetch={false}>Copyright</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
