"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play, X } from "lucide-react";
import { MotionReveal } from "@/components/MotionReveal";
import { dispatchHomePauseOthers } from "@/lib/home-studio-handoff";

interface StyleExampleItem {
  id: string;
  title: string;
  subtitle: string;
  assetKind: string;
  poster: string;
  posterPosition?: string;
  videoSrc: string;
  sampleCaption: {
    variant: "lime-pill" | "bold-caps" | "editorial-bar";
    before: string;
    active: string;
    after: string;
  };
}

const STYLE_EXAMPLES: StyleExampleItem[] = [
  {
    id: "stream",
    title: "Podcast highlight",
    subtitle: "Word-timed emphasis lands right on the punchline.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-podcast.jpg",
    posterPosition: "object-[50%_22%]",
    videoSrc: "/home/clip-podcast.mp4",
    sampleCaption: {
      variant: "lime-pill",
      before: "WAIT UNTIL YOU",
      active: "HEAR",
      after: "THIS PART.",
    },
  },
  {
    id: "street",
    title: "Street interview",
    subtitle: "High-contrast display type stays sharp over busy motion.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-reels.jpg",
    posterPosition: "object-[50%_20%]",
    videoSrc: "/home/clip-street.mp4",
    sampleCaption: {
      variant: "bold-caps",
      before: "BEST THING YOU",
      active: "LEARNED",
      after: "THIS YEAR?",
    },
  },
  {
    id: "tutorial",
    title: "Hands-on tutorial",
    subtitle: "Clear lower-third steps make sense with sound off.",
    assetKind: "Animated style preview",
    poster: "/home/use-case-tutorial.jpg",
    posterPosition: "object-center",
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

  const leadItem = STYLE_EXAMPLES[0];
  const supportingItems = STYLE_EXAMPLES.slice(1);

  const renderCard = (item: StyleExampleItem, isLead: boolean) => {
    const isOpen = selectedId === item.id;
    return (
      <button
        key={item.id}
        ref={(el) => {
          triggerRefs.current[item.id] = el;
        }}
        type="button"
        data-testid={`example-card-${item.id}`}
        aria-label={`Watch ${item.title} example`}
        aria-pressed={isOpen}
        onClick={() => setSelectedId(item.id)}
        className={`group flex flex-col overflow-hidden rounded-[1.5rem] border border-[#342842] bg-[#171020] text-left transition hover:-translate-y-0.5 hover:border-[#605071] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BBA0FF] ${
          isLead ? "h-full" : ""
        }`}
      >
        <div
          className={`relative w-full overflow-hidden bg-[#0B0810] ${
            isLead ? "aspect-[16/11] lg:aspect-auto lg:min-h-[340px] lg:flex-1" : "aspect-[16/9]"
          }`}
        >
          <Image
            src={item.poster}
            alt={item.title}
            fill
            sizes={isLead ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 1024px) 100vw, 38vw"}
            className={`object-cover brightness-105 transition duration-300 group-hover:scale-[1.03] ${item.posterPosition ?? "object-center"}`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0810]/85 via-[#0B0810]/10 to-transparent" />

          <div className="pointer-events-none absolute inset-x-3 bottom-3.5 flex justify-center text-center">
            {item.sampleCaption.variant === "lime-pill" && (
              <span
                style={{ fontFamily: '"Poppins", sans-serif' }}
                className="text-sm font-extrabold uppercase tracking-tight text-[#F7F3FC]"
              >
                {item.sampleCaption.before}{" "}
                <span className="rounded-md bg-[#BBA0FF] px-1.5 py-0.5 text-[#111113]">
                  {item.sampleCaption.active}
                </span>{" "}
                {item.sampleCaption.after}
              </span>
            )}
            {item.sampleCaption.variant === "bold-caps" && (
              <span
                style={{ fontFamily: '"Bebas Neue", Impact, sans-serif' }}
                className="text-lg font-bold uppercase tracking-wider text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              >
                {item.sampleCaption.before}{" "}
                <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[#111113]">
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
                className="rounded-lg bg-[#0B0810]/85 px-3 py-1 text-sm text-[#F7F3FC]"
              >
                {item.sampleCaption.before}{" "}
                <span className="border-b-2 border-[#BBA0FF] pb-0.5 text-[#BBA0FF]">
                  {item.sampleCaption.active}
                </span>{" "}
                {item.sampleCaption.after}
              </span>
            )}
          </div>

          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#F7F3FC] px-3 py-1 text-xs font-semibold text-[#111113] shadow-sm transition group-hover:bg-[#BBA0FF]">
            <Play className="h-3 w-3 fill-current" />
            <span>Watch</span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 p-4 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <span className="block text-base font-bold text-[#F7F3FC]">
              {item.title}
            </span>
            <p className="mt-0.5 text-xs leading-snug text-[#C5BBD0] sm:text-sm">
              {item.subtitle}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-medium text-[#B6AAC6]">
            {item.assetKind}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div data-testid="home-examples-strip" className="relative mt-7">
      {/* Quiet framing echo behind the examples grid — isolated decorative layer */}
      <div
        aria-hidden="true"
        data-testid="examples-decorative-layer"
        className="pointer-events-none absolute -inset-x-3 -inset-y-3 -z-10 hidden overflow-hidden lg:block"
      >
        <div className="cc-hero-rule-mask absolute inset-x-0 top-0 h-px bg-[#F7F3FC]/[0.08]" />
        <span className="absolute left-0 top-0 h-3.5 w-3.5 border-l border-t border-[#BBA0FF]/25" />
        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 border-b border-r border-[#F7F3FC]/15" />
      </div>

      {/* Editorial arrangement: 1 strong lead example + 2 supporting examples settling cleanly */}
      <div className="relative z-10 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-6">
        <MotionReveal variant="rise">{renderCard(leadItem, true)}</MotionReveal>
        <MotionReveal
          variant="slide-right"
          delayMs={120}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-1"
        >
          {supportingItems.map((item) => renderCard(item, false))}
        </MotionReveal>
      </div>

      {openItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="example-modal-title"
          data-testid="example-preview-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0810]/85 p-4 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-[1.75rem] border border-[#342842] bg-[#171020] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#342842] px-5 py-4">
              <div>
                <h3
                  id="example-modal-title"
                  className="text-base font-extrabold text-[#F7F3FC]"
                >
                  {openItem.title}
                </h3>
                <p className="text-xs text-[#B6AAC6]">
                  {openItem.subtitle} · {openItem.assetKind}
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                data-testid="example-modal-close"
                aria-label="Close example preview"
                onClick={closeModal}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#342842] bg-[#21182D] text-[#F7F3FC] transition hover:border-[#605071] hover:bg-[#342842]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-[#0B0810] p-3 sm:p-4">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#0B0810]">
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
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#F7F3FC] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white"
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
