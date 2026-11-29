"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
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
import { SAMPLE_WAVEFORM_BARS } from "@/lib/home-sample-waveform";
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
type RevealPhase = "ready" | "opening" | "settled";

const PORTRAIT_HOLD_MS = 320;
const WORKBENCH_TOOLS = [
  { id: "style", label: "Style" },
  { id: "edit", label: "Fix a word" },
  { id: "position", label: "Position" },
] as const;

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

export function HomeInteractiveWorkbench() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const portraitRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasSetMediaTimeRef = useRef(false);
  const stopAtEndSecRef = useRef<number | null>(null);

  const [revealPhase, setRevealPhase] = useState<RevealPhase>("settled");
  const [activeTool, setActiveTool] = useState<WorkbenchTool>("style");
  const [selectedPresetId, setSelectedPresetId] =
    useState<HomeStylePresetId>("punch-display");
  const [highlightHex, setHighlightHex] =
    useState<HomeHighlightHex>("#BBA0FF");
  const [verticalPosition, setVerticalPosition] = useState<number>(14);
  const [showSafeArea, setShowSafeArea] = useState<boolean>(false);
  const [wordText, setWordText] = useState<string>(INITIAL_TYPO_WORD);
  const [wordChangeTick, setWordChangeTick] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(DEFAULT_HOLD_SEC);

  const isCorrected = wordText.trim().toLowerCase() !== INITIAL_TYPO_WORD;

  useEffect(() => {
    const stage = stageRef.current;
    const portrait = portraitRef.current;
    const revealMarker = portrait?.querySelector("[data-reveal-marker]");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !stage ||
      !portrait ||
      !revealMarker ||
      motion.matches ||
      typeof CSS === "undefined" ||
      typeof CSS.registerProperty !== "function" ||
      !CSS.supports("clip-path", "inset(0px)") ||
      typeof IntersectionObserver === "undefined" ||
      typeof ResizeObserver === "undefined"
    ) return;

    // If the visitor has already reached the demo, keep the visible layout stable.
    if (portrait.getBoundingClientRect().top < window.innerHeight) return;

    const panels = Array.from(stage.querySelectorAll<HTMLElement>("[data-reveal-layer]"));
    const measure = () => {
      const frame = stage.getBoundingClientRect();
      const clip = portrait.getBoundingClientRect();

      // All revealed layers use the same opening in stage coordinates.
      stage.style.setProperty("--cc-opening-left", `${clip.left - frame.left}px`);
      stage.style.setProperty("--cc-opening-right", `${frame.right - clip.right}px`);
      stage.style.setProperty("--cc-opening-bottom", `${frame.bottom - clip.bottom}px`);
      for (const panel of panels) {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty("--cc-offset-left", `${rect.left - frame.left}px`);
        panel.style.setProperty("--cc-offset-right", `${frame.right - rect.right}px`);
        panel.style.setProperty("--cc-offset-bottom", `${frame.bottom - rect.bottom}px`);
      }
    };

    let hold: number | undefined;
    let finished = false;
    const settle = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(hold);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", settleIfPassed);
      setRevealPhase("settled");
    };
    const settleIfPassed = () => {
      if (portrait.getBoundingClientRect().bottom <= 0) settle();
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hold === undefined) {
        hold = window.setTimeout(() => setRevealPhase("opening"), PORTRAIT_HOLD_MS);
      }
    }, { rootMargin: "0px 0px -64px 0px", threshold: 0 });
    const resize = new ResizeObserver(measure);
    const onMotionChange = () => {
      if (motion.matches) settle();
    };
    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target === stage && event.animationName === "cc-workbench-open") settle();
    };

    measure();
    setRevealPhase("ready");
    resize.observe(stage);
    resize.observe(portrait);
    panels.forEach((panel) => resize.observe(panel));
    observer.observe(revealMarker);
    window.addEventListener("scroll", settleIfPassed, { passive: true });
    motion.addEventListener("change", onMotionChange);
    stage.addEventListener("animationend", onAnimationEnd);
    return () => {
      window.clearTimeout(hold);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", settleIfPassed);
      motion.removeEventListener("change", onMotionChange);
      stage.removeEventListener("animationend", onAnimationEnd);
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
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
      hasSetMediaTimeRef.current = true;
    }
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
      v.currentTime = TARGET_CUE.start;
    } else if (!hasSetMediaTimeRef.current) {
      v.currentTime = DEFAULT_HOLD_SEC;
    }
    hasSetMediaTimeRef.current = true;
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
    hasSetMediaTimeRef.current = true;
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
    if (!nextMuted && !v.paused) dispatchHomePauseOthers("workbench");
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
  }, [
    selectedPresetId,
    highlightHex,
    verticalPosition,
    isCorrected,
    wordText,
  ]);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowLeft":
        nextIndex = (index + WORKBENCH_TOOLS.length - 1) % WORKBENCH_TOOLS.length;
        break;
      case "ArrowRight":
        nextIndex = (index + 1) % WORKBENCH_TOOLS.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = WORKBENCH_TOOLS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const next = WORKBENCH_TOOLS[nextIndex].id;
    setActiveTool(next);
    document.getElementById(`workbench-tab-${next}`)?.focus();
  }

  const progressPct = Math.max(
    0,
    Math.min(100, (currentTime / SAMPLE_CLIP.duration) * 100)
  );

  return (
    <div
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

      <div
        ref={stageRef}
        data-reveal-phase={revealPhase}
        className="cc-workbench-stage relative overflow-hidden rounded-[2rem]"
      >
        <div
          aria-hidden="true"
          data-testid="workbench-reveal-mask"
          data-reveal-layer
          className="cc-workbench-mask pointer-events-none absolute inset-0 rounded-[2rem] border border-[#3B2E4C] bg-[#140f1d]"
        />

        <div className="relative grid grid-cols-1 items-start gap-4 p-3 sm:p-6 lg:grid-cols-[minmax(0,1fr)_272px_minmax(0,1fr)] lg:items-center lg:gap-6">
          {/* PERSISTENT ANCHORED PORTRAIT CLIP (Always visible & interactive outside any clip-path mask) */}
          <div className="order-1 mx-auto w-full max-w-[272px] lg:order-2 lg:mx-0">
            <div
              ref={portraitRef}
              style={{ containerType: "inline-size" }}
              className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.5rem] border border-white/18 bg-[#0B0810] shadow-[0_24px_64px_rgba(0,0,0,0.85)] ring-1 ring-[#BBA0FF]/20"
            >
              <span data-reveal-marker aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[82%] size-px" />
              <video
                ref={videoRef}
                data-testid="workbench-video"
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

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0B0810]/88 via-[#0B0810]/25 to-transparent" />

              {showSafeArea && (
                <div
                  data-testid="workbench-safe-area-guide"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[6%] bottom-[12%] top-[10%] z-10 rounded-xl border-2 border-dashed border-[#BBA0FF]/85 bg-[#BBA0FF]/5"
                >
                  <span className="absolute right-2 top-2 rounded bg-[#0B0810]/85 px-2 py-0.5 text-[10px] font-semibold text-[#BBA0FF]">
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0B0810]/85 px-3 text-xs font-semibold text-[#F7F3FC] backdrop-blur-md ring-1 ring-[#342842] transition hover:bg-[#21182D]"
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
                  aria-pressed={!isMuted}
                  onClick={toggleSound}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0B0810]/85 text-[#F7F3FC] backdrop-blur-md ring-1 ring-[#342842] transition hover:bg-[#21182D]"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4 text-[#B6AAC6]" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#BBA0FF]" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-3 flex justify-center">
              <Link
                href="/studio"
                onClick={continueInEditor}
                data-testid="workbench-continue-editor"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F7F3FC] px-4 py-1.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
              >
                <span>Try the editor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* LEFT REVEALED PANE: REAL SAMPLE TRANSCRIPT CUES */}
          <div
            data-testid="workbench-transcript-pane"
            data-reveal-layer
            inert={revealPhase !== "settled"}
            className="cc-workbench-mask order-2 flex flex-col gap-2.5 rounded-2xl border border-[#3B2E4C] bg-[#191222] p-4 lg:order-1"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#B6AAC6]">
                Transcript · {cues.length} cues
              </h3>
              <span className="font-mono text-[11px] text-[#BBA0FF]">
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
                        ? "border-[#BBA0FF]/65 bg-[#221a2f]"
                        : "border-[#342842] bg-[#120D1B] hover:border-[#605071]"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#B6AAC6]">
                      <span>
                        {formatTime(cue.start_ms / 1000)} –{" "}
                        {formatTime(cue.end_ms / 1000)}
                      </span>
                      {isActive && <span className="text-[#BBA0FF]">Active</span>}
                    </div>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-[#F7F3FC]">
                      {cue.words.map((w, idx) => {
                        const wordHot = isActive && activeWord?.id === w.id;
                        return (
                          <span key={w.id}>
                            <span
                              className={
                                wordHot
                                  ? "rounded bg-[#BBA0FF] px-1 py-0.2 font-bold text-[#111113]"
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

          {/* Waveform and cue track share the video playback position. */}
          <div
            data-testid="workbench-waveform"
            data-reveal-layer
            inert={revealPhase !== "settled"}
            className="cc-workbench-mask order-4 rounded-2xl lg:order-3 border border-[#3B2E4C] bg-[#120D1B] p-3.5 lg:order-4 lg:col-span-3"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-[#B6AAC6]">
              <span>Waveform &amp; cue track</span>
              <span>
                {formatTime(currentTime)} / {formatTime(SAMPLE_CLIP.duration)}
              </span>
            </div>

            <div
              className="relative h-14 rounded-xl border border-[#3B2E4C] bg-[#0B0810] focus-within:ring-2 focus-within:ring-[#BBA0FF]"
            >
              <input
                type="range"
                aria-label="Seek editor preview"
                min={0}
                max={SAMPLE_CLIP.duration}
                step={0.01}
                value={Math.min(currentTime, SAMPLE_CLIP.duration)}
                onChange={(event) => seekTo(Number(event.currentTarget.value))}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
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
                        ? "border-[#BBA0FF]/80 bg-[#BBA0FF]/15 text-[#BBA0FF]"
                        : "border-[#342842] bg-[#171020]/75 text-[#B6AAC6]"
                    }`}
                  >
                    #{idx + 1}
                  </div>
                );
              })}

              {/* Audio amplitude is represented visually; the range provides the accessible scrubber. */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-end gap-0.5 px-1 pb-1.5 pt-5 opacity-60"
              >
                {SAMPLE_WAVEFORM_BARS.map((heightPct, i) => (
                  <span
                    key={i}
                    style={{ height: `${heightPct}%` }}
                    className="flex-1 rounded-full bg-[#BBA0FF]/65"
                  />
                ))}
              </div>

              {/* Live playhead synced to persistent video */}
              <div
                style={{ left: `${progressPct}%` }}
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#BBA0FF] shadow-[0_0_8px_#BBA0FF]"
              />
            </div>
          </div>

          {/* RIGHT REVEALED PANE: WORKING STYLE / FIX A WORD / POSITION INSPECTOR */}
          <div
            data-testid="workbench-inspector-pane"
            data-reveal-layer
            inert={revealPhase !== "settled"}
            className="cc-workbench-mask order-4 rounded-2xl lg:order-3 border border-[#342842] bg-[#1C1427] p-4 sm:p-5"
          >
            <div
              role="tablist"
              aria-label="Caption customization tools"
              className="inline-flex w-full rounded-full border border-[#342842] bg-[#120D1B] p-1"
            >
              {WORKBENCH_TOOLS.map((tab, index) => {
                const active = activeTool === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`workbench-tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls={`workbench-panel-${tab.id}`}
                    tabIndex={active ? 0 : -1}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                    data-testid={`workbench-tab-${tab.id}`}
                    onClick={() => setActiveTool(tab.id)}
                    className={`min-h-[38px] flex-1 rounded-full px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? "bg-[#BBA0FF] text-[#111113]"
                        : "text-[#C5BBD0] hover:text-[#F7F3FC]"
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
                id="workbench-panel-style"
                aria-labelledby="workbench-tab-style"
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
                            ? "border-[#BBA0FF] bg-[#BBA0FF]/10"
                            : "border-[#342842] bg-[#120D1B] hover:border-[#605071]"
                        }`}
                      >
                        <div className="flex min-h-[54px] w-full items-center justify-center rounded-lg bg-[#0B0810] px-2 py-1.5 text-center">
                          {opt.id === "clean" && (
                            <span
                              style={{ fontFamily: '"Poppins", sans-serif' }}
                              className="text-sm font-bold text-[#F7F3FC]"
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
                              className="text-base text-[#F7F3FC]"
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
                          <span className="text-xs font-bold text-[#F7F3FC]">
                            {opt.name}
                          </span>
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-[#BBA0FF]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#342842] bg-[#120D1B] px-3 py-2.5">
                  <span className="text-xs font-semibold text-[#C5BBD0]">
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
                              ? "border-[#BBA0FF] bg-[#21182D] text-[#F7F3FC]"
                              : "border-[#342842] bg-[#171020] text-[#B6AAC6] hover:text-[#F7F3FC]"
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
                id="workbench-panel-edit"
                aria-labelledby="workbench-tab-edit"
                data-testid="workbench-panel-edit"
                className="mt-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#B6AAC6]">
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
                      className="text-xs font-medium text-[#B6AAC6]"
                    >
                      Word slot: 0:03.2 – 0:03.5
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-[#342842] bg-[#120D1B] p-4">
                  <p className="text-base font-bold leading-relaxed text-[#F7F3FC] sm:text-lg">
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
                            : "border-[#BBA0FF] bg-[#BBA0FF]/14 text-[#BBA0FF]"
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#BBA0FF] px-3.5 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-[#DACAFF]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Fix &ldquo;too&rdquo; to &ldquo;two&rdquo;</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="word-edit-undo-btn"
                      onClick={() => updateWordValue(INITIAL_TYPO_WORD)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#605071] bg-[#171020] px-3.5 py-1.5 text-xs font-semibold text-[#F7F3FC] transition hover:bg-[#342842]"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>Undo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="word-edit-replay-btn"
                    onClick={() => void replayLine()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#605071] bg-[#171020] px-3.5 py-1.5 text-xs font-semibold text-[#F7F3FC] transition hover:bg-[#342842]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#BBA0FF]" />
                    <span>Replay line</span>
                  </button>
                </div>
              </div>
            )}

            {activeTool === "position" && (
              <div
                role="tabpanel"
                id="workbench-panel-position"
                aria-labelledby="workbench-tab-position"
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
                            ? "border-[#BBA0FF] bg-[#BBA0FF] text-[#111113]"
                            : "border-[#342842] bg-[#120D1B] text-[#F7F3FC] hover:border-[#605071]"
                        }`}
                      >
                        {pos.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#342842] bg-[#120D1B] px-3.5 py-3">
                  <div>
                    <p className="text-xs font-semibold text-[#F7F3FC]">
                      Show safe area
                    </p>
                    <p className="text-[11px] text-[#B6AAC6]">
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
                      showSafeArea ? "bg-[#BBA0FF]" : "bg-[#342842]"
                    }`}
                  >
                    <span className="sr-only">Toggle safe area guide</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full shadow transition ${
                        showSafeArea
                          ? "translate-x-6 bg-[#111113]"
                          : "translate-x-1 bg-[#F7F3FC]"
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
