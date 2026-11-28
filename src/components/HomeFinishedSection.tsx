"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Download, Play, Upload, X } from "lucide-react";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
} from "@/lib/home-studio-handoff";

interface FormatExample {
  id: string;
  title: string;
  challenge: string;
  captionNote: string;
  poster: string;
  videoSrc: string;
}

const FORMAT_EXAMPLES: FormatExample[] = [
  {
    id: "street",
    title: "Street interview",
    challenge: "Legibility over bright outdoor movement",
    captionNote: "High-contrast outline and active highlight cut through sunlit backgrounds.",
    poster: "/home/use-case-reels.jpg",
    videoSrc: "/home/clip-street.mp4",
  },
  {
    id: "podcast",
    title: "Podcast & commentary",
    challenge: "Reaction timing across two voices",
    captionNote: "Word-timed pacing keeps rapid back-and-forth exchanges effortless to follow.",
    poster: "/home/use-case-podcast.jpg",
    videoSrc: "/home/clip-podcast.mp4",
  },
  {
    id: "tutorial",
    title: "Hands-on tutorial",
    challenge: "Clear spoken steps with sound off",
    captionNote: "Steady lower-third placement leaves desk work and tools completely unobstructed.",
    poster: "/home/use-case-tutorial.jpg",
    videoSrc: "/home/clip-tutorial.mp4",
  },
];

interface HomeFinishedSectionProps {
  isSignedIn: boolean;
}

export function HomeFinishedSection({ isSignedIn }: HomeFinishedSectionProps) {
  const exportVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [openExample, setOpenExample] = useState<FormatExample | null>(null);

  // Pause finished MP4 when another homepage player starts
  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "finished-mp4") return;
      const v = exportVideoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const closeModal = useCallback(() => {
    const prevId = openExample?.id ?? null;
    if (modalVideoRef.current && !modalVideoRef.current.paused) {
      modalVideoRef.current.pause();
    }
    setOpenExample(null);
    if (prevId) {
      window.requestAnimationFrame(() => {
        triggerBtnRefs.current[prevId]?.focus();
      });
    }
  }, [openExample]);

  // Escape closes modal + focus management
  useEffect(() => {
    if (!openExample) return;
    dispatchHomePauseOthers("example-modal");
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openExample, closeModal]);

  return (
    <div data-testid="home-finished-section" className="mt-8 space-y-12">
      {/* Part 1: Real ClipCaptions-rendered MP4 (playable & downloadable) beside Upload your clip */}
      <div className="grid grid-cols-1 items-center gap-7 rounded-[2rem] border border-[#181B25]/10 bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-10">
        <div className="mx-auto w-full max-w-[300px] lg:mx-0 lg:max-w-none">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.4rem] bg-[#181B25] shadow-[0_18px_44px_rgba(24,27,37,0.18)]">
            <video
              ref={exportVideoRef}
              data-testid="finished-export-video"
              src="/home/clipcaptions-example-export.mp4"
              poster="/home/clipcaptions-example-poster.jpg"
              controls
              playsInline
              preload="metadata"
              onPlay={() => dispatchHomePauseOthers("finished-mp4")}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="max-w-xl">
          <h3 className="text-xl font-extrabold tracking-tight text-[#181B25] sm:text-2xl">
            Rendered directly by ClipCaptions — captions burned in, speech intact.
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#50566A] sm:text-base">
            Play the finished MP4 right here or download the exact file to
            inspect the caption sharpness, timing, and audio yourself.
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#FAF7F0] p-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-[#50566A]">Resolution</dt>
              <dd className="mt-0.5 font-semibold text-[#181B25]">720×1280</dd>
            </div>
            <div>
              <dt className="text-[#50566A]">Format</dt>
              <dd className="mt-0.5 font-semibold text-[#181B25]">
                H.264 / AAC MP4
              </dd>
            </div>
            <div>
              <dt className="text-[#50566A]">Duration</dt>
              <dd className="mt-0.5 font-semibold text-[#181B25]">17.6 sec</dd>
            </div>
            <div>
              <dt className="text-[#50566A]">File size</dt>
              <dd className="mt-0.5 font-semibold text-[#181B25]">1.5 MB</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isSignedIn ? (
              <Link
                href="/upload"
                prefetch={false}
                data-testid="finished-upload-cta"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>Upload your clip</span>
              </Link>
            ) : (
              <a
                href="/upload"
                data-testid="finished-upload-cta"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>Upload your clip</span>
              </a>
            )}

            <a
              href="/home/clipcaptions-example-export.mp4"
              download="clipcaptions-example-720x1280.mp4"
              data-testid="finished-download-mp4"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-white px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
            >
              <Download className="h-4 w-4 shrink-0 text-[#2648DB]" />
              <span>Download MP4</span>
            </a>
          </div>
        </div>
      </div>

      {/* Part 2: Three fresh creator format examples (distinct lower-page photography) */}
      <div>
        <div className="max-w-xl">
          <h3 className="text-lg font-extrabold tracking-tight text-[#181B25] sm:text-xl">
            Built for every kind of talking video
          </h3>
          <p className="mt-1 text-sm text-[#50566A]">
            Open any example to watch how caption placement and contrast adapt
            to the footage.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {FORMAT_EXAMPLES.map((item) => (
            <button
              key={item.id}
              ref={(el) => {
                triggerBtnRefs.current[item.id] = el;
              }}
              type="button"
              data-testid={`example-card-${item.id}`}
              onClick={() => setOpenExample(item)}
              className="group flex flex-col overflow-hidden rounded-[1.5rem] border border-[#181B25]/10 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#2648DB]/40 hover:shadow-md"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#181B25]">
                <Image
                  src={item.poster}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#10121A]/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#181B25] shadow-sm transition group-hover:bg-[#2648DB] group-hover:text-white">
                  <Play className="h-3 w-3 fill-current" />
                  <span>Watch example</span>
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <span className="text-base font-bold text-[#181B25]">
                  {item.title}
                </span>
                <span className="mt-1 text-sm font-medium text-[#2648DB]">
                  {item.challenge}
                </span>
                <span className="mt-1.5 text-xs leading-relaxed text-[#50566A]">
                  {item.captionNote}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Accessible Example Preview Modal — Escape, Close, focus restoration, zero background audio */}
      {openExample && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="example-modal-title"
          data-testid="example-preview-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#10121A]/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#181B25]/10 px-5 py-4">
              <div>
                <h4
                  id="example-modal-title"
                  className="text-base font-extrabold text-[#181B25]"
                >
                  {openExample.title}
                </h4>
                <p className="text-xs text-[#50566A]">
                  {openExample.challenge}
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                data-testid="example-modal-close"
                aria-label="Close example preview"
                onClick={closeModal}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#181B25]/15 bg-[#FAF7F0] text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-[#10121A] p-3 sm:p-4">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#10121A]">
                <video
                  ref={modalVideoRef}
                  data-testid="example-modal-video"
                  src={openExample.videoSrc}
                  poster={openExample.poster}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <p className="text-xs text-[#50566A]">
                {openExample.captionNote}
              </p>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#181B25] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2648DB]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
