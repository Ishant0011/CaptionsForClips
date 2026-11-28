"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import {
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, SAMPLE_CLIP, formatTime } from "@/lib/captions";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
  writeStudioHandoff,
} from "@/lib/home-studio-handoff";

const TARGET_CUE = SAMPLE_CAPTIONS[0]; // "Great short-form clips hook viewers in two seconds."
const TARGET_WORD_ID = "c1-w7"; // spoken audio genuinely says "two" (3.20s–3.52s)
const INITIAL_TYPO_WORD = "too";
const CORRECT_SPOKEN_WORD = "two";
const PREVIEW_HOLD_TIME_SEC = 3.32; // lands directly on the target word "too"/"two"

const EDIT_PREVIEW_STYLE = normalizeCaptionStyle({
  ...getHomeStyleTemplate("word-highlight").style,
  activeWordColor: "#2648DB",
  highlightBgColor: "#2648DB",
  highlightBgOpacity: 100,
});

export function HomeWordEditSection() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [wordText, setWordText] = useState(INITIAL_TYPO_WORD);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(PREVIEW_HOLD_TIME_SEC);

  const isCorrected = wordText.trim().toLowerCase() !== INITIAL_TYPO_WORD;

  const liveCue: EditorCue = useMemo(() => {
    const safeWord = wordText.trim() || INITIAL_TYPO_WORD;
    const words = TARGET_CUE.words.map((w) => ({
      id: w.id,
      text: w.id === TARGET_WORD_ID ? safeWord : w.text,
      start_ms: Math.round(w.start * 1000),
      end_ms: Math.round(w.end * 1000),
      confidence: 0.99,
    }));
    return {
      id: TARGET_CUE.id,
      start_ms: Math.round(TARGET_CUE.start * 1000),
      end_ms: Math.round(TARGET_CUE.end * 1000),
      text: words.map((w) => w.text).join(" "),
      timing_mode: "word",
      words,
    };
  }, [wordText]);

  const currentTimeMs = Math.round(currentTime * 1000);
  const activeWord = useMemo(
    () =>
      findActiveEditorWord(liveCue, currentTimeMs) ??
      liveCue.words.find((w) => w.id === TARGET_WORD_ID) ??
      null,
    [currentTimeMs, liveCue]
  );

  // Stop cleanly at the end of Cue #1 when replaying the line
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setCurrentTime(v.currentTime);
        if (v.currentTime >= TARGET_CUE.end) {
          v.pause();
          setCurrentTime(PREVIEW_HOLD_TIME_SEC);
          return;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "word-edit") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const replayLine = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    dispatchHomePauseOthers("word-edit");
    v.currentTime = TARGET_CUE.start;
    setCurrentTime(TARGET_CUE.start);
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

  const applySuggestedFix = useCallback(() => {
    setWordText(CORRECT_SPOKEN_WORD);
  }, []);

  const undoFix = useCallback(() => {
    setWordText(INITIAL_TYPO_WORD);
  }, []);

  const openInEditor = useCallback(() => {
    writeStudioHandoff({
      presetId: "word-highlight",
      cueEdit: {
        cueId: TARGET_CUE.id,
        wordId: TARGET_WORD_ID,
        text: wordText.trim() || CORRECT_SPOKEN_WORD,
      },
    });
    router.push("/studio");
  }, [router, wordText]);

  return (
    <div
      data-testid="home-word-edit-section"
      data-corrected={isCorrected ? "true" : "false"}
      className="mt-8 grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,320px)] lg:gap-10"
    >
      {/* Left: Enlarged, Readable Interactive Transcript Editor Detail */}
      <div className="rounded-[1.75rem] border border-[#181B25]/10 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B25]/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-[#50566A]">
              Cue 1 · {formatTime(TARGET_CUE.start)} – {formatTime(TARGET_CUE.end)}
            </span>
          </div>

          {isCorrected ? (
            <span
              data-testid="word-edit-status"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Updated · timing kept</span>
            </span>
          ) : (
            <span
              data-testid="word-edit-status"
              className="text-xs font-medium text-[#50566A]"
            >
              Word slot: 0:03.2 – 0:03.5
            </span>
          )}
        </div>

        {/* Enlarged sentence with inline editable word */}
        <div className="mt-6">
          <p className="text-xl font-bold leading-relaxed text-[#181B25] sm:text-2xl sm:leading-relaxed">
            Great short-form clips hook viewers in{" "}
            <span className="inline-flex items-center align-baseline">
              <label htmlFor="home-word-fix-input" className="sr-only">
                Edit caption word
              </label>
              <input
                id="home-word-fix-input"
                data-testid="word-edit-input"
                type="text"
                value={wordText}
                maxLength={24}
                onChange={(e) => setWordText(e.target.value)}
                className={`w-[5.2ch] min-w-[74px] rounded-xl border-2 px-2.5 py-0.5 text-center text-xl font-extrabold outline-none transition sm:text-2xl ${
                  isCorrected
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                    : "border-[#2648DB] bg-[#EEF2FF] text-[#2648DB]"
                }`}
              />
            </span>{" "}
            seconds.
          </p>
        </div>

        {/* Primary interactive controls: One-click fix, Replay line, Undo */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          {!isCorrected ? (
            <button
              type="button"
              data-testid="word-edit-fix-btn"
              onClick={applySuggestedFix}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2648DB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
            >
              <Check className="h-4 w-4" />
              <span>Fix &ldquo;too&rdquo; to &ldquo;two&rdquo;</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="word-edit-undo-btn"
              onClick={undoFix}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/40 hover:bg-[#EEF2FF]"
            >
              <Undo2 className="h-4 w-4" />
              <span>Undo</span>
            </button>
          )}

          <button
            type="button"
            data-testid="word-edit-replay-btn"
            onClick={() => void replayLine()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-white px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
          >
            <RotateCcw className="h-4 w-4 text-[#2648DB]" />
            <span>Replay line</span>
          </button>

          <button
            type="button"
            data-testid="word-edit-sound-btn"
            aria-label={isMuted ? "Turn sound on" : "Mute sound"}
            onClick={toggleSound}
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[#181B25]/15 bg-white text-[#181B25] transition hover:border-[#2648DB]/40 hover:bg-[#EEF2FF]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#2648DB]" />
            )}
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#181B25]/10 pt-5">
          <p className="text-xs text-[#50566A]">
            Player time and cue boundaries stay locked while you type.
          </p>
          <button
            type="button"
            data-testid="word-edit-open-studio"
            onClick={openInEditor}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#181B25] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2648DB]"
          >
            <span>Open in the editor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Right: Matching Clip Preview showing the live word update immediately */}
      <div className="mx-auto w-full max-w-[300px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[9/14] w-full overflow-hidden rounded-[1.5rem] bg-[#181B25] shadow-[0_20px_50px_rgba(24,27,37,0.16)]"
        >
          <video
            ref={videoRef}
            data-testid="word-edit-video"
            src={SAMPLE_CLIP.src}
            poster={SAMPLE_CLIP.poster}
            muted={isMuted}
            playsInline
            preload="none"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={() => void replayLine()}
            className="h-full w-full cursor-pointer object-cover object-[50%_18%]"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#10121A]/85 via-[#10121A]/25 to-transparent" />

          <div
            data-testid="word-edit-overlay"
            className="pointer-events-none absolute inset-0 z-20"
          >
            <EditorCaptionOverlay
              activeCue={liveCue}
              activeWord={activeWord}
              style={EDIT_PREVIEW_STYLE}
              currentTimeMs={currentTimeMs}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
