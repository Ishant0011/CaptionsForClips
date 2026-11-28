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
    useState<HomeHighlightHex>("#2648DB");
  const [verticalPosition, setVerticalPosition] = useState<number>(14);
  const [showSafeArea, setShowSafeArea] = useState<boolean>(false);
  const [wordText, setWordText] = useState<string>(INITIAL_TYPO_WORD);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(DEFAULT_HOLD_SEC);

  const isCorrected = wordText.trim().toLowerCase() !== INITIAL_TYPO_WORD;

  // Respond to #demo-styles and #demo-edit hash navigation from header/footer
  useEffect(() => {
    const syncFromHash = () => {
      if (typeof window === "undefined") return;
      const hash = window.location.hash;
      if (hash === "#demo-styles") setActiveTool("style");
      else if (hash === "#demo-edit") setActiveTool("edit");
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  // Build unified draft cues (persists across Style, Fix a word, and Position tabs)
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

  // Smooth RAF tracking & clean cue-end stop during "Replay line"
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

  // Pause workbench player when another homepage player starts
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
      className="mt-7 grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)] lg:gap-10"
    >
      {/* Hidden anchor targets so #demo-styles and #demo-edit scroll cleanly above the header */}
      <span id="demo-styles" className="sr-only scroll-mt-28" />
      <span id="demo-edit" className="sr-only scroll-mt-28" />

      {/* Left: Single Persistent Portrait Preview shared across Style, Fix a word, and Position */}
      <div className="mx-auto w-full max-w-[330px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[9/14] w-full overflow-hidden rounded-[1.5rem] bg-[#181B25] shadow-[0_22px_55px_rgba(24,27,37,0.18)]"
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

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#10121A]/80 via-[#10121A]/20 to-transparent" />

          {/* Preview-only Safe Area Guide */}
          {showSafeArea && (
            <div
              data-testid="workbench-safe-area-guide"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[6%] bottom-[12%] top-[10%] z-10 rounded-xl border-2 border-dashed border-[#49E6B3]/80 bg-[#49E6B3]/5"
            >
              <span className="absolute right-2 top-2 rounded bg-[#10121A]/80 px-2 py-0.5 text-[10px] font-semibold text-[#49E6B3]">
                Safe area (preview only)
              </span>
            </div>
          )}

          {/* Live shared EditorCaptionOverlay */}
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

          {/* Compact Play / Sound overlay controls */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="workbench-play-btn"
              aria-label={isPlaying ? "Pause demo clip" : "Play demo clip"}
              onClick={() => void togglePlay()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#181B25]/82 px-3 text-xs font-semibold text-white backdrop-blur-md ring-1 ring-white/15 transition hover:bg-[#2648DB]"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#181B25]/82 text-white backdrop-blur-md ring-1 ring-white/15 transition hover:bg-[#2648DB]"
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

      {/* Right: Compact Unified Control Panel with 3 Accessible Tabs */}
      <div className="rounded-[1.75rem] border border-[#181B25]/10 bg-white p-5 shadow-sm sm:p-7">
        {/* Tool Tabs: Style | Fix a word | Position */}
        <div
          role="tablist"
          aria-label="Caption customization tools"
          className="inline-flex w-full rounded-2xl bg-[#F2EEE4] p-1 sm:w-auto"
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
                className={`min-h-[42px] flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-none sm:px-5 ${
                  active
                    ? "bg-[#2648DB] text-white shadow-sm"
                    : "text-[#50566A] hover:text-[#181B25]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TOOL 1: STYLE (3 large visual swatches + highlight color) */}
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
                        ? "border-[#2648DB] bg-[#EEF2FF]/60 ring-2 ring-[#2648DB]/25"
                        : "border-[#181B25]/12 bg-[#FAF7F0] hover:border-[#2648DB]/45 hover:bg-white"
                    }`}
                  >
                    <div className="flex min-h-[72px] w-full items-center justify-center rounded-xl bg-[#181B25] px-3 py-2 text-center">
                      {opt.id === "clean" && (
                        <span
                          style={{ fontFamily: '"Poppins", sans-serif' }}
                          className="text-sm font-bold text-[#F5F1E8]"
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
                            className="rounded px-1.5 py-0.5 text-[#181B25]"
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
                          className="text-base text-[#F5F1E8]"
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
                    <span className="text-sm font-bold text-[#181B25]">
                      {opt.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Highlight Color Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF7F0] px-4 py-3">
              <span className="text-xs font-semibold text-[#50566A]">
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
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#181B25] bg-white text-[#181B25] shadow-sm"
                          : "border-transparent bg-white/60 text-[#50566A] hover:bg-white"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: swatch.hex }}
                        className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TOOL 2: FIX A WORD (Enlarged inline edit + Replay line + Undo) */}
        {activeTool === "edit" && (
          <div
            role="tabpanel"
            data-testid="workbench-panel-edit"
            className="mt-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#50566A]">
                Cue 1 · {formatTime(TARGET_CUE.start)} –{" "}
                {formatTime(TARGET_CUE.end)}
              </span>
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

            <div className="rounded-2xl bg-[#FAF7F0] p-5">
              <p className="text-lg font-bold leading-relaxed text-[#181B25] sm:text-2xl sm:leading-relaxed">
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
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                        : "border-[#2648DB] bg-[#EEF2FF] text-[#2648DB]"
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2648DB] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
                >
                  <Check className="h-4 w-4" />
                  <span>Fix &ldquo;too&rdquo; to &ldquo;two&rdquo;</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="word-edit-undo-btn"
                  onClick={() => setWordText(INITIAL_TYPO_WORD)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-[#FAF7F0] px-4 py-2 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/40 hover:bg-[#EEF2FF]"
                >
                  <Undo2 className="h-4 w-4" />
                  <span>Undo</span>
                </button>
              )}

              <button
                type="button"
                data-testid="word-edit-replay-btn"
                onClick={() => void replayLine()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-white px-4 py-2 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
              >
                <RotateCcw className="h-4 w-4 text-[#2648DB]" />
                <span>Replay line</span>
              </button>
            </div>
          </div>
        )}

        {/* TOOL 3: POSITION (3 real vertical placements + Show safe area toggle) */}
        {activeTool === "position" && (
          <div
            role="tabpanel"
            data-testid="workbench-panel-position"
            className="mt-6 space-y-5"
          >
            <div>
              <p className="text-sm font-semibold text-[#181B25]">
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
                      className={`min-h-[48px] rounded-2xl border px-3 py-2.5 text-sm font-semibold transition ${
                        active
                          ? "border-[#2648DB] bg-[#EEF2FF] text-[#2648DB] ring-2 ring-[#2648DB]/20"
                          : "border-[#181B25]/12 bg-[#FAF7F0] text-[#181B25] hover:border-[#2648DB]/45 hover:bg-white"
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#FAF7F0] px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#181B25]">
                  Show safe area
                </p>
                <p className="text-xs text-[#50566A]">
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
                  showSafeArea ? "bg-[#2648DB]" : "bg-[#181B25]/20"
                }`}
              >
                <span className="sr-only">Toggle safe area guide</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    showSafeArea ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* Persistent handoff CTA beneath the tools */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#181B25]/10 pt-5">
          <button
            type="button"
            data-testid="workbench-continue-editor"
            onClick={continueInEditor}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
          >
            <span>Continue in the editor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="text-xs text-[#50566A]">
            Carries your style, position, and word fix into Sample Studio.
          </span>
        </div>
      </div>
    </div>
  );
}
