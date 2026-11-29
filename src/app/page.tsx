import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, Download, Play, Upload } from "lucide-react";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import { HomeExamplesStrip } from "@/components/HomeExamplesStrip";
import { HomeFinishedVideo } from "@/components/HomeFinishedVideo";
import { HomeHeroActions } from "@/components/HomeHeroActions";
import { HomeHeroPlayer } from "@/components/HomeHeroPlayer";
import { HomeInteractiveWorkbench } from "@/components/HomeInteractiveWorkbench";
import { HomePlatformShowcase } from "@/components/HomePlatformShowcase";
import { ClosingRibbonArtwork } from "@/components/HomeRibbonArtwork";
import { HomeTimingDemo } from "@/components/HomeTimingDemo";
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
    <div className="relative min-h-screen overflow-x-clip bg-[#09090B] text-[#F5F5F3]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <PublicHeader userEmail={user?.email ?? null} />

      <main className="relative z-10">
        {/* 1. CENTERED CINEMATIC HERO + WIDE FILM COMPOSITION */}
        <section
          data-testid="home-open-hero"
          className="relative overflow-x-clip bg-gradient-to-b from-[#070709] via-[#09090B] to-[#09090B] pb-8 pt-4 sm:pb-10 sm:pt-5 lg:pb-12 lg:pt-6"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="relative z-30 mx-auto max-w-3xl text-center">
              <h1 className="text-[2rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#F5F5F3] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.02]">
                Add captions that move with every word.
              </h1>

              <p
                data-testid="home-hero-subcopy"
                className="mx-auto mt-2.5 max-w-2xl text-sm leading-relaxed text-[#B6B7BE] sm:mt-3 sm:text-lg"
              >
                {HOMEPAGE_SUBHEADLINE}
              </p>

              <HomeHeroActions isSignedIn={isSignedIn} />
            </div>

            <div className="relative z-10 mt-4 sm:mt-5 lg:mt-6">
              <HomeHeroPlayer />
            </div>
          </div>
        </section>

        {/* 2. OPENING SHOWCASE — "See captions in action" */}
        <section
          id="examples"
          data-testid="home-examples"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#09090B] py-11 lg:py-14"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                See captions in action
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                Three distinct settings and caption treatments — watch how
                timing, contrast, and placement adapt to each frame.
              </p>
            </div>

            <HomeExamplesStrip />
          </MotionReveal>
        </section>

        {/* 3. AUTOMATIC TIMING — "Watch the words follow the voice" */}
        <section
          id="timing"
          data-testid="home-timing-section"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#070709] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                Watch the words follow the voice
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                ClipCaptions turns speech into timed captions. Play the line and
                watch the active word track the audio.
              </p>
            </div>

            <HomeTimingDemo />
          </MotionReveal>
        </section>

        {/* 4. PLATFORM SHOWCASE — "See where your captions sit" */}
        <section
          id="platforms"
          data-testid="home-platforms-section"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#09090B] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                See where your captions sit
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                Preview where captions sit on a vertical clip before you export.
              </p>
            </div>

            <HomePlatformShowcase />
          </MotionReveal>
        </section>

        {/* 5. COMPACT MID-PAGE UPLOAD STRIP */}
        <section
          data-testid="home-mid-cta"
          className="border-t border-[#2B2C31] bg-[#141416] py-8"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <p className="text-lg font-bold tracking-tight text-[#F5F5F3] sm:text-xl">
              Ready to try it on your footage?
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="mid-upload-cta"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2 text-sm font-semibold text-[#111113] transition hover:bg-white"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="mid-upload-cta"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2 text-sm font-semibold text-[#111113] transition hover:bg-white"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </a>
              )}
              <Link
                href="/studio"
                data-testid="mid-studio-cta"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
              >
                <Play className="h-4 w-4 shrink-0 fill-current text-[#DDF76A]" />
                <span>Try the editor</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 6. HANDS-ON EDITING — "Make the captions yours" */}
        <section
          id="how-it-works"
          data-testid="home-workbench-section"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#09090B] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                Make the captions yours
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                Switch caption styles, fix a misheard word, and adjust placement
                on the same clip — then carry your choices straight into the
                editor.
              </p>
            </div>

            <HomeInteractiveWorkbench />
          </MotionReveal>
        </section>

        {/* 7. CONNECTED WORKFLOW — "From upload to MP4" */}
        <section
          data-testid="home-after-upload"
          className="border-t border-[#2B2C31] bg-[#070709] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                From upload to MP4
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                Three clear steps from raw clip to captioned download.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 items-stretch gap-4 rounded-[2rem] border border-[#2B2C31] bg-[#141416] p-5 sm:p-7 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
              {/* Step 1: Upload */}
              <div className="flex h-full flex-col justify-between rounded-2xl border border-[#2B2C31] bg-[#1C1D20] p-4">
                <div className="rounded-xl border border-dashed border-[#50515B] bg-[#101113] p-4 text-center">
                  <Upload className="mx-auto h-5 w-5 text-[#DDF76A]" />
                  <p className="mt-2 text-xs font-semibold text-[#F5F5F3]">
                    MP4 · MOV · MP3 · WAV
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#93959F]">
                    Up to 150 MB &amp; 3 min
                  </p>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-bold text-[#F5F5F3]">
                    1. Upload your clip
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#B6B7BE]">
                    Private resumable upload into your account workspace.
                  </p>
                </div>
              </div>

              <ArrowRight
                aria-hidden="true"
                className="mx-auto hidden h-5 w-5 text-[#50515B] md:block"
              />

              {/* Step 2: Review */}
              <div className="flex h-full flex-col justify-between rounded-2xl border border-[#2B2C31] bg-[#1C1D20] p-4">
                <div className="rounded-xl border border-[#2B2C31] bg-[#101113] p-4">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#93959F]">
                    <span>0:00.6 – 0:04.2</span>
                    <span className="text-[#DDF76A]">Autosaved</span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#F5F5F3]">
                    Hook viewers in{" "}
                    <span className="rounded bg-[#DDF76A] px-1 text-[#111113]">
                      two
                    </span>{" "}
                    seconds.
                  </p>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-bold text-[#F5F5F3]">
                    2. Review the captions
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#B6B7BE]">
                    Edit any word inline, pick a preset, and check placement.
                  </p>
                </div>
              </div>

              <ArrowRight
                aria-hidden="true"
                className="mx-auto hidden h-5 w-5 text-[#50515B] md:block"
              />

              {/* Step 3: Download */}
              <div className="flex h-full flex-col justify-between rounded-2xl border border-[#2B2C31] bg-[#1C1D20] p-4">
                <div className="rounded-xl border border-[#2B2C31] bg-[#101113] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F5F3]">
                      captioned-export.mp4
                    </span>
                    <span className="rounded-full bg-[#4ADE80]/15 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
                      Ready
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#93959F]">
                    H.264 / AAC · source resolution
                  </p>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-bold text-[#F5F5F3]">
                    3. Download your MP4
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#B6B7BE]">
                    Export burned-in captions with original audio intact.
                  </p>
                </div>
              </div>
            </div>
          </MotionReveal>
        </section>

        {/* 8. EXPORT PROOF — "See the finished video" */}
        <section
          id="finished"
          data-testid="home-finished-section"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#09090B] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                See the finished video
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                An actual H.264/AAC MP4 exported by ClipCaptions — inspect it
                before creating an account.
              </p>
            </div>

            <HomeFinishedVideo isSignedIn={isSignedIn} />
          </MotionReveal>
        </section>

        {/* 9. SPLIT FAQ (Heading left, Questions right on desktop) */}
        <section
          id="faq"
          data-testid="home-faq"
          className="scroll-mt-20 border-t border-[#2B2C31] bg-[#070709] py-14 lg:py-20"
        >
          <MotionReveal className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)] lg:gap-12 lg:px-8">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-4xl">
                Questions before you upload
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
                Straight answers on file limits, privacy, editing, and MP4
                exports.
              </p>
            </div>

            <div className="divide-y divide-[#2B2C31] rounded-[1.5rem] border border-[#2B2C31] bg-[#141416] px-5 sm:px-7">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.id}
                  id={item.id}
                  data-testid="home-faq-item"
                  className="group scroll-mt-24 py-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[#F5F5F3] sm:text-base">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#93959F] transition-transform duration-200 group-open:rotate-180 group-open:text-[#DDF76A]" />
                  </summary>
                  <p className="mt-2.5 pr-6 text-sm leading-relaxed text-[#B6B7BE]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </MotionReveal>
        </section>

        {/* 10. SUBSTANTIAL FULL-WIDTH CLOSING COMPOSITION */}
        <section
          data-testid="home-final-cta"
          className="relative overflow-hidden border-t border-[#2B2C31] bg-[#09090B] py-12 lg:py-16"
        >
          {/* Isolated decorative closing layer: quieter hero backlight + lit recognizable subject */}
          <MotionReveal
            variant="scale"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              aria-hidden="true"
              data-testid="closing-decorative-layer"
              className="pointer-events-none absolute inset-0"
            >
              {/* Quieter version of the hero backlight + ribbon echo framing the closing imagery */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 54% 72% at 70% 52%, rgba(221, 247, 106, 0.09) 0%, rgba(44, 48, 40, 0.22) 40%, rgba(9, 9, 11, 0) 76%)",
                }}
              />
              <ClosingRibbonArtwork />
              <div className="relative z-10 mx-auto hidden h-full max-w-[1200px] items-center justify-end px-6 opacity-80 lg:flex">
                <div className="relative h-[280px] w-[360px] overflow-hidden rounded-3xl border border-[#2B2C31] shadow-2xl">
                  <Image
                    src="/home/use-case-product.jpg"
                    alt=""
                    fill
                    sizes="360px"
                    className="object-cover object-[50%_20%] brightness-110"
                  />
                </div>
              </div>
            </div>
          </MotionReveal>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_88%_at_50%_50%,rgba(9,9,11,0.96)_0%,rgba(9,9,11,0.76)_56%,rgba(7,7,9,0.20)_100%)]"
          />

          <div className="relative z-10 mx-auto max-w-2xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-5xl">
              Ready to caption your next clip?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-[#B6B7BE] sm:text-lg">
              Upload your video, make the captions yours, and download a
              ready-to-post MP4.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="final-upload-cta"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#F5F5F3] px-6 py-3 text-sm font-semibold text-[#111113] shadow-sm transition hover:bg-white sm:text-base"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="final-upload-cta"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#F5F5F3] px-6 py-3 text-sm font-semibold text-[#111113] shadow-sm transition hover:bg-white sm:text-base"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </a>
              )}

              <Link
                href="/studio"
                data-testid="final-studio-cta"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#50515B] bg-[#141416] px-5 py-3 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20] sm:text-base"
              >
                <Play className="h-4 w-4 shrink-0 fill-current text-[#DDF76A]" />
                <span>Try the editor</span>
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#93959F]">
              <span>No account needed for the sample.</span>
              <a
                href="/home/clipcaptions-example-export.mp4"
                download="clipcaptions-example-720x1280.mp4"
                data-testid="final-download-mp4"
                className="inline-flex items-center gap-1.5 font-semibold text-[#B6B7BE] transition hover:text-[#DDF76A]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download sample MP4</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* GROUPED 3-COLUMN FOOTER */}
      <footer
        data-testid="home-footer"
        className="border-t border-[#2B2C31] bg-[#070709] py-12"
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:px-8">
          <div>
            <Link href="/" aria-label="ClipCaptions home">
              <ClipCaptionsLockup markSize={28} />
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#93959F]">
              Word-timed captions for short-form video. Upload a clip, edit
              words and style, and export a ready-to-post MP4.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F3]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#B6B7BE]">
              <li>
                <a href="/upload" className="hover:text-[#DDF76A]">
                  Upload a clip
                </a>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#DDF76A]">
                  Sample editor
                </Link>
              </li>
              <li>
                <Link
                  href="/projects"
                  prefetch={false}
                  className="hover:text-[#DDF76A]"
                >
                  Projects
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F3]">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#B6B7BE]">
              <li>
                <a href="#how-it-works" className="hover:text-[#DDF76A]">
                  How it works
                </a>
              </li>
              <li>
                <a href="#platforms" className="hover:text-[#DDF76A]">
                  Platforms
                </a>
              </li>
              <li>
                <a href="#demo-styles" className="hover:text-[#DDF76A]">
                  Caption styles
                </a>
              </li>
              <li>
                <a href="#finished" className="hover:text-[#DDF76A]">
                  Finished examples
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#DDF76A]">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F3]">
              Help &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#B6B7BE]">
              <li>
                <a href="#faq-formats" className="hover:text-[#DDF76A]">
                  File limits &amp; formats
                </a>
              </li>
              <li>
                <a href="#faq-privacy" className="hover:text-[#DDF76A]">
                  Private projects
                </a>
              </li>
              <li>
                <a href="#faq-signin" className="hover:text-[#DDF76A]">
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
