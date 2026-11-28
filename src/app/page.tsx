import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, Download, Play, Upload } from "lucide-react";
import { HomeExamplesStrip } from "@/components/HomeExamplesStrip";
import { HomeFinishedVideo } from "@/components/HomeFinishedVideo";
import { HomeHeroPlayer } from "@/components/HomeHeroPlayer";
import { HomeInteractiveWorkbench } from "@/components/HomeInteractiveWorkbench";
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
    id: "faq-formats",
    q: "Which files are accepted, and what are the limits?",
    a: "MP4, MOV, MP3, and WAV up to 150 MB and 3 minutes. Audio-only uploads are placed automatically on a 9:16 portrait stage for captioned MP4 export.",
  },
  {
    id: "faq-signin",
    q: "When do I need to sign in?",
    a: "You can test the homepage demos and Sample Studio with no account. Sign in when you want to upload your own clip, save projects and custom presets, or render MP4 exports.",
  },
  {
    id: "faq-privacy",
    q: "Are my uploaded clips and projects private?",
    a: "Yes. Personal uploads and rendered exports stay in private per-account storage, accessed only by your account via short-lived signed links.",
  },
  {
    id: "faq-editing",
    q: "Can I edit both words and timing?",
    a: "Yes. Click any word to fix it inline, adjust word-level timestamps, or drag, split, and merge cues on the waveform timeline with autosave.",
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
    <div className="cc-home-ivory relative min-h-screen overflow-x-clip bg-[#FAF7F0] text-[#181B25]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <PublicHeader userEmail={user?.email ?? null} variant="ivory" />

      <main className="relative z-10">
        {/* 1. SPLIT HERO — 42% Promise & Upload Entry + 58% Dramatic Captioned Video */}
        <section
          data-testid="home-open-hero"
          className="mx-auto max-w-[1200px] px-4 pb-8 pt-4 sm:px-6 sm:pb-12 sm:pt-6 lg:px-8 lg:pb-12 lg:pt-7"
        >
          <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,42%)_minmax(0,58%)] lg:gap-10">
            <div className="max-w-lg">
              <h1 className="text-[2.1rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#181B25] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.02]">
                Add captions
                <br />
                that move with
                <br />
                every word.
              </h1>

              <p
                data-testid="home-hero-subcopy"
                className="mt-3 text-base leading-relaxed text-[#50566A] sm:mt-4 sm:text-lg"
              >
                {HOMEPAGE_SUBHEADLINE}
              </p>

              {/* Compact upload area with prominent cobalt CTA + verified format hint */}
              <div className="mt-5 rounded-2xl border border-[#181B25]/10 bg-white p-3.5 shadow-sm sm:mt-6 sm:p-4">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  {isSignedIn ? (
                    <Link
                      href="/upload"
                      prefetch={false}
                      data-testid="home-upload-cta"
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0] sm:px-6 sm:text-base"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Upload a clip</span>
                    </Link>
                  ) : (
                    <a
                      href="/upload"
                      data-testid="home-upload-cta"
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0] sm:px-6 sm:text-base"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Upload a clip</span>
                    </a>
                  )}

                  <Link
                    href="/studio"
                    data-testid="home-sample-cta"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF] sm:px-5 sm:text-base"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current text-[#2648DB]" />
                    <span>Try the editor</span>
                  </Link>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#50566A]">
                  <span>MP4, MOV, MP3, or WAV · up to 150 MB &amp; 3 min</span>
                  <span className="font-medium text-[#181B25]">
                    No account needed for the sample.
                  </span>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <HomeHeroPlayer />
            </div>
          </div>
        </section>

        {/* 2. THREE DISTINCTIVE EXAMPLES IMMEDIATELY BELOW THE HERO */}
        <section
          id="examples"
          data-testid="home-examples"
          className="scroll-mt-24 border-t border-[#181B25]/10 bg-white/75 py-12 lg:py-16"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                See caption styles in action
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#50566A] sm:text-base">
                Three distinct settings and caption treatments — pick any clip
                to watch how contrast and pacing adapt.
              </p>
            </div>

            <HomeExamplesStrip />
          </MotionReveal>
        </section>

        {/* 3. ONE LARGER HANDS-ON DEMO WITH THREE TOOLS (Style, Fix a word, Position) */}
        <section
          id="how-it-works"
          data-testid="home-workbench-section"
          className="scroll-mt-24 border-t border-[#181B25]/10 bg-[#F2EEE4]/80 py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                Make the captions yours
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#50566A] sm:text-base">
                Try switching styles, correcting a misheard word, and adjusting
                placement on the same clip — then carry your choices straight
                into the editor.
              </p>
            </div>

            <HomeInteractiveWorkbench />
          </MotionReveal>
        </section>

        {/* 4. GENUINE FINISHED MP4 */}
        <section
          id="finished"
          data-testid="home-finished-section"
          className="scroll-mt-24 border-t border-[#181B25]/10 bg-[#FAF7F0] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-4xl">
                See the finished video
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#50566A] sm:text-base">
                An actual H.264/AAC MP4 exported by ClipCaptions — inspect it
                before creating an account.
              </p>
            </div>

            <HomeFinishedVideo isSignedIn={isSignedIn} />
          </MotionReveal>
        </section>

        {/* 5. FOCUSED FAQ */}
        <section
          id="faq"
          data-testid="home-faq"
          className="scroll-mt-24 border-t border-[#181B25]/10 bg-white/80 py-14 lg:py-16"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#181B25] sm:text-3xl">
                Questions before you upload
              </h2>

              <div className="mt-6 divide-y divide-[#181B25]/10 rounded-[1.5rem] border border-[#181B25]/10 bg-[#FAF7F0] px-5 sm:px-7">
                {FAQ_ITEMS.map((item) => (
                  <details
                    key={item.id}
                    id={item.id}
                    data-testid="home-faq-item"
                    className="group scroll-mt-28 py-4"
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
            </div>
          </MotionReveal>
        </section>

        {/* 6. SUBSTANTIAL DEEP-INK CLOSING SECTION (Fresh artwork, high-contrast buttons) */}
        <section
          data-testid="home-final-cta"
          className="border-t border-[#181B25]/10 bg-[#FAF7F0] py-14 lg:py-20"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[2rem] bg-[#181B25] p-6 text-[#FAF7F0] shadow-[0_28px_70px_rgba(24,27,37,0.22)] sm:p-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10 lg:p-12">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-[#FAF7F0] sm:text-4xl">
                  Ready to caption your next clip?
                </h2>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-[#C9CEDE]">
                  Upload your video, make the captions yours, and download a
                  ready-to-post MP4.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {isSignedIn ? (
                    <Link
                      href="/upload"
                      prefetch={false}
                      data-testid="final-upload-cta"
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#2648DB] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3456EA] sm:text-base"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Upload a clip</span>
                    </Link>
                  ) : (
                    <a
                      href="/upload"
                      data-testid="final-upload-cta"
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#2648DB] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3456EA] sm:text-base"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Upload a clip</span>
                    </a>
                  )}

                  <Link
                    href="/studio"
                    data-testid="final-studio-cta"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/18 sm:text-base"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current text-[#93B4FF]" />
                    <span>Try the editor</span>
                  </Link>
                </div>

                <p className="mt-3 text-xs font-medium text-[#C9CEDE]">
                  No account needed for the sample.
                </p>
              </div>

              {/* Fresh desktop artwork (not the studio portrait) + quieter sample MP4 download */}
              <div className="flex flex-col gap-3">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl ring-1 ring-white/15">
                  <Image
                    src="/home/use-case-product.jpg"
                    alt="Creator filming a product clip ready for captions"
                    fill
                    sizes="(max-width: 1024px) 100vw, 440px"
                    className="object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10121A]/80 via-transparent to-transparent" />
                  <div className="pointer-events-none absolute inset-x-4 bottom-3.5 text-center">
                    <span
                      style={{ fontFamily: '"Poppins", sans-serif' }}
                      className="text-sm font-extrabold uppercase tracking-tight text-white"
                    >
                      READY TO POST IN{" "}
                      <span className="rounded-md bg-[#2648DB] px-1.5 py-0.5 text-white">
                        MINUTES
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <a
                    href="/home/clipcaptions-example-export.mp4"
                    download="clipcaptions-example-720x1280.mp4"
                    data-testid="final-download-mp4"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C9CEDE] transition hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download sample MP4</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* GROUPED 3-COLUMN FOOTER aligned to 1200px grid */}
      <footer
        data-testid="home-footer"
        className="border-t border-[#181B25]/10 bg-[#FAF7F0] py-12"
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:px-8">
          <div>
            <Link
              href="/"
              className="text-lg font-extrabold tracking-tight text-[#181B25]"
            >
              Clip<span className="text-[#2648DB]">Captions</span>
            </Link>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#50566A]">
              Word-timed captions for short-form video. Upload a clip, customize
              your look, and export a crisp MP4.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#181B25]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#50566A]">
              <li>
                <a href="/upload" className="hover:text-[#2648DB]">
                  Upload a clip
                </a>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#2648DB]">
                  Sample editor
                </Link>
              </li>
              <li>
                <Link
                  href="/projects"
                  prefetch={false}
                  className="hover:text-[#2648DB]"
                >
                  Projects
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#181B25]">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#50566A]">
              <li>
                <a href="#demo-styles" className="hover:text-[#2648DB]">
                  Caption styles
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#2648DB]">
                  How it works
                </a>
              </li>
              <li>
                <a href="#finished" className="hover:text-[#2648DB]">
                  Finished examples
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#2648DB]">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#181B25]">
              Help &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#50566A]">
              <li>
                <a href="#faq-formats" className="hover:text-[#2648DB]">
                  Formats &amp; limits
                </a>
              </li>
              <li>
                <a href="#faq-privacy" className="hover:text-[#2648DB]">
                  Private storage
                </a>
              </li>
              <li>
                <a href="#faq-signin" className="hover:text-[#2648DB]">
                  Account &amp; sign-in
                </a>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
