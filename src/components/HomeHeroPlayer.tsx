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
import styles from "@/app/home.module.css";
import { SAMPLE_WAVEFORM_BARS } from "@/lib/home-sample-waveform";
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
  activeWordColor: "#BA90FF",
  highlightBgColor: "#BA90FF",
  verticalPosition: 13,
  fontSize: "lg",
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
    if (!nextMuted && !v.paused) dispatchHomePauseOthers("hero");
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
      className={styles.player}
    >
      <div data-testid="hero-film-stage" className={styles.playerFrame}>
        <div style={{ containerType: "inline-size" }} className={styles.playerCanvas}>
            <video
              ref={videoRef}
              data-testid="hero-video"
              src={SAMPLE_CLIP.src}
              poster={SAMPLE_CLIP.poster}
              muted={isMuted}
              playsInline
              preload="metadata"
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
              className="h-full w-full cursor-pointer object-cover object-[50%_28%]"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0B0810]/90 via-[#0B0810]/25 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#0B0810]/45 to-transparent" />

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
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0810]/35">
                  <button
                    type="button"
                    data-testid="hero-play-overlay"
                    onClick={() => void togglePlayPause()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#F7F3FC] px-5 py-2.5 text-sm font-bold text-[#111113] shadow-xl transition hover:bg-white"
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
                  className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F7F3FC] px-3.5 py-1.5 text-xs font-bold text-[#111113] shadow-lg transition hover:bg-white"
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
                className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#0B0810]/92 p-5 text-center"
              >
                <AlertCircle className="h-7 w-7 text-[#F87171]" />
                <p className="text-sm font-semibold text-[#F7F3FC]">
                  {mediaError}
                </p>
                <button
                  type="button"
                  data-testid="hero-media-retry"
                  onClick={retryMedia}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F7F3FC] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}
        </div>

        <div data-testid="hero-transport-bar" className={styles.playerTransport}>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="hero-play-pause"
                aria-label={isPlaying ? "Pause sample clip" : "Play sample clip"}
                onClick={() => void togglePlayPause()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F3FC] text-[#111113] transition hover:bg-white"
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
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#21182D] text-[#F7F3FC] transition hover:bg-[#342842]"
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
                    ? "bg-[#21182D] text-[#C5BBD0] hover:text-[#F7F3FC]"
                    : "bg-[#BBA0FF]/15 text-[#BBA0FF] ring-1 ring-[#BBA0FF]/45"
                }`}
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className={styles.playerWaveform}>
              <div aria-hidden="true" className={styles.waveformBars}>
                {SAMPLE_WAVEFORM_BARS.map((height, index) => (
                  <span key={index} style={{ height: `${height}%` }} />
                ))}
              </div>
              <div aria-hidden="true" className={styles.waveformNeedle} style={{ left: `${progressPct}%` }} />
              <input
                type="range"
                aria-label="Seek sample playback"
                min={0}
                max={duration}
                step={0.05}
                value={Math.min(duration, currentTime)}
                onChange={(event) => seekTo(Number(event.currentTarget.value))}
              />
            </div>
            <span className={styles.playerTime}>{formatTime(currentTime)}</span>

            <div
              role="group"
              aria-label="Caption display mode"
              data-testid="hero-compare-group"
              className="inline-flex shrink-0 rounded-full border border-[#342842] bg-[#0D0914] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                data-testid="hero-compare-original"
                aria-pressed={viewMode === "original"}
                onClick={() => setViewMode("original")}
                className={`min-h-[30px] rounded-full px-2.5 py-0.5 transition ${
                  viewMode === "original"
                    ? "bg-[#F7F3FC] text-[#111113]"
                    : "text-[#C5BBD0] hover:text-[#F7F3FC]"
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
                    ? "bg-[#BBA0FF] text-[#111113]"
                    : "text-[#C5BBD0] hover:text-[#F7F3FC]"
                }`}
              >
                Captioned
              </button>
          </div>
        </div>

        <div aria-hidden="true" className={styles.playerWords}>
          {activeCue?.words.map((word) => (
            <span key={word.id} data-active={word.id === activeWord?.id}>
              {word.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
