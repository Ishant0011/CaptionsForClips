"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import { HeroRibbonArtwork } from "@/components/HomeRibbonArtwork";
import {
  findActiveEditorCue,
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, SAMPLE_CLIP, formatTime } from "@/lib/captions";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
} from "@/lib/home-studio-handoff";

type CaptionViewMode = "captioned" | "original";

const OPENING_POSTER_TIME_SEC = 0.72;

const SAMPLE_EDITOR_CUES: EditorCue[] = SAMPLE_CAPTIONS.map((cue) => ({
  id: cue.id,
  start_ms: Math.round(cue.start * 1000),
  end_ms: Math.round(cue.end * 1000),
  text: cue.text,
  timing_mode: "word",
  words: cue.words.map((w) => ({
    id: w.id,
    text: w.text,
    start_ms: Math.round(w.start * 1000),
    end_ms: Math.round(w.end * 1000),
    confidence: 0.99,
  })),
}));

const HERO_CAPTION_STYLE = normalizeCaptionStyle({
  ...getHomeStyleTemplate("word-highlight").style,
  activeWordColor: "#DDF76A",
  highlightBgColor: "#DDF76A",
  highlightBgOpacity: 100,
});

export function HomeHeroPlayer() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasPlayedOnceRef = useRef(false);

  const [viewMode, setViewMode] = useState<CaptionViewMode>("captioned");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [ended, setEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(OPENING_POSTER_TIME_SEC);
  const [duration, setDuration] = useState(SAMPLE_CLIP.duration);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const currentTimeMs = Math.round(currentTime * 1000);

  const activeCue = useMemo(() => {
    if (ended) {
      return SAMPLE_EDITOR_CUES[SAMPLE_EDITOR_CUES.length - 1];
    }
    if (
      !hasPlayedOnceRef.current &&
      !isPlaying &&
      currentTime === OPENING_POSTER_TIME_SEC
    ) {
      return SAMPLE_EDITOR_CUES[0];
    }
    return findActiveEditorCue(SAMPLE_EDITOR_CUES, currentTimeMs);
  }, [currentTime, currentTimeMs, ended, isPlaying]);

  const activeWord = useMemo(() => {
    if (!activeCue) return null;
    if (ended) {
      return activeCue.words[activeCue.words.length - 1] ?? null;
    }
    return findActiveEditorWord(activeCue, currentTimeMs);
  }, [activeCue, currentTimeMs, ended]);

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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced) {
      setReducedMotion(true);
      return;
    }

    const v = videoRef.current;
    if (!v) return;
    if (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      setIsPlaying(false);
      setMediaError("Could not load the sample video.");
      return;
    }
    v.muted = true;
    const p = v.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        setAutoplayBlocked(false);
      }).catch((err: unknown) => {
        const name = err instanceof Error ? err.name : "";
        if (
          v.error ||
          v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE ||
          name === "NotSupportedError"
        ) {
          setMediaError("Could not load the sample video.");
        } else {
          setAutoplayBlocked(true);
        }
        setIsPlaying(false);
      });
    }
  }, []);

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

  const togglePlayPause = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    setMediaError(null);

    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }

    dispatchHomePauseOthers("hero");
    if (v.ended || ended || v.currentTime >= duration - 0.05) {
      v.currentTime = 0;
      setCurrentTime(0);
      setEnded(false);
    }

    try {
      await v.play();
      setAutoplayBlocked(false);
    } catch {
      v.muted = true;
      setIsMuted(true);
      try {
        await v.play();
        setAutoplayBlocked(false);
      } catch {
        setAutoplayBlocked(true);
      }
    }
  }, [duration, ended]);

  const replayClip = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    setMediaError(null);
    dispatchHomePauseOthers("hero");
    setEnded(false);
    v.currentTime = 0;
    setCurrentTime(0);
    try {
      await v.play();
      setAutoplayBlocked(false);
    } catch {
      v.muted = true;
      setIsMuted(true);
      try {
        await v.play();
        setAutoplayBlocked(false);
      } catch {
        setAutoplayBlocked(true);
      }
    }
  }, []);

  const toggleSound = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const seekTo = useCallback(
    (nextSec: number) => {
      const clamped = Math.max(0, Math.min(duration, nextSec));
      const v = videoRef.current;
      if (v) v.currentTime = clamped;
      setCurrentTime(clamped);
      if (clamped < duration - 0.05) setEnded(false);
    },
    [duration]
  );

  const retryMedia = useCallback(() => {
    const v = videoRef.current;
    setMediaError(null);
    if (!v) return;
    v.load();
    void togglePlayPause();
  }, [togglePlayPause]);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      data-testid="home-hero-player"
      data-view-mode={viewMode}
      data-media-playing={isPlaying ? "true" : "false"}
      data-media-muted={isMuted ? "true" : "false"}
      data-autoplay-blocked={autoplayBlocked ? "true" : "false"}
      className="relative mx-auto w-full max-w-[1100px] pt-1"
    >
      {/* Isolated decorative layer: optimized illuminated chrome film-strip artwork */}
      <HeroRibbonArtwork />

      {/* OPEN LAYERED HERO COMPOSITION: one dominant live portrait player + two angled supporting stills */}
      <div
        data-testid="hero-film-stage"
        className="relative z-10 flex flex-col items-center"
      >
        <div className="relative flex w-full items-center justify-center">
          {/* Left slightly angled supporting still (desktop only, sits cleanly inside the film ribbons) */}
          <div
            aria-hidden="true"
            data-testid="hero-supporting-still-left"
            className="cc-side-still-left pointer-events-none relative mr-[-26px] hidden h-[304px] w-[212px] shrink-0 overflow-hidden rounded-[1.35rem] border border-white/15 bg-[#101114] shadow-[0_24px_60px_rgba(0,0,0,0.75)] lg:block xl:mr-[-18px] xl:h-[316px] xl:w-[224px]"
          >
            <Image
              src="/home/use-case-reels.jpg"
              alt=""
              fill
              sizes="230px"
              className="object-cover object-[50%_20%] brightness-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070709]/85 via-transparent to-[#070709]/20" />
            <div className="absolute inset-x-3 bottom-3.5 text-center">
              <span
                style={{ fontFamily: '"Bebas Neue", Impact, sans-serif' }}
                className="text-[15px] uppercase tracking-wider text-white drop-shadow"
              >
                BEST THING YOU{" "}
                <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[#111113]">
                  LEARNED
                </span>
              </span>
            </div>
          </div>

          {/* Center dominant live portrait clip (the single active hero player) */}
          <div className="relative z-20 mx-auto w-full max-w-[274px] sm:max-w-[288px] lg:mx-0 lg:w-[292px] lg:max-w-none">
            <div
              style={{ containerType: "inline-size" }}
              className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.5rem] border border-white/18 bg-[#070709] shadow-[0_28px_80px_rgba(0,0,0,0.9)] ring-1 ring-[#DDF76A]/15"
            >
            <video
              ref={videoRef}
              data-testid="hero-video"
              src={SAMPLE_CLIP.src}
              poster={SAMPLE_CLIP.poster}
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
              }}
              onTimeUpdate={(e) => {
                if (
                  !hasPlayedOnceRef.current &&
                  e.currentTarget.paused &&
                  e.currentTarget.currentTime === 0
                ) {
                  return;
                }
                setCurrentTime(e.currentTarget.currentTime);
              }}
              onSeeked={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => {
                hasPlayedOnceRef.current = true;
                setMediaError(null);
                setEnded(false);
                setIsPlaying(true);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                setEnded(true);
              }}
              onError={() => {
                setIsPlaying(false);
                setMediaError("Could not load the sample video.");
              }}
              onClick={() => void togglePlayPause()}
              className="h-full w-full cursor-pointer object-cover object-[50%_18%]"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#070709]/90 via-[#070709]/25 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#070709]/45 to-transparent" />

            {/* Separate live caption overlay */}
            {viewMode === "captioned" && activeCue && !mediaError && (
              <div
                data-testid="hero-captioned-layer"
                className="pointer-events-none absolute inset-0 z-20"
              >
                <EditorCaptionOverlay
                  activeCue={activeCue}
                  activeWord={activeWord}
                  style={HERO_CAPTION_STYLE}
                  currentTimeMs={currentTimeMs}
                />
              </div>
            )}

            {(autoplayBlocked || (reducedMotion && !hasPlayedOnceRef.current)) &&
              !isPlaying &&
              !mediaError && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070709]/35">
                  <button
                    type="button"
                    data-testid="hero-play-overlay"
                    onClick={() => void togglePlayPause()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-bold text-[#111113] shadow-xl transition hover:bg-white"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Play sample</span>
                  </button>
                </div>
              )}

            {ended && !isPlaying && !mediaError && (
              <div className="pointer-events-none absolute inset-x-0 top-3.5 z-20 flex justify-start pl-3.5">
                <button
                  type="button"
                  data-testid="hero-ended-replay"
                  onClick={() => void replayClip()}
                  className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3.5 py-1.5 text-xs font-bold text-[#111113] shadow-lg transition hover:bg-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            )}

            {mediaError && (
              <div
                data-testid="hero-media-error"
                role="alert"
                className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#070709]/92 p-5 text-center"
              >
                <AlertCircle className="h-7 w-7 text-[#F87171]" />
                <p className="text-sm font-semibold text-[#F5F5F3]">
                  {mediaError}
                </p>
                <button
                  type="button"
                  data-testid="hero-media-retry"
                  onClick={retryMedia}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}
            </div>
          </div>

          {/* Right slightly angled supporting still (desktop only, sits cleanly inside the film ribbons) */}
          <div
            aria-hidden="true"
            data-testid="hero-supporting-still-right"
            className="cc-side-still-right pointer-events-none relative ml-[-26px] hidden h-[304px] w-[212px] shrink-0 overflow-hidden rounded-[1.35rem] border border-white/15 bg-[#101114] shadow-[0_24px_60px_rgba(0,0,0,0.75)] lg:block xl:ml-[-18px] xl:h-[316px] xl:w-[224px]"
          >
            <Image
              src="/home/use-case-tutorial.jpg"
              alt=""
              fill
              sizes="230px"
              className="object-cover object-center brightness-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070709]/85 via-transparent to-[#070709]/20" />
            <div className="absolute inset-x-3 bottom-3.5 text-center">
              <span
                style={{ fontFamily: '"DM Serif Display", Georgia, serif' }}
                className="inline-block rounded-md bg-[#070709]/82 px-2.5 py-1 text-xs text-[#F5F5F3] shadow"
              >
                Lock exposure{" "}
                <span className="border-b border-[#DDF76A] text-[#DDF76A]">
                  before
                </span>{" "}
                record.
              </span>
            </div>
          </div>
        </div>

        {/* Compact Control Row directly beneath the center video: Play/Pause, Replay, Sound, Original/Captioned */}
        <div
          data-testid="hero-transport-bar"
          className="relative z-20 mx-auto mt-3 flex w-full max-w-[440px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2B2C31] bg-[#141416]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md sm:flex-nowrap sm:rounded-full"
        >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="hero-play-pause"
                aria-label={isPlaying ? "Pause sample clip" : "Play sample clip"}
                onClick={() => void togglePlayPause()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F3] text-[#111113] transition hover:bg-white"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </button>

              <button
                type="button"
                data-testid="hero-replay-btn"
                aria-label="Replay sample clip"
                onClick={() => void replayClip()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C1D20] text-[#F5F5F3] transition hover:bg-[#2B2C31]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                data-testid="hero-sound-btn"
                aria-label={isMuted ? "Turn sound on" : "Mute sound"}
                aria-pressed={!isMuted}
                onClick={toggleSound}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                  isMuted
                    ? "bg-[#1C1D20] text-[#B6B7BE] hover:text-[#F5F5F3]"
                    : "bg-[#DDF76A]/15 text-[#DDF76A] ring-1 ring-[#DDF76A]/45"
                }`}
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="hidden min-w-0 flex-1 items-center gap-1.5 px-1 sm:flex">
              <input
                type="range"
                aria-label="Seek sample playback"
                min={0}
                max={duration}
                step={0.05}
                value={Math.min(duration, currentTime)}
                onChange={(e) => seekTo(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #DDF76A ${progressPct}%, #2B2C31 ${progressPct}%)`,
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#DDF76A]"
              />
              <span className="shrink-0 font-mono text-[10px] text-[#93959F]">
                {formatTime(currentTime)}
              </span>
            </div>

            <div
              role="group"
              aria-label="Caption display mode"
              data-testid="hero-compare-group"
              className="inline-flex shrink-0 rounded-full border border-[#2B2C31] bg-[#09090B] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                data-testid="hero-compare-original"
                aria-pressed={viewMode === "original"}
                onClick={() => setViewMode("original")}
                className={`min-h-[30px] rounded-full px-2.5 py-0.5 transition ${
                  viewMode === "original"
                    ? "bg-[#F5F5F3] text-[#111113]"
                    : "text-[#B6B7BE] hover:text-[#F5F5F3]"
                }`}
              >
                Original
              </button>
              <button
                type="button"
                data-testid="hero-compare-captioned"
                aria-pressed={viewMode === "captioned"}
                onClick={() => setViewMode("captioned")}
                className={`min-h-[30px] rounded-full px-2.5 py-0.5 transition ${
                  viewMode === "captioned"
                    ? "bg-[#DDF76A] text-[#111113]"
                    : "text-[#B6B7BE] hover:text-[#F5F5F3]"
                }`}
              >
                Captioned
              </button>
          </div>
        </div>
      </div>
    </div>
  );
}
