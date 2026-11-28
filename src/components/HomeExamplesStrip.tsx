"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play, X } from "lucide-react";
import { dispatchHomePauseOthers } from "@/lib/home-studio-handoff";

interface StyleExampleItem {
  id: string;
  title: string;
  subtitle: string;
  assetKind: string;
  poster: string;
  videoSrc: string;
  sampleCaption: {
    variant: "bold-caps" | "cobalt-pill" | "editorial-bar";
    before: string;
    active: string;
    after: string;
  };
}

const STYLE_EXAMPLES: StyleExampleItem[] = [
  {
    id: "street",
    title: "Street interview",
    subtitle: "Crisp outline cuts through bright outdoor motion.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-reels.jpg",
    videoSrc: "/home/clip-street.mp4",
    sampleCaption: {
      variant: "bold-caps",
      before: "BEST THING YOU",
      active: "LEARNED",
      after: "THIS YEAR?",
    },
  },
  {
    id: "podcast",
    title: "Podcast reaction",
    subtitle: "Word-timed pacing keeps rapid banter easy to follow.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-podcast.jpg",
    videoSrc: "/home/clip-podcast.mp4",
    sampleCaption: {
      variant: "cobalt-pill",
      before: "WAIT — SAY THAT",
      active: "AGAIN",
      after: "ON MIC.",
    },
  },
  {
    id: "tutorial",
    title: "Hands-on tutorial",
    subtitle: "Clear lower-third steps stay readable with sound off.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-tutorial.jpg",
    videoSrc: "/home/clip-tutorial.mp4",
    sampleCaption: {
      variant: "editorial-bar",
      before: "Lock exposure",
      active: "before",
      after: "you hit record.",
    },
  },
];

export function HomeExamplesStrip() {
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const openItem = STYLE_EXAMPLES.find((e) => e.id === selectedId) ?? null;

  const closeModal = useCallback(() => {
    const prevId = selectedId;
    if (modalVideoRef.current && !modalVideoRef.current.paused) {
      modalVideoRef.current.pause();
    }
    setSelectedId(null);
    if (prevId) {
      triggerRefs.current[prevId]?.focus();
      window.requestAnimationFrame(() => {
        triggerRefs.current[prevId]?.focus();
      });
    }
  }, [selectedId]);

  useEffect(() => {
    if (!openItem) return;
    dispatchHomePauseOthers("examples-modal");
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openItem, closeModal]);

  return (
    <div data-testid="home-examples-strip" className="mt-7">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
        {STYLE_EXAMPLES.map((item) => {
          const isOpen = selectedId === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                triggerRefs.current[item.id] = el;
              }}
              type="button"
              data-testid={`example-card-${item.id}`}
              aria-pressed={isOpen}
              onClick={() => setSelectedId(item.id)}
              className="group flex flex-col overflow-hidden rounded-[1.5rem] border border-[#181B25]/10 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#2648DB]/45 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2648DB]"
            >
              {/* Deliberate poster with distinct caption treatment (never duplicated during playback) */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#181B25]">
                <Image
                  src={item.poster}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10121A]/85 via-[#10121A]/15 to-transparent" />

                {/* Distinct sample caption treatment per card */}
                <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center text-center">
                  {item.sampleCaption.variant === "bold-caps" && (
                    <span
                      style={{ fontFamily: '"Bebas Neue", Impact, sans-serif' }}
                      className="text-lg font-bold uppercase tracking-wider text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                    >
                      {item.sampleCaption.before}{" "}
                      <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[#181B25]">
                        {item.sampleCaption.active}
                      </span>{" "}
                      {item.sampleCaption.after}
                    </span>
                  )}
                  {item.sampleCaption.variant === "cobalt-pill" && (
                    <span
                      style={{ fontFamily: '"Poppins", sans-serif' }}
                      className="text-xs font-extrabold uppercase tracking-tight text-[#FAF7F0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    >
                      {item.sampleCaption.before}{" "}
                      <span className="rounded-md bg-[#2648DB] px-1.5 py-0.5 text-white">
                        {item.sampleCaption.active}
                      </span>{" "}
                      {item.sampleCaption.after}
                    </span>
                  )}
                  {item.sampleCaption.variant === "editorial-bar" && (
                    <span
                      style={{
                        fontFamily: '"DM Serif Display", Georgia, serif',
                      }}
                      className="rounded-lg bg-[#10121A]/85 px-3 py-1 text-sm text-[#FAF7F0]"
                    >
                      {item.sampleCaption.before}{" "}
                      <span className="border-b-2 border-[#49E6B3] pb-0.5 text-[#49E6B3]">
                        {item.sampleCaption.active}
                      </span>{" "}
                      {item.sampleCaption.after}
                    </span>
                  )}
                </div>

                {/* Visible Watch affordance without hover */}
                <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#181B25] shadow-sm transition group-hover:bg-[#2648DB] group-hover:text-white">
                  <Play className="h-3 w-3 fill-current" />
                  <span>Watch</span>
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-[#181B25]">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[#50566A]">
                    {item.subtitle}
                  </p>
                </div>
                <span className="mt-3 text-[11px] font-medium text-[#6B7186]">
                  {item.assetKind}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Accessible modal — Escape, Close, focus restoration, single audible player */}
      {openItem && (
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
                <h3
                  id="example-modal-title"
                  className="text-base font-extrabold text-[#181B25]"
                >
                  {openItem.title}
                </h3>
                <p className="text-xs text-[#50566A]">
                  {openItem.subtitle} · {openItem.assetKind}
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
                  src={openItem.videoSrc}
                  poster={openItem.poster}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="flex items-center justify-end px-5 py-3.5">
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
