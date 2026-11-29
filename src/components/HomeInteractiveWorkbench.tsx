"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import { WORKBENCH_TAB_EVENT } from "@/components/HomeHeroActions";
import {
  findActiveEditorCue,
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, SAMPLE_CLIP, formatTime } from "@/lib/captions";
import {
  HOME_HIGHLIGHT_SWATCHES,
  HOME_PAUSE_MEDIA_EVENT,
  HOME_POSITION_PRESETS,
  HOME_STYLE_PRESET_IDS,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
  writeStudioHandoff,
  type HomeHighlightHex,
  type HomeStylePresetId,
} from "@/lib/home-studio-handoff";

type WorkbenchTool = "style" | "edit" | "position";
type RevealPhase = "ready" | "settled";

const TARGET_CUE = SAMPLE_CAPTIONS[0];
const TARGET_WORD_ID = "c1-w7"; // spoken audio says "two" (3.20s–3.52s)
const INITIAL_TYPO_WORD = "too";
const CORRECT_SPOKEN_WORD = "two";
const DEFAULT_HOLD_SEC = 3.32;

const STYLE_OPTIONS = HOME_STYLE_PRESET_IDS.map((id) => {
  const tpl = getHomeStyleTemplate(id);
  return {
    id,
    name: tpl.name,
    style: tpl.style,
  };
});

// Deterministic decorative waveform bars scaled across the 17.6s sample duration
const WAVEFORM_BARS = Array.from({ length: 64 }, (_, i) => {
  const norm =
    0.26 +
    0.58 *
      Math.abs(
        Math.sin(i * 0.58 + 0.4) * Math.cos(i * 0.21 + 0.9) +
          0.35 * Math.sin(i * 1.15)
      );
  return Math.max(18, Math.min(96, Math.round(norm * 100)));
});

