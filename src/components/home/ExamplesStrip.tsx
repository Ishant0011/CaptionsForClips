"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

interface StyleExample {
  id: string;
  name: string;
  platform: "tiktok" | "reels" | "shorts";
  description: string;
  poster: string;
  videoSrc: string;
  accentColor: string;
  captionStyle: {
    fontFamily: string;
    fontWeight: number;
    fontSize: string;
    color: string;
    strokeColor: string;
    strokeWidth: number;
    position: "bottom" | "center" | "top";
    animation: "none" | "word-pop" | "fade" | "typewriter";
  };
}

const EXAMPLES: StyleExample[] = [
  {
    id: "tiktok-kinetic",
    name: "TikTok Kinetic",
    platform: "tiktok",
    description: "High-energy word-pop for fast-paced content",
    poster: "/home/use-case-tiktok.jpg",
    videoSrc: "/home/clipcaptions-tiktok-example.mp4",
    accentColor: "#c8ff00",
    captionStyle: {
      fontFamily: "Bebas Neue",
      fontWeight: 700,
      fontSize: "clamp(2.5rem, 5vw, 4rem)",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 4,
      position: "bottom",
      animation: "word-pop",
    },
  },
  {
    id: "reels-cinematic",
    name: "Reels Cinematic",
    platform: "reels",
    description: "Elegant fade-in for lifestyle & storytelling",
    poster: "/home/use-case-reels.jpg",
    videoSrc: "/home/clipcaptions-reels-example.mp4",
    accentColor: "#c49dff",
    captionStyle: {
      fontFamily: "DM Serif Display",
      fontWeight: 400,
      fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)",
      color: "#ffffff",
      strokeColor: "#1a1a22",
      strokeWidth: 3,
      position: "center",
      animation: "fade",
    },
  },
  {
    id: "shorts-punchy",
    name: "Shorts Punchy",
    platform: "shorts",
    description: "Bold typewriter for educational & tips",
    poster: "/home/use-case-shorts.jpg",
    videoSrc: "/home/clipcaptions-shorts-example.mp4",
    accentColor: "#00e676",
    captionStyle: {
      fontFamily: "Space Mono",
      fontWeight: 700,
      fontSize: "clamp(1.5rem, 3vw, 2.25rem)",
      color: "#c8ff00",
      strokeColor: "#030305",
      strokeWidth: 2,
      position: "bottom",
      animation: "typewriter",
    },
  },
];

const PLATFORM_ICONS = {
  tiktok: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 9.72-3.308.308-7.45-8.558-8.165 9.536-3.324-.307 8.536-9.743L.96 5.76h3.34l6.93 7.952L23.04 2.25h-4.796Z" />
    </svg>
  ),
  reels: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm-1-13h2v8h-2V7zm0 10h2v2h-2v-2z" />
    </svg>
  ),
  shorts: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M19.615 3.184c-3.604-.234-11.631-.234-15.231 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.234 11.626.234 15.231 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" />
    </svg>
  ),
};

export function ExamplesStrip() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    if (isPlaying && videoRefs.current[activeIndex]) {
      videoRefs.current[activeIndex]?.play().catch(() => {});
    } else {
      videoRefs.current.forEach((v) => v?.pause());
    }
  }, [activeIndex, isPlaying]);

  const handleVideoEnd = (index: number) => {
    if (index === activeIndex) {
      setIsPlaying(false);
    }
  };

  const handleMouseEnter = (index: number) => {
    setActiveIndex(index);
    setIsPlaying(true);
  };

  const handleMouseLeave = () => {
    setIsPlaying(false);
  };

  return (
    <div className="mt-8 lg:mt-12">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {EXAMPLES.map((example, index) => (
          <article
            key={example.id}
            className={cn(
              "group relative rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]",
              "hover:border-[var(--accent)]/50 hover:shadow-[var(--shadow-lg)]",
              activeIndex === index && "border-[var(--accent)] shadow-[var(--shadow-glow)]"
            )}
            onMouseEnter={() => handleMouseEnter(index)}
            onMouseLeave={handleMouseLeave}
          >
            {/* Video Preview */}
            <div className="relative aspect-[9/16] overflow-hidden">
              <video
                ref={(el) => { videoRefs.current[index] = el; }}
                src={example.videoSrc}
                loop
                muted
                playsInline
                preload="metadata"
                poster={example.poster}
                className="w-full h-full object-cover transition-transform duration-500 ease-[var(--ease-cinema)] group-hover:scale-[1.02]"
                onEnded={() => handleVideoEnd(index)}
                aria-label={`${example.name} caption style preview`}
              />
              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-void)]/80 via-transparent to-transparent pointer-events-none" />
              {/* Platform badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm text-xs font-medium text-[var(--text-primary)]">
                {PLATFORM_ICONS[example.platform]}
                <span className="capitalize">{example.platform}</span>
              </div>
              {/* Active indicator */}
              {activeIndex === index && (
                <div className="absolute inset-0 border-2 border-[var(--accent)] pointer-events-none" aria-hidden="true" />
              )}
              {/* Play indicator */}
              {!isPlaying && activeIndex === index && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="p-4 rounded-full bg-[var(--accent)]/20 backdrop-blur-sm border border-[var(--accent)]/30">
                    <svg className="h-8 w-8 text-[var(--accent)] fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              )}
            </div>

            {/* Caption style preview bar */}
            <div
              className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ background: `linear-gradient(90deg, transparent, ${example.accentColor}, transparent)` }}
              aria-hidden="true"
            />

            {/* Content */}
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-heading font-bold text-[var(--text-pure)] text-lg sm:text-xl">{example.name}</h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{example.description}</p>
                </div>
                <div
                  className="shrink-0 w-2 h-2 rounded-full mt-1.5"
                  style={{ backgroundColor: example.accentColor }}
                  aria-hidden="true"
                />
              </div>

              {/* Style tokens preview */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span
                  className="px-2 py-1 text-xs font-mono rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                  style={{ fontFamily: example.captionStyle.fontFamily }}
                >
                  {example.captionStyle.fontFamily}
                </span>
                <span className="px-2 py-1 text-xs font-mono rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                  {example.captionStyle.fontWeight}
                </span>
                <span className="px-2 py-1 text-xs font-mono rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                  {example.captionStyle.animation}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Navigation dots */}
      <div className="mt-6 flex items-center justify-center gap-2" role="tablist" aria-label="Style examples">
        {EXAMPLES.map((_, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={activeIndex === index}
            aria-label={`View ${EXAMPLES[index].name} example`}
            onClick={() => {
              setActiveIndex(index);
              setIsPlaying(true);
            }}
            className={cn(
              "w-2 h-2 rounded-full transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
              activeIndex === index
                ? "w-8 bg-[var(--accent)] shadow-[var(--shadow-glow)]"
                : "bg-[var(--border-default)] hover:bg-[var(--border-strong)]"
            )}
          />
        ))}
      </div>
    </div>
  );
}