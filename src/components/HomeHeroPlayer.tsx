"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
const AUTO_STYLE_DEMO_TIME_SEC = 4.64;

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

const PRIMARY_HERO_STYLE = normalizeCaptionStyle({
  ...getHomeStyleTemplate("word-highlight").style,
  activeWordColor: "#2648DB",
  highlightBgColor: "#2648DB",
  highlightBgOpacity: 100,
});

const SECONDARY_HERO_STYLE = normalizeCaptionStyle(
  getHomeStyleTemplate("punch-display").style
);

export function HomeHeroPlayer() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);
  const userTookControlRef = useRef(false);
  const hasPlayedOnceRef = useRef(false);

  const [viewMode, setViewMode] = useState<CaptionViewMode>("captioned");
  const [heroStyleId, setHeroStyleId] = useState<
    "word-highlight" | "punch-display"
  >("word-highlight");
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

  const activeStyle =
    heroStyleId === "punch-display" ? SECONDARY_HERO_STYLE : PRIMARY_HERO_STYLE;

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setCurrentTime(v.currentTime);
        if (!userTookControlRef.current) {
          if (
            v.currentTime >= AUTO_STYLE_DEMO_TIME_SEC &&
            v.currentTime < 11.5
          ) {
            setHeroStyleId("punch-display");
          } else {
            setHeroStyleId("word-highlight");
          }
        }
      }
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
      if (v && !v.paused) {
        userPausedRef.current = true;
        v.pause();
      }
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const selectViewMode = useCallback((next: CaptionViewMode) => {
    userTookControlRef.current = true;
    setViewMode(next);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    setMediaError(null);

    if (!v.paused && !v.ended) {
      userPausedRef.current = true;
      userTookControlRef.current = true;
      v.pause();
      return;
    }

    dispatchHomePauseOthers("hero");
    userPausedRef.current = false;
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
    userPausedRef.current = false;
    setEnded(false);
    if (!userTookControlRef.current) {
      setHeroStyleId("word-highlight");
    }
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
      userTookControlRef.current = true;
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
      data-hero-style={heroStyleId}
      data-media-playing={isPlaying ? "true" : "false"}
      data-media-muted={isMuted ? "true" : "false"}
      data-autoplay-blocked={autoplayBlocked ? "true" : "false"}
      className="flex flex-col items-center lg:items-end"
    >
      {/* Dramatic, full-bleed portrait video stage — zero empty transcript rail, zero dark wings */}
      <div className="w-full max-w-[330px] sm:max-w-[380px] lg:w-[400px] lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] bg-[#181B25] shadow-[0_28px_70px_rgba(24,27,37,0.2)] ring-1 ring-[#181B25]/10 sm:aspect-[9/13] lg:aspect-[9/13]"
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

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#10121A]/85 via-[#10121A]/25 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#10121A]/50 to-transparent" />

          {/* Top-right Original / Captioned toggle */}
          <div className="absolute right-3.5 top-3.5 z-20">
            <div
              role="group"
              aria-label="Caption display mode"
              data-testid="hero-compare-group"
              className="inline-flex rounded-xl bg-[#181B25]/82 p-0.5 text-xs font-semibold backdrop-blur-md ring-1 ring-white/15"
            >
              <button
                type="button"
                data-testid="hero-compare-original"
                aria-pressed={viewMode === "original"}
                onClick={() => selectViewMode("original")}
                className={`min-h-[34px] rounded-lg px-3 py-1 transition ${
                  viewMode === "original"
                    ? "bg-[#2648DB] text-white shadow-sm"
                    : "text-[#E4E7F0] hover:text-white"
                }`}
              >
                Original
              </button>
              <button
                type="button"
                data-testid="hero-compare-captioned"
                aria-pressed={viewMode === "captioned"}
                onClick={() => selectViewMode("captioned")}
                className={`min-h-[34px] rounded-lg px-3 py-1 transition ${
                  viewMode === "captioned"
                    ? "bg-[#2648DB] text-white shadow-sm"
                    : "text-[#E4E7F0] hover:text-white"
                }`}
              >
                Captioned
              </button>
            </div>
          </div>

          {/* Separate live caption overlay */}
          {viewMode === "captioned" && activeCue && !mediaError && (
            <div
              data-testid="hero-captioned-layer"
              className="pointer-events-none absolute inset-0 z-20"
            >
              <EditorCaptionOverlay
                activeCue={activeCue}
                activeWord={activeWord}
                style={activeStyle}
                currentTimeMs={currentTimeMs}
              />
            </div>
          )}

          {(autoplayBlocked || (reducedMotion && !hasPlayedOnceRef.current)) &&
            !isPlaying &&
            !mediaError && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#10121A]/25">
                <button
                  type="button"
                  data-testid="hero-play-overlay"
                  onClick={() => void togglePlayPause()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#2648DB] px-5 py-2.5 text-sm font-bold text-white shadow-xl transition hover:bg-[#1E3BC0]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play sample</span>
                </button>
              </div>
            )}

          {ended && !isPlaying && !mediaError && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#10121A]/35">
              <button
                type="button"
                data-testid="hero-ended-replay"
                onClick={() => void replayClip()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#2648DB] px-5 py-2.5 text-sm font-bold text-white shadow-xl transition hover:bg-[#1E3BC0]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Replay clip</span>
              </button>
            </div>
          )}

          {mediaError && (
            <div
              data-testid="hero-media-error"
              role="alert"
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#10121A]/90 p-5 text-center"
            >
              <AlertCircle className="h-7 w-7 text-[#93B4FF]" />
              <p className="text-sm font-semibold text-white">{mediaError}</p>
              <button
                type="button"
                data-testid="hero-media-retry"
                onClick={retryMedia}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2648DB] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1E3BC0]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}
        </div>

        {/* Compact Control Bar directly beneath the video */}
        <div
          data-testid="hero-transport-bar"
          className="mt-2.5 flex items-center gap-2 rounded-2xl border border-[#181B25]/10 bg-white px-2.5 py-2 shadow-sm"
        >
          <button
            type="button"
            data-testid="hero-play-pause"
            aria-label={isPlaying ? "Pause sample clip" : "Play sample clip"}
            onClick={() => void togglePlayPause()}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2648DB] text-white transition hover:bg-[#1E3BC0]"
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
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F1EA] text-[#181B25] transition hover:bg-[#EEF2FF] hover:text-[#2648DB]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2 px-0.5">
            <input
              type="range"
              aria-label="Seek sample playback"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(duration, currentTime)}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #2648DB ${progressPct}%, rgba(24,27,37,0.14) ${progressPct}%)`,
              }}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#2648DB]"
            />
            <span className="hidden shrink-0 font-mono text-[11px] text-[#50566A] sm:inline">
              {formatTime(currentTime)}
            </span>
          </div>

          <button
            type="button"
            data-testid="hero-sound-btn"
            aria-label={isMuted ? "Turn sound on" : "Mute sound"}
            aria-pressed={!isMuted}
            onClick={toggleSound}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition ${
              isMuted
                ? "bg-[#F4F1EA] text-[#181B25] hover:bg-[#EEF2FF] hover:text-[#2648DB]"
                : "bg-[#EEF2FF] text-[#2648DB] ring-1 ring-[#2648DB]/30"
            }`}
          >
            {isMuted ? (
              <>
                <VolumeX className="h-4 w-4" />
                <span className="hidden sm:inline">Sound off</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                <span className="hidden sm:inline">Sound on</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
