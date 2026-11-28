import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Play, Upload } from "lucide-react";
import { HomeFinishedSection } from "@/components/HomeFinishedSection";
import { HomeHeroPlayer } from "@/components/HomeHeroPlayer";
import { HomeStyleShowcase } from "@/components/HomeStyleShowcase";
import { HomeWordEditSection } from "@/components/HomeWordEditSection";
import { MotionReveal } from "@/components/MotionReveal";
import { PublicHeader } from "@/components/PublicHeader";
import {
  HOMEPAGE_SUBHEADLINE,
  HOMEPAGE_TITLE,
  SITE_DESCRIPTION,
  SITE_NAME,
  getPublicOrigin,
} from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";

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
    q: "Which video and audio files are accepted, and what are the limits?",
    a: "Upload MP4, MOV, MP3, or WAV files up to 150 MB and 3 minutes long. Audio-only uploads are placed automatically on a 9:16 portrait stage for captioned MP4 export.",
  },
  {
    q: "When do I need to sign in?",
    a: "You can test the homepage demos and Sample Studio without an account. Sign in when you want to upload your own clip, save projects and custom presets, or render and download MP4 exports.",
  },
  {
    q: "Are my uploaded clips and projects private?",
    a: "Yes. Your uploaded files and rendered exports are stored in private per-account storage and accessed only by your account through short-lived signed links.",
  },
  {
    q: "Can I edit both the words and the timing?",
    a: "Yes. Click any word in the transcript to correct it inline, adjust word-level timestamps, or drag, split, and merge cues on the waveform timeline with autosave.",
  },
  {
    q: "What determines available MP4 export quality?",
    a: "ClipCaptions exports H.264/AAC MP4 from 240p up to 2160p (4K), capped at your uploaded video's source resolution without upscaling (or up to 1080p for audio-only uploads), preserving aspect ratio, rotation, and original audio.",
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
    <div className="cc-home-ivory relative min-h-screen overflow-x-clip bg-[#FAF7F0] text-[#181B25]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <PublicHeader userEmail={user?.email ?? null} variant="ivory" />

      <main className="relative z-10">
        {/* 1. SPLIT HERO — 42% Editorial Copy & Upload Entry + 58% Portrait-Dominant Live Player */}
        <section
          data-testid="home-open-hero"
          className="mx-auto max-w-7xl px-4 pb-8 pt-3 sm:px-6 sm:pb-10 sm:pt-5 lg:px-8 lg:pb-10 lg:pt-6"
        >
          <div className="grid grid-cols-1 items-center gap-5 sm:gap-7 lg:grid-cols-[minmax(0,42%)_minmax(0,58%)] lg:gap-10">
            <div className="max-w-lg">
              <h1 className="text-[2rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#181B25] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.02]">
                Add captions
                <br />
                that move with
                <br />
                every word.
              </h1>

              <p
                data-testid="home-hero-subcopy"
                className="mt-2.5 text-sm leading-relaxed text-[#50566A] sm:mt-4 sm:text-lg"
              >
                {HOMEPAGE_SUBHEADLINE}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
                {isSignedIn ? (
                  <Link
                    href="/upload"
                    prefetch={false}
                    data-testid="home-upload-cta"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0] sm:px-6 sm:py-3 sm:text-base"
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    <span>Upload a clip</span>
                  </Link>
                ) : (
                  <a
                    href="/upload"
                    data-testid="home-upload-cta"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0] sm:px-6 sm:py-3 sm:text-base"
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    <span>Upload a clip</span>
                  </a>
                )}

                <Link
                  href="/studio"
                  data-testid="home-sample-cta"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-white px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF] sm:px-5 sm:py-3 sm:text-base"
                >
                  <Play className="h-4 w-4 shrink-0 fill-current text-[#2648DB]" />
                  <span>Try the editor</span>
                </Link>
              </div>

              <p className="mt-2.5 text-xs font-medium text-[#50566A]">
                No account needed for the sample.
              </p>
            </div>

            <div className="min-w-0">
              <HomeHeroPlayer />
            </div>
          </div>
        </section>

        {/* 2. SECTION A — "Find your caption style." (Same clip across 3 real presets) */}
        <section
          id="styles"
          data-testid="home-styles-section"
          className="scroll-mt-20 border-t border-[#181B25]/10 bg-white/75 py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                Find your caption style.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#50566A] sm:text-base">
                Switch between built-in caption presets on the same clip. Every
                look updates live without resetting your timing.
              </p>
            </div>

            <HomeStyleShowcase />
          </MotionReveal>
        </section>

        {/* 3. SECTION B — "Fix a word. Keep the timing." (Enlarged interactive edit beside matching clip) */}
        <section
          id="edit"
          data-testid="home-edit-section"
          className="scroll-mt-20 border-t border-[#181B25]/10 bg-[#F2EEE4]/70 py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                Fix a word. Keep the timing.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#50566A] sm:text-base">
                Correct a misheard word right in the sentence. The caption
                updates immediately while your spoken timestamps stay intact.
              </p>
            </div>

            <HomeWordEditSection />
          </MotionReveal>
        </section>

        {/* 4. SECTION C — "See the finished video." (Real MP4 + 3 fresh format examples) */}
        <section
          id="examples"
          data-testid="home-examples"
          className="scroll-mt-20 border-t border-[#181B25]/10 bg-[#FAF7F0] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                See the finished video.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#50566A] sm:text-base">
                Inspect a real captioned MP4 rendered by ClipCaptions, then
                explore how captions adapt across street interviews, podcasts,
                and tutorials.
              </p>
            </div>

            <HomeFinishedSection isSignedIn={isSignedIn} />
          </MotionReveal>
        </section>

        {/* 5. SECTION D — Compact FAQ + Clear Closing Upload Band */}
        <section
          id="faq"
          data-testid="home-faq"
          className="scroll-mt-20 border-t border-[#181B25]/10 bg-white/80 py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-3xl">
              Questions before you upload
            </h2>

            <div className="mt-6 divide-y divide-[#181B25]/10 rounded-[1.5rem] border border-[#181B25]/10 bg-[#FAF7F0] px-5 sm:px-7">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.q}
                  data-testid="home-faq-item"
                  className="group py-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[#181B25] sm:text-base">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#50566A] transition-transform duration-200 group-open:rotate-180 group-open:text-[#2648DB]" />
                  </summary>
                  <p className="mt-2.5 pr-6 text-sm leading-relaxed text-[#50566A]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </MotionReveal>
        </section>

        {/* Compact Closing Upload CTA */}
        <section
          data-testid="home-final-cta"
          className="border-t border-[#181B25]/10 bg-[#FAF7F0] py-14 lg:py-16"
        >
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 rounded-[2rem] border border-[#181B25]/10 bg-white px-6 py-8 shadow-sm sm:flex-row sm:items-center sm:px-10 sm:py-10">
            <div className="max-w-lg">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-3xl">
                Ready to caption your next clip?
              </h2>
              <p className="mt-1.5 text-sm text-[#50566A] sm:text-base">
                Upload an MP4, MOV, MP3, or WAV — or open Sample Studio first
                with no account needed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="final-upload-cta"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="final-upload-cta"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </a>
              )}

              <Link
                href="/studio"
                data-testid="final-studio-cta"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
              >
                <Play className="h-4 w-4 shrink-0 fill-current text-[#2648DB]" />
                <span>Try the editor</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#181B25]/10 bg-[#FAF7F0] py-7">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-[#50566A] sm:flex-row sm:px-6 lg:px-8">
          <span className="font-bold text-[#181B25]">
            Clip<span className="text-[#2648DB]">Captions</span>
          </span>
          <div className="flex items-center gap-5">
            <a href="#styles" className="hover:text-[#181B25]">
              Styles
            </a>
            <a href="#edit" className="hover:text-[#181B25]">
              Edit
            </a>
            <a href="#examples" className="hover:text-[#181B25]">
              Examples
            </a>
            <a href="#faq" className="hover:text-[#181B25]">
              FAQ
            </a>
            <Link href="/studio" className="hover:text-[#181B25]">
              Sample Studio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