export function HomeInteractiveWorkbench() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stopAtEndSecRef = useRef<number | null>(null);
  const revealedOnceRef = useRef(false);

  const [revealPhase, setRevealPhase] = useState<RevealPhase>("settled");
  const [activeTool, setActiveTool] = useState<WorkbenchTool>("style");
  const [selectedPresetId, setSelectedPresetId] =
    useState<HomeStylePresetId>("punch-display");
  const [highlightHex, setHighlightHex] =
    useState<HomeHighlightHex>("#DDF76A");
  const [verticalPosition, setVerticalPosition] = useState<number>(14);
  const [showSafeArea, setShowSafeArea] = useState<boolean>(false);
  const [wordText, setWordText] = useState<string>(INITIAL_TYPO_WORD);
  const [wordChangeTick, setWordChangeTick] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(DEFAULT_HOLD_SEC);

  const isCorrected = wordText.trim().toLowerCase() !== INITIAL_TYPO_WORD;

  // 3-beat clip-path reveal: start compact around portrait clip below fold, widen once on intersect
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === "undefined") return;

    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const supportsClipPath =
      typeof CSS !== "undefined" &&
      CSS.supports?.("clip-path", "inset(0% 0% 0% 0%)");

    if (
      reduced ||
      !supportsClipPath ||
      typeof IntersectionObserver === "undefined"
    ) {
      revealedOnceRef.current = true;
      setRevealPhase("settled");
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.88) {
      revealedOnceRef.current = true;
      setRevealPhase("settled");
      return;
    }

    // Wait below the fold as beat 1 (centered portrait frame only), then open smoothly once
    setRevealPhase("ready");

    const triggerReveal = () => {
      if (revealedOnceRef.current) return;
      revealedOnceRef.current = true;
      window.requestAnimationFrame(() => {
        setRevealPhase("settled");
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.82) {
            triggerReveal();
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.14 }
    );
    observer.observe(el);

    const onScrollSafety = () => {
      if (revealedOnceRef.current) return;
      const top = el.getBoundingClientRect().top;
      if (top < window.innerHeight * 0.72) {
        triggerReveal();
        observer.disconnect();
      }
    };
    window.addEventListener("scroll", onScrollSafety, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScrollSafety);
    };
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      if (typeof window === "undefined") return;
      const hash = window.location.hash;
      if (hash === "#demo-styles") setActiveTool("style");
      else if (hash === "#demo-edit") setActiveTool("edit");
    };
    const onTabEvent = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: WorkbenchTool }>).detail?.tab;
      if (tab === "style" || tab === "edit" || tab === "position") {
        setActiveTool(tab);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener(WORKBENCH_TAB_EVENT, onTabEvent);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener(WORKBENCH_TAB_EVENT, onTabEvent);
    };
  }, []);

  const cues: EditorCue[] = useMemo(() => {
    const safeWord = wordText.trim() || INITIAL_TYPO_WORD;
    return SAMPLE_CAPTIONS.map((cue) => {
      const words = cue.words.map((w) => ({
        id: w.id,
        text:
          cue.id === TARGET_CUE.id && w.id === TARGET_WORD_ID
            ? safeWord
            : w.text,
        start_ms: Math.round(w.start * 1000),
        end_ms: Math.round(w.end * 1000),
        confidence: 0.99,
      }));
      return {
        id: cue.id,
        start_ms: Math.round(cue.start * 1000),
        end_ms: Math.round(cue.end * 1000),
        text: words.map((w) => w.text).join(" "),
        timing_mode: "word",
        words,
      };
    });
  }, [wordText]);

  const liveStyle = useMemo(() => {
    const base = getHomeStyleTemplate(selectedPresetId).style;
    return normalizeCaptionStyle({
      ...base,
      activeWordColor: highlightHex,
      highlightBgColor: highlightHex,
      verticalPosition,
    });
  }, [selectedPresetId, highlightHex, verticalPosition]);

  const currentTimeMs = Math.round(currentTime * 1000);
  const activeCue = useMemo(
    () => findActiveEditorCue(cues, currentTimeMs) ?? cues[0],
    [cues, currentTimeMs]
  );
  const activeWord = useMemo(
    () =>
      findActiveEditorWord(activeCue, currentTimeMs) ??
      activeCue.words.find((w) => w.id === TARGET_WORD_ID) ??
      activeCue.words[0] ??
      null,
    [activeCue, currentTimeMs]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setCurrentTime(v.currentTime);
        if (
          stopAtEndSecRef.current !== null &&
          v.currentTime >= stopAtEndSecRef.current
        ) {
          v.pause();
          stopAtEndSecRef.current = null;
          setCurrentTime(DEFAULT_HOLD_SEC);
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
      if (detail?.sourceId === "workbench") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const seekTo = useCallback((sec: number) => {
    const clamped = Math.max(0, Math.min(SAMPLE_CLIP.duration, sec));
    if (videoRef.current) videoRef.current.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const togglePlay = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    stopAtEndSecRef.current = null;
    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }
    dispatchHomePauseOthers("workbench");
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

  const replayLine = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    dispatchHomePauseOthers("workbench");
    stopAtEndSecRef.current = TARGET_CUE.end;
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

  const updateWordValue = useCallback((next: string) => {
    setWordText(next);
    setWordChangeTick((t) => t + 1);
  }, []);

  const continueInEditor = useCallback(() => {
    writeStudioHandoff({
      presetId: selectedPresetId,
      highlightColor: highlightHex,
      verticalPosition,
      cueEdit: isCorrected
        ? {
            cueId: TARGET_CUE.id,
            wordId: TARGET_WORD_ID,
            text: wordText.trim() || CORRECT_SPOKEN_WORD,
          }
        : undefined,
    });
    router.push("/studio");
  }, [
    router,
    selectedPresetId,
    highlightHex,
    verticalPosition,
    isCorrected,
    wordText,
  ]);

  const progressPct = Math.max(
    0,
    Math.min(100, (currentTime / SAMPLE_CLIP.duration) * 100)
  );

  return (
    <div
      ref={rootRef}
      data-testid="home-workbench"
      data-reveal-phase={revealPhase}
      data-active-tool={activeTool}
      data-selected-style={selectedPresetId}
      data-highlight-color={highlightHex}
      data-vertical-position={String(verticalPosition)}
      data-safe-area={showSafeArea ? "true" : "false"}
      className="relative mt-8"
    >
      <span id="demo-styles" className="sr-only scroll-mt-28" />
      <span id="demo-edit" className="sr-only scroll-mt-28" />

      {/* Outer reserved-space frame so widening mask never causes layout jump */}
      <div className="relative overflow-hidden rounded-[2rem]">
        {/* BEAT 2 WIDENING MASK: expands horizontally on desktop & downward on phone to reveal transcript, controls, and waveform around the anchored clip */}
        <div
          data-testid="workbench-reveal-mask"
          data-reveal-phase={revealPhase}
          className="cc-workbench-mask pointer-events-none absolute inset-0 z-0 rounded-[2rem] border border-[#2B2C31] bg-[#121316]/95 shadow-[0_24px_70px_rgba(0,0,0,0.7)]"
        />

        {/* 3-Column Desktop Composition (Transcript Left | Persistent Portrait Video Center | Controls Right + Waveform Bottom) */}
        <div className="relative z-10 grid grid-cols-1 items-start gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_272px_minmax(0,1.05fr)] lg:items-center lg:gap-6">
          {/* PERSISTENT ANCHORED PORTRAIT CLIP (Always visible & interactive outside any clip-path mask) */}
          <div className="order-1 mx-auto w-full max-w-[272px] lg:order-2 lg:mx-0">
            <div
              style={{ containerType: "inline-size" }}
              className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.5rem] border border-white/18 bg-[#070709] shadow-[0_24px_64px_rgba(0,0,0,0.85)] ring-1 ring-[#DDF76A]/20"
            >
              <video
                ref={videoRef}
                data-testid="workbench-video"
                src={SAMPLE_CLIP.src}
                poster={SAMPLE_CLIP.poster}
                muted={isMuted}
                playsInline
                loop
                preload="metadata"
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

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#070709]/88 via-[#070709]/25 to-transparent" />

              {showSafeArea && (
                <div
                  data-testid="workbench-safe-area-guide"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[6%] bottom-[12%] top-[10%] z-10 rounded-xl border-2 border-dashed border-[#DDF76A]/85 bg-[#DDF76A]/5"
                >
                  <span className="absolute right-2 top-2 rounded bg-[#070709]/85 px-2 py-0.5 text-[10px] font-semibold text-[#DDF76A]">
                    Safe area
                  </span>
                </div>
              )}

              <div
                key={`specimen-${wordChangeTick}`}
                data-testid="workbench-overlay"
                className={`pointer-events-none absolute inset-0 z-20 ${
                  wordChangeTick > 0 ? "cc-word-emphasis" : ""
                }`}
              >
                <EditorCaptionOverlay
                  activeCue={activeCue}
                  activeWord={activeWord}
                  style={liveStyle}
                  currentTimeMs={currentTimeMs}
                />
              </div>

              {/* Critical playback controls sit outside the animated mask and work before, during, and after reveal */}
              <div className="absolute left-3 top-3 z-30 flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="workbench-play-btn"
                  aria-label={isPlaying ? "Pause demo clip" : "Play demo clip"}
                  onClick={() => void togglePlay()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#070709]/85 px-3 text-xs font-semibold text-[#F5F5F3] backdrop-blur-md ring-1 ring-[#2B2C31] transition hover:bg-[#1C1D20]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="workbench-sound-btn"
                  aria-label={isMuted ? "Turn sound on" : "Mute sound"}
                  onClick={toggleSound}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#070709]/85 text-[#F5F5F3] backdrop-blur-md ring-1 ring-[#2B2C31] transition hover:bg-[#1C1D20]"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4 text-[#93959F]" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#DDF76A]" />
                  )}
                </button>
              </div>
            </div>

            {/* Always-accessible CTA immediately beneath portrait clip */}
            <div className="mt-2.5 flex items-center justify-center gap-2 lg:hidden">
              <Link
                href="/studio"
                data-testid="workbench-try-editor-mobile"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-4 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-white"
              >
                <span>Try the editor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* LEFT REVEALED PANE: REAL SAMPLE TRANSCRIPT CUES */}
          <div
            data-testid="workbench-transcript-pane"
            data-reveal-phase={revealPhase}
            className="cc-workbench-mask order-2 flex flex-col gap-2.5 rounded-2xl border border-[#2B2C31] bg-[#16171B] p-4 lg:order-1"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#93959F]">
                Transcript · {cues.length} cues
              </h3>
              <span className="font-mono text-[11px] text-[#DDF76A]">
                {formatTime(currentTime)}
              </span>
            </div>

            <div className="space-y-2">
              {cues.slice(0, 4).map((cue) => {
                const isActive = activeCue?.id === cue.id;
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => seekTo(cue.start_ms / 1000)}
                    className={`block w-full rounded-xl border p-2.5 text-left transition ${
                      isActive
                        ? "border-[#DDF76A]/65 bg-[#1C1E23]"
                        : "border-[#2B2C31] bg-[#101113] hover:border-[#50515B]"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#93959F]">
                      <span>
                        {formatTime(cue.start_ms / 1000)} –{" "}
                        {formatTime(cue.end_ms / 1000)}
                      </span>
                      {isActive && <span className="text-[#DDF76A]">Active</span>}
                    </div>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-[#F5F5F3]">
                      {cue.words.map((w, idx) => {
                        const wordHot = isActive && activeWord?.id === w.id;
                        return (
                          <span key={w.id}>
                            <span
                              className={
                                wordHot
                                  ? "rounded bg-[#DDF76A] px-1 py-0.2 font-bold text-[#111113]"
                                  : ""
                              }
                            >
                              {w.text}
                            </span>
                            {idx < cue.words.length - 1 ? " " : ""}
                          </span>
                        );
                      })}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT REVEALED PANE: WORKING STYLE / FIX A WORD / POSITION INSPECTOR */}
          <div
            data-testid="workbench-inspector-pane"
            data-reveal-phase={revealPhase}
            className="cc-workbench-mask order-3 rounded-2xl border border-[#2B2C31] bg-[#18191E] p-4 sm:p-5"
          >
            <div
              role="tablist"
              aria-label="Caption customization tools"
              className="inline-flex w-full rounded-full border border-[#2B2C31] bg-[#101113] p-1"
            >
              {(
                [
                  { id: "style", label: "Style" },
                  { id: "edit", label: "Fix a word" },
                  { id: "position", label: "Position" },
                ] as const
              ).map((tab) => {
                const active = activeTool === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`workbench-tab-${tab.id}`}
                    onClick={() => setActiveTool(tab.id)}
                    className={`min-h-[38px] flex-1 rounded-full px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? "bg-[#DDF76A] text-[#111113]"
                        : "text-[#B6B7BE] hover:text-[#F5F5F3]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTool === "style" && (
              <div
                role="tabpanel"
                data-testid="workbench-panel-style"
                className="mt-4 space-y-3.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                  {STYLE_OPTIONS.map((opt) => {
                    const selected = selectedPresetId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`workbench-style-${opt.id}`}
                        aria-pressed={selected}
                        onClick={() => setSelectedPresetId(opt.id)}
                        className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? "border-[#DDF76A] bg-[#DDF76A]/10"
                            : "border-[#2B2C31] bg-[#101113] hover:border-[#50515B]"
                        }`}
                      >
                        <div className="flex min-h-[54px] w-full items-center justify-center rounded-lg bg-[#070709] px-2 py-1.5 text-center">
                          {opt.id === "clean" && (
                            <span
                              style={{ fontFamily: '"Poppins", sans-serif' }}
                              className="text-sm font-bold text-[#F5F5F3]"
                            >
                              Hook{" "}
                              <span style={{ color: highlightHex }}>viewers</span>
                            </span>
                          )}
                          {opt.id === "punch-display" && (
                            <span
                              style={{
                                fontFamily: '"Bebas Neue", Impact, sans-serif',
                              }}
                              className="text-xl font-bold uppercase tracking-wider text-white"
                            >
                              HOOK{" "}
                              <span
                                style={{ backgroundColor: highlightHex }}
                                className="rounded px-1.5 py-0.5 text-[#111113]"
                              >
                                VIEWERS
                              </span>
                            </span>
                          )}
                          {opt.id === "editorial-serif" && (
                            <span
                              style={{
                                fontFamily: '"DM Serif Display", Georgia, serif',
                              }}
                              className="text-base text-[#F5F5F3]"
                            >
                              Hook{" "}
                              <span
                                style={{
                                  color: highlightHex,
                                  borderBottomColor: highlightHex,
                                }}
                                className="border-b-2 pb-0.5"
                              >
                                viewers
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[#F5F5F3]">
                            {opt.name}
                          </span>
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-[#DDF76A]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B2C31] bg-[#101113] px-3 py-2.5">
                  <span className="text-xs font-semibold text-[#B6B7BE]">
                    Highlight
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {HOME_HIGHLIGHT_SWATCHES.map((swatch) => {
                      const active = highlightHex === swatch.hex;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          data-testid={`workbench-color-${swatch.id}`}
                          aria-label={`Highlight color ${swatch.label}`}
                          aria-pressed={active}
                          onClick={() => setHighlightHex(swatch.hex)}
                          className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                            active
                              ? "border-[#DDF76A] bg-[#1C1D20] text-[#F5F5F3]"
                              : "border-[#2B2C31] bg-[#141416] text-[#93959F] hover:text-[#F5F5F3]"
                          }`}
                        >
                          <span
                            style={{ backgroundColor: swatch.hex }}
                            className="h-3 w-3 rounded-full ring-1 ring-white/20"
                          />
                          <span>{swatch.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTool === "edit" && (
              <div
                role="tabpanel"
                data-testid="workbench-panel-edit"
                className="mt-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#93959F]">
                    Cue 1 · {formatTime(TARGET_CUE.start)} –{" "}
                    {formatTime(TARGET_CUE.end)}
                  </span>
                  {isCorrected ? (
                    <span
                      data-testid="word-edit-status"
                      className="inline-flex items-center gap-1 rounded-full bg-[#4ADE80]/15 px-2.5 py-0.5 text-xs font-semibold text-[#4ADE80]"
                    >
                      <Check className="h-3 w-3" />
                      <span>Updated · timing kept</span>
                    </span>
                  ) : (
                    <span
                      data-testid="word-edit-status"
                      className="text-xs font-medium text-[#93959F]"
                    >
                      Word slot: 0:03.2 – 0:03.5
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-[#2B2C31] bg-[#101113] p-4">
                  <p className="text-base font-bold leading-relaxed text-[#F5F5F3] sm:text-lg">
                    Great short-form clips hook viewers in{" "}
                    <span className="inline-flex items-center align-baseline">
                      <label htmlFor="workbench-word-input" className="sr-only">
                        Edit caption word
                      </label>
                      <input
                        id="workbench-word-input"
                        data-testid="word-edit-input"
                        type="text"
                        value={wordText}
                        maxLength={24}
                        onChange={(e) => updateWordValue(e.target.value)}
                        className={`w-[4.8ch] min-w-[66px] rounded-lg border-2 px-2 py-0.5 text-center text-base font-extrabold outline-none transition sm:text-lg ${
                          isCorrected
                            ? "border-[#4ADE80] bg-[#4ADE80]/12 text-[#4ADE80]"
                            : "border-[#DDF76A] bg-[#DDF76A]/14 text-[#DDF76A]"
                        }`}
                      />
                    </span>{" "}
                    seconds.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isCorrected ? (
                    <button
                      type="button"
                      data-testid="word-edit-fix-btn"
                      onClick={() => updateWordValue(CORRECT_SPOKEN_WORD)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#DDF76A] px-3.5 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-[#E7FB8C]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Fix &ldquo;too&rdquo; to &ldquo;two&rdquo;</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="word-edit-undo-btn"
                      onClick={() => updateWordValue(INITIAL_TYPO_WORD)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#50515B] bg-[#141416] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>Undo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="word-edit-replay-btn"
                    onClick={() => void replayLine()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#50515B] bg-[#141416] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#DDF76A]" />
                    <span>Replay line</span>
                  </button>
                </div>
              </div>
            )}

            {activeTool === "position" && (
              <div
                role="tabpanel"
                data-testid="workbench-panel-position"
                className="mt-4 space-y-4"
              >
                <div className="grid grid-cols-3 gap-2">
                  {HOME_POSITION_PRESETS.map((pos) => {
                    const active = verticalPosition === pos.verticalPosition;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        data-testid={`workbench-pos-${pos.id}`}
                        aria-pressed={active}
                        onClick={() => setVerticalPosition(pos.verticalPosition)}
                        className={`min-h-[42px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                          active
                            ? "border-[#DDF76A] bg-[#DDF76A] text-[#111113]"
                            : "border-[#2B2C31] bg-[#101113] text-[#F5F5F3] hover:border-[#50515B]"
                        }`}
                      >
                        {pos.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2B2C31] bg-[#101113] px-3.5 py-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F5F5F3]">
                      Show safe area
                    </p>
                    <p className="text-[11px] text-[#93959F]">
                      Preview framing guide only.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSafeArea}
                    data-testid="workbench-safe-area-toggle"
                    onClick={() => setShowSafeArea((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      showSafeArea ? "bg-[#DDF76A]" : "bg-[#2B2C31]"
                    }`}
                  >
                    <span className="sr-only">Toggle safe area guide</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full shadow transition ${
                        showSafeArea
                          ? "translate-x-6 bg-[#111113]"
                          : "translate-x-1 bg-[#F5F5F3]"
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2B2C31] pt-3.5">
              <button
                type="button"
                data-testid="workbench-continue-editor"
                onClick={continueInEditor}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#F5F5F3] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white sm:text-sm"
              >
                <span>Try the editor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11px] text-[#93959F]">
                Carries edits into Sample Studio
              </span>
            </div>
          </div>

          {/* BOTTOM REVEALED WAVEFORM STRIP WITH REAL CUE MARKERS & WORKING SCRUBBER */}
          <div
            data-testid="workbench-waveform"
            data-reveal-phase={revealPhase}
            className="cc-workbench-mask order-4 rounded-2xl border border-[#2B2C31] bg-[#101113] p-3.5 lg:col-span-3"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-[#93959F]">
              <span>Waveform &amp; cue track · {cues.length} real cues</span>
              <span>
                {formatTime(currentTime)} / {formatTime(SAMPLE_CLIP.duration)}
              </span>
            </div>

            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(
                  0,
                  Math.min(1, (e.clientX - rect.left) / rect.width)
                );
                seekTo(ratio * SAMPLE_CLIP.duration);
              }}
              className="relative h-14 cursor-pointer overflow-hidden rounded-xl border border-[#2B2C31] bg-[#070709]"
            >
              {/* Cue bands along the timeline */}
              {cues.map((cue, idx) => {
                const leftPct = (cue.start_ms / 1000 / SAMPLE_CLIP.duration) * 100;
                const widthPct =
                  ((cue.end_ms - cue.start_ms) / 1000 / SAMPLE_CLIP.duration) * 100;
                const isActive = activeCue?.id === cue.id;
                return (
                  <div
                    key={cue.id}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className={`absolute inset-y-1 rounded-lg border px-1.5 py-0.5 text-[9px] font-mono transition ${
                      isActive
                        ? "border-[#DDF76A]/80 bg-[#DDF76A]/15 text-[#DDF76A]"
                        : "border-[#2B2C31] bg-[#141416]/75 text-[#93959F]"
                    }`}
                  >
                    #{idx + 1}
                  </div>
                );
              })}

              {/* Decorative waveform bars */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-end gap-0.5 px-1 pb-1.5 pt-5 opacity-60"
              >
                {WAVEFORM_BARS.map((heightPct, i) => (
                  <span
                    key={i}
                    style={{ height: `${heightPct}%` }}
                    className="flex-1 rounded-full bg-[#DDF76A]/45"
                  />
                ))}
              </div>

              {/* Live playhead synced to persistent video */}
              <div
                style={{ left: `${progressPct}%` }}
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#DDF76A] shadow-[0_0_8px_#DDF76A]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
