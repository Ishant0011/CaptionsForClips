import type { Metadata } from "next";
import Link from "next/link";
import { AudioLines, ChevronDown, Clapperboard, Play, Upload } from "lucide-react";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import { HomeExamplesStrip } from "@/components/HomeExamplesStrip";
import { HomeFinishedVideo } from "@/components/HomeFinishedVideo";
import { HomeHeroActions } from "@/components/HomeHeroActions";
import { HomeHeroPlayer } from "@/components/HomeHeroPlayer";
import { HomeInteractiveWorkbench } from "@/components/HomeInteractiveWorkbench";
import { HomePlatformShowcase } from "@/components/HomePlatformShowcase";
import { HomeTimingDemo } from "@/components/HomeTimingDemo";
import { MotionReveal } from "@/components/MotionReveal";
import { PublicHeader } from "@/components/PublicHeader";
import {
  HOMEPAGE_TITLE,
  SITE_DESCRIPTION,
  SITE_NAME,
  getPublicOrigin,
} from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";

import styles from "./home.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: HOMEPAGE_TITLE,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
};

const FAQ_ITEMS = [
  {
    id: "faq-formats",
    q: "Which file formats and limits are supported?",
    a: "Upload MP4, MOV, MP3, or WAV files up to 150 MB and 3 minutes. Audio-only uploads are placed automatically on a 9:16 portrait stage for captioned MP4 export.",
  },
  {
    id: "faq-signin",
    q: "Which actions require an account?",
    a: "You can test every homepage demo and Sample Studio with no account. Sign in when you want to upload your own clip, save projects and custom presets, or render MP4 exports.",
  },
  {
    id: "faq-privacy",
    q: "Are my uploaded clips and projects private?",
    a: "Yes. Uploaded media and rendered exports stay in private per-account storage, accessed only by your account through short-lived signed links.",
  },
  {
    id: "faq-editing",
    q: "Can I correct words and adjust timing?",
    a: "Yes. Click any word in the transcript to edit it inline, adjust word-level timing, or drag, split, and merge cues on the waveform timeline with autosave.",
  },
  {
    id: "faq-platforms",
    q: "How do I post my captioned video to TikTok, Reels, or Shorts?",
    a: "Download your rendered H.264/AAC MP4 from ClipCaptions, then upload it directly in TikTok, Instagram Reels, or YouTube Shorts.",
  },
  {
    id: "faq-quality",
    q: "What determines available MP4 export quality?",
    a: "Exports render H.264/AAC MP4 from 240p up to 2160p (4K), capped at your source video's resolution without upscaling (or up to 1080p for audio-only uploads), keeping original aspect ratio, rotation, and audio.",
  },
] as const;

