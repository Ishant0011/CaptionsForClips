"use client";

import { SITE_NAME } from "@/lib/site";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  HelpCircle,
  Palette,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Type,
  X,
} from "lucide-react";

const GUIDE_STORAGE_KEY = "clipcaptions.editor.guide.v1";
const GUIDE_VERSION = 1;

export type GuideTourStatus = "welcome" | "active" | "dismissed" | "completed";

interface PersistedGuideState {
  version: number;
  step: number; // 0..4
  status: GuideTourStatus;
}

export interface EditorGuideTourProps {
  isSampleMode: boolean;
  hasMedia: boolean;
  hasCaptions: boolean;
  hasExportMov?: boolean;
  hasAiAssist?: boolean;
  guideOpen: boolean;
  onGuideOpenChange: (open: boolean) => void;
  guideTriggerRef: React.RefObject<HTMLButtonElement | null>;
  onOpenCaptionsTab: () => void;
  onOpenStyleTab: () => void;
  onOpenTimingTools: () => void;
  onOpenFindCaptions: () => void;
  onFocusPlayControl: () => void;
  onFocusExportControl: () => void;
  onOpenShortcuts?: () => void;
  onOpenAiAssist?: () => void;
  renderInlineWelcome?: boolean;
}

function readStoredGuideState(): PersistedGuideState {
  if (typeof window === "undefined") {
    return { version: GUIDE_VERSION, step: 0, status: "welcome" };
  }
  try {
    const raw = window.localStorage.getItem(GUIDE_STORAGE_KEY);
    if (!raw) return { version: GUIDE_VERSION, step: 0, status: "welcome" };
    const parsed = JSON.parse(raw) as Partial<PersistedGuideState>;
    if (parsed.version !== GUIDE_VERSION) {
      return { version: GUIDE_VERSION, step: 0, status: "welcome" };
    }
    const step =
      typeof parsed.step === "number" && parsed.step >= 0 && parsed.step <= 4
        ? Math.floor(parsed.step)
        : 0;
    const status: GuideTourStatus =
      parsed.status === "welcome" ||
      parsed.status === "active" ||
      parsed.status === "dismissed" ||
      parsed.status === "completed"
        ? parsed.status
        : "welcome";
    return { version: GUIDE_VERSION, step, status };
  } catch {
    return { version: GUIDE_VERSION, step: 0, status: "welcome" };
  }
}

