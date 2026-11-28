"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import {
  findActiveEditorCue,
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, SAMPLE_CLIP } from "@/lib/captions";
import {
  HOME_PAUSE_MEDIA_EVENT,
  HOME_STYLE_PRESET_IDS,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
  writeStudioHandoff,
  type HomeStylePresetId,
} from "@/lib/home-studio-handoff";

const STYLE_DEMO_CUES: EditorCue[] = SAMPLE_CAPTIONS.map((cue) => ({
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

const STYLE_CHOICES = HOME_STYLE_PRESET_IDS.map((id) => {
  const tpl = getHomeStyleTemplate(id);
  return {
    id,
    name: tpl.name,
    description: tpl.description,
    style: normalizeCaptionStyle(
      id === "word-highlight"
        ? {
            ...tpl.style,
            activeWordColor: "#2648DB",
            highlightBgColor: "#2648DB",
            highlightBgOpacity: 100,
          }
        : tpl.style
    ),
  };
});

const INITIAL_TIME_SEC = 1.15;

export function HomeStyleShowcase() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedId, setSelectedId] =
    useState<HomeStylePresetId>("word-highlight");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(INITIAL_TIME_SEC);

  const selectedChoice = useMemo(
    () =>
      STYLE_CHOICES.find((c) => c.id === selectedId) ?? STYLE_CHOICES[0],
    [selectedId]
  );

  const currentTimeMs = Math.round(currentTime * 1000);
  const activeCue = useMemo(
    () =>
      findActiveEditorCue(STYLE_DEMO_CUES, currentTimeMs) ?? STYLE_DEMO_CUES[0],
    [currentTimeMs]
  );
  const activeWord = useMemo(
    () => findActiveEditorWord(activeCue, currentTimeMs),
    [activeCue, currentTimeMs]
  );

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
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "styles") return;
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
    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }
    dispatchHomePauseOthers("styles");
    if (v.ended || v.currentTime >= SAMPLE_CLIP.duration - 0.1) {
      v.currentTime = 0.64;
    }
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
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const openStyleInEditor = useCallback(() => {
    writeStudioHandoff({ presetId: selectedId });
    router.push("/studio");
  }, [router, selectedId]);

  return (
    <div
      data-testid="home-style-showcase"
      data-selected-style={selectedId}
      className="mt-8 grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-10"
    >
      {/* Left: Single Running Portrait Preview using real EditorCaptionOverlay */}
      <div className="mx-auto w-full max-w-[330px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[9/14] w-full overflow-hidden rounded-[1.5rem] bg-[#181B25] shadow-[0_20px_50px_rgba(24,27,37,0.16)] sm:aspect-[9/15]"
        >
          <video
            ref={videoRef}
            data-testid="style-demo-video"
            src={SAMPLE_CLIP.src}
            poster={SAMPLE_CLIP.poster}
            muted={isMuted}
            playsInline
            loop
            preload="none"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              if (!e.currentTarget.paused) {
                setCurrentTime(e.currentTarget.currentTime);
              }
            }}
            onClick={() => void togglePlay()}
            className="h-full w-full cursor-pointer object-cover object-[50%_18%]"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#10121A]/85 via-[#10121A]/25 to-transparent" />

          <div
            data-testid="style-demo-overlay"
            className="pointer-events-none absolute inset-0 z-20"
          >
            <EditorCaptionOverlay
              activeCue={activeCue}
              activeWord={activeWord}
              style={selectedChoice.style}
              currentTimeMs={currentTimeMs}
            />
          </div>

          {/* Compact overlay controls */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="style-demo-play"
              aria-label={isPlaying ? "Pause style preview" : "Play style preview"}
              onClick={() => void togglePlay()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#181B25]/80 px-3 text-xs font-semibold text-white backdrop-blur-md ring-1 ring-white/15 transition hover:bg-[#2648DB]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Preview</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="style-demo-sound"
              aria-label={isMuted ? "Unmute style preview" : "Mute style preview"}
              onClick={toggleSound}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#181B25]/80 text-white backdrop-blur-md ring-1 ring-white/15 transition hover:bg-[#2648DB]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Three Substantial Live Style Choices from BUILTIN_STYLE_TEMPLATES */}
      <div className="flex flex-col gap-3.5">
        <div
          role="radiogroup"
          aria-label="Choose a caption style"
          className="grid grid-cols-1 gap-3"
        >
          {STYLE_CHOICES.map((choice) => {
            const isSelected = choice.id === selectedId;
            return (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`style-choice-${choice.id}`}
                onClick={() => setSelectedId(choice.id)}
                className={`group flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition sm:flex-row sm:items-center sm:p-5 ${
                  isSelected
                    ? "border-[#2648DB] bg-white shadow-[0_12px_32px_rgba(38,72,219,0.12)] ring-2 ring-[#2648DB]/20"
                    : "border-[#181B25]/10 bg-white/80 hover:border-[#2648DB]/40 hover:bg-white"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        isSelected ? "bg-[#2648DB]" : "bg-[#181B25]/20"
                      }`}
                    />
                    <span className="text-base font-bold text-[#181B25]">
                      {choice.name}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#50566A]">
                    {choice.description}
                  </p>
                </div>

                {/* Live typographic swatch matching the actual preset */}
                <div className="flex min-h-[56px] shrink-0 items-center justify-center rounded-xl bg-[#181B25] px-4 py-2.5 sm:w-[230px]">
                  {choice.id === "word-highlight" && (
                    <span
                      style={{ fontFamily: '"Poppins", sans-serif' }}
                      className="text-xs font-extrabold uppercase tracking-normal text-[#F5F1E8]"
                    >
                      HOOK{" "}
                      <span className="rounded-md bg-[#2648DB] px-1.5 py-0.5 text-white">
                        VIEWERS
                      </span>{" "}
                      FAST
                    </span>
                  )}
                  {choice.id === "punch-display" && (
                    <span
                      style={{ fontFamily: '"Bebas Neue", Impact, sans-serif' }}
                      className="text-lg font-bold uppercase tracking-wider text-white"
                    >
                      HOOK{" "}
                      <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[#181B25]">
                        VIEWERS
                      </span>{" "}
                      FAST
                    </span>
                  )}
                  {choice.id === "editorial-serif" && (
                    <span
                      style={{
                        fontFamily: '"DM Serif Display", Georgia, serif',
                      }}
                      className="text-base text-[#F5F1E8]"
                    >
                      Hook{" "}
                      <span className="border-b-2 border-[#C4B5FD] pb-0.5 text-[#C4B5FD]">
                        viewers
                      </span>{" "}
                      fast
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-testid="style-open-editor"
            onClick={openStyleInEditor}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
          >
            <span>Try {selectedChoice.name} in the editor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="text-xs text-[#50566A]">
            Opens directly in Sample Studio with this preset loaded.
          </span>
        </div>
      </div>
    </div>
  );
}
