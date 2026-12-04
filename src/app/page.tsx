import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { HOMEPAGE_TITLE, SITE_DESCRIPTION, SITE_NAME, getPublicOrigin } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";
import { HeroPoster } from "@/components/caption-poster/HeroPoster";
import { PosterDemos } from "@/components/caption-poster/PosterDemos";
import { PricingSection } from "@/components/caption-poster/PricingSection";
import { getBillingMode } from "@/lib/billing/catalog";
import manifest from "@/components/caption-poster/manifest.json";
import "./caption-poster.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: HOMEPAGE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const faq = [
  [
    "signin",
    "Can I try it first?",
    "Yes. Try the homepage demos and edit the built-in clip in Sample Studio without an account. Sign in to upload your own footage or save a project.",
  ],
  [
    "formats",
    "Which files can I upload?",
    "Upload MP4, MOV, MP3, or WAV up to 150 MiB and 3 minutes. Audio-only files get a vertical stage for MP4 export.",
  ],
  [
    "editing",
    "Can I edit words and timing?",
    "Yes. Correct transcript text, adjust cue and word timing, and change caption placement in the project editor.",
  ],
  [
    "export",
    "What is the difference between MP4 and SRT?",
    "MP4 renders your chosen caption style directly into the video so it plays anywhere without a separate subtitle file. SRT exports editable subtitle text and timing for video editors and platforms that support separate subtitle tracks.",
  ],
  [
    "privacy",
    "How is footage handled?",
    "Uploads and rendered exports use private storage. The app checks project ownership before issuing short-lived media links. The homepage demos use prepared local samples.",
  ],
] as const;

export default async function HomePage() {
  const user = await getVerifiedUser();
  const billingMode = getBillingMode();
  const website = { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: getPublicOrigin(), description: SITE_DESCRIPTION };

  return (
    <div className="cp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <header className="cp-header">
        <nav className="cp-shell" aria-label="Main navigation">
          <Link className="cp-brand" href="/" prefetch={false} aria-label="ClipCaptions home">
            <ClipCaptionsMark size={24} className="cp-brand-mark" />
            ClipCaptions
          </Link>
          <div className="cp-nav">
            <a href="#how-it-works">How it works</a>
            <a href="#pricing">Pricing</a>
            {user ? <><a className="cp-nav-action" href="/projects">Projects</a>{user.email && <AccountMenu userEmail={user.email} compactMobile compactDesktop />}</> : <a className="cp-nav-action" href="/login?mode=signin">Sign in</a>}
          </div>
        </nav>
      </header>
      <main>
        <HeroPoster />
        <PosterDemos />
        <PricingSection billingMode={billingMode} isSignedIn={Boolean(user)} />
        <section id="faq" className="cp-section cp-faq">
          <div className="cp-shell cp-faq-layout">
            <div className="cp-faq-intro">
              <h2>Before you upload.</h2>
              <p>Plain answers on trying it first, file limits, editing, MP4 vs. SRT, and private footage.</p>
            </div>
            <div className="cp-faq-list">
              {faq.map(([id, question, answer]) => (
                <details key={id} id={`faq-${id}`} open={id === "privacy" || undefined}>
                  <summary>{question}</summary><p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="cp-section cp-close">
          <div aria-hidden="true" className="cp-close-frames"><i /><i /><i /></div>
          <div className="cp-shell cp-close-inner">
            <h2>Caption your next clip.</h2>
            <p className="cp-close-desc">Start with your own video or try the sample editor.</p>
            <div className="cp-actions">
              <a className="cp-button cp-primary" href="/upload">Upload a clip</a>
              <a className="cp-button cp-secondary" href="/studio">Try the sample editor</a>
            </div>
          </div>
        </section>
      </main>
      <footer className="cp-footer">
        <div className="cp-shell cp-footer-grid">
          <div>
            <Link className="cp-brand cp-footer-brand" href="/" prefetch={false} aria-label="ClipCaptions home">
              <ClipCaptionsMark size={24} className="cp-footer-mark" />
              ClipCaptions
            </Link>
            <p className="cp-footer-note">Word-timed captions styled for vertical clips and exported cleanly to MP4 or SRT.</p>
          </div>
          <nav className="cp-footer-col" aria-label="Product links">
            <h3>Product</h3>
            <a href="/upload">Upload a clip</a>
            <a href="/studio">Try the sample editor</a>
            {user && <a href="/projects">Projects</a>}
            <a href="#why-clipcaptions">Why ClipCaptions?</a>
            <a href="#how-it-works">How it works</a>
            <a href="#platforms">Platform guides</a>
            <a href="#pricing">Pricing</a>
          </nav>
          <nav className="cp-footer-col" aria-label="Legal and privacy links">
            <h3>Policies</h3>
            <a href="#faq-privacy">Footage privacy FAQ</a>
            <Link href="/privacy" prefetch={false}>Privacy</Link>
            <Link href="/terms" prefetch={false}>Terms</Link>
            <Link href="/copyright" prefetch={false}>Copyright</Link>
          </nav>
          <div className="cp-footer-col">
            <h3>Sample credits</h3>
            <details><summary>Sample media credits</summary>
              <p>Edited stock footage from Pexels with synthetic, off-camera English narration by Flite.</p>
              <ul>{manifest.files.map((clip) => <li key={clip.filename}><a href={clip.source}>{clip.credit}</a></li>)}</ul>
            </details>
          </div>
        </div>
      </footer>
    </div>
  );
}
