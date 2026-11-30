"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Smartphone, Monitor, Tablet } from "lucide-react";
import { MotionReveal } from "@/components/layout";

interface SafeZonePreview {
  id: string;
  name: string;
  device: "mobile" | "desktop" | "tablet";
  aspectRatio: string;
  safeZones: {
    top: number;
    bottom: number;
    left: number;
    right: number;
    center: { top: number; bottom: number; left: number; right: number };
  };
  captionStyle: {
    position: "top" | "bottom" | "center";
    fontSize: string;
    maxWidth: string;
  };
  poster: string;
  videoSrc: string;
  accentColor: string;
}

const PLATFORMS: SafeZonePreview[] = [
  {
    id: "tiktok",
    name: "TikTok / Reels",
    device: "mobile",
    aspectRatio: "9/16",
    safeZones: {
      top: 15, // UI: username, caption, sounds
      bottom: 22, // UI: likes, comments, share, caption
      left: 4,
      right: 12, // UI: profile, icons
      center: { top: 15, bottom: 22, left: 4, right: 12 },
    },
    captionStyle: {
      position: "bottom",
      fontSize: "clamp(1.5rem, 4vw, 2.5rem)",
      maxWidth: "85%",
    },
    poster: "/home/use-case-tiktok.jpg",
    videoSrc: "/home/clipcaptions-tiktok-example.mp4",
    accentColor: "#c8ff00",
  },
  {
    id: "reels",
    name: "Instagram Reels",
    device: "mobile",
    aspectRatio: "9/16",
    safeZones: {
      top: 12, // UI: username, audio
      bottom: 25, // UI: actions, caption
      left: 4,
      right: 14, // UI: profile, icons
      center: { top: 12, bottom: 25, left: 4, right: 14 },
    },
    captionStyle: {
      position: "center",
      fontSize: "clamp(1.25rem, 3.5vw, 2.25rem)",
      maxWidth: "80%",
    },
    poster: "/home/use-case-reels.jpg",
    videoSrc: "/home/clipcaptions-reels-example.mp4",
    accentColor: "#c49dff",
  },
  {
    id: "shorts",
    name: "YouTube Shorts",
    device: "mobile",
    aspectRatio: "9/16",
    safeZones: {
      top: 10, // UI: channel, subscribe
      bottom: 18, // UI: title, actions
      left: 4,
      right: 4,
      center: { top: 10, bottom: 18, left: 4, right: 4 },
    },
    captionStyle: {
      position: "bottom",
      fontSize: "clamp(1.5rem, 4vw, 2.5rem)",
      maxWidth: "90%",
    },
    poster: "/home/use-case-shorts.jpg",
    videoSrc: "/home/clipcaptions-shorts-example.mp4",
    accentColor: "#00e676",
  },
  {
    id: "custom",
    name: "Custom / Landscape",
    device: "desktop",
    aspectRatio: "16/9",
    safeZones: {
      top: 5,
      bottom: 8,
      left: 5,
      right: 5,
      center: { top: 5, bottom: 8, left: 5, right: 5 },
    },
    captionStyle: {
      position: "bottom",
      fontSize: "clamp(1rem, 2vw, 1.75rem)",
      maxWidth: "85%",
    },
    poster: "/home/use-case-product.jpg",
    videoSrc: "/home/clipcaptions-example-export.mp4",
    accentColor: "#ff6b35",
  },
];

const DEVICE_ICONS = {
  mobile: Smartphone,
  desktop: Monitor,
  tablet: Tablet,
};

