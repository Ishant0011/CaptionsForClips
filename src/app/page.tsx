import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { HOMEPAGE_TITLE, SITE_DESCRIPTION, SITE_NAME, getPublicOrigin } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";
import { HeroPoster } from "@/components/caption-poster/HeroPoster";
import { PosterDemos } from "@/components/caption-poster/PosterDemos";
import { HomeLiveHookDemo } from "@/components/HomeLiveHookDemo";
import manifest from "@/components/caption-poster/manifest.json";
import "./caption-poster.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: HOMEPAGE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const faq = [
  ["signin", "Can I try it without an account?", "Yes. Try the homepage demos and edit the built-in clip in Sample Studio. Sign in to upload footage or save a project."],
  ["generation", "Where do captions come from?", "ClipCaptions transcribes the audio and uses word timestamps to build captions you can edit."],
  ["editing", "Can I edit words and timing?", "Yes. Correct transcript text and adjust cue and word timing in the project editor."],
  ["formats", "What files can I upload?", "Upload MP4, MOV, MP3, or WAV up to 150 MiB and 3 minutes. Audio-only files get a vertical stage for MP4 export."],
  ["export", "Are captions baked into the MP4?", "Yes. The rendered MP4 includes the captions in the picture, so they show on playback without a separate subtitle file."],
  ["privacy", "How is my footage handled?", "Uploads and rendered exports use private storage. The app checks project ownership before issuing short-lived media links. The homepage demos use prepared samples."],
] as const;

function CaptionMark({ animate = false }: { animate?: boolean }) {
  return (
    <svg className="cp-caption-mark" data-intro={animate || undefined} viewBox="0 0 32 32" width="25" height="25" aria-hidden="true">
      <path className="cp-mark-corners" d="M4 10V6a2 2 0 0 1 2-2h4m12 0h4a2 2 0 0 1 2 2v4m0 12v4a2 2 0 0 1-2 2h-4m-12 0H6a2 2 0 0 1-2-2v-4" />
      <path className="cp-mark-wave" d="M9 14v4m3-7v10m4-12v14m4-12v10m3-7v4" />
      <path className="cp-mark-lines" d="M9 12h14M9 19h5" />
      <g className="cp-mark-chip">
        <rect x="17" y="16.5" width="8" height="5.5" rx="1.2" />
        <path d="M19 19.25h4" />
      </g>
    </svg>
  );
}

export default async function HomePage() {
  const user = await getVerifiedUser();
  const website = { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: getPublicOrigin(), description: SITE_DESCRIPTION };

  return (
    <div className="cp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <header className="cp-header">
        <nav className="cp-shell" aria-label="Main navigation">
          <Link className="cp-brand" href="/" prefetch={false}><CaptionMark animate />ClipCaptions</Link>
          <div className="cp-nav">
            <a href="#how-it-works">How it works</a>
            {user ? <><a className="cp-nav-action" href="/projects">Projects</a>{user.email && <AccountMenu userEmail={user.email} compactMobile />}</> : <a className="cp-nav-action" href="/login?mode=signin">Sign in</a>}
          </div>
        </nav>
      </header>
      <main>
        <HeroPoster />
        <PosterDemos />
        <div className="cp-shell pb-10">
          <HomeLiveHookDemo />
        </div>
        <section id="faq" className="cp-section cp-faq">
          <div className="cp-shell cp-split">
            <h2>Before you upload.</h2>
            <div>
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
          <h2>Caption your next clip.</h2>
          <p style={{ margin: "0 auto 1.25rem", textAlign: "center" }}>Start with your own video or try the sample editor.</p>
          <div className="cp-actions">
            <a className="cp-button cp-primary" href="/upload">Upload a clip</a>
            <a className="cp-button" href="/studio">Try the editor</a>
          </div>
        </section>
      </main>
      <footer className="cp-footer cp-shell">
        <Link className="cp-brand" href="/" prefetch={false}><CaptionMark />ClipCaptions</Link>
        <nav aria-label="Footer navigation">
          <a href="/upload">Upload</a><a href="/studio">Sample Studio</a>
          {user && <a href="/projects">Projects</a>}
          <a href="#how-it-works">How it works</a><a href="#gallery">Caption styles</a>
          <a href="#faq-privacy">Footage privacy FAQ</a>
          <Link href="/privacy" prefetch={false}>Privacy</Link>
          <Link href="/terms" prefetch={false}>Terms</Link>
          <Link href="/copyright" prefetch={false}>Copyright</Link>
        </nav>
        <details><summary>Sample media credits</summary>
          <p>Edited stock footage from Pexels with synthetic, off-camera English narration by Flite.</p>
          <ul>{manifest.files.map((clip) => <li key={clip.filename}><a href={clip.source}>{clip.credit}</a></li>)}</ul>
        </details>
      </footer>
    </div>
  );
}
