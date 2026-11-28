"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const TARGET_CUE = SAMPLE_CAPTIONS[0];
const TARGET_WORD_ID = "c1-w7"; // spoken audio genuinely says "two" (3.20s–3.52s)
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
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stopAtEndSecRef = useRef<number | null>(null);

  const [activeTool, setActiveTool] = useState<WorkbenchTool>("style");
  const [selectedPresetId, setSelectedPresetId] =
    useState<HomeStylePresetId>("punch-display");
  const [highlightHex, setHighlightHex] =
    useState<HomeHighlightHex>("#DDF76A");
  const [verticalPosition, setVerticalPosition] = useState<number>(14);
  const [showSafeArea, setShowSafeArea] = useState<boolean>(false);
  const [wordText, setWordText] = useState<string>(INITIAL_TYPO_WORD);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(DEFAULT_HOLD_SEC);

  const isCorrected = wordText.trim().toLowerCase() !== INITIAL_TYPO_WORD;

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

  return (
    <div
      data-testid="home-workbench"
      data-active-tool={activeTool}
      data-selected-style={selectedPresetId}
      data-highlight-color={highlightHex}
      data-vertical-position={String(verticalPosition)}
      data-safe-area={showSafeArea ? "true" : "false"}
      className="mt-8 grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,350px)_minmax(0,1fr)] lg:gap-10"
    >
      <span id="demo-styles" className="sr-only scroll-mt-28" />
      <span id="demo-edit" className="sr-only scroll-mt-28" />

      {/* Left: Single Persistent Portrait Preview */}
      <div className="mx-auto w-full max-w-[320px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[9/14] w-full overflow-hidden rounded-[1.5rem] border border-[#50515B]/60 bg-[#070709] shadow-2xl"
        >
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

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#070709]/85 via-[#070709]/25 to-transparent" />

          {showSafeArea && (
            <div
              data-testid="workbench-safe-area-guide"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[6%] bottom-[12%] top-[10%] z-10 rounded-xl border-2 border-dashed border-[#DDF76A]/85 bg-[#DDF76A]/5"
            >
              <span className="absolute right-2 top-2 rounded bg-[#070709]/85 px-2 py-0.5 text-[10px] font-semibold text-[#DDF76A]">
                Safe area (preview only)
              </span>
            </div>
          )}

          <div
            data-testid="workbench-overlay"
            className="pointer-events-none absolute inset-0 z-20"
          >
            <EditorCaptionOverlay
              activeCue={activeCue}
              activeWord={activeWord}
              style={liveStyle}
              currentTimeMs={currentTimeMs}
            />
          </div>

          <div className="absolute left-3 top-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="workbench-play-btn"
              aria-label={isPlaying ? "Pause demo clip" : "Play demo clip"}
              onClick={() => void togglePlay()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#070709]/85 px-3 text-xs font-semibold text-[#F5F5F3] backdrop-blur-md ring-1 ring-[#2B2C31] transition hover:bg-[#1C1D20]"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#070709]/85 text-[#F5F5F3] backdrop-blur-md ring-1 ring-[#2B2C31] transition hover:bg-[#1C1D20]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-[#93959F]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#DDF76A]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Compact Dark Raised Control Panel */}
      <div className="rounded-[1.75rem] border border-[#2B2C31] bg-[#1C1D20] p-5 shadow-xl sm:p-7">
        <div
          role="tablist"
          aria-label="Caption customization tools"
          className="inline-flex w-full rounded-full border border-[#2B2C31] bg-[#101113] p-1 sm:w-auto"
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
                className={`min-h-[40px] flex-1 rounded-full px-4 py-1.5 text-sm font-semibold transition sm:flex-none sm:px-5 ${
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

        {/* TOOL 1: STYLE */}
        {activeTool === "style" && (
          <div
            role="tabpanel"
            data-testid="workbench-panel-style"
            className="mt-6 space-y-5"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {STYLE_OPTIONS.map((opt) => {
                const selected = selectedPresetId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`workbench-style-${opt.id}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedPresetId(opt.id)}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? "border-[#DDF76A] bg-[#DDF76A]/10"
                        : "border-[#2B2C31] bg-[#101113] hover:border-[#50515B]"
                    }`}
                  >
                    <div className="flex min-h-[72px] w-full items-center justify-center rounded-xl bg-[#070709] px-3 py-2 text-center">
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#F5F5F3]">
                        {opt.name}
                      </span>
                      {selected && (
                        <Check className="h-4 w-4 text-[#DDF76A]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B2C31] bg-[#101113] px-4 py-3">
              <span className="text-xs font-semibold text-[#B6B7BE]">
                Highlight color
              </span>
              <div className="flex items-center gap-2">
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
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#DDF76A] bg-[#1C1D20] text-[#F5F5F3]"
                          : "border-[#2B2C31] bg-[#141416] text-[#93959F] hover:text-[#F5F5F3]"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: swatch.hex }}
                        className="h-3.5 w-3.5 rounded-full ring-1 ring-white/20"
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TOOL 2: FIX A WORD */}
        {activeTool === "edit" && (
          <div
            role="tabpanel"
            data-testid="workbench-panel-edit"
            className="mt-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#93959F]">
                Cue 1 · {formatTime(TARGET_CUE.start)} –{" "}
                {formatTime(TARGET_CUE.end)}
              </span>
              {isCorrected ? (
                <span
                  data-testid="word-edit-status"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#4ADE80]/15 px-3 py-1 text-xs font-semibold text-[#4ADE80] ring-1 ring-[#4ADE80]/30"
                >
                  <Check className="h-3.5 w-3.5" />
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

            <div className="rounded-2xl border border-[#2B2C31] bg-[#101113] p-5">
              <p className="text-lg font-bold leading-relaxed text-[#F5F5F3] sm:text-2xl sm:leading-relaxed">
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
                    onChange={(e) => setWordText(e.target.value)}
                    className={`w-[5.2ch] min-w-[74px] rounded-xl border-2 px-2.5 py-0.5 text-center text-lg font-extrabold outline-none transition sm:text-2xl ${
                      isCorrected
                        ? "border-[#4ADE80] bg-[#4ADE80]/12 text-[#4ADE80]"
                        : "border-[#DDF76A] bg-[#DDF76A]/14 text-[#DDF76A]"
                    }`}
                  />
                </span>{" "}
                seconds.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isCorrected ? (
                <button
                  type="button"
                  data-testid="word-edit-fix-btn"
                  onClick={() => setWordText(CORRECT_SPOKEN_WORD)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#DDF76A] px-4 py-2 text-sm font-semibold text-[#111113] transition hover:bg-[#E7FB8C]"
                >
                  <Check className="h-4 w-4" />
                  <span>Fix &ldquo;too&rdquo; to &ldquo;two&rdquo;</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="word-edit-undo-btn"
                  onClick={() => setWordText(INITIAL_TYPO_WORD)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#50515B] bg-[#141416] px-4 py-2 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
                >
                  <Undo2 className="h-4 w-4" />
                  <span>Undo</span>
                </button>
              )}

              <button
                type="button"
                data-testid="word-edit-replay-btn"
                onClick={() => void replayLine()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#50515B] bg-[#141416] px-4 py-2 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
              >
                <RotateCcw className="h-4 w-4 text-[#DDF76A]" />
                <span>Replay line</span>
              </button>
            </div>
          </div>
        )}

        {/* TOOL 3: POSITION */}
        {activeTool === "position" && (
          <div
            role="tabpanel"
            data-testid="workbench-panel-position"
            className="mt-6 space-y-5"
          >
            <div>
              <p className="text-sm font-semibold text-[#F5F5F3]">
                Caption placement
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {HOME_POSITION_PRESETS.map((pos) => {
                  const active = verticalPosition === pos.verticalPosition;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      data-testid={`workbench-pos-${pos.id}`}
                      aria-pressed={active}
                      onClick={() => setVerticalPosition(pos.verticalPosition)}
                      className={`min-h-[46px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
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
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#2B2C31] bg-[#101113] px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#F5F5F3]">
                  Show safe area
                </p>
                <p className="text-xs text-[#93959F]">
                  Preview-only framing guide — never burned into exported MP4s.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showSafeArea}
                data-testid="workbench-safe-area-toggle"
                onClick={() => setShowSafeArea((v) => !v)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
                  showSafeArea ? "bg-[#DDF76A]" : "bg-[#2B2C31]"
                }`}
              >
                <span className="sr-only">Toggle safe area guide</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full shadow transition ${
                    showSafeArea
                      ? "translate-x-6 bg-[#111113]"
                      : "translate-x-1 bg-[#F5F5F3]"
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B2C31] pt-5">
          <button
            type="button"
            data-testid="workbench-continue-editor"
            onClick={continueInEditor}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
          >
            <span>Continue in the editor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="text-xs text-[#93959F]">
            Carries your style, position, and word fix into Sample Studio.
          </span>
        </div>
      </div>
    </div>
  );
}
