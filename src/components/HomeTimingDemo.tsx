"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import {
  findActiveEditorCue,
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, formatTime } from "@/lib/captions";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
} from "@/lib/home-studio-handoff";

// Two consecutive cues with a real 0.40s spoken gap between them (4.24s -> 4.64s)
const TIMING_CUES: EditorCue[] = SAMPLE_CAPTIONS.slice(0, 2).map((cue) => ({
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

const PHRASE_START_SEC = SAMPLE_CAPTIONS[0].start; // 0.64s
const PHRASE_END_SEC = SAMPLE_CAPTIONS[1].end; // 7.12s

const TIMING_STYLE = normalizeCaptionStyle({
  ...getHomeStyleTemplate("word-highlight").style,
  activeWordColor: "#BBA0FF",
  highlightBgColor: "#BBA0FF",
  highlightBgOpacity: 100,
});

export function HomeTimingDemo() {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasAutoPlayedRef = useRef(false);
  const userTookControlRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(1.1);

  const currentTimeMs = Math.round(currentTime * 1000);
  const activeCue = useMemo(
    () => findActiveEditorCue(TIMING_CUES, currentTimeMs),
    [currentTimeMs]
  );
  const activeWord = useMemo(
    () => findActiveEditorWord(activeCue, currentTimeMs),
    [activeCue, currentTimeMs]
  );

  // Stop cleanly at end of the 2-cue phrase
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setCurrentTime(v.currentTime);
        if (v.currentTime >= PHRASE_END_SEC) {
          v.pause();
          setCurrentTime(PHRASE_END_SEC);
          return;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Run one brief muted demonstration when first scrolled into view (respects reduced motion)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const v = videoRef.current;
        if (
          entry.isIntersecting &&
          !hasAutoPlayedRef.current &&
          !userTookControlRef.current &&
          v
        ) {
          hasAutoPlayedRef.current = true;
          v.muted = true;
          v.currentTime = PHRASE_START_SEC;
          void v.play().catch(() => {});
        } else if (!entry.isIntersecting && v && !v.paused) {
          v.pause();
        }
      },
      { threshold: 0.45 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "timing-demo") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const togglePlay = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    userTookControlRef.current = true;
    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }
    dispatchHomePauseOthers("timing-demo");
    if (v.currentTime < PHRASE_START_SEC || v.currentTime >= PHRASE_END_SEC - 0.1) {
      v.currentTime = PHRASE_START_SEC;
    }
    try {
      await v.play();
    } catch {
      v.muted = true;
      setIsMuted(true);
      await v.play().catch(() => {});
    }
  }, []);

  const replayPhrase = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    userTookControlRef.current = true;
    dispatchHomePauseOthers("timing-demo");
    v.currentTime = PHRASE_START_SEC;
    setCurrentTime(PHRASE_START_SEC);
    try {
      await v.play();
    } catch {
      v.muted = true;
      setIsMuted(true);
      await v.play().catch(() => {});
    }
  }, []);

  const toggleSound = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    userTookControlRef.current = true;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  return (
    <div
      ref={sectionRef}
      data-testid="home-timing-demo"
      className="mt-7 grid grid-cols-1 items-center gap-6 rounded-[2rem] border border-[#342842] bg-[#171020] p-5 sm:p-7 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)] lg:gap-9"
    >
      {/* Left: Compact square speaker frame — avoids repeating a full-height portrait section */}
      <div className="mx-auto w-full max-w-[210px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#342842] bg-[#0B0810]"
        >
          <video
            ref={videoRef}
            data-testid="timing-demo-video"
            src="/home/showcase/timing-feature.mp4"
            poster="/home/showcase/timing-feature.webp"
            muted={isMuted}
            playsInline
            preload="none"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={() => void togglePlay()}
            className="h-full w-full cursor-pointer object-cover object-[50%_18%]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0B0810]/85 to-transparent" />
          {activeCue && (
            <div className="pointer-events-none absolute inset-0 z-20">
              <EditorCaptionOverlay
                activeCue={activeCue}
                activeWord={activeWord}
                style={TIMING_STYLE}
                currentTimeMs={currentTimeMs}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right: Enlarged timed words highlighting in lockstep with audio + real spoken pause */}
      <div className="space-y-5">
          {/* Single focal spoken phrase with active word motion and stable surrounding copy */}
          {(() => {
            const focalCue =
              activeCue ?? TIMING_CUES[0];
            const cueIndex = TIMING_CUES.findIndex((c) => c.id === focalCue.id);
            const displayIndex = cueIndex >= 0 ? cueIndex + 1 : 1;
            return (
              <div className="rounded-2xl border border-[#BBA0FF]/45 bg-[#21182D] p-5 sm:p-6">
                <div className="flex items-center justify-between text-xs font-mono text-[#B6AAC6]">
                  <span>
                    Line {displayIndex} of {TIMING_CUES.length} ·{" "}
                    {formatTime(focalCue.start_ms / 1000)} –{" "}
                    {formatTime(focalCue.end_ms / 1000)}
                  </span>
                  <span className="text-[#BBA0FF]">Word-synced</span>
                </div>
                <p className="mt-3 flex flex-wrap gap-x-2 gap-y-2 text-xl font-extrabold leading-snug text-[#F7F3FC] sm:text-3xl">
                  {focalCue.words.map((w) => {
                    const isHot = activeWord?.id === w.id;
                    const isPast = currentTimeMs >= w.end_ms;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          userTookControlRef.current = true;
                          const sec = w.start_ms / 1000;
                          if (videoRef.current) videoRef.current.currentTime = sec;
                          setCurrentTime(sec);
                        }}
                        className={`rounded-lg px-2 py-0.5 transition-colors duration-150 ${
                          isHot
                            ? "bg-[#BBA0FF] text-[#111113]"
                            : isPast
                              ? "text-[#F7F3FC]"
                              : "text-[#B6AAC6] hover:text-[#F7F3FC]"
                        }`}
                      >
                        {w.text}
                      </button>
                    );
                  })}
                </p>
              </div>
            );
          })()}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="timing-play-btn"
            onClick={() => void togglePlay()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F7F3FC] px-5 py-2 text-sm font-semibold text-[#111113] transition hover:bg-white"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Play line</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="timing-replay-btn"
            onClick={() => void replayPhrase()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#605071] bg-[#21182D] px-4 py-2 text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#342842]"
          >
            <RotateCcw className="h-4 w-4 text-[#BBA0FF]" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            data-testid="timing-sound-btn"
            aria-label={isMuted ? "Turn sound on" : "Mute sound"}
            onClick={toggleSound}
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full border border-[#342842] bg-[#21182D] text-[#F7F3FC] transition hover:border-[#605071]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-[#B6AAC6]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#BBA0FF]" />
            )}
          </button>

          <span className="ml-auto font-mono text-xs text-[#B6AAC6]">
            {formatTime(currentTime)} / {formatTime(PHRASE_END_SEC)}
          </span>
        </div>
      </div>
    </div>
  );
}
