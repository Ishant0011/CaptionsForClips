import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { HOMEPAGE_TITLE, SITE_DESCRIPTION, SITE_NAME, getPublicOrigin } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";
import { HeroPoster } from "@/components/caption-poster/HeroPoster";
import { PosterDemos } from "@/components/caption-poster/PosterDemos";
import manifest from "@/components/caption-poster/manifest.json";
import { MAX_DURATION_MINUTES, MAX_UPLOAD_BYTES } from "@/lib/uploads";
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
    "Can I try it before signing in?",
    <>Yes. <Link href="/studio" prefetch={false}>Try the sample editor</Link> with a built-in clip. Sign in to upload your own footage or save a project.</>,
  ],
  [
    "formats",
    "What can I upload?",
    <>MP4, MOV, MP3, or WAV files up to {MAX_UPLOAD_BYTES / (1024 * 1024)} MiB and {MAX_DURATION_MINUTES} minutes.</>,
  ],
  [
    "editing",
    "Can I change the words and timing?",
    "Yes. In the project editor, you can correct the transcript and adjust the timing of whole captions or individual words.",
  ],
  [
    "export",
    "What’s the difference between MP4 and SRT?",
    "MP4 includes styled captions in the picture. SRT is a separate file with caption text and timing.",
  ],
  [
    "privacy",
    "What happens to my footage?",
    <>Uploaded footage and finished exports are stored privately. The app checks project access before issuing a short-lived media link. <Link href="/privacy" prefetch={false}>Read the Privacy policy</Link>.</>,
  ],
] as const;

export default async function HomePage() {
  const user = await getVerifiedUser();
  const website = { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: getPublicOrigin(), description: SITE_DESCRIPTION };

  return (
    <div className="cp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <header className="cp-header">
        <nav className="cp-shell" aria-label="Main navigation">
          <Link className="cp-brand" href="/" prefetch={false} aria-label={`${SITE_NAME} home`}>
            <ClipCaptionsMark size={24} className="cp-brand-mark" />
            {SITE_NAME}
          </Link>
          <div className="cp-nav">
            <a href="#how-it-works">How it works</a>
            {user ? <><a className="cp-nav-action" href="/projects">Projects</a>{user.email && <AccountMenu userEmail={user.email} compactMobile compactDesktop />}</> : <a className="cp-nav-action" href="/login?mode=signin">Sign in</a>}
          </div>
        </nav>
      </header>
      <main>
        <HeroPoster />
        <PosterDemos />
        <section id="faq" className="cp-section cp-faq" aria-labelledby="faq-title">
          <div className="cp-shell cp-faq-layout">
            <div className="cp-faq-intro">
              <h2 id="faq-title">Before you upload.</h2>
            </div>
            <div className="cp-faq-list">
              {faq.map(([id, question, answer]) => (
                <details key={id} id={`faq-${id}`}>
                  <summary>{question}</summary><p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="cp-section cp-close" aria-labelledby="close-title">
          <div aria-hidden="true" className="cp-close-frames"><i /><i /><i /></div>
          <div className="cp-shell cp-close-inner">
            <h2 id="close-title">Caption your next clip.</h2>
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
            <Link className="cp-brand cp-footer-brand" href="/" prefetch={false} aria-label={`${SITE_NAME} home`}>
              <ClipCaptionsMark size={24} className="cp-footer-mark" />
              {SITE_NAME}
            </Link>
          </div>
          <nav className="cp-footer-col" aria-label="Product links">
            <h3>Product</h3>
            <a href="/upload">Upload a clip</a>
            <a href="/studio">Try the sample editor</a>
            {user && <a href="/projects">Projects</a>}
            <a href="#how-it-works">How it works</a>
            <a href="#platforms">Platform guides</a>
            <Link href="/pricing" prefetch={false}>Pricing</Link>
          </nav>
          <nav className="cp-footer-col" aria-label="Legal and privacy links">
            <h3>Policies</h3>
            <Link href="/privacy" prefetch={false}>Privacy</Link>
            <Link href="/terms" prefetch={false}>Terms</Link>
            <Link href="/copyright" prefetch={false}>Copyright</Link>
          </nav>
          <div className="cp-footer-col">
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
