import { BILLING_PLANS, type BillingMode } from "@/lib/billing/catalog";

interface PricingSectionProps {
  billingMode: BillingMode;
  isSignedIn: boolean;
  headingLevel?: "h1" | "h2";
}

export function PricingSection({
  billingMode,
  isSignedIn,
  headingLevel = "h2",
}: PricingSectionProps) {
  const isTestMode = billingMode === "test";
  const Heading = headingLevel;

  return (
    <section
      className="cp-section cp-pricing"
      id="pricing"
      data-testid="standalone-pricing"
    >
      <div className="cp-shell">
        <div className="cp-pricing-header">
          <Heading>Pricing</Heading>
          <p>
            Monthly INR plans for India checkout. Caption minutes are measured
            from the duration of media submitted for transcription.
          </p>
          {!isTestMode && (
            <p className="cp-pricing-availability" role="status">
              Paid checkout is currently disabled while India billing is in
              review. First Cut and the guest sample editor are live today.
            </p>
          )}
        </div>

        <div className="cp-pricing-grid">
          {BILLING_PLANS.map((plan) => {
            const isPaid = plan.id !== "first_cut";
            const checkoutHref = isSignedIn
              ? `/billing?plan=${plan.id}`
              : `/login?mode=signin&next=${encodeURIComponent(`/billing?plan=${plan.id}`)}`;

            return (
              <article
                key={plan.id}
                data-testid={`pricing-card-${plan.id}`}
                className={
                  plan.emphasized
                    ? "cp-pricing-card is-emphasized"
                    : "cp-pricing-card"
                }
              >
                <div className="cp-pricing-top">
                  <div className="cp-pricing-title-row">
                    <h3>{plan.name}</h3>
                    {plan.emphasisNote && (
                      <span className="cp-pricing-badge">
                        {plan.emphasisNote}
                      </span>
                    )}
                  </div>

                  {/* Identical aligned slot on every card: Price -> Minutes -> Export ceiling (shown once) */}
                  <div className="cp-pricing-price">
                    <span className="cp-pricing-amount">
                      {plan.priceLabelInr}
                    </span>
                    {isPaid && (
                      <span className="cp-pricing-interval">/ month</span>
                    )}
                  </div>

                  <dl className="cp-pricing-metrics">
                    <div>
                      <dt>Caption minutes</dt>
                      <dd>{plan.captionMinutes} min / month</dd>
                    </div>
                    <div>
                      <dt>Export ceiling</dt>
                      <dd>
                        {plan.id === "master_cut"
                          ? "MP4 up to 4K (where supported)"
                          : plan.maxExportLabel}
                      </dd>
                    </div>
                  </dl>
                </div>

                <ul className="cp-pricing-list">
                  {plan.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <div className="cp-pricing-action">
                  {!isPaid ? (
                    <a className="cp-button cp-primary cp-pricing-btn" href="/upload">
                      Start with First Cut
                    </a>
                  ) : isTestMode ? (
                    <a
                      className={
                        plan.emphasized
                          ? "cp-button cp-primary cp-pricing-btn"
                          : "cp-button cp-pricing-btn"
                      }
                      href={checkoutHref}
                    >
                      Test checkout
                    </a>
                  ) : (
                    <span
                      className="cp-pricing-status"
                      data-testid={`pricing-unavailable-${plan.id}`}
                    >
                      Checkout disabled
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="cp-pricing-footnotes">
          <div className="cp-pricing-guest-box">
            <div>
              <strong>Want to try the editor before signing in?</strong>
              <p>
                The guest sample editor runs locally in your browser without an
                account and does not use your signed-in First Cut monthly
                allowance.
              </p>
            </div>
            <a className="cp-button" href="/studio">
              Try the sample editor
            </a>
          </div>

          <p className="cp-pricing-notes">
            Export quality is a maximum ceiling — smaller source clips keep
            their original resolution and are not automatically upscaled.
            {isTestMode
              ? " Razorpay India Test Mode is enabled for approved testers; live charging is off."
              : " Live charging is disabled."}
          </p>
        </div>
      </div>
    </section>
  );
}