function writeStoredGuideState(state: PersistedGuideState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface TourStepDef {
  title: string;
  body: string;
  detail: string;
  targetSelector: string;
  actionLabel?: string;
}

export function EditorGuideTour({
  isSampleMode,
  hasMedia,
  hasCaptions,
  hasExportMov = true,
  hasAiAssist = false,
  guideOpen,
  onGuideOpenChange,
  guideTriggerRef,
  onOpenCaptionsTab,
  onOpenStyleTab,
  onOpenTimingTools,
  onOpenFindCaptions,
  onFocusPlayControl,
  onFocusExportControl,
  onOpenShortcuts,
  onOpenAiAssist,
}: EditorGuideTourProps) {
  const [hydrated, setHydrated] = useState(false);
  const [guideState, setGuideState] = useState<PersistedGuideState>({
    version: GUIDE_VERSION,
    step: 0,
    status: "dismissed",
  });
  const [announcement, setAnnouncement] = useState("");
  const highlightedElRef = useRef<HTMLElement | null>(null);
  const tourCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setGuideState(readStoredGuideState());
    setHydrated(true);
  }, []);

  const updateState = useCallback(
    (updater: (prev: PersistedGuideState) => PersistedGuideState) => {
      setGuideState((prev) => {
        const next = updater(prev);
        writeStoredGuideState(next);
        return next;
      });
    },
    []
  );

  const steps: TourStepDef[] = useMemo(
    () => [
      {
        title: "Preview your clip",
        body: hasMedia
          ? "Press Play to see how the captions appear on your video."
          : "Once your media preview loads, use Play and the seek bar below the stage to inspect your clip.",
        detail:
          "Use the seek bar and timecode directly below the preview to scrub to any moment.",
        targetSelector: '[data-testid="player-play-btn"]',
        actionLabel: "Jump to Play",
      },
      {
        title: "Fix a caption",
        body: hasCaptions
          ? "Click the words to correct them. Click the time to jump to that line."
          : "When captions are ready, click any line to edit its words or click its timestamp to seek.",
        detail: isSampleMode
          ? "Use Replay line to hear the selected cue again, and Undo in the header anytime. Sample edits stay local in your browser."
          : "Use Replay line to hear the selected cue again, and Undo in the header anytime. Edits autosave to your project.",
        targetSelector: '[data-testid="panel-captions"]',
        actionLabel: "Open Captions",
      },
      {
        title: "Choose a style",
        body: "Pick a style and watch it update in the preview.",
        detail:
          "Adjust caption placement near the presets, or open Customize for font, size, color, stroke, and background controls.",
        targetSelector: '[data-testid="panel-style"]',
        actionLabel: "Open Style",
      },
      {
        title: "Check the timing",
        body: "Open Adjust timing or Advanced tools whenever you want to fine-tune start and end times on the timeline.",
        detail:
          "The playhead shows the current frame while cue blocks let you nudge timing without re-transcribing. You can skip this step and still finish.",
        targetSelector: '[data-testid="advanced-tools-toggle"]',
        actionLabel: "Open Advanced tools",
      },
      {
        title: "Download your result",
        body: isSampleMode
          ? "Use Download SRT to save your edited sample subtitles locally, or choose Upload a clip to create a private project and export a burned-in MP4."
          : hasExportMov
            ? "Open Export when you are ready to render. MP4 is a video with captions burned in, SRT is a separate subtitle file, and MOV is a transparent caption overlay for another editor."
            : "Open Export when you are ready to render. MP4 is a video with captions burned in, and SRT is a separate subtitle file.",
        detail:
          "Opening the guide never starts an export automatically. Click Done to finish and return to the editor.",
        targetSelector: isSampleMode
          ? '[data-testid="sample-download-srt-btn"]'
          : '[data-testid="header-export-btn"]',
        actionLabel: isSampleMode ? "Highlight Download SRT" : "Highlight Export",
      },
    ],
    [hasCaptions, hasExportMov, hasMedia, isSampleMode]
  );

  // Clear any active target highlight
  const clearHighlight = useCallback(() => {
    if (highlightedElRef.current) {
      highlightedElRef.current.removeAttribute("data-tour-highlight");
      highlightedElRef.current = null;
    }
  }, []);

  // Sync panel state + target highlight whenever the active tour step changes
  useEffect(() => {
    clearHighlight();
    if (!hydrated || guideState.status !== "active") return;

    const idx = guideState.step;
    if (idx === 1) {
      onOpenCaptionsTab();
    } else if (idx === 2) {
      onOpenStyleTab();
    }

    const currentStep = steps[idx];
    if (!currentStep) return;
    setAnnouncement(`Step ${idx + 1} of 5: ${currentStep.title}. ${currentStep.body}`);

    const timer = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(currentStep.targetSelector);
      if (target && target.offsetParent !== null) {
        target.setAttribute("data-tour-highlight", "true");
        highlightedElRef.current = target;
      }
    }, 60);

    return () => {
      window.clearTimeout(timer);
      clearHighlight();
    };
  }, [
    clearHighlight,
    guideState.status,
    guideState.step,
    hydrated,
    onOpenCaptionsTab,
    onOpenStyleTab,
    steps,
  ]);

  const restoreFocusToTrigger = useCallback(() => {
    window.setTimeout(() => {
      guideTriggerRef.current?.focus();
    }, 20);
  }, [guideTriggerRef]);

  const closeTour = useCallback(
    (finalStatus: "dismissed" | "completed" = "dismissed") => {
      clearHighlight();
      updateState((prev) => ({
        ...prev,
        status: finalStatus,
      }));
      setAnnouncement(
        finalStatus === "completed"
          ? "Editor tour completed."
          : "Editor tour closed."
      );
      restoreFocusToTrigger();
    },
    [clearHighlight, restoreFocusToTrigger, updateState]
  );

  // Escape closes either the replayable guide drawer or the active tour
  useEffect(() => {
    if (!guideOpen && guideState.status !== "active") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (guideOpen) {
        event.preventDefault();
        onGuideOpenChange(false);
        restoreFocusToTrigger();
      } else if (guideState.status === "active") {
        event.preventDefault();
        closeTour("dismissed");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    closeTour,
    guideOpen,
    guideState.status,
    onGuideOpenChange,
    restoreFocusToTrigger,
  ]);

  const startOrReplayTour = (stepIndex = 0) => {
    onGuideOpenChange(false);
    updateState(() => ({
      version: GUIDE_VERSION,
      step: stepIndex,
      status: "active",
    }));
  };

  const handleStepAction = (stepIndex: number) => {
    if (stepIndex === 0) onFocusPlayControl();
    else if (stepIndex === 1) onOpenCaptionsTab();
    else if (stepIndex === 2) onOpenStyleTab();
    else if (stepIndex === 3) onOpenTimingTools();
    else if (stepIndex === 4) onFocusExportControl();
  };

  const topics = useMemo(() => {
    const base = [
      {
        id: "playback",
        icon: Play,
        title: "Playback & seeking",
        when: "Check how captions sync with speech before exporting.",
        steps:
          "Use Play/Pause and the seek bar directly beneath the preview. Toggle CC or Safe area to check framing.",
        actionLabel: "Go to preview",
        onAction: () => {
          onGuideOpenChange(false);
          onFocusPlayControl();
        },
      },
      {
        id: "captions",
        icon: Type,
        title: "Editing & finding captions",
        when: "Fix typos, split lines, or locate a specific word.",
        steps:
          "Open Captions, click any text field to edit, and click a timestamp to seek. Use Find captions to search or replace.",
        actionLabel: "Open Find captions",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenFindCaptions();
        },
      },
      {
        id: "replay-undo",
        icon: RotateCcw,
        title: "Replay line & Undo",
        when: "Verify a single spoken line or revert a change.",
        steps:
          "Click Replay line inside Captions to play just the selected cue. Use Undo and Redo in the top bar anytime.",
        actionLabel: "Open Captions",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenCaptionsTab();
        },
      },
      {
        id: "styles",
        icon: Palette,
        title: "Presets, placement & Customize",
        when: "Change the visual look or move captions into the safe area.",
        steps:
          "Switch to the Style tab, pick a preset, adjust placement, or open Customize for font, size, color, and outline settings.",
        actionLabel: "Open Style",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenStyleTab();
        },
      },
      {
        id: "timing",
        icon: Clock,
        title: "Waveforms & timing",
        when: "Nudge cue start/end times or split and merge blocks.",
        steps:
          "Click Advanced tools in the header or Adjust timing on a caption to reveal the waveform timeline and timing panel.",
        actionLabel: "Open Advanced tools",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenTimingTools();
        },
      },
      {
        id: "save",
        icon: CheckCircle2,
        title: isSampleMode ? "Local sample storage" : "Save status & recovery",
        when: isSampleMode
          ? "Understand where sample edits live."
          : "Confirm your project revision is saved.",
        steps: isSampleMode
          ? "Sample edits stay local in your browser and never require an account. Use Reset to restore the original sample."
          : "Watch the Saved indicator in the header. If another tab updates the project, conflict recovery lets you reload or keep edits.",
        actionLabel: "Open Captions",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenCaptionsTab();
        },
      },
      {
        id: "export",
        icon: Download,
        title: isSampleMode ? "Sample download & uploading" : "Export formats",
        when: "Deliver your captioned clip or subtitle file.",
        steps: isSampleMode
          ? "Click Download SRT in the header to save your edited sample subtitles. Choose Upload a clip to create a private project for burned-in MP4 export."
          : hasExportMov
            ? "Click Export in the header. MP4 burns captions onto the video, SRT exports subtitles, and MOV creates a transparent caption overlay for another editor."
            : "Click Export in the header. MP4 burns captions onto the video and SRT exports a separate subtitle file.",
        actionLabel: isSampleMode ? "Highlight Download SRT" : "Highlight Export",
        onAction: () => {
          onGuideOpenChange(false);
          onFocusExportControl();
        },
      },
    ];

    if (onOpenShortcuts) {
      base.push({
        id: "shortcuts",
        icon: HelpCircle,
        title: "Keyboard shortcuts",
        when: "Navigate playback and edits faster without leaving the keyboard.",
        steps:
          "Open the shortcuts reference to view play/pause, nudge, and undo keys. Typing inside a caption never triggers playback shortcuts.",
        actionLabel: "Open shortcuts",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenShortcuts();
        },
      });
    }

    if (!isSampleMode && hasAiAssist && onOpenAiAssist) {
      base.push({
        id: "ai-assist",
        icon: Sparkles,
        title: "AI Assist",
        when: "Polish phrasing, translate cues, or draft social copy for a private project.",
        steps:
          "Open Advanced tools and select AI Assist in the header to review suggestions before applying them.",
        actionLabel: "Open AI Assist",
        onAction: () => {
          onGuideOpenChange(false);
          onOpenAiAssist();
        },
      });
    }

    return base;
  }, [
    hasAiAssist,
    hasExportMov,
    isSampleMode,
    onFocusExportControl,
    onFocusPlayControl,
    onGuideOpenChange,
    onOpenAiAssist,
    onOpenCaptionsTab,
    onOpenFindCaptions,
    onOpenShortcuts,
    onOpenStyleTab,
    onOpenTimingTools,
  ]);

  if (!hydrated) return null;

  const activeStep = steps[guideState.step] ?? steps[0];
  const isResumable =
    guideState.status === "dismissed" && guideState.step > 0 && guideState.step < 5;

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* 1. First-time compact INLINE Welcome Card (never overlaps transcript rows) */}
      {guideState.status === "welcome" && !guideOpen && (
        <aside
          role="region"
          aria-label={`Welcome to the ${SITE_NAME} editor`}
          data-testid="editor-welcome-card"
          className="mb-2.5 rounded-xl border border-[#383043] bg-[#241E2C] p-3 text-[#FEF8E6]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2E253A] text-[#B69ED8]">
                <BookOpen className="h-3.5 w-3.5" />
              </span>
              <p className="text-xs font-bold text-[#FEF8E6]">
                Quick editor tour
              </p>
            </div>
            <button
              type="button"
              aria-label="Skip welcome card"
              onClick={() => closeTour("dismissed")}
              className="rounded-md p-1 text-[#9F94A6] transition hover:bg-[#2E253A] hover:text-[#FEF8E6]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#9F94A6]">
            Fix a caption, pick a style, and find your download in 5 short steps — or start editing right away.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="welcome-learn-btn"
              onClick={() => startOrReplayTour(0)}
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg bg-[#B69ED8] px-3 py-1 text-xs font-semibold text-[#171321] transition hover:bg-[#C5B1E3]"
            >
              Start guide
            </button>
            <button
              type="button"
              data-testid="welcome-skip-btn"
              onClick={() => closeTour("dismissed")}
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-[#383043] bg-[#1B1722] px-3 py-1 text-xs font-semibold text-[#FEF8E6] transition hover:border-[#B69ED8]"
            >
              Skip
            </button>
          </div>
        </aside>
      )}

      {/* 2. Active 5-Step Guided Tour Card — positioned opposite the active target so it never covers controls */}
      {guideState.status === "active" && !guideOpen && activeStep && (
        <aside
          ref={tourCardRef}
          role="dialog"
          aria-modal="false"
          aria-label={`Editor tour: Step ${guideState.step + 1} of 5 — ${activeStep.title}`}
          data-testid="editor-tour-card"
          data-tour-step={guideState.step + 1}
          className={`mb-2.5 rounded-xl border border-[#B69ED8]/75 bg-[#1B1722] p-3.5 text-[#FEF8E6] shadow-[0_16px_42px_rgba(0,0,0,0.65)] lg:fixed lg:bottom-4 lg:z-40 lg:mb-0 lg:w-[348px] ${
            guideState.step === 0 ? "lg:right-4" : "lg:left-4"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              data-testid="tour-step-counter"
              className="rounded-md bg-[#2E253A] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FEF8E6]"
            >
              Step {guideState.step + 1} of 5
            </span>
            <button
              type="button"
              data-testid="tour-close-btn"
              aria-label="Close tour"
              onClick={() => closeTour("dismissed")}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#9F94A6] transition hover:bg-[#241E2C] hover:text-[#FEF8E6]"
            >
              <span>Close</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h2 className="mt-2 text-sm font-bold text-[#FEF8E6]">
            {activeStep.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#FEF8E6]/90">
            {activeStep.body}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#9F94A6]">
            {activeStep.detail}
          </p>

          {activeStep.actionLabel && (
            <button
              type="button"
              data-testid="tour-step-action-btn"
              onClick={() => handleStepAction(guideState.step)}
              className="mt-2 inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[#B69ED8]/45 bg-[#2E253A] px-2.5 py-1 text-[11px] font-semibold text-[#FEF8E6] transition hover:border-[#B69ED8]"
            >
              <Search className="h-3 w-3 text-[#B69ED8]" />
              <span>{activeStep.actionLabel}</span>
            </button>
          )}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#383043] pt-2.5">
            <button
              type="button"
              data-testid="tour-back-btn"
              disabled={guideState.step === 0}
              onClick={() =>
                updateState((prev) => ({
                  ...prev,
                  step: Math.max(0, prev.step - 1),
                }))
              }
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#383043] bg-[#241E2C] px-3 py-1 text-xs font-semibold text-[#FEF8E6] transition hover:border-[#B69ED8] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>

            {guideState.step < 4 ? (
              <button
                type="button"
                data-testid="tour-next-btn"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    step: Math.min(4, prev.step + 1),
                  }))
                }
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#FEF8E6] px-3.5 py-1 text-xs font-semibold text-[#100E13] transition hover:bg-white"
              >
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="tour-done-btn"
                onClick={() => closeTour("completed")}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#FEF8E6] px-4 py-1 text-xs font-semibold text-[#100E13] transition hover:bg-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Done</span>
              </button>
            )}
          </div>
        </aside>
      )}

      {/* 3. Replayable In-Editor Guide Drawer / Panel */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Editor guide"
          data-testid="editor-guide-panel"
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onGuideOpenChange(false);
              restoreFocusToTrigger();
            }
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#383043] bg-[#1B1722] text-[#FEF8E6] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#383043] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#B69ED8]" />
                <h2 className="text-sm font-bold text-[#FEF8E6]">
                  Editor guide
                </h2>
              </div>
              <button
                type="button"
                data-testid="guide-panel-close-btn"
                aria-label="Close editor guide"
                onClick={() => {
                  onGuideOpenChange(false);
                  restoreFocusToTrigger();
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#383043] bg-[#241E2C] text-[#9F94A6] transition hover:border-[#B69ED8] hover:text-[#FEF8E6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {/* Quick tour launcher */}
              <div className="rounded-xl border border-[#383043] bg-[#241E2C] p-3.5">
                <p className="text-xs font-bold text-[#FEF8E6]">
                  5-step interactive walkthrough
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#9F94A6]">
                  Step through previewing, editing captions, picking a style,
                  checking timing, and downloading your result.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {isResumable && (
                    <button
                      type="button"
                      data-testid="guide-resume-tour-btn"
                      onClick={() => startOrReplayTour(guideState.step)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#FEF8E6] px-3.5 py-1.5 text-xs font-semibold text-[#100E13] transition hover:bg-white"
                    >
                      <span>Resume tour (Step {guideState.step + 1} of 5)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="guide-replay-tour-btn"
                    onClick={() => startOrReplayTour(0)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      isResumable
                        ? "border border-[#383043] bg-[#1B1722] text-[#FEF8E6] hover:border-[#B69ED8]"
                        : "bg-[#FEF8E6] text-[#100E13] hover:bg-white"
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {guideState.status === "completed" ||
                      guideState.status === "dismissed"
                        ? "Replay quick tour"
                        : "Start quick tour"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Topic List */}
              <div className="space-y-2">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9F94A6]">
                  Editor topics
                </p>
                {topics.map((topic) => {
                  const Icon = topic.icon;
                  return (
                    <div
                      key={topic.id}
                      className="rounded-xl border border-[#383043] bg-[#15121B] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[#B69ED8]" />
                          <h3 className="text-xs font-semibold text-[#FEF8E6]">
                            {topic.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={topic.onAction}
                          className="shrink-0 rounded-lg border border-[#383043] bg-[#241E2C] px-2 py-1 text-[11px] font-medium text-[#FEF8E6] transition hover:border-[#B69ED8] hover:bg-[#2E253A]"
                        >
                          {topic.actionLabel}
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9F94A6]">
                        <span className="font-semibold text-[#FEF8E6]/90">
                          When to use:{" "}
                        </span>
                        {topic.when}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#9F94A6]">
                        {topic.steps}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
