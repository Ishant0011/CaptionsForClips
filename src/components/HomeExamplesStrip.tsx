"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play, X } from "lucide-react";
import { MotionReveal } from "@/components/MotionReveal";
import { dispatchHomePauseOthers } from "@/lib/home-studio-handoff";

const STYLE_EXAMPLES = [
  { id: "stream", title: "Creator studio", subtitle: "Word-by-word emphasis", file: "studio-export", poster: "studio-gallery" },
  { id: "street", title: "Skate session", subtitle: "Bold, high-contrast type", file: "skate-session" },
  { id: "gaming", title: "Gaming creator", subtitle: "Punchy highlight captions", file: "gaming-creator" },
  { id: "esports", title: "Esports team", subtitle: "Fast-cut display captions", file: "gaming-team" },
  { id: "tutorial", title: "Coffee tutorial", subtitle: "Quiet editorial captions", file: "coffee-tutorial" },
] as const;

type StyleExampleItem = (typeof STYLE_EXAMPLES)[number];

export function HomeExamplesStrip() {
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [selectedId, setSelectedId] = useState<StyleExampleItem["id"] | null>(null);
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
        className={`group flex w-full flex-col overflow-hidden rounded-[1.5rem] border border-[#342842] bg-[#171020] text-left transition hover:-translate-y-0.5 hover:border-[#605071] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BBA0FF] ${
          isLead ? "h-full" : ""
        }`}
      >
        <div
          className="relative aspect-[4/5] w-full overflow-hidden bg-[#0B0810]"
        >
          <Image
            src={`/home/showcase/${"poster" in item ? item.poster : item.file}.webp`}
            alt=""
            fill
            sizes={isLead ? "(min-width: 1024px) 420px, 90vw" : "(min-width: 1024px) 230px, (min-width: 360px) 45vw, 90vw"}
            className="object-cover transition duration-300 group-hover:scale-[1.025] motion-reduce:transition-none"
          />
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
      <div className="relative z-10 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,0.83fr)_minmax(0,1.17fr)] lg:gap-5">
        <MotionReveal variant="rise">{renderCard(leadItem, true)}</MotionReveal>
        <MotionReveal
          variant="slide-right"
          delayMs={120}
          className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5"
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
                  {openItem.subtitle}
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
              <div className="relative mx-auto aspect-[4/5] w-full max-w-[min(420px,50svh)] overflow-hidden rounded-xl bg-[#0B0810]">
                <video
                  ref={modalVideoRef}
                  data-testid="example-modal-video"
                  src={`/home/showcase/${openItem.file}.mp4`}
                  poster={`/home/showcase/${"poster" in openItem ? openItem.poster : openItem.file}.webp`}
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