export default async function HomePage() {
  const user = await getVerifiedUser();
  const origin = getPublicOrigin();
  const isSignedIn = Boolean(user);

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: origin,
    description: SITE_DESCRIPTION,
  };

  return (
    <div className={styles.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <PublicHeader userEmail={user?.email ?? null} />

      <main>
        <section data-testid="home-open-hero" className={styles.hero}>
          <div className={styles.heroBackdrop} aria-hidden="true" />
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <h1>
                <span>Caption your</span>{" "}
                <span>clips. Keep</span>{" "}
                <em>your style.</em>
              </h1>
              <p>Turn spoken words into animated captions for your videos.</p>
              <HomeHeroActions isSignedIn={isSignedIn} />
            </div>
            <HomeHeroPlayer />
          </div>
        </section>

        <section
          id="examples"
          data-testid="home-examples"
          className={styles.section}
        >
          <MotionReveal className={styles.content}>
            <div className="max-w-2xl">
              <h2 className={styles.sectionTitle}>
                See captions in action
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                Creator clips, skate footage, gaming, and tutorials. See how each caption style looks in motion.
              </p>
            </div>

            <HomeExamplesStrip />
          </MotionReveal>
        </section>

        <section
          id="how-it-works"
          data-testid="home-workbench-section"
          className={styles.section}
        >
          <div className={styles.content}>
            <div className="max-w-2xl">
              <h2 className={styles.sectionTitle}>
                Make the captions yours
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                Fix a word, change the style, or move the captions. Open Sample
                Studio to keep editing with your changes.
              </p>
            </div>

            <HomeInteractiveWorkbench />
          </div>
        </section>

        <section
          id="timing"
          data-testid="home-timing-section"
          className={styles.section}
        >
          <MotionReveal className={styles.content}>
            <div className="max-w-2xl">
              <h2 className={styles.sectionTitle}>
                Watch the words follow the voice
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                ClipCaptions turns speech into timed captions. Play the line and
                watch the active word track the audio.
              </p>
            </div>

            <HomeTimingDemo />
          </MotionReveal>
        </section>

        <section
          id="platforms"
          data-testid="home-platforms-section"
          className={styles.section}
        >
          <MotionReveal className={styles.content}>
            <div className="max-w-2xl">
              <h2 className={styles.sectionTitle}>
                See where your captions sit
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                Preview where captions sit on a vertical clip before you export.
              </p>
            </div>

            <HomePlatformShowcase />
          </MotionReveal>
        </section>

        <section data-testid="home-after-upload" className={styles.section}>
          <MotionReveal className={styles.content}>
            <h2 className={styles.sectionTitle}>From upload to MP4</h2>
            <ol className={styles.steps} data-testid="connected-workflow-visual">
              <li>
                <Upload aria-hidden="true" />
                <h3>Upload your clip</h3>
                <p>MP4, MOV, MP3, or WAV. Up to 150 MB and three minutes.</p>
              </li>
              <li>
                <AudioLines aria-hidden="true" />
                <h3>Make the captions yours</h3>
                <p>Generate timed captions, fix individual words, and choose a style.</p>
              </li>
              <li>
                <Clapperboard aria-hidden="true" />
                <h3>Download your MP4</h3>
                <p>Export a captioned video with the original audio intact.</p>
              </li>
            </ol>
          </MotionReveal>
        </section>

        <section
          id="finished"
          data-testid="home-finished-section"
          className={styles.section}
        >
          <MotionReveal className={styles.content}>
            <div className="max-w-2xl">
              <h2 className={styles.sectionTitle}>
                See the finished video
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                Play or download a captioned MP4 and see how the finished video looks.
              </p>
            </div>

            <HomeFinishedVideo isSignedIn={isSignedIn} />
          </MotionReveal>
        </section>

        <section
          id="faq"
          data-testid="home-faq"
          className={styles.section}
        >
          <MotionReveal className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)] lg:gap-12 lg:px-8">
            <div>
              <h2 className={styles.sectionTitle}>
                Questions before you upload
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#C5BBD0] sm:text-base">
                Straight answers on file limits, privacy, editing, and MP4
                exports.
              </p>
            </div>

            <div className="divide-y divide-[#342842] rounded-[1.5rem] border border-[#342842] bg-[#171020] px-5 sm:px-7">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.id}
                  id={item.id}
                  data-testid="home-faq-item"
                  className="group scroll-mt-24 py-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[#F7F3FC] sm:text-base">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#B6AAC6] transition-transform duration-200 group-open:rotate-180 group-open:text-[#BBA0FF]" />
                  </summary>
                  <p className="mt-2.5 pr-6 text-sm leading-relaxed text-[#C5BBD0]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </MotionReveal>
        </section>

        <section data-testid="home-final-cta" className={styles.closing}>
          <MotionReveal className={styles.content}>
            <div className={styles.closingInner}>
              <h2>Ready for your <em>next clip?</em></h2>
              <p>Upload a clip, make the captions yours, and export it when you’re ready.</p>
              <div className={styles.closingActions}>
                <a href="/upload" data-testid="final-upload-cta" className={styles.primaryAction}>
                  <Upload aria-hidden="true" />
                  Upload a clip
                </a>
                <Link href="/studio" data-testid="final-studio-cta" className={styles.secondaryAction}>
                  <Play aria-hidden="true" />
                  Try the editor
                </Link>
              </div>
            </div>
          </MotionReveal>
        </section>
      </main>

      {/* GROUPED 3-COLUMN FOOTER */}
      <footer
        data-testid="home-footer"
        className={styles.footer}
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:px-8">
          <div>
            <Link href="/" aria-label="ClipCaptions home">
              <ClipCaptionsLockup markSize={28} />
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#B6AAC6]">
              Animated captions for short-form video.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F3FC]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#C5BBD0]">
              <li>
                <a href="/upload" className="hover:text-[#BBA0FF]">
                  Upload a clip
                </a>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#BBA0FF]">
                  Sample editor
                </Link>
              </li>
              <li>
                <Link
                  href="/projects"
                  prefetch={false}
                  className="hover:text-[#BBA0FF]"
                >
                  Projects
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F3FC]">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#C5BBD0]">
              <li>
                <a href="#how-it-works" className="hover:text-[#BBA0FF]">
                  How it works
                </a>
              </li>
              <li>
                <a href="#platforms" className="hover:text-[#BBA0FF]">
                  Platforms
                </a>
              </li>
              <li>
                <a href="#demo-styles" className="hover:text-[#BBA0FF]">
                  Caption styles
                </a>
              </li>
              <li>
                <a href="#finished" className="hover:text-[#BBA0FF]">
                  Finished examples
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#BBA0FF]">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F3FC]">
              Help &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#C5BBD0]">
              <li><Link href="/privacy" className="hover:text-[#BBA0FF]">Privacy</Link></li>
              <li><Link href="/terms" className="hover:text-[#BBA0FF]">Terms</Link></li>
              <li><Link href="/copyright" className="hover:text-[#BBA0FF]">Copyright</Link></li>
              <li>
                <a href="#faq-formats" className="hover:text-[#BBA0FF]">
                  File limits &amp; formats
                </a>
              </li>
              <li>
                <a href="#faq-privacy" className="hover:text-[#BBA0FF]">
                  Private projects
                </a>
              </li>
              <li>
                <a href="#faq-signin" className="hover:text-[#BBA0FF]">
                  Account access
                </a>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