export function PlatformShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(true);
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
    <section
      id="platforms"
      className="relative py-16 lg:py-24 overflow-hidden"
      aria-labelledby="platforms-heading"
    >
      {/* Background */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-[var(--accent)]/5 via-transparent to-[var(--purple)]/5 blur-[300px]" />
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <MotionReveal
          as="div"
          className="text-center mb-12 lg:mb-16"
          animation="fade-up"
          duration={600}
          delay={0}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold uppercase tracking-wider mb-4">
            Platform Optimized
          </span>
          <h2 id="platforms-heading" className="font-display font-bold italic text-[var(--text-pure)] leading-[1.1] tracking-tight text-3xl sm:text-4xl lg:text-5xl">
            Captions that fit{" "}
            <span className="relative inline-block">
              <span className="relative z-10">every safe zone</span>
              <span className="absolute bottom-1 left-0 right-0 h-2 bg-[var(--accent)]/30 -z-10" aria-hidden="true" />
            </span>
          </h2>
          <p className="mt-4 max-w-2xl mx-auto text-[var(--text-secondary)] text-base sm:text-lg leading-relaxed">
            Auto-detect platform constraints. Keep captions clear of UI chrome — no more
            covered handles, hidden hashtags, or clipped words.
          </p>
        </MotionReveal>

        {/* Platform Cards */}
        <MotionReveal
          as="div"
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          animation="fade-up"
          duration={600}
          delay={100}
          stagger={100}
          staggerDirection="normal"
        >
          {PLATFORMS.map((platform, index) => {
            const DeviceIcon = DEVICE_ICONS[platform.device];
            return (
              <article
                key={platform.id}
                className={cn(
                  "relative group rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]",
                  "hover:border-[var(--accent)]/50 hover:shadow-[var(--shadow-lg)]",
                  activeIndex === index && "border-[var(--accent)] shadow-[var(--shadow-glow)]"
                )}
                onMouseEnter={() => handleMouseEnter(index)}
                onMouseLeave={handleMouseLeave}
              >
                {/* Video Preview with Safe Zone Overlay */}
                <div className="relative aspect-[9/16] lg:aspect-[16/9] overflow-hidden">
                  <video
                    ref={(el) => { videoRefs.current[index] = el; }}
                    src={platform.videoSrc}
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    poster={platform.poster}
                    className="w-full h-full object-cover transition-transform duration-500 ease-[var(--ease-cinema)] group-hover:scale-[1.02]"
                    onEnded={() => handleVideoEnd(index)}
                    aria-label={`${platform.name} caption style preview`}
                  />

                  {/* Safe Zone Overlay */}
                  {showSafeZones && (
                    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                      {/* Top safe zone */}
                      <div
                        className="absolute top-0 left-0 right-0 bg-gradient-to-b from-[var(--bg-void)]/60 to-transparent"
                        style={{ height: `${platform.safeZones.top}%` }}
                      />
                      {/* Bottom safe zone */}
                      <div
                        className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[var(--bg-void)]/60 to-transparent"
                        style={{ height: `${platform.safeZones.bottom}%` }}
                      />
                      {/* Left safe zone */}
                      <div
                        className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-[var(--bg-void)]/40 to-transparent"
                        style={{ width: `${platform.safeZones.left}%` }}
                      />
                      {/* Right safe zone */}
                      <div
                        className="absolute top-0 bottom-0 right-0 bg-gradient-to-l from-[var(--bg-void)]/40 to-transparent"
                        style={{ width: `${platform.safeZones.right}%` }}
                      />

                      {/* Safe area indicator */}
                      <div
                        className="absolute border-2 border-dashed border-[var(--accent)]/60 pointer-events-none"
                        style={{
                          top: `${platform.safeZones.top}%`,
                          bottom: `${platform.safeZones.bottom}%`,
                          left: `${platform.safeZones.left}%`,
                          right: `${platform.safeZones.right}%`,
                        }}
                      >
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 text-xs font-mono bg-[var(--accent)] text-[var(--bg-void)] rounded-[var(--radius-sm)] whitespace-nowrap">
                          Safe area
                        </div>
                      </div>

                      {/* Caption position indicator */}
                      <div
                        className="absolute border-2 border-solid border-[var(--accent)] pointer-events-none"
                        style={{
                          [platform.captionStyle.position === "top" ? "top" : "bottom"]:
                            platform.captionStyle.position === "top"
                              ? `${platform.safeZones.top + 2}%`
                              : `${platform.safeZones.bottom + 2}%`,
                          left: "50%",
                          transform: "translateX(-50%)",
                          width: platform.captionStyle.maxWidth,
                          maxWidth: platform.captionStyle.maxWidth,
                        }}
                      >
                        <div
                          className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 text-xs font-mono bg-[var(--accent)] text-[var(--bg-void)] rounded-[var(--radius-sm)] whitespace-nowrap"
                          style={{
                            top: platform.captionStyle.position === "top" ? "auto" : "100%",
                            bottom: platform.captionStyle.position === "top" ? "100%" : "auto",
                          }}
                        >
                          Caption zone
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-void)]/80 via-transparent to-transparent pointer-events-none" />

                  {/* Platform badge */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm text-xs font-medium text-[var(--text-primary)]">
                    <DeviceIcon className="h-3.5 w-3.5" />
                    <span>{platform.name}</span>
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

                {/* Content */}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-heading font-bold text-[var(--text-pure)] text-lg">{platform.name}</h3>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {platform.device === "mobile" ? "Vertical 9:16" : "Horizontal 16:9"} — Safe zones auto-applied
                      </p>
                    </div>
                    <div
                      className="shrink-0 w-2.5 h-2.5 rounded-full mt-1"
                      style={{ backgroundColor: platform.accentColor }}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Safe zone specs */}
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Top</span>
                      <span className="font-mono text-[var(--text-primary)]">{platform.safeZones.top}%</span>
                    </div>
                    <div className="p-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Bottom</span>
                      <span className="font-mono text-[var(--text-primary)]">{platform.safeZones.bottom}%</span>
                    </div>
                    <div className="p-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Left</span>
                      <span className="font-mono text-[var(--text-primary)]">{platform.safeZones.left}%</span>
                    </div>
                    <div className="p-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Right</span>
                      <span className="font-mono text-[var(--text-primary)]">{platform.safeZones.right}%</span>
                    </div>
                  </div>

                  {/* Caption style preview */}
                  <div className="mt-4 p-3 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2 text-xs mb-2">
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono">
                        {platform.captionStyle.position}
                      </span>
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono">
                        {platform.captionStyle.fontSize}
                      </span>
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono">
                        max-w {platform.captionStyle.maxWidth}
                      </span>
                    </div>
                    <div
                      className="h-8 rounded-[var(--radius-md)] flex items-center justify-center font-bold"
                      style={{
                        background: `linear-gradient(90deg, ${platform.accentColor}22, ${platform.accentColor}44)`,
                        border: `1px dashed ${platform.accentColor}80`,
                        color: platform.accentColor,
                        fontSize: "clamp(0.875rem, 2vw, 1.25rem)",
                      }}
                    >
                      Sample caption text
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </MotionReveal>

        {/* Toggle & Navigation */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Safe zones toggle */}
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showSafeZones}
              onChange={(e) => setShowSafeZones(e.target.checked)}
              className="w-4 h-4 rounded-[var(--radius-sm)] border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--bg-void)] appearance-none checked:bg-[var(--accent)] checked:border-[var(--accent)]"
              aria-label="Show safe zone overlays"
            />
            <span className="text-sm text-[var(--text-secondary)]">Show safe zone overlays</span>
            <span className="px-2 py-0.5 text-xs font-mono rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              Auto-applied on export
            </span>
          </label>

          {/* Navigation dots */}
          <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Platform examples">
            {PLATFORMS.map((_, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={activeIndex === index}
                aria-label={`View ${PLATFORMS[index].name} safe zones`}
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

        {/* Legend */}
        <div className="mt-8 p-4 rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <h4 className="font-heading font-medium text-[var(--text-primary)] mb-3">Legend</h4>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded border-2 border-dashed border-[var(--accent)]/60" />
              <span className="text-[var(--text-secondary)]">Safe area (auto-calculated)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded border-2 border-solid border-[var(--accent)]" />
              <span className="text-[var(--text-secondary)]">Caption zone (position-aware)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-gradient-to-b from-[var(--bg-void)]/60 to-transparent" />
              <span className="text-[var(--text-secondary)]">UI chrome zones (avoid)</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}