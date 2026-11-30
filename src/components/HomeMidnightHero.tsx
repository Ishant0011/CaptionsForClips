"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Columns2,
  MoveHorizontal,
  Pause,
  Play,
  RefreshCw,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
} from "@/lib/home-studio-handoff";

interface HomeMidnightHeroProps {
  isSignedIn: boolean;
}

interface TimedWord {
  id: string;
  text: string;
  start: number;
  end: number;
}

// Verified timings and 64-bar waveform extracted from midnight-host.mp4 (5.2s)
const MIDNIGHT_DURATION = 5.2;
const INITIAL_POSTER_SEC = 1.12; // lands cleanly on "word" so full caption is visible on load

const MIDNIGHT_WORDS: TimedWord[] = [
  { id: "w-make", text: "make", start: 0.41, end: 0.65 },
  { id: "w-every", text: "every", start: 0.65, end: 1.0 },
  { id: "w-word", text: "word", start: 1.0, end: 1.28 },
  { id: "w-count", text: "count", start: 1.28, end: 1.64 },
];

const MIDNIGHT_WAVEFORM = [
  2, 2, 2, 2, 2, 45, 70, 10, 100, 55, 48, 31, 60, 70, 38, 11, 26, 24, 7, 2, 2,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
];

function formatShortClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export function HomeMidnightHero({ isSignedIn }: HomeMidnightHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(INITIAL_POSTER_SEC);
  const [duration, setDuration] = useState(MIDNIGHT_DURATION);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [compareOpen, setCompareOpen] = useState(false);
  const [comparePct, setComparePct] = useState(46);
  const draggingCompareRef = useRef(false);
  const draggingWaveRef = useRef(false);

  // Local-only desktop pointer depth (never stored or transmitted)
  const [pointerOffset, setPointerOffset] = useState<{
    x: number;
    y: number;
    active: boolean;
  }>({ x: 0, y: 0, active: false });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setReducedMotion(
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    );
  }, []);

  // Keep playhead & active word smoothly synced during playback
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) setCurrentTime(v.currentTime);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Pause hero if another homepage player starts
  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "hero") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const activeWordId = useMemo(() => {
    const match = MIDNIGHT_WORDS.find(
      (w) => currentTime >= w.start && currentTime <= w.end
    );
    if (match) return match.id;
    // Before first word or after last word, keep nearest contextual word highlighted
    if (currentTime < MIDNIGHT_WORDS[0].start) return MIDNIGHT_WORDS[0].id;
    return MIDNIGHT_WORDS[MIDNIGHT_WORDS.length - 1].id;
  }, [currentTime]);

  const seekTo = useCallback(
    (nextSec: number) => {
      const clamped = Math.max(0, Math.min(duration, nextSec));
      const v = videoRef.current;
      if (v) v.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration]
  );

  const togglePlayPause = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    setMediaError(null);
    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }
    dispatchHomePauseOthers("hero");
    if (v.ended || v.currentTime >= duration - 0.05) {
      v.currentTime = 0;
      setCurrentTime(0);
    }
    try {
      await v.play();
    } catch {
      v.muted = true;
      setIsMuted(true);
      await v.play().catch(() => {
        setMediaError("Could not play sample clip.");
      });
    }
  }, [duration]);

  const toggleSound = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const retryMedia = useCallback(() => {
    const v = videoRef.current;
    setMediaError(null);
    if (!v) return;
    v.load();
    void togglePlayPause();
  }, [togglePlayPause]);

  const updateWaveFromClientX = useCallback(
    (clientX: number) => {
      const el = waveRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seekTo(ratio * duration);
    },
    [duration, seekTo]
  );

  const updateCompareFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.round(
      Math.max(6, Math.min(94, ((clientX - rect.left) / rect.width) * 100))
    );
    setComparePct(pct);
  }, []);

  const handleHeroPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (reducedMotion || e.pointerType !== "mouse") return;
      const rect = sectionRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      setPointerOffset({ x: nx, y: ny, active: true });
    },
    [reducedMotion]
  );

  const handleHeroPointerLeave = useCallback(() => {
    setPointerOffset({ x: 0, y: 0, active: false });
  }, []);

  const progressPct = Math.max(
    0,
    Math.min(100, (currentTime / Math.max(0.1, duration)) * 100)
  );

  const captionLayer = (
    <div className="pointer-events-none absolute inset-x-3 bottom-4 flex justify-center text-center sm:inset-x-5 sm:bottom-5">
      <p className="cc-midnight-headline flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[1.45rem] leading-none tracking-tight text-[#F5F5F3] drop-shadow-[0_4px_14px_rgba(0,0,0,0.92)] sm:text-[1.85rem] lg:text-[2.15rem]">
        {MIDNIGHT_WORDS.map((w) => {
          const isHot = activeWordId === w.id;
          return (
            <span
              key={w.id}
              className={`inline-block rounded-lg px-2 py-0.5 transition-colors duration-100 ${
                isHot
                  ? "bg-[#C49DFF] text-[#110D1B] shadow-[0_6px_18px_rgba(196,157,255,0.45)]"
                  : "text-[#F5F5F3]"
              }`}
            >
              {w.text}
            </span>
          );
        })}
      </p>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      data-testid="home-open-hero"
      onPointerMove={handleHeroPointerMove}
      onPointerLeave={handleHeroPointerLeave}
      className="relative overflow-hidden bg-[#07060A] pb-10 pt-5 sm:pb-12 sm:pt-7 lg:pb-14 lg:pt-8"
    >
      {/* BACKGROUND LAYER: Midnight rooftop architecture with pointer depth & calm dark left grade */}
      <div
        aria-hidden="true"
        data-testid="hero-rooftop-bg"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        {/* Desktop midnight rooftop */}
        <div
          style={{
            transform: reducedMotion
              ? undefined
              : `translate3d(${(pointerOffset.x * -7).toFixed(1)}px, ${(
                  pointerOffset.y * -5
                ).toFixed(1)}px, 0) scale(1.035)`,
            transition: pointerOffset.active
              ? "transform 140ms ease-out"
              : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="absolute inset-0 hidden lg:block"
        >
          <Image
            src="/home/midnight/midnight-rooftop-desktop.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-[72%_48%] opacity-90"
          />
        </div>

        {/* Mobile midnight rooftop */}
        <div className="absolute inset-0 lg:hidden">
          <Image
            src="/home/midnight/midnight-rooftop-mobile.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_70%] opacity-80"
          />
        </div>

        {/* Grade left side behind headline nearly black, keep rooftop glowing on right, fade into next section */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(7,6,10,0.96) 0%, rgba(7,6,10,0.86) 36%, rgba(12,9,20,0.34) 68%, rgba(7,6,10,0.45) 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#09090B] via-[#09090B]/70 to-transparent" />
      </div>

      {/* FOREGROUND CENTERED COMPOSITION CONTAINER */}
      <div className="relative z-10 mx-auto max-w-[1140px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-10">
          {/* LEFT SIDE: Headline + Supporting sentence + Primary/Secondary CTAs */}
          <div className="flex flex-col items-start">
            <h1 className="cc-midnight-headline pr-2 text-[2.85rem] leading-[0.94] tracking-[-0.02em] text-[#F5F5F3] sm:text-[3.9rem] lg:text-[4.65rem]">
              <span className="block">Make every</span>
              <span className="block">
                word <span className="text-[#C49DFF]">land.</span>
              </span>
            </h1>

            <p
              data-testid="home-hero-subcopy"
              className="mt-3 max-w-sm text-sm leading-relaxed text-[#C2BED0] sm:mt-4 sm:text-base"
            >
              Turn speech into animated captions.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-6">
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="home-upload-cta"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C49DFF] px-4 py-2.5 text-sm font-semibold text-[#120D1D] shadow-[0_8px_28px_rgba(196,157,255,0.28)] transition hover:bg-[#D2B5FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:px-5"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="home-upload-cta"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C49DFF] px-4 py-2.5 text-sm font-semibold text-[#120D1D] shadow-[0_8px_28px_rgba(196,157,255,0.28)] transition hover:bg-[#D2B5FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:px-5"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Upload a clip</span>
                </a>
              )}

              <Link
                href="/studio"
                data-testid="home-studio-cta"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-[#12101A]/75 px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:border-[#C49DFF]/65 hover:bg-[#1A1626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:px-5"
              >
                <span>Try the editor</span>
              </Link>
            </div>
          </div>

          {/* RIGHT SIDE: Offset dark glass layer + flat wide creator video + Compare split */}
          <div className="relative lg:pt-2">
            {/* Dark glass layer offset along top and right behind the video */}
            <div
              aria-hidden="true"
              data-testid="hero-glass-layer"
              style={{
                transform: reducedMotion
                  ? "translate3d(12px, -12px, 0)"
                  : `translate3d(${(12 + pointerOffset.x * 13).toFixed(1)}px, ${(
                      -12 +
                      pointerOffset.y * 10
                    ).toFixed(1)}px, 0)`,
                transition: pointerOffset.active
                  ? "transform 140ms ease-out"
                  : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute inset-0 hidden overflow-hidden rounded-2xl border border-[#C49DFF]/40 bg-[#171225]/55 shadow-[0_20px_60px_rgba(0,0,0,0.7)] backdrop-blur-md sm:block"
            >
              {/* Soft edge reflection following pointer */}
              <div
                style={{
                  background: `radial-gradient(280px circle at ${
                    55 + pointerOffset.x * 30
                  }% ${20 + pointerOffset.y * 25}%, rgba(196,157,255,0.22), transparent 65%)`,
                }}
                className="absolute inset-0"
              />
            </div>

            {/* Primary Video Frame */}
            <div
              ref={stageRef}
              data-testid="home-hero-player"
              data-compare-open={compareOpen ? "true" : "false"}
              data-media-playing={isPlaying ? "true" : "false"}
              data-media-muted={isMuted ? "true" : "false"}
              className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#C49DFF]/45 bg-[#0D0B12] shadow-[0_28px_72px_rgba(0,0,0,0.85)]"
            >
              {/* One brief arrival reflection sweep across the video rim */}
              <div
                aria-hidden="true"
                className="cc-midnight-rim-sweep pointer-events-none absolute inset-y-0 left-0 z-30 w-1/3 bg-gradient-to-r from-transparent via-[#C49DFF]/22 to-transparent"
              />

              <video
                ref={videoRef}
                data-testid="hero-video"
                src="/home/midnight/midnight-host.mp4"
                poster="/home/midnight/midnight-host-poster.webp"
                muted={isMuted}
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  if (
                    Number.isFinite(e.currentTarget.duration) &&
                    e.currentTarget.duration > 0
                  ) {
                    setDuration(e.currentTarget.duration);
                  }
                  if (e.currentTarget.paused) {
                    e.currentTarget.currentTime = INITIAL_POSTER_SEC;
                  }
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onSeeked={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => {
                  setMediaError(null);
                  setIsPlaying(true);
                }}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onError={() => {
                  setIsPlaying(false);
                  setMediaError("Could not load sample video.");
                }}
                onClick={() => {
                  if (!compareOpen) void togglePlayPause();
                }}
                className="h-full w-full cursor-pointer object-cover object-[50%_20%]"
              />

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#07060A]/85 via-[#07060A]/25 to-transparent" />

              {/* Captions Layer (clipped by comparePct when Compare is open) */}
              {!mediaError && (
                <div
                  data-testid="hero-captioned-layer"
                  style={
                    compareOpen
                      ? { clipPath: `inset(0 ${100 - comparePct}% 0 0)` }
                      : undefined
                  }
                  className="pointer-events-none absolute inset-0 z-20"
                >
                  {captionLayer}
                </div>
              )}

              {/* Compare Split Divider + Handle */}
              {compareOpen && !mediaError && (
                <div
                  data-testid="hero-compare-divider"
                  style={{ left: `${comparePct}%` }}
                  className="absolute inset-y-0 z-30 -ml-px w-0.5 bg-[#C49DFF] shadow-[0_0_12px_rgba(196,157,255,0.8)]"
                >
                  <button
                    type="button"
                    role="slider"
                    aria-label="Compare captioned and original video"
                    aria-valuemin={6}
                    aria-valuemax={94}
                    aria-valuenow={comparePct}
                    data-testid="hero-compare-handle"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      draggingCompareRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateCompareFromClientX(e.clientX);
                    }}
                    onPointerMove={(e) => {
                      if (!draggingCompareRef.current) return;
                      updateCompareFromClientX(e.clientX);
                    }}
                    onPointerUp={() => {
                      draggingCompareRef.current = false;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft") {
                        e.preventDefault();
                        setComparePct((p) => Math.max(6, p - 4));
                      } else if (e.key === "ArrowRight") {
                        e.preventDefault();
                        setComparePct((p) => Math.min(94, p + 4));
                      } else if (e.key === "Home") {
                        e.preventDefault();
                        setComparePct(6);
                      } else if (e.key === "End") {
                        e.preventDefault();
                        setComparePct(94);
                      }
                    }}
                    className="absolute left-1/2 top-1/2 inline-flex h-8 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-lg border border-[#C49DFF]/70 bg-[#1B1726]/95 text-[#F5F5F3] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF]"
                  >
                    <MoveHorizontal className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Media Error Overlay (retains poster & unblocked page CTAs) */}
              {mediaError && (
                <div
                  data-testid="hero-media-error"
                  role="alert"
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#07060A]/75 p-4 text-center backdrop-blur-sm"
                >
                  <AlertCircle className="h-6 w-6 text-[#F87171]" />
                  <p className="text-xs font-semibold text-[#F5F5F3] sm:text-sm">
                    {mediaError}
                  </p>
                  <button
                    type="button"
                    data-testid="hero-media-retry"
                    onClick={retryMedia}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C49DFF] px-4 py-1.5 text-xs font-semibold text-[#120D1D] transition hover:bg-[#D2B5FF]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CONNECTED FULL-WIDTH WAVEFORM DOCK (aligned with left copy & right video) */}
        <div
          data-testid="hero-waveform-dock"
          className="mt-4 rounded-2xl border border-[#C49DFF]/25 bg-[#12101A]/90 p-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-md sm:mt-5 sm:p-3"
        >
          {/* Row 1: Play/Pause + Time + Waveform + Sound + Compare */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              data-testid="hero-play-pause"
              aria-label={isPlaying ? "Pause sample clip" : "Play sample clip"}
              onClick={() => void togglePlayPause()}
              className="inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C49DFF] text-[#120D1D] transition hover:bg-[#D2B5FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF]"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>

            <span
              data-testid="hero-time-display"
              className="shrink-0 font-mono text-xs tabular-nums text-[#C2BED0]"
            >
              {formatShortClock(currentTime)} / {formatShortClock(duration)}
            </span>

            {/* Interactive Clip Waveform Scrubber */}
            <div
              ref={waveRef}
              role="slider"
              tabIndex={0}
              aria-label="Seek sample waveform"
              aria-valuemin={0}
              aria-valuemax={Number(duration.toFixed(2))}
              aria-valuenow={Number(currentTime.toFixed(2))}
              data-testid="hero-waveform-track"
              onPointerDown={(e) => {
                draggingWaveRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateWaveFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingWaveRef.current) return;
                updateWaveFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingWaveRef.current = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  seekTo(currentTime - 0.25);
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  seekTo(currentTime + 0.25);
                }
              }}
              className="relative flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-[2px] px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF]"
            >
              {MIDNIGHT_WAVEFORM.map((val, idx) => {
                const barPct = (idx / MIDNIGHT_WAVEFORM.length) * 100;
                const played = barPct <= progressPct;
                const heightPx = Math.max(4, Math.round((val / 100) * 26));
                return (
                  <span
                    key={idx}
                    style={{ height: `${heightPx}px` }}
                    className={`flex-1 rounded-full transition-colors duration-75 ${
                      played ? "bg-[#C49DFF]" : "bg-white/25"
                    }`}
                  />
                );
              })}

              {/* Playhead */}
              <span
                style={{ left: `${progressPct}%` }}
                className="pointer-events-none absolute inset-y-1 w-0.5 bg-[#F5F5F3] shadow-[0_0_6px_#C49DFF]"
              />
            </div>

            <button
              type="button"
              data-testid="hero-sound-btn"
              aria-label={isMuted ? "Turn sound on" : "Mute sound"}
              aria-pressed={!isMuted}
              onClick={toggleSound}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] ${
                isMuted
                  ? "border-white/15 bg-[#191624] text-[#C2BED0] hover:text-[#F5F5F3]"
                  : "border-[#C49DFF]/60 bg-[#C49DFF]/15 text-[#C49DFF]"
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              data-testid="hero-compare-toggle"
              aria-pressed={compareOpen}
              onClick={() => setCompareOpen((v) => !v)}
              className={`hidden h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:inline-flex ${
                compareOpen
                  ? "border-[#C49DFF] bg-[#C49DFF] text-[#120D1D]"
                  : "border-white/20 bg-[#191624] text-[#F5F5F3] hover:border-[#C49DFF]/55"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>Compare</span>
            </button>
          </div>

          {/* Mobile-only Compare button on its own compact row (timed words omitted on phone) */}
          <div className="mt-2 flex items-center justify-end sm:hidden">
            <button
              type="button"
              data-testid="hero-compare-toggle-mobile"
              aria-pressed={compareOpen}
              onClick={() => setCompareOpen((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                compareOpen
                  ? "border-[#C49DFF] bg-[#C49DFF] text-[#120D1D]"
                  : "border-white/20 bg-[#191624] text-[#F5F5F3]"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>{compareOpen ? "Close compare" : "Compare"}</span>
            </button>
          </div>

          {/* Row 2 (Desktop): Interactive Timed-Word Seek Row */}
          <div
            data-testid="hero-timed-words-row"
            className="mt-2.5 hidden grid-cols-4 gap-2 border-t border-white/[0.08] pt-2.5 lg:grid"
          >
            {MIDNIGHT_WORDS.map((word) => {
              const active = activeWordId === word.id;
              return (
                <button
                  key={word.id}
                  type="button"
                  data-testid={`hero-word-${word.text}`}
                  aria-pressed={active}
                  onClick={() => seekTo(word.start)}
                  className={`rounded-xl border px-3 py-1.5 text-center text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] ${
                    active
                      ? "border-[#C49DFF] bg-[#C49DFF] text-[#120D1D] shadow-[0_4px_16px_rgba(196,157,255,0.28)]"
                      : "border-white/12 bg-[#161320] text-[#C2BED0] hover:border-[#C49DFF]/45 hover:text-[#F5F5F3]"
                  }`}
                >
                  {word.text}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
