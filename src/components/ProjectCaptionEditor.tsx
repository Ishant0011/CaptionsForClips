"use client";

import "./studio-workspace.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  AudioLines,
  BookOpen,
  Captions,
  CaptionsOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Columns2,
  Command,
  Download,
  Frame,
  ImageDown,
  Keyboard,
  Loader2,
  LocateFixed,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  Play,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  BUILTIN_STYLE_TEMPLATES,
  editSingleWordInCue,
  findActiveEditorCue,
  findActiveEditorWord,
  formatMsClock,
  hydrateEditorCues,
  mergeAdjacentCues,
  normalizeCaptionStyle,
  reconcileCueWords,
  splitCueAtTimeMs,
  validateCaptionRevisionInput,
  type CaptionStyleConfig,
  type EditorCue,
  type SavedCaptionPresetRow,
} from "@/lib/caption-editor";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import { EditorGuideTour } from "@/components/EditorGuideTour";
import { EditorTimeline } from "@/components/EditorTimeline";
import { GeminiCaptionAssistantModal } from "@/components/GeminiCaptionAssistantModal";
import { ProjectExportModal } from "@/components/ProjectExportModal";
import {
  PREVIEW_GUIDE_OPTIONS,
  StudioCompareDivider,
  StudioPlatformGuideOverlay,
  StudioSnapGuides,
  snapCaptionVerticalPosition,
  type PreviewGuidePlatform,
} from "@/components/StudioPreviewGuides";
import {
  StudioBrandDictionary,
  StudioHookMomentsPanel,
} from "@/components/StudioBrandDictionary";
import {
  StudioCommandPalette,
  type CommandPaletteAction,
} from "@/components/StudioCommandPalette";
import {
  StudioBilingualCueInput,
  StudioGuestAiExamples,
  StudioPacingHeatmap,
  StudioPowerWordsBar,
  type GuestAiDemo,
} from "@/components/StudioCreatorTools";
import { StudioStylePanel } from "@/components/StudioStylePanel";
import { decodeShareablePresetParam } from "@/lib/shareable-preset";
import type { PowerWordEffect } from "@/lib/caption-editor";
import { StudioTabs, type StudioMobileTab } from "@/components/StudioTabs";
import {
  CAPTION_PACING_MODES,
  previewPacingRegroup,
  type CaptionPacingMode,
} from "@/lib/caption-pacing";
import type { GeminiCueUpdate } from "@/lib/gemini";
import {
  formatResolutionTierLabel,
  generateSrtFromCues,
  type ExportJobRow,
  type ExportResolutionTier,
} from "@/lib/exports";
import { consumeStudioHandoff } from "@/lib/home-studio-handoff";
import { recordLastOpenedProject } from "@/lib/projects-prefs";

type SaveStatus = "saved" | "saving" | "error" | "conflict";
type WorkspaceViewMode = "editor" | "timeline";

interface ConflictRevisionPayload {
  id: string;
  revision_number: number;
  style?: Partial<CaptionStyleConfig> | null;
  cues?: unknown;
}

interface EditorHistorySnapshot {
  cues: EditorCue[];
  style: CaptionStyleConfig;
}

interface ProjectCaptionEditorProps {
  mode?: "project" | "sample";
  userId?: string;
  userEmail?: string;
  projectId?: string;
  projectTitle: string;
  mediaKind: "video" | "audio";
  previewUrl: string;
  posterUrl?: string;
  previewWidth?: number | null;
  previewHeight?: number | null;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  sourceRotationDeg?: number | null;
  durationMs: number;
  initialRevisionId?: string | null;
  initialRevisionNumber?: number;
  initialCues: EditorCue[];
  initialStyle: CaptionStyleConfig;
  initialPresets?: SavedCaptionPresetRow[];
}

const MAX_HISTORY_DEPTH = 50;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Finds either the active cue containing `timeMs` or, when inside a silent gap,
 * the closest upcoming (or final) cue so explicit seeks & Resume Following land sensibly.
 */
function findNearestCueAtTime(
  cues: EditorCue[],
  timeMs: number
): EditorCue | null {
  if (cues.length === 0) return null;
  const exact = findActiveEditorCue(cues, timeMs);
  if (exact) return exact;
  const upcoming = cues.find((c) => c.start_ms >= timeMs);
  return upcoming ?? cues[cues.length - 1] ?? null;
}

export function ProjectCaptionEditor({
  mode,
  userId = "",
  userEmail = "",
  projectId = "",
  projectTitle,
  mediaKind,
  previewUrl,
  posterUrl,
  previewWidth = null,
  previewHeight = null,
  sourceWidth = null,
  sourceHeight = null,
  sourceRotationDeg = 0,
  durationMs,
  initialRevisionId = null,
  initialRevisionNumber = 0,
  initialCues,
  initialStyle,
  initialPresets = [],
}: ProjectCaptionEditorProps) {
  const isSampleMode = mode === "sample" || !projectId;
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const playButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const shortcutsRef = useRef<HTMLDivElement | null>(null);
  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const cueCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const playUntilMsRef = useRef<number | null>(null);
  const openTimelineBtnRef = useRef<HTMLButtonElement | null>(null);
  const backToEditorBtnRef = useRef<HTMLButtonElement | null>(null);

  // Follow-playback tracking refs (prevents programmatic scroll from suspending follow)
  const programmaticScrollUntilRef = useRef<number>(0);
  const prevActiveCueIdRef = useRef<string | null>(null);

  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("editor");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isMediaReady, setIsMediaReady] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(
    initialCues[0] ? initialCues[0].start_ms : 0
  );
  const [clipDurationMs, setClipDurationMs] = useState(
    durationMs > 0 ? durationMs : 15000
  );
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(
    previewWidth && previewHeight
      ? { w: previewWidth, h: previewHeight }
      : null
  );
  const [hasInitializedSeek, setHasInitializedSeek] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Transcript Follow-Playback state (enabled by default; suspends on manual scroll, search, or edit)
  const [followEnabled, setFollowEnabled] = useState(true);
  const [followSuspended, setFollowSuspended] = useState(false);

  // Phone single-panel switcher (Captions | Style)
  const [mobileTab, setMobileTab] = useState<StudioMobileTab>("captions");
  const [previewGuide, setPreviewGuide] = useState<PreviewGuidePlatform>("off");
  const showSafeArea = previewGuide !== "off";
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplitPct, setCompareSplitPct] = useState(50);
  const captionFrameRef = useRef<HTMLDivElement | null>(null);
  const [dragPlacement, setDragPlacement] = useState<{
    startPos: number;
    currentPos: number;
    snappedLabel: "Top" | "Middle" | "Bottom" | null;
  } | null>(null);
  const [showCaptionsOverlay, setShowCaptionsOverlay] = useState(true);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [appearanceCollapsed, setAppearanceCollapsed] = useState(false);
  const [advancedToolsOpen, setAdvancedToolsOpen] = useState(true);
  const [findCaptionsOpen, setFindCaptionsOpen] = useState(true);
  const [pacingOpen, setPacingOpen] = useState(false);
  const [pacingMode, setPacingMode] = useState<CaptionPacingMode>("three-word");
  const [heatmapOpen, setHeatmapOpen] = useState(false);
  const [hookMomentsOpen, setHookMomentsOpen] = useState(false);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [presetLinkNotice, setPresetLinkNotice] = useState<string | null>(null);
  const [coverPngError, setCoverPngError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [desktopTask, setDesktopTask] = useState<"captions" | "style" | "timing">("style");
  const [desktopTimelineDockOpen, setDesktopTimelineDockOpen] = useState(true);

  const selectDesktopTask = useCallback((next: "captions" | "style" | "timing") => {
    setDesktopTask(next);
    setAppearanceCollapsed(false);
    if (next === "timing") {
      setAdvancedToolsOpen(true);
      setDesktopTimelineDockOpen(true);
    }
  }, []);

  const toggleAdvancedTools = useCallback(() => {
    setAdvancedToolsOpen((prev) => {
      const next = !prev;
      setDesktopTimelineDockOpen(next);
      if (!next && desktopTask === "timing") {
        setDesktopTask("captions");
      } else if (next && desktopTask === "captions") {
        setDesktopTask("style");
      }
      return next;
    });
  }, [desktopTask]);

  const handleDownloadSampleSrt = useCallback((targetCues: EditorCue[]) => {
    const srtContent = generateSrtFromCues(targetCues);
    const blob = new Blob([srtContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "clipcaptions-sample.srt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceQuery, setReplaceQuery] = useState("");
  const [replaceScope, setReplaceScope] = useState<"all" | "selected">("all");

  // Explicit per-cue disclosures in Transcript (Edit words & exact Timing)
  const [expandedWordCueIds, setExpandedWordCueIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedTimingCueIds, setExpandedTimingCueIds] = useState<
    Record<string, boolean>
  >({});

  const [cues, setCues] = useState<EditorCue[]>(initialCues);
  const [style, setStyle] = useState<CaptionStyleConfig>(initialStyle);
  const [personalPresets, setPersonalPresets] =
    useState<SavedCaptionPresetRow[]>(initialPresets);
  const [selectedCueId, setSelectedCueId] = useState<string | null>(
    initialCues[0]?.id ?? null
  );
  const [revisionNumber, setRevisionNumber] = useState(initialRevisionNumber);
  const [savedRevisionId, setSavedRevisionId] = useState<string | null>(
    initialRevisionId
  );
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalInitialTier, setExportModalInitialTier] =
    useState<ExportResolutionTier | null>(null);
  const [exportModalInitialView, setExportModalInitialView] = useState<
    "new" | "history"
  >("new");
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [exportJobs, setExportJobs] = useState<ExportJobRow[]>([]);
  const [loadingExports, setLoadingExports] = useState(false);

  const fetchProjectExports = useCallback(async () => {
    if (isSampleMode || !projectId) return;
    try {
      const res = await fetch(`/api/projects/${projectId}/exports`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.exports)) {
        setExportJobs(data.exports as ExportJobRow[]);
      }
    } catch {
      // retry next cycle
    }
  }, [isSampleMode, projectId]);

  useEffect(() => {
    if (isSampleMode || !projectId) return;
    setLoadingExports(true);
    void fetchProjectExports().finally(() => setLoadingExports(false));
  }, [isSampleMode, projectId, fetchProjectExports]);

  const hasActiveExportJob = useMemo(
    () =>
      exportJobs.some((j) => j.status === "queued" || j.status === "rendering"),
    [exportJobs]
  );

  // Poll continuously while any export job is queued or rendering, even when the dialog is closed
  useEffect(() => {
    if (isSampleMode || !projectId || !hasActiveExportJob) return;
    const timer = setInterval(() => {
      void fetchProjectExports();
    }, 2000);
    return () => clearInterval(timer);
  }, [isSampleMode, projectId, hasActiveExportJob, fetchProjectExports]);

  const latestBannerExportJob = useMemo(() => {
    if (exportJobs.length === 0) return null;
    const active = exportJobs.find(
      (j) => j.status === "rendering" || j.status === "queued"
    );
    if (active) return active;
    const currentRevJob = savedRevisionId
      ? exportJobs.find(
          (j) => j.revision_id === savedRevisionId && j.format === "mp4"
        )
      : null;
    return currentRevJob ?? exportJobs[0] ?? null;
  }, [exportJobs, savedRevisionId]);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Inline individual timed word edit state
  const [editingWord, setEditingWord] = useState<{
    cueId: string;
    wordId: string;
    draft: string;
  } | null>(null);

  // Transcript Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Undo / Redo history stacks
  const undoStackRef = useRef<EditorHistorySnapshot[]>([]);
  const redoStackRef = useRef<EditorHistorySnapshot[]>([]);
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  // Concurrency & autosave refs
  const baseRevisionIdRef = useRef<string | null>(initialRevisionId);
  const localVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const inFlightRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestCuesRef = useRef<EditorCue[]>(initialCues);
  const latestStyleRef = useRef<CaptionStyleConfig>(initialStyle);
  const saveStatusRef = useRef<SaveStatus>("saved");

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictRevision, setConflictRevision] =
    useState<ConflictRevisionPayload | null>(null);

  const setSaveStatusSynced = useCallback((next: SaveStatus) => {
    saveStatusRef.current = next;
    setSaveStatus(next);
  }, []);

  useEffect(() => {
    latestCuesRef.current = cues;
  }, [cues]);

  useEffect(() => {
    latestStyleRef.current = style;
  }, [style]);

  // Record last-opened project ONLY after the editor successfully mounts an authorized project
  useEffect(() => {
    if (isSampleMode || !userId || !projectId) return;
    recordLastOpenedProject(userId, projectId);
  }, [isSampleMode, userId, projectId]);

  // Apply one-shot validated sessionStorage handoff from homepage style/edit demos in Sample Studio
  useEffect(() => {
    if (!isSampleMode) return;
    const handoff = consumeStudioHandoff();
    if (!handoff) return;

    if (handoff.style) {
      setStyle(handoff.style);
    }
    if (handoff.cueEdit) {
      const { cueId, wordId, text } = handoff.cueEdit;
      setCues((prev) => editSingleWordInCue(prev, cueId, wordId, text));
      setSelectedCueId(cueId);
    }
    if (handoff.presetName && handoff.cueEdit) {
      setActionNotice(
        `Loaded ${handoff.presetName} and your word edit from the homepage.`
      );
    } else if (handoff.presetName) {
      setActionNotice(`Loaded ${handoff.presetName} from the homepage.`);
    } else if (handoff.cueEdit) {
      setActionNotice("Loaded your word edit from the homepage.");
    }
  }, [isSampleMode]);

  useEffect(() => {
    const el = mediaRef.current;
    if (el && el.readyState >= 1) {
      setIsMediaReady(true);
    }
  }, [previewUrl]);

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }, []);

  const recordUndoSnapshot = useCallback(
    (snapshot: EditorHistorySnapshot, coalesceKey?: string) => {
      const now = Date.now();
      if (
        coalesceKey &&
        lastCoalesceRef.current &&
        lastCoalesceRef.current.key === coalesceKey &&
        now - lastCoalesceRef.current.at < 700
      ) {
        lastCoalesceRef.current.at = now;
        return;
      }

      undoStackRef.current = [
        ...undoStackRef.current.slice(-(MAX_HISTORY_DEPTH - 1)),
        snapshot,
      ];
      redoStackRef.current = [];
      lastCoalesceRef.current = coalesceKey
        ? { key: coalesceKey, at: now }
        : null;
      syncHistoryCounts();
    },
    [syncHistoryCounts]
  );

  const isLandscapeVideo = useMemo(() => {
    if (mediaKind !== "video" || !videoDims) return false;
    return videoDims.w > videoDims.h;
  }, [mediaKind, videoDims]);

  const mediaAspectBadge = useMemo(() => {
    if (mediaKind === "audio") return "Audio";
    if (!videoDims) return "Video";
    if (videoDims.w > videoDims.h) return "16:9";
    if (videoDims.w === videoDims.h) return "1:1";
    return "9:16";
  }, [mediaKind, videoDims]);

  const activeCue = useMemo(
    () => findActiveEditorCue(cues, currentTimeMs),
    [cues, currentTimeMs]
  );
  const activeCueIndex = useMemo(
    () => (activeCue ? cues.findIndex((c) => c.id === activeCue.id) : -1),
    [activeCue, cues]
  );
  const activeWord = useMemo(
    () => findActiveEditorWord(activeCue, currentTimeMs),
    [activeCue, currentTimeMs]
  );
  const selectedCueIndex = useMemo(
    () =>
      selectedCueId ? cues.findIndex((c) => c.id === selectedCueId) : -1,
    [cues, selectedCueId]
  );
  const selectedCue =
    selectedCueIndex >= 0 ? cues[selectedCueIndex] : activeCue ?? cues[0] ?? null;
  const effectiveSelectedIndex = useMemo(
    () => (selectedCue ? cues.findIndex((c) => c.id === selectedCue.id) : -1),
    [cues, selectedCue]
  );

  const activePresetShortLabel = useMemo(() => {
    const matched = BUILTIN_STYLE_TEMPLATES.find(
      (tpl) =>
        tpl.style.preset === style.preset &&
        tpl.style.fontFamily === style.fontFamily &&
        tpl.style.emphasisMode === style.emphasisMode &&
        tpl.style.alignment === style.alignment
    );
    if (matched) return matched.name;
    if (style.preset === "word-highlight") return "Highlight";
    if (style.preset === "boxed") return "Boxed";
    return "Clean";
  }, [style]);

  // Split / Merge eligibility checks
  const splitTargetCue = activeCue ?? selectedCue;
  const canSplitAtPlayhead = Boolean(
    splitTargetCue &&
      currentTimeMs >= splitTargetCue.start_ms + 200 &&
      currentTimeMs <= splitTargetCue.end_ms - 200
  );
  const mergeTargetIndex =
    selectedCueIndex >= 0 ? selectedCueIndex : activeCueIndex;
  const canMergeSelected =
    mergeTargetIndex >= 0 && mergeTargetIndex < cues.length - 1;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchingCueIds = useMemo(() => {
    if (!trimmedQuery) return [];
    return cues
      .filter((cue) => cue.text.toLowerCase().includes(trimmedQuery))
      .map((cue) => cue.id);
  }, [cues, trimmedQuery]);

  const boundedMatchIdx =
    matchingCueIds.length > 0
      ? Math.min(activeMatchIdx, matchingCueIds.length - 1)
      : 0;
  const currentMatchedCueId =
    matchingCueIds.length > 0 ? matchingCueIds[boundedMatchIdx] : null;

  const clientValidation = useMemo(
    () =>
      validateCaptionRevisionInput({
        cues,
        style,
        durationMs: clipDurationMs,
      }),
    [cues, style, clipDurationMs]
  );

  /**
   * Scrolls ONLY `transcriptScrollRef` (never `window`), ONLY when `cueId` is
   * outside the visible area of `transcriptScrollRef` (unless `forceCenter` is true),
   * and respects `prefers-reduced-motion`. Never moves focus or changes `selectedCueId`.
   */
  const scrollTranscriptPaneToCue = useCallback(
    (cueId: string, forceReveal = false) => {
      const container = transcriptScrollRef.current;
      const card = cueCardRefs.current[cueId];
      if (!container || !card) return;
      if (container.scrollHeight <= container.clientHeight + 2) return;

      const containerRect = container.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const marginPx = 10;
      const isVisible =
        cardRect.top >= containerRect.top + marginPx &&
        cardRect.bottom <= containerRect.bottom - marginPx;

      if (isVisible && !forceReveal) {
        return;
      }

      const deltaTop = cardRect.top - containerRect.top;
      const targetScrollTop = Math.max(
        0,
        Math.min(
          container.scrollHeight - container.clientHeight,
          container.scrollTop + deltaTop - Math.round(container.clientHeight * 0.22)
        )
      );

      if (Math.abs(targetScrollTop - container.scrollTop) < 2) return;

      const reduced = prefersReducedMotion();
      programmaticScrollUntilRef.current = Date.now() + (reduced ? 140 : 620);
      container.scrollTo({
        top: targetScrollTop,
        behavior: reduced ? "auto" : "smooth",
      });
    },
    []
  );

  // Follow-playback effect on activeCue transitions (ignores silent gaps where activeCue is null)
  useEffect(() => {
    const activeId = activeCue?.id ?? null;
    if (activeId === prevActiveCueIdRef.current) {
      return;
    }
    prevActiveCueIdRef.current = activeId;

    if (!activeId) {
      // Silent gap between cues — keep transcript steady
      return;
    }
    if (viewMode !== "editor") return;
    if (!followEnabled || followSuspended) return;

    scrollTranscriptPaneToCue(activeId);
  }, [
    activeCue?.id,
    followEnabled,
    followSuspended,
    scrollTranscriptPaneToCue,
    viewMode,
  ]);

  const suspendFollowPlayback = useCallback(() => {
    if (followEnabled) {
      setFollowSuspended(true);
    }
  }, [followEnabled]);

  const handleResumeFollowing = useCallback(() => {
    setFollowEnabled(true);
    setFollowSuspended(false);
    const target = findNearestCueAtTime(latestCuesRef.current, currentTimeMs);
    if (target) {
      prevActiveCueIdRef.current = activeCue?.id ?? null;
      scrollTranscriptPaneToCue(target.id);
    }
  }, [activeCue?.id, currentTimeMs, scrollTranscriptPaneToCue]);

  const handleToggleFollowPlayback = useCallback(() => {
    if (!followEnabled) {
      setFollowEnabled(true);
      setFollowSuspended(false);
      const target = findNearestCueAtTime(latestCuesRef.current, currentTimeMs);
      if (target) {
        scrollTranscriptPaneToCue(target.id);
      }
    } else if (followSuspended) {
      // Clicking Follow when suspended resumes immediately
      handleResumeFollowing();
    } else {
      setFollowEnabled(false);
      setFollowSuspended(false);
    }
  }, [
    currentTimeMs,
    followEnabled,
    followSuspended,
    handleResumeFollowing,
    scrollTranscriptPaneToCue,
  ]);

  const handleTranscriptScroll = useCallback(() => {
    if (Date.now() <= programmaticScrollUntilRef.current) {
      return;
    }
    if (followEnabled && !followSuspended) {
      setFollowSuspended(true);
    }
  }, [followEnabled, followSuspended]);

  const openTimelineView = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setDesktopTask("timing");
      setAppearanceCollapsed(false);
      setDesktopTimelineDockOpen(true);
      return;
    }
    setViewMode("timeline");
    requestAnimationFrame(() => {
      backToEditorBtnRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const returnToEditorView = useCallback(() => {
    setViewMode("editor");
    requestAnimationFrame(() => {
      openTimelineBtnRef.current?.focus({ preventScroll: true });
    });
  }, []);

  // Close shortcuts popover on outside click / Escape
  useEffect(() => {
    if (!shortcutsOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        shortcutsRef.current &&
        !shortcutsRef.current.contains(event.target as Node)
      ) {
        setShortcutsOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShortcutsOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [shortcutsOpen]);

  // 60fps media clock sync + play-selected-cue auto-pause boundary
  useEffect(() => {
    if (!isPlaying) return;
    let frameId = 0;
    const tick = () => {
      const el = mediaRef.current;
      if (el) {
        const ms = Math.round(el.currentTime * 1000);
        setCurrentTimeMs(ms);
        if (playUntilMsRef.current !== null && ms >= playUntilMsRef.current) {
          el.pause();
          el.currentTime = playUntilMsRef.current / 1000;
          setCurrentTimeMs(playUntilMsRef.current);
          playUntilMsRef.current = null;
          return;
        }
      }
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isPlaying]);

  const seekToMs = useCallback(
    (nextMs: number, skipFollowScroll = false) => {
      playUntilMsRef.current = null;
      const clamped = Math.max(0, Math.min(clipDurationMs, Math.round(nextMs)));
      const el = mediaRef.current;
      if (el) {
        el.currentTime = clamped / 1000;
      }
      setCurrentTimeMs(clamped);

      if (
        !skipFollowScroll &&
        viewMode === "editor" &&
        followEnabled &&
        !followSuspended
      ) {
        const target = findNearestCueAtTime(latestCuesRef.current, clamped);
        if (target) {
          prevActiveCueIdRef.current =
            findActiveEditorCue(latestCuesRef.current, clamped)?.id ?? null;
          scrollTranscriptPaneToCue(target.id);
        }
      }
    },
    [
      clipDurationMs,
      followEnabled,
      followSuspended,
      scrollTranscriptPaneToCue,
      viewMode,
    ]
  );

  const togglePlay = useCallback(async () => {
    playUntilMsRef.current = null;
    const el = mediaRef.current;
    if (!el) return;
    setMediaError(null);
    if (el.paused || el.ended) {
      if (el.ended || el.currentTime * 1000 >= clipDurationMs - 50) {
        el.currentTime = 0;
        setCurrentTimeMs(0);
        if (
          viewMode === "editor" &&
          followEnabled &&
          !followSuspended &&
          latestCuesRef.current[0]
        ) {
          prevActiveCueIdRef.current = null;
          scrollTranscriptPaneToCue(latestCuesRef.current[0].id);
        }
      }
      try {
        await el.play();
      } catch {
        el.muted = true;
        setIsMuted(true);
        try {
          await el.play();
        } catch {
          setMediaError("Preview media could not start playback.");
        }
      }
    } else {
      el.pause();
    }
  }, [
    clipDurationMs,
    followEnabled,
    followSuspended,
    scrollTranscriptPaneToCue,
    viewMode,
  ]);

  const retryMediaPlayback = useCallback(() => {
    const el = mediaRef.current;
    setMediaError(null);
    setIsMediaReady(false);
    if (!el) return;
    el.load();
    void togglePlay();
  }, [togglePlay]);

  const playSelectedCue = useCallback(async () => {
    const cue = selectedCue;
    const el = mediaRef.current;
    if (!cue || !el) return;
    setSelectedCueId(cue.id);
    playUntilMsRef.current = cue.end_ms;
    el.currentTime = cue.start_ms / 1000;
    setCurrentTimeMs(cue.start_ms);
    try {
      await el.play();
    } catch {
      el.muted = true;
      setIsMuted(true);
      await el.play().catch(() => {});
    }
  }, [selectedCue]);

  const toggleMute = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    setIsMediaReady(true);
    setMediaError(null);
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setClipDurationMs(Math.round(el.duration * 1000));
    }
    if (
      el instanceof HTMLVideoElement &&
      el.videoWidth > 0 &&
      el.videoHeight > 0
    ) {
      setVideoDims({ w: el.videoWidth, h: el.videoHeight });
    }
    if (!hasInitializedSeek && initialCues[0]) {
      el.currentTime = initialCues[0].start_ms / 1000;
      setCurrentTimeMs(initialCues[0].start_ms);
      setHasInitializedSeek(true);
    }
  }, [hasInitializedSeek, initialCues]);

  const handleTimeUpdate = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (
      !hasInitializedSeek &&
      el.paused &&
      el.currentTime === 0 &&
      initialCues[0]
    ) {
      return;
    }
    setCurrentTimeMs(Math.round(el.currentTime * 1000));
  }, [hasInitializedSeek, initialCues]);

  // Core save runner preserving newer local edits across in-flight saves, conflicts, and failures
  const performSave = useCallback(async () => {
    if (isSampleMode || !projectId || inFlightRef.current) return;

    const snapshotVersion = localVersionRef.current;
    const snapshotCues = latestCuesRef.current;
    const snapshotStyle = latestStyleRef.current;

    const check = validateCaptionRevisionInput({
      cues: snapshotCues,
      style: snapshotStyle,
      durationMs: clipDurationMs,
    });

    if (!check.ok) {
      setSaveStatusSynced("error");
      setSaveError(check.error);
      return;
    }

    inFlightRef.current = true;
    setSaveStatusSynced("saving");
    setSaveError(null);
    let didSucceed = false;

    try {
      const res = await fetch(`/api/projects/${projectId}/revisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseRevisionId: baseRevisionIdRef.current,
          cues: check.normalizedCues,
          style: check.normalizedStyle,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409) {
        setConflictRevision(
          (data.currentRevision as ConflictRevisionPayload | null) ?? null
        );
        setSaveStatusSynced("conflict");
        setSaveError(
          data.error || "This project was updated in another tab."
        );
        return;
      }

      if (!res.ok) {
        setSaveStatusSynced("error");
        setSaveError(data.error || `Save failed (HTTP ${res.status}).`);
        return;
      }

      const savedRev = data.revision as {
        id: string;
        revision_number: number;
      };
      baseRevisionIdRef.current = savedRev.id;
      savedVersionRef.current = snapshotVersion;
      didSucceed = true;
      setSavedRevisionId(savedRev.id);
      setRevisionNumber(savedRev.revision_number);
      setConflictRevision(null);

      if (localVersionRef.current > snapshotVersion) {
        setSaveStatusSynced("saving");
      } else {
        setSaveStatusSynced("saved");
      }
    } catch {
      setSaveStatusSynced("error");
      setSaveError(
        "Network error while saving. Your local edits are preserved."
      );
    } finally {
      inFlightRef.current = false;
      if (
        didSucceed &&
        localVersionRef.current > savedVersionRef.current &&
        saveStatusRef.current !== "conflict"
      ) {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => {
          void performSave();
        }, 350);
      }
    }
  }, [clipDurationMs, isSampleMode, projectId, setSaveStatusSynced]);

  const scheduleAutosave = useCallback(() => {
    localVersionRef.current += 1;
    if (isSampleMode || !projectId) {
      return;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (saveStatusRef.current === "conflict") {
      return;
    }
    setSaveStatusSynced("saving");
    setSaveError(null);
    debounceTimerRef.current = setTimeout(() => {
      void performSave();
    }, 650);
  }, [isSampleMode, performSave, projectId, setSaveStatusSynced]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setActionNotice(msg);
    setTimeout(() => {
      setActionNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;

    const previous = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    redoStackRef.current = [
      ...redoStackRef.current.slice(-(MAX_HISTORY_DEPTH - 1)),
      { cues: latestCuesRef.current, style: latestStyleRef.current },
    ];
    lastCoalesceRef.current = null;

    latestCuesRef.current = previous.cues;
    latestStyleRef.current = previous.style;
    setCues(previous.cues);
    setStyle(previous.style);
    setEditingWord(null);
    syncHistoryCounts();
    scheduleAutosave();
  }, [scheduleAutosave, syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;

    const next = stack[stack.length - 1];
    redoStackRef.current = stack.slice(0, -1);
    undoStackRef.current = [
      ...undoStackRef.current.slice(-(MAX_HISTORY_DEPTH - 1)),
      { cues: latestCuesRef.current, style: latestStyleRef.current },
    ];
    lastCoalesceRef.current = null;

    latestCuesRef.current = next.cues;
    latestStyleRef.current = next.style;
    setCues(next.cues);
    setStyle(next.style);
    setEditingWord(null);
    syncHistoryCounts();
    scheduleAutosave();
  }, [scheduleAutosave, syncHistoryCounts]);

  const handleSplitAtPlayhead = useCallback(() => {
    const target = activeCue ?? selectedCue;
    if (!target) return;
    const res = splitCueAtTimeMs(
      latestCuesRef.current,
      target.id,
      currentTimeMs
    );
    if (!res.ok) {
      flashNotice(res.error);
      return;
    }
    recordUndoSnapshot({
      cues: latestCuesRef.current,
      style: latestStyleRef.current,
    });
    latestCuesRef.current = res.cues;
    setCues(res.cues);
    setSelectedCueId(res.secondCueId);
    setEditingWord(null);
    scheduleAutosave();
    flashNotice("Split cue at playhead");
  }, [
    activeCue,
    currentTimeMs,
    flashNotice,
    recordUndoSnapshot,
    scheduleAutosave,
    selectedCue,
  ]);

  const handleMergeSelectedWithNext = useCallback(() => {
    const idx = selectedCueIndex >= 0 ? selectedCueIndex : activeCueIndex;
    const res = mergeAdjacentCues(latestCuesRef.current, idx);
    if (!res.ok) {
      flashNotice(res.error);
      return;
    }
    recordUndoSnapshot({
      cues: latestCuesRef.current,
      style: latestStyleRef.current,
    });
    latestCuesRef.current = res.cues;
    setCues(res.cues);
    setSelectedCueId(res.mergedCueId);
    setEditingWord(null);
    scheduleAutosave();
    flashNotice("Merged adjacent cues");
  }, [
    activeCueIndex,
    flashNotice,
    recordUndoSnapshot,
    scheduleAutosave,
    selectedCueIndex,
  ]);

  const commitInlineWordEdit = useCallback(() => {
    if (!editingWord) return;
    suspendFollowPlayback();
    const { cueId, wordId, draft } = editingWord;
    const nextCues = editSingleWordInCue(
      latestCuesRef.current,
      cueId,
      wordId,
      draft
    );
    if (nextCues !== latestCuesRef.current) {
      recordUndoSnapshot({
        cues: latestCuesRef.current,
        style: latestStyleRef.current,
      });
      latestCuesRef.current = nextCues;
      setCues(nextCues);
      scheduleAutosave();
    }
    setEditingWord(null);
  }, [editingWord, recordUndoSnapshot, scheduleAutosave, suspendFollowPlayback]);

  // Unicode-safe literal Find & Replace preview (supports All cues or Selected cue scope)
  const replacePreview = useMemo(() => {
    const needle = searchQuery;
    if (!needle) return { affectedCues: 0, totalMatches: 0, sampleAfter: "" };
    let affectedCues = 0;
    let totalMatches = 0;
    let sampleAfter = "";
    const lowerNeedle = needle.toLocaleLowerCase();
    const scopedCues =
      replaceScope === "selected" && selectedCue ? [selectedCue] : cues;
    for (const cue of scopedCues) {
      const lowerText = cue.text.toLocaleLowerCase();
      let idx = 0;
      let count = 0;
      while (lowerNeedle.length > 0) {
        const found = lowerText.indexOf(lowerNeedle, idx);
        if (found === -1) break;
        count++;
        idx = found + lowerNeedle.length;
      }
      if (count > 0) {
        affectedCues++;
        totalMatches += count;
        if (!sampleAfter) {
          let out = "";
          let pos = 0;
          while (true) {
            const found = lowerText.indexOf(lowerNeedle, pos);
            if (found === -1) {
              out += cue.text.slice(pos);
              break;
            }
            out += cue.text.slice(pos, found) + replaceQuery;
            pos = found + needle.length;
          }
          sampleAfter = out;
        }
      }
    }
    return { affectedCues, totalMatches, sampleAfter };
  }, [cues, replaceScope, selectedCue, searchQuery, replaceQuery]);

  const handleReplaceAll = useCallback(() => {
    const needle = searchQuery;
    if (!needle || replacePreview.affectedCues === 0) return;
    if (editingWord) {
      commitInlineWordEdit();
    }
    suspendFollowPlayback();
    const lowerNeedle = needle.toLocaleLowerCase();
    let changedCues = 0;
    const nextCues = latestCuesRef.current.map((cue) => {
      if (replaceScope === "selected" && selectedCue && cue.id !== selectedCue.id) {
        return cue;
      }
      const lowerText = cue.text.toLocaleLowerCase();
      if (!lowerText.includes(lowerNeedle)) return cue;
      let out = "";
      let pos = 0;
      while (true) {
        const found = lowerText.indexOf(lowerNeedle, pos);
        if (found === -1) {
          out += cue.text.slice(pos);
          break;
        }
        out += cue.text.slice(pos, found) + replaceQuery;
        pos = found + needle.length;
      }
      if (out === cue.text) return cue;
      changedCues++;
      const reconciled = reconcileCueWords(
        cue,
        out,
        cue.start_ms,
        cue.end_ms
      );
      return {
        ...cue,
        text: out,
        words: reconciled.words,
        timing_mode: reconciled.timing_mode,
      };
    });
    if (changedCues === 0) return;
    recordUndoSnapshot({
      cues: latestCuesRef.current,
      style: latestStyleRef.current,
    });
    latestCuesRef.current = nextCues;
    setCues(nextCues);
    scheduleAutosave();
    flashNotice(
      `Replaced ${replacePreview.totalMatches} match${replacePreview.totalMatches === 1 ? "" : "es"} across ${changedCues} cue${changedCues === 1 ? "" : "s"}`
    );
  }, [
    commitInlineWordEdit,
    editingWord,
    flashNotice,
    recordUndoSnapshot,
    replacePreview.affectedCues,
    replacePreview.totalMatches,
    replaceQuery,
    replaceScope,
    scheduleAutosave,
    searchQuery,
    selectedCue,
    suspendFollowPlayback,
  ]);

  const selectAdjacentCue = useCallback(
    (delta: -1 | 1) => {
      if (editingWord) {
        commitInlineWordEdit();
      }
      const list = latestCuesRef.current;
      if (list.length === 0) return;
      const curIdx = list.findIndex((c) => c.id === selectedCue?.id);
      const baseIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = Math.max(0, Math.min(list.length - 1, baseIdx + delta));
      const target = list[nextIdx];
      if (!target) return;
      setSelectedCueId(target.id);
      seekToMs(target.start_ms, true);
      scrollTranscriptPaneToCue(target.id);
    },
    [
      commitInlineWordEdit,
      editingWord,
      scrollTranscriptPaneToCue,
      seekToMs,
      selectedCue?.id,
    ]
  );

  // Keyboard shortcuts safely scoped around active typing and IME / Hindi composition
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      const target = event.target as HTMLElement | null;
      const isSearchField = target === searchInputRef.current;
      const isMod = event.ctrlKey || event.metaKey;

      if (isMod && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setViewMode("editor");
        setMobileTab("captions");
        suspendFollowPlayback();
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
        return;
      }

      if (isMod && !isSearchField) {
        const lower = event.key.toLowerCase();
        if (lower === "z" && !event.shiftKey) {
          if (undoStackRef.current.length > 0) {
            event.preventDefault();
            handleUndo();
          }
          return;
        }
        if ((lower === "z" && event.shiftKey) || lower === "y") {
          if (redoStackRef.current.length > 0) {
            event.preventDefault();
            handleRedo();
          }
          return;
        }
      }

      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "SELECT" ||
          target.tagName === "A" ||
          target.getAttribute("role") === "tab" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        void togglePlay();
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        seekToMs(currentTimeMs - (event.shiftKey ? 5000 : 1000));
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        seekToMs(currentTimeMs + (event.shiftKey ? 5000 : 1000));
      } else if (event.key.toLowerCase() === "s" && !isMod) {
        event.preventDefault();
        handleSplitAtPlayhead();
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (
        event.key === "Escape" &&
        viewMode === "timeline" &&
        !shortcutsOpen &&
        !exportModalOpen
      ) {
        event.preventDefault();
        returnToEditorView();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentTimeMs,
    exportModalOpen,
    handleRedo,
    handleSplitAtPlayhead,
    handleUndo,
    returnToEditorView,
    seekToMs,
    shortcutsOpen,
    suspendFollowPlayback,
    togglePlay,
    viewMode,
  ]);

  const navigateSearchMatch = useCallback(
    (direction: 1 | -1) => {
      if (matchingCueIds.length === 0) return;
      suspendFollowPlayback();
      const nextIdx =
        (boundedMatchIdx + direction + matchingCueIds.length) %
        matchingCueIds.length;
      const targetId = matchingCueIds[nextIdx];
      setActiveMatchIdx(nextIdx);
      setSelectedCueId(targetId);
      const found = cues.find((c) => c.id === targetId);
      if (found) {
        seekToMs(found.start_ms, true);
        scrollTranscriptPaneToCue(targetId);
      }
    },
    [
      boundedMatchIdx,
      cues,
      matchingCueIds,
      scrollTranscriptPaneToCue,
      seekToMs,
      suspendFollowPlayback,
    ]
  );

  const handleSelectTimelineCue = useCallback(
    (cueId: string, startMs: number) => {
      setSelectedCueId(cueId);
      seekToMs(startMs);
    },
    [seekToMs]
  );

  const handleTimelinePreviewCues = useCallback((nextCues: EditorCue[]) => {
    latestCuesRef.current = nextCues;
    setCues(nextCues);
  }, []);

  const handleTimelineCommitCues = useCallback(
    (beforeCues: EditorCue[], afterCues: EditorCue[]) => {
      recordUndoSnapshot({
        cues: beforeCues,
        style: latestStyleRef.current,
      });
      latestCuesRef.current = afterCues;
      setCues(afterCues);
      scheduleAutosave();
    },
    [recordUndoSnapshot, scheduleAutosave]
  );

  const updateCueText = (cueId: string, nextText: string) => {
    suspendFollowPlayback();
    recordUndoSnapshot(
      { cues: latestCuesRef.current, style: latestStyleRef.current },
      `text:${cueId}`
    );

    setCues((prev) => {
      const next = prev.map((cue) => {
        if (cue.id !== cueId) return cue;
        const reconciled = reconcileCueWords(
          cue,
          nextText,
          cue.start_ms,
          cue.end_ms
        );
        return {
          ...cue,
          text: nextText,
          words: reconciled.words,
          timing_mode: reconciled.timing_mode,
        };
      });
      latestCuesRef.current = next;
      return next;
    });
    scheduleAutosave();
  };

  const updateCueTiming = (
    cueId: string,
    field: "start_ms" | "end_ms",
    secondsInput: string
  ) => {
    const parsedSec = Number(secondsInput);
    if (!Number.isFinite(parsedSec)) return;
    const nextMs = Math.max(0, Math.round(parsedSec * 1000));

    suspendFollowPlayback();
    recordUndoSnapshot(
      { cues: latestCuesRef.current, style: latestStyleRef.current },
      `time:${cueId}:${field}`
    );

    setCues((prev) => {
      const next = prev.map((cue) => {
        if (cue.id !== cueId) return cue;
        const nextStart = field === "start_ms" ? nextMs : cue.start_ms;
        const nextEnd = field === "end_ms" ? nextMs : cue.end_ms;
        const reconciled =
          nextEnd > nextStart
            ? reconcileCueWords(cue, cue.text, nextStart, nextEnd)
            : { words: cue.words, timing_mode: cue.timing_mode };
        return {
          ...cue,
          start_ms: nextStart,
          end_ms: nextEnd,
          words: reconciled.words,
          timing_mode: reconciled.timing_mode,
        };
      });
      latestCuesRef.current = next;
      return next;
    });
    scheduleAutosave();
  };

  const effectivePreviewStyle = useMemo(
    () =>
      dragPlacement !== null
        ? { ...style, verticalPosition: dragPlacement.currentPos }
        : style,
    [style, dragPlacement]
  );

  // Cancel in-progress caption drag on Escape and restore starting placement
  useEffect(() => {
    if (!dragPlacement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDragPlacement(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dragPlacement]);

  const handleCaptionDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compareMode) return;
    e.stopPropagation();
    const frameRect = captionFrameRef.current?.getBoundingClientRect();
    if (!frameRect || frameRect.height <= 0) return;
    const startPos = style.verticalPosition ?? 14;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragPlacement({
      startPos,
      currentPos: startPos,
      snappedLabel:
        startPos === 74
          ? "Top"
          : startPos === 45
            ? "Middle"
            : startPos === 14
              ? "Bottom"
              : null,
    });
  };

  const handleCaptionDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragPlacement) return;
    e.stopPropagation();
    const frameRect = captionFrameRef.current?.getBoundingClientRect();
    if (!frameRect || frameRect.height <= 0) return;
    const rawBottomPct = ((frameRect.bottom - e.clientY) / frameRect.height) * 100;
    const snapped = snapCaptionVerticalPosition(rawBottomPct);
    setDragPlacement((prev) =>
      prev
        ? {
            ...prev,
            currentPos: snapped.value,
            snappedLabel: snapped.snappedLabel,
          }
        : null
    );
  };

  const handleCaptionDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragPlacement) return;
    e.stopPropagation();
    const { startPos, currentPos } = dragPlacement;
    setDragPlacement(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (currentPos !== startPos) {
      updateStyle({ verticalPosition: currentPos });
    }
  };

  const handleCaptionDragCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragPlacement) return;
    e.stopPropagation();
    setDragPlacement(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const pacingPreview = useMemo(
    () => (pacingOpen ? previewPacingRegroup(cues, pacingMode) : null),
    [pacingOpen, cues, pacingMode]
  );

  const handleApplyPacing = () => {
    if (!pacingPreview || !pacingPreview.changed) return;
    recordUndoSnapshot({
      cues: latestCuesRef.current,
      style: latestStyleRef.current,
    });
    setCues(pacingPreview.regroupedCues);
    latestCuesRef.current = pacingPreview.regroupedCues;
    if (pacingPreview.regroupedCues[0]) {
      setSelectedCueId(pacingPreview.regroupedCues[0].id);
    }
    setPacingOpen(false);
    scheduleAutosave();
  };

  // Phase 2B #5: Manual Power Words & Emoji handler
  const handleUpdateWordEffect = useCallback(
    (cueId: string, wordId: string, effect: PowerWordEffect | null) => {
      recordUndoSnapshot({
        cues: latestCuesRef.current,
        style: latestStyleRef.current,
      });
      setCues((prev) => {
        const next = prev.map((c) => {
          if (c.id !== cueId) return c;
          const nextEffects = { ...(c.wordEffects ?? {}) };
          if (effect === null) {
            delete nextEffects[wordId];
          } else {
            nextEffects[wordId] = effect;
          }
          return {
            ...c,
            wordEffects:
              Object.keys(nextEffects).length > 0 ? nextEffects : undefined,
          };
        });
        latestCuesRef.current = next;
        return next;
      });
      scheduleAutosave();
    },
    [recordUndoSnapshot, scheduleAutosave]
  );

  // Phase 2B #7: Bilingual translation line handler
  const handleChangeTranslation = useCallback(
    (cueId: string, nextTranslation: string) => {
      recordUndoSnapshot(
        { cues: latestCuesRef.current, style: latestStyleRef.current },
        `trans:${cueId}`
      );
      setCues((prev) => {
        const next = prev.map((c) =>
          c.id === cueId
            ? {
                ...c,
                translation: nextTranslation.slice(0, 240) || undefined,
              }
            : c
        );
        latestCuesRef.current = next;
        return next;
      });
      scheduleAutosave();
    },
    [recordUndoSnapshot, scheduleAutosave]
  );

  // Phase 3 #9: Guest Sample prepared AI examples (local only, undoable)
  const handleApplyGuestAiDemo = useCallback(
    (demo: GuestAiDemo) => {
      if (!isSampleMode) return;
      recordUndoSnapshot({
        cues: latestCuesRef.current,
        style: latestStyleRef.current,
      });
      const nextCues = demo.apply(latestCuesRef.current);
      setCues(nextCues);
      latestCuesRef.current = nextCues;
      if (demo.id === "hinglish") {
        setStyle((prev) => {
          const next = normalizeCaptionStyle({ ...prev, bilingualEnabled: true });
          latestStyleRef.current = next;
          return next;
        });
      }
    },
    [isSampleMode, recordUndoSnapshot]
  );

  // Phase 3 #10: Load validated ?preset=... shareable style link in Sample Studio
  useEffect(() => {
    if (!isSampleMode || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const rawPreset = params.get("preset");
    if (!rawPreset) return;
    const decoded = decodeShareablePresetParam(rawPreset);
    if (decoded.ok) {
      setStyle(decoded.style);
      latestStyleRef.current = decoded.style;
      setPresetLinkNotice("Loaded shared caption style preview.");
    } else {
      setStyle(decoded.fallback);
      latestStyleRef.current = decoded.fallback;
      setPresetLinkNotice(decoded.reason);
    }
  }, [isSampleMode]);

  // Phase 3 #11: Download cover image (PNG) from current frame + active caption style
  const handleDownloadCoverPng = useCallback(() => {
    setCoverPngError(null);
    const el = mediaRef.current;
    const isVideo = el instanceof HTMLVideoElement;
    if (mediaKind === "video" && (!isVideo || el.readyState < 2 || el.videoWidth <= 0)) {
      setCoverPngError(
        "Wait for the video frame to load before downloading a cover image."
      );
      return;
    }

    try {
      const w = isVideo ? el.videoWidth : 1080;
      const h = isVideo ? el.videoHeight : 1920;
      const maxSide = 1920;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(2, Math.round(w * scale));
      canvas.height = Math.max(2, Math.round(h * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      if (isVideo) {
        ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, "#1A202B");
        grad.addColorStop(1, "#100E13");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const cueText = (activeCue?.text || selectedCue?.text || "").trim();
      if (cueText) {
        const refW = canvas.width > canvas.height ? canvas.height * 0.85 : canvas.width;
        const px = Math.max(
          22,
          Math.round(
            (style.fontSize === "lg" ? 64 : style.fontSize === "sm" ? 42 : 52) *
              (refW / 1080)
          )
        );
        const displayText =
          style.casing === "uppercase"
            ? cueText.toUpperCase()
            : style.casing === "lowercase"
              ? cueText.toLowerCase()
              : cueText;
        const lines = displayText.split("\n").slice(0, 3);
        ctx.font = `800 ${px}px Poppins, sans-serif`;
        ctx.textAlign = style.alignment === "left" ? "left" : "center";
        ctx.textBaseline = "middle";
        const anchorX =
          style.alignment === "left" ? canvas.width * 0.08 : canvas.width / 2;
        const baseY =
          canvas.height * (1 - (style.verticalPosition ?? 14) / 100) -
          (lines.length - 1) * px * 0.65;

        lines.forEach((line, idx) => {
          const y = baseY + idx * px * 1.25;
          const metrics = ctx.measureText(line);
          if (style.backgroundEnabled !== false) {
            const padX = px * 0.35;
            const padY = px * 0.22;
            const bx =
              style.alignment === "left"
                ? anchorX - padX
                : anchorX - metrics.width / 2 - padX;
            ctx.fillStyle = style.backgroundColor || "rgba(13, 15, 18, 0.75)";
            ctx.fillRect(bx, y - px * 0.55 - padY / 2, metrics.width + padX * 2, px + padY);
          }
          ctx.fillStyle = style.textColor || "#F5F1E8";
          ctx.fillText(line, anchorX, y, canvas.width * 0.88);
        });
      }

      const dataUrl = canvas.toDataURL("image/png");
      const slug =
        projectTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 48) || "clipcaptions";
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${slug}-cover.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setCoverPngError(
        "Could not capture this frame into a PNG. Try pausing on a loaded frame."
      );
    }
  }, [mediaKind, activeCue, selectedCue, style, projectTitle]);

  // Phase 4 #16: Ctrl/Cmd+K shortcut for Command Palette (never intercepts typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable);
        if (isTyping) return;
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commandPaletteActions = useMemo<CommandPaletteAction[]>(() => {
    const items: CommandPaletteAction[] = [
      {
        id: "open-export",
        label: isSampleMode ? "Download Sample SRT" : "Open Export window",
        category: "Export",
        keywords: "mp4 srt mov download",
        onSelect: () => {
          if (isSampleMode) {
            handleDownloadSampleSrt(cues);
          } else {
            setExportModalInitialTier(null);
            setExportModalInitialView("new");
            setExportModalOpen(true);
          }
        },
      },
      {
        id: "download-cover",
        label: "Download cover image (.png)",
        category: "Preview",
        keywords: "thumbnail png screenshot",
        onSelect: () => handleDownloadCoverPng(),
      },
      {
        id: "toggle-compare",
        label: compareMode ? "Exit Compare captions" : "Compare captions",
        category: "Preview",
        keywords: "before after split",
        onSelect: () => setCompareMode((v) => !v),
      },
      {
        id: "toggle-pacing",
        label: "One-click caption pacing",
        category: "Captions",
        keywords: "1-word 3-word classic regroup",
        onSelect: () => setPacingOpen(true),
      },
      {
        id: "toggle-heatmap",
        label: heatmapOpen
          ? "Hide speaking-rate heatmap"
          : "Show speaking-rate heatmap",
        category: "Timing",
        keywords: "wps wpm speed",
        onSelect: () => setHeatmapOpen((v) => !v),
      },
      {
        id: "motion-karaoke",
        label: "Apply Karaoke Fill motion",
        category: "Style",
        keywords: "kinetic animation",
        onSelect: () => updateStyle({ kineticPreset: "karaoke-fill" }),
      },
      {
        id: "motion-slide",
        label: "Apply Slide-Up motion",
        category: "Style",
        keywords: "kinetic animation",
        onSelect: () => updateStyle({ kineticPreset: "slide-up" }),
      },
    ];
    if (!isSampleMode) {
      items.push({
        id: "open-ai",
        label: "Open Gemini AI Assist",
        category: "AI",
        keywords: "polish translate hook",
        onSelect: () => setAiModalOpen(true),
      });
    }
    for (let i = 0; i < Math.min(cues.length, 15); i++) {
      const c = cues[i];
      items.push({
        id: `cue-${c.id}`,
        label: `Jump to Cue #${i + 1}: ${c.text.slice(0, 42)}`,
        category: "Jump",
        keywords: c.text,
        onSelect: () => {
          setSelectedCueId(c.id);
          seekToMs(c.start_ms);
        },
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSampleMode, cues, compareMode, heatmapOpen, handleDownloadCoverPng]);

  const updateStyle = (patch: Partial<CaptionStyleConfig>) => {
    const coalesceKey =
      patch.verticalPosition !== undefined
        ? "style:vpos"
        : patch.backgroundOpacity !== undefined
          ? "style:bgop"
          : undefined;
    recordUndoSnapshot(
      { cues: latestCuesRef.current, style: latestStyleRef.current },
      coalesceKey
    );
    setStyle((prev) => {
      const next = normalizeCaptionStyle({ ...prev, ...patch });
      latestStyleRef.current = next;
      return next;
    });
    scheduleAutosave();
  };

  const applyAiCaptionUpdates = useCallback(
    (
      updates: GeminiCueUpdate[],
      options: {
        notice: string;
        switchToDevanagariFont?: boolean;
        baseCueTextById?: Record<string, string>;
      }
    ) => {
      const updateMap = new Map(updates.map((u) => [u.id, u.text]));
      const baseMap = options.baseCueTextById;
      recordUndoSnapshot({
        cues: latestCuesRef.current,
        style: latestStyleRef.current,
      });

      let skippedNewerCount = 0;
      setCues((prev) => {
        const next = prev.map((cue) => {
          const updatedText = updateMap.get(cue.id);
          if (!updatedText || updatedText.trim() === cue.text.trim()) {
            return cue;
          }
          // Preserve newer manual draft edits made while the AI request was pending
          if (
            baseMap &&
            Object.prototype.hasOwnProperty.call(baseMap, cue.id) &&
            baseMap[cue.id] !== cue.text
          ) {
            skippedNewerCount += 1;
            return cue;
          }
          const reconciled = reconcileCueWords(
            cue,
            updatedText,
            cue.start_ms,
            cue.end_ms
          );
          return {
            ...cue,
            text: updatedText,
            words: reconciled.words,
            timing_mode: reconciled.timing_mode,
          };
        });
        latestCuesRef.current = next;
        return next;
      });

      if (options.switchToDevanagariFont) {
        setStyle((prev) => {
          const next = normalizeCaptionStyle({
            ...prev,
            fontFamily: "noto-devanagari",
          });
          latestStyleRef.current = next;
          return next;
        });
      }

      setEditingWord(null);
      scheduleAutosave();
      flashNotice(
        skippedNewerCount > 0
          ? `${options.notice} (kept ${skippedNewerCount} newer manual edit${skippedNewerCount === 1 ? "" : "s"})`
          : options.notice
      );
    },
    [flashNotice, recordUndoSnapshot, scheduleAutosave]
  );

  const reloadLatestFromConflict = () => {
    if (!conflictRevision) return;
    const nextCues = hydrateEditorCues(conflictRevision.cues);
    const nextStyle = normalizeCaptionStyle(conflictRevision.style);
    baseRevisionIdRef.current = conflictRevision.id;
    setSavedRevisionId(conflictRevision.id);
    setRevisionNumber(conflictRevision.revision_number);
    latestCuesRef.current = nextCues;
    latestStyleRef.current = nextStyle;
    setCues(nextCues);
    setStyle(nextStyle);
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryCounts();
    savedVersionRef.current = localVersionRef.current;
    setConflictRevision(null);
    setSaveError(null);
    setSaveStatusSynced("saved");
  };

  const saveLocalOverConflict = () => {
    if (!conflictRevision) return;
    baseRevisionIdRef.current = conflictRevision.id;
    setConflictRevision(null);
    setSaveError(null);
    setSaveStatusSynced("saving");
    void performSave();
  };

  const resetSampleEdits = useCallback(() => {
    latestCuesRef.current = initialCues;
    latestStyleRef.current = initialStyle;
    setCues(initialCues);
    setStyle(initialStyle);
    setSelectedCueId(initialCues[0]?.id ?? null);
    setEditingWord(null);
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryCounts();
    flashNotice("Reset sample to original captions and style");
  }, [flashNotice, initialCues, initialStyle, syncHistoryCounts]);

  const playheadProgressPct =
    clipDurationMs > 0
      ? Math.min(100, Math.max(0, (currentTimeMs / clipDurationMs) * 100))
      : 0;

  const isActivelyFollowing = followEnabled && !followSuspended;

  const previewAspectRatio = mediaKind === "video" && videoDims ? videoDims.w / videoDims.h : 9 / 16;

  // Fit actual media cleanly between top bar and transport on desktop; compact & reachable on phone
  const stageSizeClasses = useMemo(() => {
    if (viewMode === "timeline") {
      return isLandscapeVideo
        ? "aspect-video w-full max-w-[270px] sm:max-w-[340px]"
        : "aspect-[9/16] w-[124px] sm:w-[138px]";
    }
    if (isLandscapeVideo) {
      return previewExpanded
        ? "aspect-video w-full max-w-[360px] sm:max-w-[600px] lg:h-auto lg:max-h-full lg:w-full lg:max-w-[960px]"
        : "aspect-video w-full max-w-[276px] sm:max-w-[540px] lg:h-auto lg:max-h-full lg:w-full lg:max-w-[860px]";
    }
    if (desktopTimelineDockOpen) {
      return "aspect-[9/16] w-[144px] sm:w-[220px] lg:h-[300px] lg:w-auto xl:h-[330px]";
    }
    return previewExpanded
      ? "aspect-[9/16] w-[232px] sm:w-[276px] lg:h-[calc(100vh-190px)] lg:max-h-[680px] lg:w-auto"
      : "aspect-[9/16] w-[126px] sm:w-[244px] lg:h-[calc(100vh-190px)] lg:max-h-[660px] lg:w-auto";
  }, [desktopTimelineDockOpen, isLandscapeVideo, previewExpanded, viewMode]);

  return (
    <div
      data-testid="caption-editor-root"
      data-view-mode={viewMode}
      data-timeline-dock-open={desktopTimelineDockOpen ? "true" : "false"}
      className="min-h-screen studio-workspace overflow-x-clip bg-page text-ink lg:flex lg:h-screen lg:flex-col lg:overflow-hidden"
    >
      {/* Compact Header */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-ink/10 bg-page/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-1.5 sm:flex-nowrap sm:gap-3 sm:px-4 lg:px-5">
          <Link
            href={isSampleMode ? "/" : "/projects"}
            prefetch={isSampleMode ? undefined : false}
            className="order-1 inline-flex shrink-0 items-center gap-1 rounded-lg border border-ink/12 bg-panel px-2 py-1 text-xs font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink sm:gap-1.5 sm:px-2.5 sm:py-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isSampleMode ? "Home" : "Projects"}</span>
          </Link>

          <div className="order-3 flex w-full min-w-0 items-center justify-between gap-2 sm:order-2 sm:w-auto sm:flex-1 sm:justify-start">
            <span
              aria-hidden="true"
              className="hidden h-4 w-px shrink-0 bg-ink/12 sm:inline-block"
            />
            {isSampleMode && (
              <ClipCaptionsMark size={18} className="hidden shrink-0 sm:block" />
            )}
            <h1 className="truncate text-xs font-semibold tracking-tight text-ink sm:text-sm lg:text-base">
              {projectTitle}
            </h1>
            <div className="flex shrink-0 items-center gap-1.5">
              {isSampleMode ? (
                <span
                  data-testid="editor-mode-badge"
                  className="rounded-md bg-panel px-2 py-0.5 text-[10px] font-medium text-ink-secondary sm:text-[11px]"
                >
                  Sample · Local
                </span>
              ) : (
                <span className="rounded-md bg-panel px-2 py-0.5 font-mono text-[10px] tabular-nums text-ink-muted sm:text-[11px]">
                  Rev #{revisionNumber}
                </span>
              )}
              <span
                data-testid="editor-media-aspect"
                className="hidden rounded-md bg-panel px-2 py-0.5 text-[11px] font-medium text-ink-muted xl:inline-block"
              >
                {mediaAspectBadge}
              </span>
            </div>
          </div>

          <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3 sm:gap-2">
            {/* Single Accessible Undo / Redo Pair */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="editor-undo-btn"
                disabled={historyCounts.undo === 0}
                onClick={handleUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35 sm:h-8 sm:w-8"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="editor-redo-btn"
                disabled={historyCounts.redo === 0}
                onClick={handleRedo}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35 sm:h-8 sm:w-8"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              ref={guideTriggerRef}
              type="button"
              data-testid="editor-guide-btn"
              aria-label="Editor guide"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-panel px-2 py-1 text-xs font-medium text-ink transition hover:border-accent/60 hover:text-accent-hover sm:gap-1.5 sm:px-2.5 sm:py-1.5"
            >
              <BookOpen className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">Editor guide</span>
            </button>

            <button
              type="button"
              data-testid="advanced-tools-toggle"
              aria-pressed={advancedToolsOpen}
              onClick={toggleAdvancedTools}
              className={`hidden items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition md:inline-flex sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
                advancedToolsOpen
                  ? "border-accent/60 bg-accent-soft text-accent-hover"
                  : "border-ink/15 bg-panel text-ink-secondary hover:border-ink/30 hover:text-ink"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Advanced tools</span>
            </button>

            {!isSampleMode && advancedToolsOpen && (
              <button
                type="button"
                data-testid="open-gemini-assist-btn"
                onClick={() => setAiModalOpen(true)}
                title="Gemini AI Assist — Polish, translate, or generate social copy"
                className="hidden items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-hover transition hover:bg-accent hover:text-page sm:inline-flex sm:gap-1.5 sm:px-3 sm:py-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Assist</span>
              </button>
            )}

            {isSampleMode ? (
              <>
                {historyCounts.undo > 0 && (
                  <button
                    type="button"
                    data-testid="sample-reset-btn"
                    onClick={resetSampleEdits}
                    className="hidden rounded-lg border border-ink/12 bg-panel px-2.5 py-1 text-xs font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink md:inline-flex"
                  >
                    Reset
                  </button>
                )}

                <button
                  type="button"
                  data-testid="sample-download-srt-btn"
                  onClick={() => handleDownloadSampleSrt(cues)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#B69ED8] px-2.5 py-1 text-xs font-semibold text-[#171321] transition hover:bg-[#C5B1E3] sm:gap-1.5 sm:px-3.5 sm:py-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download SRT</span>
                </button>

                <a
                  href="/upload"
                  data-testid="sample-upload-cta"
                  className="hidden items-center gap-1 rounded-lg border border-ink/15 bg-panel px-2.5 py-1 text-xs font-semibold text-ink transition hover:border-accent/60 sm:inline-flex sm:gap-1.5 sm:px-3 sm:py-1.5"
                >
                  <Upload className="h-3.5 w-3.5 text-accent" />
                  <span>Upload a clip</span>
                </a>
              </>
            ) : (
              <>
                {/* Quiet Save Indicator */}
                <span
                  role="status"
                  aria-live="polite"
                  data-testid="autosave-status"
                  data-status={saveStatus}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    saveStatus === "saved"
                      ? "bg-panel text-ink-secondary"
                      : saveStatus === "saving"
                        ? "border border-amber-400/30 bg-amber-400/10 text-amber-200"
                        : "border border-rose-400/35 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  {saveStatus === "saving" && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  {saveStatus === "saved" && (
                    <CheckCircle2 className="h-3 w-3 text-ink-muted" />
                  )}
                  {saveStatus === "error" && (
                    <AlertCircle className="h-3 w-3" />
                  )}
                  {saveStatus === "conflict" && (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  <span>
                    {saveStatus === "saving"
                      ? "Saving..."
                      : saveStatus === "saved"
                        ? "Saved"
                        : saveStatus === "conflict"
                          ? "Conflict"
                          : "Save failed"}
                  </span>
                </span>

                {saveStatus === "error" && (
                  <button
                    type="button"
                    onClick={() => void performSave()}
                    className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-elevated px-2 py-1 text-xs font-medium text-ink transition hover:border-ink/30"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>
                )}

                {latestBannerExportJob && (
                  <button
                    type="button"
                    data-testid="header-export-status-pill"
                    data-export-status={latestBannerExportJob.status}
                    onClick={() => {
                      setExportModalInitialTier(
                        (latestBannerExportJob.resolution_tier as ExportResolutionTier | null) ??
                          null
                      );
                      setExportModalInitialView("history");
                      setExportModalOpen(true);
                    }}
                    className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition md:inline-flex ${
                      latestBannerExportJob.status === "ready"
                        ? "border-accent/45 bg-accent-soft text-accent-hover hover:bg-accent hover:text-page"
                        : latestBannerExportJob.status === "failed"
                          ? "border-rose-400/35 bg-rose-500/10 text-rose-200 hover:border-rose-300/60"
                          : "border-amber-400/35 bg-amber-400/10 text-amber-200 hover:border-amber-300/60"
                    }`}
                  >
                    {latestBannerExportJob.status === "rendering" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : latestBannerExportJob.status === "queued" ? (
                      <Clock className="h-3 w-3" />
                    ) : latestBannerExportJob.status === "ready" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertCircle className="h-3 w-3" />
                    )}
                    <span>
                      {latestBannerExportJob.format === "mp4"
                        ? formatResolutionTierLabel(
                            latestBannerExportJob.resolution_tier
                          )
                        : latestBannerExportJob.format.toUpperCase()}{" "}
                      ·{" "}
                      {latestBannerExportJob.status === "ready"
                        ? "Ready"
                        : latestBannerExportJob.status === "rendering"
                          ? "Rendering"
                          : latestBannerExportJob.status === "failed"
                            ? "Failed"
                            : "Queued"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="open-export-btn"
                  onClick={() => {
                    setExportModalInitialTier(null);
                    setExportModalInitialView("new");
                    setExportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-page transition hover:bg-accent-hover sm:gap-1.5 sm:px-3.5 sm:py-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                </button>

                <AccountMenu userEmail={userEmail} compactMobile />
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col px-3 py-2 sm:px-4 lg:min-h-0 lg:overflow-hidden lg:px-4 lg:py-2.5">
        {actionNotice && (
          <div
            role="status"
            data-testid="editor-action-notice"
            className="mb-2.5 rounded-xl border border-ink/15 bg-panel px-3.5 py-2 text-xs font-medium text-ink"
          >
            {actionNotice}
          </div>
        )}

        {/* Stale-Tab Conflict Recovery Banner */}
        {saveStatus === "conflict" && (
          <div
            role="alert"
            data-testid="conflict-banner"
            className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold">
                  {saveError || "This project was updated in another tab."}
                </p>
                <p className="mt-0.5 text-amber-200/80">
                  Your local edits are preserved. Reload the latest revision or
                  save your edits as a new revision.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {conflictRevision && (
                <button
                  type="button"
                  onClick={reloadLatestFromConflict}
                  className="rounded-lg border border-amber-300/35 bg-panel px-3 py-1.5 font-semibold text-amber-100 transition hover:bg-elevated"
                >
                  Reload latest (Rev #{conflictRevision.revision_number})
                </button>
              )}
              {conflictRevision && (
                <button
                  type="button"
                  onClick={saveLocalOverConflict}
                  className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-page transition hover:bg-accent-hover"
                >
                  Save my edits as new
                </button>
              )}
            </div>
          </div>
        )}

        {/* Validation / Save Error Banner */}
        {(saveStatus === "error" || !clientValidation.ok) &&
          saveStatus !== "conflict" && (
            <div
              role="alert"
              data-testid="editor-error-banner"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {!clientValidation.ok ? clientValidation.error : saveError}
                </span>
              </div>
              {clientValidation.ok && (
                <button
                  type="button"
                  onClick={() => void performSave()}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300/30 bg-panel px-2.5 py-1 text-xs font-semibold text-rose-100 hover:border-ink/30"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry save</span>
                </button>
              )}
            </div>
          )}

        {/* Focused Timeline View Header Bar */}
        {viewMode === "timeline" && (
          <div
            data-testid="timeline-view-header"
            className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-panel px-3.5 py-2"
          >
            <div className="flex items-center gap-2.5">
              <button
                ref={backToEditorBtnRef}
                type="button"
                data-testid="back-to-editor-btn"
                onClick={returnToEditorView}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-page transition hover:bg-accent-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to editor</span>
              </button>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-ink">
                  Focused Timeline
                </p>
                <p className="text-[11px] text-ink-muted">
                  Scrub the waveform, drag cue boundaries, or enter exact times
                  below
                </p>
              </div>
            </div>

            {cues.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={effectiveSelectedIndex <= 0}
                  onClick={() => {
                    const prev = cues[effectiveSelectedIndex - 1];
                    if (prev) {
                      setSelectedCueId(prev.id);
                      seekToMs(prev.start_ms);
                    }
                  }}
                  aria-label="Select previous cue"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/10 bg-page text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-xs text-ink-secondary">
                  Cue #{Math.max(1, effectiveSelectedIndex + 1)}/{cues.length}
                </span>
                <button
                  type="button"
                  disabled={
                    effectiveSelectedIndex < 0 ||
                    effectiveSelectedIndex >= cues.length - 1
                  }
                  onClick={() => {
                    const next = cues[effectiveSelectedIndex + 1];
                    if (next) {
                      setSelectedCueId(next.id);
                      seekToMs(next.start_ms);
                    }
                  }}
                  aria-label="Select next cue"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/10 bg-page text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Inline First-Time Welcome Banner / Non-Overlapping 5-Step Guided Tour */}
        <EditorGuideTour
          isSampleMode={isSampleMode}
          hasMedia={Boolean(previewUrl)}
          hasCaptions={cues.length > 0}
          hasExportMov={!isSampleMode}
          hasAiAssist={!isSampleMode}
          guideOpen={guideOpen}
          onGuideOpenChange={setGuideOpen}
          guideTriggerRef={guideTriggerRef}
          onOpenCaptionsTab={() => {
            setMobileTab("captions");
            if (!advancedToolsOpen) selectDesktopTask("captions");
          }}
          onOpenStyleTab={() => {
            setMobileTab("style");
            selectDesktopTask("style");
          }}
          onOpenTimingTools={() => {
            setAdvancedToolsOpen(true);
            setDesktopTimelineDockOpen(true);
            selectDesktopTask("timing");
          }}
          onOpenFindCaptions={() => {
            setMobileTab("captions");
            if (!advancedToolsOpen) selectDesktopTask("captions");
            setFindCaptionsOpen(true);
            window.setTimeout(() => searchInputRef.current?.focus(), 40);
          }}
          onFocusPlayControl={() => {
            document
              .querySelector<HTMLButtonElement>('[data-testid="player-play-btn"]')
              ?.focus();
          }}
          onFocusExportControl={() => {
            const sel = isSampleMode
              ? '[data-testid="sample-download-srt-btn"]'
              : '[data-testid="header-export-btn"]';
            document.querySelector<HTMLElement>(sel)?.focus();
          }}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenAiAssist={
            !isSampleMode
              ? () => {
                  setAdvancedToolsOpen(true);
                  setAiModalOpen(true);
                }
              : undefined
          }
        />

        {/* 2-AREA CANVAS-FIRST DESKTOP LAYOUT (~65% Canvas Left | ~35% Single Task Panel Right) */}
        <div
          data-testid="editor-canvas-first-layout"
          data-studio-view={viewMode}
          data-desktop-task={desktopTask}
          data-advanced-tools={advancedToolsOpen ? "true" : "false"}
          data-appearance-collapsed={appearanceCollapsed ? "true" : "false"}
          className={
            viewMode === "timeline"
              ? "flex flex-col gap-3"
              : appearanceCollapsed
                ? "flex flex-col gap-2.5 sm:gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-1 lg:items-stretch lg:gap-3"
                : "flex flex-col gap-2.5 sm:gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_410px] lg:items-stretch lg:gap-3.5 xl:grid-cols-[minmax(0,1fr)_452px]"
          }
        >
          {viewMode === "editor" && <nav className="studio-tool-rail" aria-label="Editor tools">
            <button type="button" aria-pressed={desktopTask === "style"} onClick={() => selectDesktopTask("style")}>Style</button>
            <button type="button" onClick={() => document.querySelector<HTMLInputElement>('[aria-label="Search transcript"]')?.focus()}>Captions</button>
            <button type="button" aria-pressed={desktopTask === "timing"} onClick={() => selectDesktopTask("timing")}>Timing</button>
            {!isSampleMode && <button type="button" onClick={() => setAiModalOpen(true)}>AI</button>}
          </nav>}
          {/* =================================================================
              AREA 1 (LEFT ~65%): LARGE LIVE CANVAS + PLAYBACK TRANSPORT
             ================================================================= */}
          <section
            aria-label="Caption preview and playback"
            className="order-1 flex studio-preview min-w-0 flex-col lg:order-1 lg:min-h-0"
          >
            <div
              className={`relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-ink/10 bg-inset px-2.5 transition-[padding] duration-200 ${
                viewMode === "timeline"
                  ? "py-2"
                  : "py-2 sm:px-4 lg:min-h-0 lg:py-2.5"
              }`}
            >
              <div
                data-testid="editor-preview-stage"
                data-orientation={isLandscapeVideo ? "landscape" : "portrait"}
                data-mobile-expanded={previewExpanded ? "true" : "false"}
                data-captions-visible={showCaptionsOverlay ? "true" : "false"}
                className={`studio-video-stage relative overflow-hidden rounded-[1.15rem] border border-white/12 bg-page shadow-[0_22px_56px_rgba(0,0,0,0.55)] transition-[width,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${stageSizeClasses}`}
              >
                {mediaKind === "video" ? (
                  <video
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={previewUrl}
                    poster={posterUrl}
                    crossOrigin="anonymous"
                    playsInline
                    preload="auto"
                    muted={isMuted}
                    onLoadedMetadata={handleLoadedMetadata}
                    onLoadedData={() => setIsMediaReady(true)}
                    onCanPlay={() => setIsMediaReady(true)}
                    onTimeUpdate={handleTimeUpdate}
                    onSeeked={handleTimeUpdate}
                    onPlay={() => {
                      setMediaError(null);
                      setIsPlaying(true);
                    }}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onError={() =>
                      setMediaError(
                        "Preview media failed to load. Try reloading or retrying."
                      )
                    }
                    onClick={() => void togglePlay()}
                    className="h-full w-full cursor-pointer bg-page object-contain"
                  />
                ) : (
                  <div
                    data-testid="editor-audio-stage"
                    onClick={() => void togglePlay()}
                    className={`relative flex h-full w-full cursor-pointer flex-col items-center justify-center p-4 text-center transition-colors ${
                      style.audioBackdrop === "gradient"
                        ? "bg-gradient-to-b from-[#1A293D] via-[#121926] to-[#0B0D11]"
                        : "bg-gradient-to-b from-elevated via-panel to-page"
                    }`}
                  >
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-ink/15 bg-panel text-accent">
                      <AudioLines className="h-6 w-6" />
                    </span>
                    <p className="mt-2.5 max-w-full truncate text-xs font-semibold text-ink">
                      {style.audioCardTitle || projectTitle}
                    </p>
                    <div
                      aria-hidden="true"
                      className="mt-3 flex h-8 items-center justify-center gap-1"
                    >
                      {[28, 56, 84, 62, 95, 48, 76, 40, 88, 52, 68, 34].map(
                        (h, idx) => (
                          <span
                            key={idx}
                            style={{
                              height: `${
                                isPlaying
                                  ? Math.max(
                                      18,
                                      Math.round(
                                        h *
                                          (0.55 +
                                            0.45 *
                                              Math.abs(
                                                Math.sin(
                                                  currentTimeMs / 180 + idx * 0.7
                                                )
                                              ))
                                      )
                                    )
                                  : Math.round(h * 0.45)
                              }%`,
                            }}
                            className={`w-1 rounded-full bg-accent/80 transition-[height] duration-150 ${
                              style.audioWaveformStyle === "line" ? "w-0.5" : "w-1"
                            }`}
                          />
                        )
                      )}
                    </div>
                    <p className="mt-1.5 text-[10px] text-ink-muted">
                      Audio-reactive preview
                    </p>
                    <audio
                      ref={(el) => {
                        mediaRef.current = el;
                      }}
                      src={previewUrl}
                      preload="auto"
                      muted={isMuted}
                      onLoadedMetadata={handleLoadedMetadata}
                      onCanPlay={() => setIsMediaReady(true)}
                      onTimeUpdate={handleTimeUpdate}
                      onSeeked={handleTimeUpdate}
                      onPlay={() => {
                        setMediaError(null);
                        setIsPlaying(true);
                      }}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      onError={() =>
                        setMediaError(
                          "Audio preview failed to load. Try reloading or retrying."
                        )
                      }
                    />
                  </div>
                )}

                {mediaKind === "video" && !isMediaReady && !mediaError && !posterUrl && (
                  <div
                    role="status"
                    data-testid="editor-media-loading"
                    className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-page/90 text-xs font-medium text-ink-secondary backdrop-blur-sm"
                  >
                    <Loader2 className="h-5 w-5 animate-spin text-accent" />
                    <span>Loading preview...</span>
                  </div>
                )}

                {!showCaptionsOverlay && (
                  <div
                    data-testid="captions-hidden-badge"
                    className="pointer-events-none absolute left-2.5 top-2.5 z-20 rounded-md border border-ink/15 bg-page/85 px-2 py-0.5 text-[10px] font-medium text-ink-secondary backdrop-blur-md"
                  >
                    Captions hidden
                  </div>
                )}

                <div
                  ref={captionFrameRef}
                  className="studio-caption-frame"
                  style={{ "--studio-media-ratio": previewAspectRatio } as React.CSSProperties}
                >
                  <StudioPlatformGuideOverlay
                    platform={previewGuide}
                    isLandscape={isLandscapeVideo}
                  />

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-page/85 via-page/30 to-transparent" />

                  {showCaptionsOverlay &&
                    (mediaKind === "audio" || isMediaReady || Boolean(posterUrl)) && (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={
                          compareMode
                            ? { clipPath: `inset(0 0 0 ${compareSplitPct}%)` }
                            : undefined
                        }
                      >
                        <EditorCaptionOverlay
                          activeCue={activeCue}
                          activeWord={activeWord}
                          style={effectivePreviewStyle}
                          currentTimeMs={currentTimeMs}
                        />
                      </div>
                    )}

                  {!compareMode &&
                    showCaptionsOverlay &&
                    activeCue &&
                    (mediaKind === "audio" || isMediaReady || Boolean(posterUrl)) && (
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Drag caption vertically to adjust placement"
                        aria-valuemin={8}
                        aria-valuemax={82}
                        aria-valuenow={effectivePreviewStyle.verticalPosition ?? 14}
                        data-testid="caption-drag-handle"
                        title="Drag caption vertically to snap to Top, Middle, or Bottom"
                        onPointerDown={handleCaptionDragStart}
                        onPointerMove={handleCaptionDragMove}
                        onPointerUp={handleCaptionDragEnd}
                        onPointerCancel={handleCaptionDragCancel}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          const cur = style.verticalPosition ?? 14;
                          if (e.key === "ArrowUp") {
                            e.preventDefault();
                            updateStyle({ verticalPosition: Math.min(82, cur + 4) });
                          } else if (e.key === "ArrowDown") {
                            e.preventDefault();
                            updateStyle({ verticalPosition: Math.max(8, cur - 4) });
                          }
                        }}
                        style={{
                          bottom: `${Math.max(4, (effectivePreviewStyle.verticalPosition ?? 14) - 2)}%`,
                        }}
                        className={`pointer-events-auto absolute inset-x-[6%] z-20 h-[15%] touch-none rounded-lg transition ${
                          dragPlacement
                            ? "cursor-grabbing ring-1 ring-[#7C9BB8]/70 bg-[#5C7C99]/10"
                            : "cursor-grab hover:ring-1 hover:ring-white/25"
                        }`}
                      />
                    )}

                  {dragPlacement && (
                    <StudioSnapGuides activeLabel={dragPlacement.snappedLabel} />
                  )}

                  {compareMode && (
                    <StudioCompareDivider
                      splitPct={compareSplitPct}
                      onChangeSplit={setCompareSplitPct}
                      onExit={() => setCompareMode(false)}
                    />
                  )}
                </div>

                {!isPlaying && viewMode === "editor" && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-1/2 top-1/2 z-10 h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink/20 bg-page/80 text-ink shadow-xl backdrop-blur-md ${
                      previewExpanded ? "flex" : "hidden sm:flex"
                    }`}
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </div>
                )}
              </div>
            </div>

            {mediaError && (
              <div
                role="alert"
                data-testid="editor-media-error"
                className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{mediaError}</span>
                </span>
                <button
                  type="button"
                  onClick={retryMediaPlayback}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300/30 bg-panel px-2.5 py-1 text-xs font-semibold text-rose-100 hover:border-ink/30"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* Playback Bar Close to Video: Play, Seek, Time, Mute, Caption Overlay Toggle, Expand, Shortcuts */}
            <div className="mt-2 rounded-2xl border border-ink/10 bg-panel px-3 py-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  ref={playButtonRef}
                  type="button"
                  data-testid="play-pause-btn"
                  onClick={() => void togglePlay()}
                  title="Play / Pause (Space)"
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-page transition hover:bg-accent-hover"
                >
                  {isPlaying ? (
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                  )}
                </button>

                <div className="relative flex h-6 min-w-0 flex-1 items-center">
                  <div className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-track">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${playheadProgressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1000, clipDurationMs)}
                    step={20}
                    value={currentTimeMs}
                    data-testid="preview-seek-slider"
                    onChange={(e) => seekToMs(Number(e.target.value))}
                    aria-label="Seek preview"
                    aria-valuetext={`${formatMsClock(currentTimeMs)} of ${formatMsClock(clipDurationMs)}`}
                    className="studio-scrubber relative z-10 w-full"
                  />
                </div>

                <div
                  data-testid="editor-time-readout"
                  className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-ink-secondary sm:text-xs"
                >
                  <span className="text-ink">
                    {formatMsClock(currentTimeMs)}
                  </span>
                  <span className="mx-0.5 text-ink-muted">/</span>
                  <span>{formatMsClock(clipDurationMs)}</span>
                </div>

                <button
                  type="button"
                  data-testid="mute-btn"
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  title={isMuted ? "Unmute" : "Mute"}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-ink/10 bg-page text-ink-secondary transition hover:border-ink/25 hover:text-ink"
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>

                {/* Preview Caption Overlay Toggle */}
                <button
                  type="button"
                  data-testid="toggle-caption-overlay-btn"
                  aria-pressed={showCaptionsOverlay}
                  onClick={() => setShowCaptionsOverlay((v) => !v)}
                  title={
                    showCaptionsOverlay
                      ? "Hide caption overlay on preview"
                      : "Show caption overlay on preview"
                  }
                  aria-label={
                    showCaptionsOverlay
                      ? "Hide caption overlay"
                      : "Show caption overlay"
                  }
                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium transition ${
                    showCaptionsOverlay
                      ? "border-accent/50 bg-accent-soft text-accent-hover"
                      : "border-ink/10 bg-page text-ink-muted hover:border-ink/25 hover:text-ink"
                  }`}
                >
                  {showCaptionsOverlay ? (
                    <Captions className="h-3.5 w-3.5" />
                  ) : (
                    <CaptionsOff className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden xl:inline">CC</span>
                </button>

                {/* Compact Platform Preview Guides Selector (Off | Reels | Shorts | TikTok) */}
                <label
                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium transition ${
                    previewGuide !== "off"
                      ? "border-accent/50 bg-accent-soft text-accent-hover"
                      : "border-ink/10 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                  }`}
                  title="Approximate platform UI preview guides"
                >
                  <Frame className="h-3.5 w-3.5 shrink-0" />
                  <span className="sr-only">Preview guides</span>
                  <select
                    aria-label="Preview guides"
                    data-testid="preview-guides-select"
                    value={previewGuide}
                    onChange={(e) =>
                      setPreviewGuide(e.target.value as PreviewGuidePlatform)
                    }
                    className="cursor-pointer bg-transparent text-[11px] font-medium text-inherit outline-none"
                  >
                    {PREVIEW_GUIDE_OPTIONS.map((opt) => (
                      <option
                        key={opt.id}
                        value={opt.id}
                        className="bg-[#151920] text-[#ECEFF4]"
                      >
                        {opt.id === "off" ? "Guides: Off" : opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Before / After Caption Comparison Toggle */}
                <button
                  type="button"
                  data-testid="toggle-compare-captions-btn"
                  aria-pressed={compareMode}
                  onClick={() => {
                    setCompareMode((prev) => {
                      const next = !prev;
                      if (next && !showCaptionsOverlay) {
                        setShowCaptionsOverlay(true);
                      }
                      return next;
                    });
                  }}
                  title={
                    compareMode
                      ? "Exit before/after caption comparison"
                      : "Compare original footage and captioned preview"
                  }
                  aria-label="Compare captions"
                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium transition ${
                    compareMode
                      ? "border-accent/50 bg-accent-soft text-accent-hover"
                      : "border-ink/10 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span className="hidden 2xl:inline">Compare captions</span>
                </button>

                {/* Download Cover Image (.png) */}
                <button
                  type="button"
                  data-testid="download-cover-png-btn"
                  onClick={handleDownloadCoverPng}
                  title="Download cover image (.png) of current frame with active caption"
                  aria-label="Download cover image"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-ink/10 bg-page px-2 text-xs font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span className="hidden 2xl:inline">Cover PNG</span>
                </button>

                {/* Command Palette (Ctrl/Cmd+K) */}
                <button
                  type="button"
                  data-testid="open-command-palette-btn"
                  onClick={() => setCommandPaletteOpen(true)}
                  title="Open Command Palette (Ctrl/Cmd+K)"
                  aria-label="Open Command Palette"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-ink/10 bg-page px-2 text-xs font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink"
                >
                  <Command className="h-3.5 w-3.5" />
                  <span className="hidden 2xl:inline font-mono text-[10px]">
                    Ctrl+K
                  </span>
                </button>

                {viewMode === "editor" && (
                  <button
                    type="button"
                    data-testid="toggle-appearance-panel-btn"
                    aria-expanded={!appearanceCollapsed}
                    onClick={() => setAppearanceCollapsed((v) => !v)}
                    title={
                      appearanceCollapsed
                        ? "Show task panel"
                        : "Collapse task panel for larger preview"
                    }
                    aria-label={
                      appearanceCollapsed
                        ? "Show task panel"
                        : "Collapse task panel"
                    }
                    className={`hidden h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium transition lg:inline-flex ${
                      appearanceCollapsed
                        ? "border-accent/50 bg-accent-soft text-accent-hover"
                        : "border-ink/10 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                    }`}
                  >
                    {appearanceCollapsed ? (
                      <PanelRightOpen className="h-3.5 w-3.5" />
                    ) : (
                      <PanelRightClose className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden xl:inline">
                      {appearanceCollapsed ? "Show panel" : "Hide panel"}
                    </span>
                  </button>
                )}

                {viewMode === "editor" && (
                  <button
                    type="button"
                    data-testid="toggle-expand-preview-btn"
                    aria-expanded={previewExpanded}
                    onClick={() => setPreviewExpanded((v) => !v)}
                    title={
                      previewExpanded ? "Collapse preview" : "Expand preview"
                    }
                    aria-label={
                      previewExpanded ? "Collapse preview" : "Expand preview"
                    }
                    className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium transition ${
                      previewExpanded
                        ? "border-accent bg-accent text-page font-semibold"
                        : "border-ink/10 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                    }`}
                  >
                    {previewExpanded ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Shrink</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Expand</span>
                      </>
                    )}
                  </button>
                )}

                <div ref={shortcutsRef} className="relative shrink-0">
                  <button
                    type="button"
                    data-testid="shortcuts-toggle-btn"
                    aria-expanded={shortcutsOpen}
                    aria-label="Keyboard shortcuts"
                    title="Keyboard shortcuts (?)"
                    onClick={() => setShortcutsOpen((prev) => !prev)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border text-xs transition ${
                      shortcutsOpen
                        ? "border-accent bg-accent text-page"
                        : "border-ink/10 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                    }`}
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                  </button>

                  {shortcutsOpen && (
                    <div
                      role="dialog"
                      aria-label="Keyboard shortcuts reference"
                      data-testid="shortcuts-popover"
                      className="absolute bottom-10 right-0 z-40 w-64 rounded-xl border border-ink/15 bg-panel p-3 text-xs shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
                    >
                      <p className="font-semibold text-ink">
                        Keyboard Shortcuts
                      </p>
                      <dl className="mt-2 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-secondary">Play / Pause</dt>
                          <dd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-ink">
                            Space
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-secondary">Seek ±1s / ±5s</dt>
                          <dd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-ink">
                            ← / → (Shift)
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-secondary">
                            Split at playhead
                          </dt>
                          <dd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-ink">
                            S
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-secondary">Undo / Redo</dt>
                          <dd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-ink">
                            Ctrl+Z / Shift+Z
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-secondary">Search cues</dt>
                          <dd className="rounded bg-elevated px-1.5 py-0.5 font-mono text-ink">
                            Ctrl+F
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* MOBILE PANEL SWITCHER */}
          {viewMode === "editor" && (
            <div className="order-2 lg:hidden">
              <StudioTabs
                activeTab={mobileTab}
                onChange={setMobileTab}
                cueCount={cues.length}
                activePresetName={activePresetShortLabel}
                idPrefix="editor"
                onOpenTimeline={openTimelineView}
              />
            </div>
          )}

          {/* =================================================================
              CHILD 2: SINGLE RIGHT TASK PANEL (Desktop) / ACTIVE TAB (Mobile)
              Switches cleanly between Captions, Style, and Timing while the
              left Canvas stays mounted and untouched.
             ================================================================= */}
          {viewMode === "editor" && (
            <div
              data-testid="desktop-task-panel"
              data-desktop-task={desktopTask}
              className={`order-3 min-w-0 flex-col gap-2 lg:order-2 lg:min-h-0 ${
                appearanceCollapsed ? "flex lg:hidden" : "flex"
              }`}
            >
              {/* Desktop Work Panel Tabs: Captions & Style by default; Style & Timing in Advanced 4-col view */}
              <div
                role="tablist"
                aria-label="Editor panels"
                data-testid="desktop-task-tabs"
                className="hidden shrink-0 grid-cols-2 gap-1 rounded-xl border border-ink/10 bg-panel p-1 lg:grid"
              >
                {(advancedToolsOpen
                  ? ([
                      { id: "style", label: "Style", count: null },
                      { id: "timing", label: "Timing", count: null },
                    ] as const)
                  : ([
                      { id: "captions", label: "Captions", count: cues.length },
                      { id: "style", label: "Style", count: null },
                    ] as const)
                ).map((tab) => {
                  const isActive = desktopTask === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`desktop-tab-${tab.id}`}
                      aria-selected={isActive}
                      data-testid={`desktop-task-${tab.id}`}
                      onClick={() => selectDesktopTask(tab.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? "bg-accent text-[#171321] shadow-[0_1px_8px_rgba(182,158,216,0.24)]"
                          : "text-ink-secondary hover:bg-page/60 hover:text-ink"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span
                          className={`rounded px-1 py-0.2 font-mono text-[10px] tabular-nums ${
                            isActive
                              ? "bg-page/15 text-page"
                              : "bg-page text-ink-muted"
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* TASK 1: CAPTIONS / TRANSCRIPT */}
              <section
                id="editor-panel-captions"
                role="tabpanel"
                aria-labelledby="editor-tab-captions"
                data-testid="panel-captions"
                className={`cc-panel-enter min-w-0 flex-1 flex-col lg:min-h-0 ${
                  mobileTab === "captions" ? "flex" : "hidden"
                } ${advancedToolsOpen || desktopTask === "captions" ? "lg:flex" : "lg:hidden"}`}
              >
              <div className="flex flex-col rounded-2xl border border-ink/10 bg-panel p-3 lg:h-full lg:min-h-0">
                {/* Transcript Header: Title, Visible Follow Playback Toggle, and Timeline Action */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="text-sm font-semibold tracking-tight text-ink">
                      Transcript
                    </h2>
                    <span className="rounded-md bg-page px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
                      {cues.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="find-captions-toggle"
                      aria-expanded={findCaptionsOpen || Boolean(searchQuery)}
                      onClick={() => {
                        setFindCaptionsOpen((prev) => {
                          const next = !prev;
                          if (next) {
                            window.setTimeout(() => searchInputRef.current?.focus(), 20);
                          }
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        findCaptionsOpen || Boolean(searchQuery)
                          ? "border-accent/55 bg-accent-soft text-accent-hover"
                          : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                      }`}
                    >
                      <Search className="h-3 w-3" />
                      <span>Find captions</span>
                    </button>

                    <button
                      type="button"
                      data-testid="toggle-pacing-btn"
                      aria-expanded={pacingOpen}
                      onClick={() => setPacingOpen((v) => !v)}
                      title="Regroup captions by pacing using word timestamps"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        pacingOpen
                          ? "border-accent/55 bg-accent-soft text-accent-hover"
                          : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                      }`}
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Pacing</span>
                    </button>

                    <button
                      type="button"
                      data-testid="toggle-heatmap-btn"
                      aria-pressed={heatmapOpen}
                      onClick={() => setHeatmapOpen((v) => !v)}
                      title="Show speaking-rate pacing heatmap"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        heatmapOpen
                          ? "border-accent/55 bg-accent-soft text-accent-hover"
                          : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                      }`}
                    >
                      <span>Heatmap</span>
                    </button>

                    {!isSampleMode && projectId && (
                      <>
                        <button
                          type="button"
                          data-testid="toggle-hook-moments-btn"
                          aria-pressed={hookMomentsOpen}
                          onClick={() => setHookMomentsOpen((v) => !v)}
                          title="Hook Check (0–3s) & Best Moment suggestions"
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                            hookMomentsOpen
                              ? "border-accent/55 bg-accent-soft text-accent-hover"
                              : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                          }`}
                        >
                          <span>Hook / Moments</span>
                        </button>
                        <button
                          type="button"
                          data-testid="toggle-dictionary-btn"
                          aria-pressed={dictionaryOpen}
                          onClick={() => setDictionaryOpen((v) => !v)}
                          title="Personal brand dictionary"
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                            dictionaryOpen
                              ? "border-accent/55 bg-accent-soft text-accent-hover"
                              : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                          }`}
                        >
                          <span>Dictionary</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      data-testid="follow-playback-toggle"
                      data-follow-state={
                        !followEnabled
                          ? "off"
                          : followSuspended
                            ? "suspended"
                            : "following"
                      }
                      aria-pressed={isActivelyFollowing}
                      onClick={handleToggleFollowPlayback}
                      title="Automatically scroll transcript to keep the active cue visible"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        isActivelyFollowing
                          ? "border-accent/55 bg-accent-soft text-accent-hover"
                          : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                      }`}
                    >
                      <LocateFixed className="h-3 w-3" />
                      <span>Follow playback</span>
                    </button>

                    <button
                      ref={openTimelineBtnRef}
                      type="button"
                      data-testid="open-timeline-btn"
                      aria-expanded={desktopTimelineDockOpen}
                      onClick={() => {
                        if (desktopTimelineDockOpen) {
                          setDesktopTimelineDockOpen(false);
                        } else {
                          selectDesktopTask("timing");
                        }
                      }}
                      className={`hidden items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition lg:inline-flex ${
                        desktopTimelineDockOpen
                          ? "border-accent bg-accent text-page"
                          : "border-ink/15 bg-page text-ink hover:border-ink/30"
                      }`}
                    >
                      <Clock
                        className={`h-3 w-3 ${
                          desktopTimelineDockOpen
                            ? "text-page"
                            : "text-ink-secondary"
                        }`}
                      />
                      <span>{desktopTimelineDockOpen ? "Hide timeline" : "Timeline"}</span>
                    </button>
                  </div>
                </div>

                {/* One-Click Pacing Panel (preview before apply, single undoable action) */}
                {pacingOpen && pacingPreview && (
                  <div
                    data-testid="caption-pacing-panel"
                    className="rounded-xl border border-ink/12 bg-page p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        One-click pacing
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {pacingPreview.beforeCount} &rarr;{" "}
                        {pacingPreview.afterCount} cues
                      </span>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Caption pacing mode"
                      className="mt-2 grid grid-cols-3 gap-1.5"
                    >
                      {CAPTION_PACING_MODES.map((m) => {
                        const active = pacingMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            data-testid={`pacing-mode-${m.id}`}
                            onClick={() => setPacingMode(m.id)}
                            title={m.description}
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                              active
                                ? "border-accent bg-accent-soft text-accent-hover"
                                : "border-ink/10 bg-inset text-ink-secondary hover:border-ink/25 hover:text-ink"
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>

                    {pacingPreview.skippedReason && (
                      <p
                        data-testid="pacing-skipped-note"
                        className="mt-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-2.5 py-1.5 text-[11px] text-amber-200"
                      >
                        {pacingPreview.skippedReason}
                      </p>
                    )}

                    <div className="mt-2 space-y-1 rounded-lg border border-ink/8 bg-inset px-2.5 py-2 text-[11px] text-ink-secondary">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                        Preview
                      </p>
                      {pacingPreview.regroupedCues.slice(0, 3).map((c) => (
                        <p key={c.id} className="truncate font-mono text-[11px]">
                          {c.text.replace(/\n/g, " / ")}
                        </p>
                      ))}
                    </div>

                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPacingOpen(false)}
                        className="rounded-lg border border-ink/12 px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        data-testid="apply-pacing-btn"
                        disabled={!pacingPreview.changed}
                        onClick={handleApplyPacing}
                        className="rounded-lg bg-[#FEF8E6] px-3 py-1 text-[11px] font-semibold text-[#100E13] transition hover:bg-white disabled:opacity-45"
                      >
                        Apply pacing
                      </button>
                    </div>
                  </div>
                )}

                {/* Shared Preset Link Notice / Cover PNG Error */}
                {(presetLinkNotice || coverPngError) && (
                  <div
                    role="status"
                    data-testid="studio-tool-notice"
                    className="flex items-center justify-between gap-2 rounded-xl border border-accent/35 bg-accent-soft px-3 py-2 text-[11px] text-ink"
                  >
                    <span>{coverPngError || presetLinkNotice}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPresetLinkNotice(null);
                        setCoverPngError(null);
                      }}
                      className="text-ink-muted hover:text-ink"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Audio-only Stage Controls (Phase 4 #12) */}
                {mediaKind === "audio" && (
                  <div
                    data-testid="audio-stage-controls"
                    className="rounded-xl border border-ink/10 bg-page p-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-ink">
                        Audio-reactive stage
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            updateStyle({
                              audioBackdrop:
                                style.audioBackdrop === "gradient"
                                  ? "static"
                                  : "gradient",
                            })
                          }
                          className="rounded border border-ink/12 bg-inset px-2 py-0.5 font-semibold text-ink-secondary hover:text-ink"
                        >
                          Backdrop:{" "}
                          {style.audioBackdrop === "gradient"
                            ? "Gradient"
                            : "Static"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateStyle({
                              audioWaveformStyle:
                                style.audioWaveformStyle === "line"
                                  ? "bars"
                                  : "line",
                            })
                          }
                          className="rounded border border-ink/12 bg-inset px-2 py-0.5 font-semibold text-ink-secondary hover:text-ink"
                        >
                          Wave:{" "}
                          {style.audioWaveformStyle === "line"
                            ? "Line"
                            : "Bars"}
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={style.audioCardTitle ?? ""}
                      maxLength={80}
                      onChange={(e) =>
                        updateStyle({ audioCardTitle: e.target.value })
                      }
                      placeholder="Optional podcast / episode card title..."
                      className="mt-2 w-full rounded-lg border border-ink/12 bg-inset px-2.5 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                  </div>
                )}

                {/* Signed-in Hook Check / Best Moment & Brand Dictionary (Phase 4 #14 & #15) */}
                {!isSampleMode && projectId && hookMomentsOpen && (
                  <StudioHookMomentsPanel
                    projectId={projectId}
                    projectTitle={projectTitle}
                    cues={cues}
                    onSeekToMs={seekToMs}
                    onApplyHookText={(suggestedText) => {
                      if (cues[0]) updateCueText(cues[0].id, suggestedText);
                    }}
                  />
                )}
                {!isSampleMode && projectId && dictionaryOpen && (
                  <StudioBrandDictionary
                    cues={cues}
                    onAcceptMatch={(cueId, nextText) =>
                      updateCueText(cueId, nextText)
                    }
                  />
                )}

                {/* Speaking-rate Pacing Heatmap (Phase 4 #13) */}
                {heatmapOpen && (
                  <StudioPacingHeatmap
                    cues={cues}
                    clipDurationMs={clipDurationMs}
                    onSeekToMs={seekToMs}
                  />
                )}

                {/* Contextual Power Words & Guest AI Demo — collapsed by default so editable cues sit immediately at top */}
                {(selectedCue || isSampleMode) && (
                  <details className="mb-2 rounded-xl border border-ink/10 bg-page/60 px-2.5 py-1.5 text-[11px] text-ink-secondary">
                    <summary className="cursor-pointer select-none font-semibold text-ink-secondary hover:text-ink">
                      {isSampleMode ? "Word effects & AI examples" : "Word effects & bilingual line"}
                    </summary>
                    <div className="mt-2 space-y-2">
                      {selectedCue && (
                        <StudioPowerWordsBar
                          cue={selectedCue}
                          onUpdateWordEffect={handleUpdateWordEffect}
                        />
                      )}
                      {selectedCue && style.bilingualEnabled && (
                        <StudioBilingualCueInput
                          cue={selectedCue}
                          onChangeTranslation={handleChangeTranslation}
                        />
                      )}
                      {isSampleMode && (
                        <StudioGuestAiExamples
                          cues={cues}
                          onApplyDemo={handleApplyGuestAiDemo}
                        />
                      )}
                    </div>
                  </details>
                )}

                {/* Search Input (collapsed behind Find captions in simple mode until opened) */}
                {(findCaptionsOpen || advancedToolsOpen || Boolean(searchQuery)) && (
                <div className="flex items-center gap-1.5 rounded-xl border border-ink/10 bg-page px-2.5 py-1.5 focus-within:border-accent">
                  <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    data-testid="transcript-search-input"
                    value={searchQuery}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setSearchQuery(nextVal);
                      setActiveMatchIdx(0);
                      if (nextVal.trim()) {
                        suspendFollowPlayback();
                      }
                      const q = nextVal.trim().toLowerCase();
                      if (q) {
                        const first = cues.find((c) =>
                          c.text.toLowerCase().includes(q)
                        );
                        if (first) {
                          setSelectedCueId(first.id);
                          scrollTranscriptPaneToCue(first.id);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        navigateSearchMatch(e.shiftKey ? -1 : 1);
                      } else if (e.key === "Escape") {
                        setSearchQuery("");
                        setActiveMatchIdx(0);
                      }
                    }}
                    placeholder="Search cues..."
                    aria-label="Search transcript"
                    className="min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                  />

                  {!trimmedQuery ? (
                    <kbd className="hidden rounded bg-panel px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline-block">
                      Ctrl+F
                    </kbd>
                  ) : (
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        data-testid="transcript-search-count"
                        className="font-mono text-[11px] tabular-nums text-ink-secondary"
                      >
                        {matchingCueIds.length > 0
                          ? `${boundedMatchIdx + 1}/${matchingCueIds.length}`
                          : "0/0"}
                      </span>
                      <button
                        type="button"
                        data-testid="transcript-search-prev"
                        disabled={matchingCueIds.length === 0}
                        onClick={() => navigateSearchMatch(-1)}
                        aria-label="Previous match"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-ink/10 bg-elevated text-ink-secondary hover:text-ink disabled:opacity-40"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid="transcript-search-next"
                        disabled={matchingCueIds.length === 0}
                        onClick={() => navigateSearchMatch(1)}
                        aria-label="Next match"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-ink/10 bg-elevated text-ink-secondary hover:text-ink disabled:opacity-40"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setActiveMatchIdx(0);
                        }}
                        aria-label="Clear search"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="toggle-find-replace-btn"
                    aria-expanded={replaceOpen}
                    onClick={() => {
                      setReplaceOpen((v) => !v);
                      suspendFollowPlayback();
                    }}
                    title="Find and replace across cues"
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                      replaceOpen
                        ? "border-accent/55 bg-accent-soft text-accent-hover"
                        : "border-ink/10 bg-panel text-ink-secondary hover:border-ink/25 hover:text-ink"
                    }`}
                  >
                    Replace
                  </button>
                </div>
                )}

                {/* Unicode-safe Find & Replace Drawer (single undoable action) */}
                {replaceOpen && (
                  <div
                    data-testid="find-replace-drawer"
                    className="mt-2 space-y-2 rounded-xl border border-ink/12 bg-page p-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        data-testid="replace-input"
                        value={replaceQuery}
                        onChange={(e) => setReplaceQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            handleReplaceAll();
                          }
                        }}
                        placeholder="Replace with..."
                        aria-label="Replacement text"
                        className="min-w-0 flex-1 rounded-lg border border-ink/12 bg-panel px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        data-testid="replace-all-btn"
                        disabled={
                          !searchQuery || replacePreview.affectedCues === 0
                        }
                        onClick={handleReplaceAll}
                        className="shrink-0 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-page transition hover:bg-accent-hover disabled:opacity-40"
                      >
                        Replace all
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div
                        role="group"
                        aria-label="Replace scope"
                        className="inline-flex rounded-lg border border-ink/10 bg-panel p-0.5 text-[10px]"
                      >
                        <button
                          type="button"
                          data-testid="replace-scope-all"
                          aria-pressed={replaceScope === "all"}
                          onClick={() => setReplaceScope("all")}
                          className={`rounded-md px-2 py-0.5 font-semibold transition ${
                            replaceScope === "all"
                              ? "bg-accent text-page"
                              : "text-ink-secondary hover:text-ink"
                          }`}
                        >
                          All cues
                        </button>
                        <button
                          type="button"
                          data-testid="replace-scope-selected"
                          aria-pressed={replaceScope === "selected"}
                          onClick={() => setReplaceScope("selected")}
                          className={`rounded-md px-2 py-0.5 font-semibold transition ${
                            replaceScope === "selected"
                              ? "bg-accent text-page"
                              : "text-ink-secondary hover:text-ink"
                          }`}
                        >
                          Selected cue
                        </button>
                      </div>
                      <span
                        data-testid="replace-preview-count"
                        className="text-[11px] text-ink-secondary"
                      >
                        {!searchQuery
                          ? "Enter text in Search above to preview."
                          : replacePreview.affectedCues === 0
                            ? "0 matches."
                            : `${replacePreview.totalMatches} match${replacePreview.totalMatches === 1 ? "" : "es"} in ${replacePreview.affectedCues} cue${replacePreview.affectedCues === 1 ? "" : "s"}`}
                      </span>
                    </div>
                    {replacePreview.sampleAfter && (
                      <p
                        data-testid="replace-preview-sample"
                        className="truncate font-mono text-[10px] text-ink-muted"
                        title={replacePreview.sampleAfter}
                      >
                        Preview: {replacePreview.sampleAfter}
                      </p>
                    )}
                  </div>
                )}

                {/* Compact Caption Review Bar: Prev, Replay line, Next, Undo */}
                {cues.length > 0 && (
                  <div
                    data-testid="caption-review-bar"
                    className="mt-2 flex items-center justify-between gap-1.5 rounded-xl border border-ink/10 bg-page/80 px-2 py-1.5"
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-testid="review-prev-cue-btn"
                        disabled={effectiveSelectedIndex <= 0}
                        onClick={() => selectAdjacentCue(-1)}
                        aria-label="Previous cue"
                        title="Previous cue"
                        className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-ink/10 bg-panel px-2 text-[11px] font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        data-testid="review-replay-cue-btn"
                        disabled={!selectedCue}
                        onClick={() => void playSelectedCue()}
                        aria-label="Replay selected line"
                        title="Replay selected cue from start to end"
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 text-[11px] font-semibold text-accent-hover transition hover:bg-accent hover:text-page disabled:opacity-35"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Replay line</span>
                      </button>
                      <button
                        type="button"
                        data-testid="review-next-cue-btn"
                        disabled={
                          effectiveSelectedIndex < 0 ||
                          effectiveSelectedIndex >= cues.length - 1
                        }
                        onClick={() => selectAdjacentCue(1)}
                        aria-label="Next cue"
                        title="Next cue (keeps pending edits)"
                        className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-ink/10 bg-panel px-2 text-[11px] font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      data-testid="review-undo-btn"
                      disabled={historyCounts.undo === 0}
                      onClick={handleUndo}
                      aria-label="Undo last edit"
                      title="Undo (Ctrl+Z)"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-ink/10 bg-panel px-2 text-[11px] font-medium text-ink-secondary transition hover:border-ink/25 hover:text-ink disabled:opacity-35"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span className="hidden sm:inline">Undo</span>
                    </button>
                  </div>
                )}

                {/* Resume Following Action when suspended by manual scroll, search, or cue edit */}
                {followEnabled && followSuspended && (
                  <div
                    data-testid="follow-suspended-bar"
                    className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-ink/12 bg-inset px-3 py-1.5 text-[11px]"
                  >
                    <span className="text-ink-secondary">
                      Auto-follow paused
                    </span>
                    <button
                      type="button"
                      data-testid="resume-following-btn"
                      onClick={handleResumeFollowing}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 font-semibold text-page transition hover:bg-accent-hover"
                    >
                      <LocateFixed className="h-3 w-3" />
                      <span>Resume following</span>
                    </button>
                  </div>
                )}

                {cues.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-ink/12 bg-page px-4 py-8 text-center text-xs text-ink-muted">
                    No speech cues were detected for this clip.
                  </p>
                ) : (
                  <div
                    ref={transcriptScrollRef}
                    data-testid="transcript-scroll-pane"
                    onScroll={handleTranscriptScroll}
                    onWheel={() => {
                      programmaticScrollUntilRef.current = 0;
                      suspendFollowPlayback();
                    }}
                    onTouchMove={() => {
                      programmaticScrollUntilRef.current = 0;
                      suspendFollowPlayback();
                    }}
                    className="studio-scroll relative mt-2 max-h-[340px] divide-y divide-ink/8 overflow-y-auto pr-1 sm:max-h-[420px] lg:max-h-none lg:min-h-0 lg:flex-1"
                  >
                    {cues.map((cue, idx) => {
                      const isActive = activeCue?.id === cue.id;
                      const isSelected = selectedCue?.id === cue.id;
                      const isSearchMatch =
                        Boolean(trimmedQuery) &&
                        matchingCueIds.includes(cue.id);
                      const isCurrentMatch = currentMatchedCueId === cue.id;
                      const hasWordSync =
                        cue.timing_mode === "word" && cue.words.length > 0;
                      const isWordsExpanded =
                        Boolean(expandedWordCueIds[cue.id]) ||
                        editingWord?.cueId === cue.id;
                      const isTimingExpanded = Boolean(
                        expandedTimingCueIds[cue.id]
                      );

                      // COMPACT ROW (unselected): distinct playing state vs selected editing state
                      if (!isSelected) {
                        return (
                          <div
                            key={cue.id}
                            ref={(el) => {
                              cueCardRefs.current[cue.id] = el;
                            }}
                            data-testid={`editor-cue-${idx + 1}`}
                            data-active-cue={isActive ? "true" : "false"}
                            data-selected-cue="false"
                            data-search-match={isSearchMatch ? "true" : "false"}
                            data-timing-mode={cue.timing_mode}
                            onClick={() => {
                              setSelectedCueId(cue.id);
                              seekToMs(cue.start_ms, true);
                            }}
                            onKeyDown={(e) => {
                              if (
                                e.target === e.currentTarget &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                setSelectedCueId(cue.id);
                                seekToMs(cue.start_ms, true);
                              }
                            }}
                            role="button"
                            tabIndex={0}
                            className={`group relative flex cursor-pointer items-start justify-between gap-2 px-2.5 py-2 text-left transition ${
                              isCurrentMatch
                                ? "rounded-lg bg-accent-soft/45 ring-1 ring-accent"
                                : isActive
                                  ? "bg-elevated/70"
                                  : isSearchMatch
                                    ? "bg-inset/70"
                                    : "hover:bg-inset/60"
                            }`}
                          >
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-accent"
                              />
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[11px] font-medium tabular-nums text-ink-muted">
                                  {formatMsClock(cue.start_ms)}
                                </span>
                                {isActive && (
                                  <span
                                    data-testid={`cue-${idx + 1}-playing-badge`}
                                    className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-hover"
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full bg-accent ${
                                        isPlaying ? "animate-pulse" : ""
                                      }`}
                                    />
                                    <span>
                                      {isPlaying ? "Playing" : "Current"}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink">
                                {cue.text}
                              </p>
                            </div>

                            <button
                              type="button"
                              data-testid={`cue-${idx + 1}-play-btn`}
                              aria-label={`Play cue ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCueId(cue.id);
                                const el = mediaRef.current;
                                if (el) {
                                  playUntilMsRef.current = cue.end_ms;
                                  el.currentTime = cue.start_ms / 1000;
                                  setCurrentTimeMs(cue.start_ms);
                                  void el.play().catch(() => {});
                                }
                              }}
                              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-ink-muted opacity-75 transition hover:bg-panel hover:text-ink group-hover:opacity-100"
                            >
                              <Play className="h-3 w-3 fill-current" />
                            </button>
                          </div>
                        );
                      }

                      // SELECTED EDITING CUE ROW
                      return (
                        <div
                          key={cue.id}
                          ref={(el) => {
                            cueCardRefs.current[cue.id] = el;
                          }}
                          data-testid={`editor-cue-${idx + 1}`}
                          data-active-cue={isActive ? "true" : "false"}
                          data-selected-cue="true"
                          data-search-match={isSearchMatch ? "true" : "false"}
                          data-timing-mode={cue.timing_mode}
                          className="relative overflow-hidden rounded-xl border border-accent bg-elevated p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => seekToMs(cue.start_ms, true)}
                                className="inline-flex items-center gap-1 rounded-lg border border-ink/12 bg-page px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink transition hover:border-ink/30"
                              >
                                <span className="text-accent-hover">
                                  #{idx + 1}
                                </span>
                                <span aria-hidden="true" className="opacity-40">
                                  ·
                                </span>
                                <span>
                                  {formatMsClock(cue.start_ms)} –{" "}
                                  {formatMsClock(cue.end_ms)}
                                </span>
                              </button>

                              {isActive && isPlaying && (
                                <span
                                  data-testid={`cue-${idx + 1}-playing-badge`}
                                  className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-hover"
                                >
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                                  <span>Playing</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              {hasWordSync ? (
                                <button
                                  type="button"
                                  data-testid={`cue-${idx + 1}-edit-words-btn`}
                                  aria-expanded={isWordsExpanded}
                                  onClick={() =>
                                    setExpandedWordCueIds((prev) => ({
                                      ...prev,
                                      [cue.id]: !prev[cue.id],
                                    }))
                                  }
                                  className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                                    isWordsExpanded
                                      ? "border-accent bg-accent text-page font-semibold"
                                      : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                                  }`}
                                >
                                  <Pencil className="h-2.5 w-2.5" />
                                  <span>
                                    {isWordsExpanded ? "Hide words" : "Edit words"}
                                  </span>
                                </button>
                              ) : (
                                <span className="rounded-md bg-page px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                                  Cue-level
                                </span>
                              )}

                              <button
                                type="button"
                                data-testid={`cue-${idx + 1}-timing-btn`}
                                aria-expanded={isTimingExpanded}
                                onClick={() =>
                                  setExpandedTimingCueIds((prev) => ({
                                    ...prev,
                                    [cue.id]: !prev[cue.id],
                                  }))
                                }
                                className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                                  isTimingExpanded
                                    ? "border-accent bg-accent text-page font-semibold"
                                    : "border-ink/12 bg-page text-ink-secondary hover:border-ink/25 hover:text-ink"
                                }`}
                              >
                                <Clock className="h-2.5 w-2.5" />
                                <span>Timing</span>
                              </button>

                              <button
                                type="button"
                                data-testid={`cue-${idx + 1}-play-btn`}
                                aria-label={`Play cue ${idx + 1}`}
                                onClick={() => {
                                  const el = mediaRef.current;
                                  if (el) {
                                    playUntilMsRef.current = cue.end_ms;
                                    el.currentTime = cue.start_ms / 1000;
                                    setCurrentTimeMs(cue.start_ms);
                                    void el.play().catch(() => {});
                                  }
                                }}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-ink/12 bg-page text-ink-secondary transition hover:border-ink/25 hover:text-ink"
                              >
                                <Play className="h-3 w-3 fill-current" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2">
                            <textarea
                              rows={2}
                              aria-label={`Cue ${idx + 1} text`}
                              value={cue.text}
                              onChange={(e) =>
                                updateCueText(cue.id, e.target.value)
                              }
                              className="w-full resize-none rounded-lg border border-ink/15 bg-page px-3 py-2 text-xs leading-relaxed text-ink transition placeholder:text-ink-muted focus:border-accent focus:outline-none"
                            />
                          </div>

                          {hasWordSync && isWordsExpanded && (
                            <div
                              data-testid={`cue-${idx + 1}-word-chips`}
                              aria-label={`Cue ${idx + 1} word timing`}
                              className="mt-2 rounded-lg border border-ink/10 bg-page p-2"
                            >
                              <div className="flex flex-wrap items-center gap-1">
                                {cue.words.map((word, wIdx) => {
                                  const isWordActive =
                                    isActive && activeWord?.id === word.id;
                                  const isWordPast =
                                    isActive && currentTimeMs >= word.end_ms;
                                  const isEditingThisWord =
                                    editingWord?.cueId === cue.id &&
                                    editingWord?.wordId === word.id;

                                  if (isEditingThisWord) {
                                    return (
                                      <span
                                        key={word.id}
                                        className="inline-flex items-center gap-1 rounded-md border border-accent bg-panel px-1 py-0.5"
                                      >
                                        <input
                                          type="text"
                                          autoFocus
                                          data-testid="inline-word-input"
                                          aria-label={`Edit word ${wIdx + 1} in cue ${idx + 1}`}
                                          value={editingWord.draft}
                                          onChange={(e) => {
                                            suspendFollowPlayback();
                                            setEditingWord({
                                              ...editingWord,
                                              draft: e.target.value,
                                            });
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitInlineWordEdit();
                                            } else if (e.key === "Escape") {
                                              e.preventDefault();
                                              setEditingWord(null);
                                            }
                                          }}
                                          className="w-24 bg-transparent text-xs font-semibold text-ink focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          data-testid="inline-word-save-btn"
                                          aria-label="Save word edit"
                                          onClick={commitInlineWordEdit}
                                          className="inline-flex h-5 w-5 items-center justify-center rounded bg-accent text-page"
                                        >
                                          <Check className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Cancel word edit"
                                          onClick={() => setEditingWord(null)}
                                          className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-muted hover:text-ink"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </span>
                                    );
                                  }

                                  return (
                                    <span
                                      key={word.id}
                                      className="inline-flex items-center"
                                    >
                                      <button
                                        type="button"
                                        data-testid={`cue-${idx + 1}-word-${wIdx + 1}`}
                                        data-active-word={
                                          isWordActive ? "true" : "false"
                                        }
                                        onClick={() =>
                                          seekToMs(word.start_ms, true)
                                        }
                                        onDoubleClick={() => {
                                          suspendFollowPlayback();
                                          setEditingWord({
                                            cueId: cue.id,
                                            wordId: word.id,
                                            draft: word.text,
                                          });
                                        }}
                                        title={`Seek to ${formatMsClock(word.start_ms)} (double-click to edit)`}
                                        className={`rounded-md px-1.5 py-0.5 text-xs transition ${
                                          isWordActive
                                            ? "bg-accent font-semibold text-page"
                                            : isWordPast
                                              ? "bg-track/70 text-ink"
                                              : "text-ink-secondary hover:bg-elevated hover:text-ink"
                                        }`}
                                      >
                                        {word.text}
                                      </button>
                                      {isWordActive && (
                                        <button
                                          type="button"
                                          data-testid={`edit-active-word-btn-${idx + 1}`}
                                          aria-label={`Edit timed word ${word.text}`}
                                          onClick={() => {
                                            suspendFollowPlayback();
                                            setEditingWord({
                                              cueId: cue.id,
                                              wordId: word.id,
                                              draft: word.text,
                                            });
                                          }}
                                          className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded bg-elevated text-ink-secondary hover:bg-accent hover:text-page"
                                        >
                                          <Pencil className="h-2.5 w-2.5" />
                                        </button>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                              <p className="mt-1.5 text-[10px] text-ink-muted">
                                Click word to seek · Double-click word to edit
                              </p>
                            </div>
                          )}

                          {isTimingExpanded && (
                            <div
                              data-testid={`cue-${idx + 1}-timing-panel`}
                              className="mt-2 space-y-2 rounded-lg border border-ink/10 bg-page p-2"
                            >
                              <div className="grid grid-cols-2 gap-2">
                                <label className="flex items-center justify-between gap-2 rounded-lg border border-ink/12 bg-panel px-2.5 py-1 text-[11px] text-ink-muted focus-within:border-accent">
                                  <span className="shrink-0 font-medium">
                                    Start (s)
                                  </span>
                                  <input
                                    type="number"
                                    step="0.05"
                                    min="0"
                                    max={(clipDurationMs / 1000).toFixed(2)}
                                    aria-label={`Cue ${idx + 1} start seconds`}
                                    value={(cue.start_ms / 1000).toFixed(2)}
                                    onChange={(e) =>
                                      updateCueTiming(
                                        cue.id,
                                        "start_ms",
                                        e.target.value
                                      )
                                    }
                                    className="w-16 bg-transparent text-right font-mono text-xs tabular-nums text-ink focus:outline-none"
                                  />
                                </label>

                                <label className="flex items-center justify-between gap-2 rounded-lg border border-ink/12 bg-panel px-2.5 py-1 text-[11px] text-ink-muted focus-within:border-accent">
                                  <span className="shrink-0 font-medium">
                                    End (s)
                                  </span>
                                  <input
                                    type="number"
                                    step="0.05"
                                    min="0"
                                    max={(clipDurationMs / 1000).toFixed(2)}
                                    aria-label={`Cue ${idx + 1} end seconds`}
                                    value={(cue.end_ms / 1000).toFixed(2)}
                                    onChange={(e) =>
                                      updateCueTiming(
                                        cue.id,
                                        "end_ms",
                                        e.target.value
                                      )
                                    }
                                    className="w-16 bg-transparent text-right font-mono text-xs tabular-nums text-ink focus:outline-none"
                                  />
                                </label>
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-ink-muted">
                                  Duration:{" "}
                                  {(
                                    (cue.end_ms - cue.start_ms) /
                                    1000
                                  ).toFixed(2)}
                                  s
                                </span>
                                <button
                                  type="button"
                                  onClick={openTimelineView}
                                  className="font-medium text-accent-hover transition hover:underline"
                                >
                                  Adjust on waveform →
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="mt-2.5 text-[11px] text-ink-muted">
                  {isSampleMode
                    ? "Sample edits stay local in your browser. Download an SRT anytime."
                    : "Select a cue to seek and edit inline. Changes autosave automatically."}
                </p>
              </div>
              </section>

              {/* TASK 2: STYLE & PRESETS */}
              <aside
                id="editor-panel-style"
                role="tabpanel"
                aria-labelledby="editor-tab-style"
                data-testid="panel-style"
                className={`cc-panel-enter studio-scroll min-w-0 flex-1 flex-col lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 ${
                  mobileTab === "style" ? "flex" : "hidden"
                } ${desktopTask === "style" ? "lg:flex" : "lg:hidden"}`}
              >
                <StudioStylePanel
                  style={style}
                  onUpdateStyle={updateStyle}
                  subtitle={isSampleMode ? "Local preview" : "Live preview"}
                  showSafeArea={showSafeArea}
                  onToggleSafeArea={(next) =>
                    setPreviewGuide(next ? "reels" : "off")
                  }
                  enablePersonalPresets={!isSampleMode}
                  personalPresets={personalPresets}
                  onPersonalPresetsChange={setPersonalPresets}
                  sampleCaptionText={selectedCue?.text || activeCue?.text || ""}
                />
              </aside>

              {/* TASK 3: TIMING CONTROLS (Desktop — paired with bottom waveform dock) */}
              <section
                id="editor-panel-timing"
                role="tabpanel"
                aria-labelledby="desktop-tab-timing"
                data-testid="panel-timing"
                className={`cc-panel-enter studio-scroll hidden min-w-0 flex-1 flex-col lg:min-h-0 lg:overflow-y-auto ${
                  desktopTask === "timing" ? "lg:flex" : "lg:hidden"
                }`}
              >
                <div className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-panel p-3.5 lg:h-full">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight text-ink">
                        Cue timing
                      </h2>
                      <p className="text-[11px] text-ink-muted">
                        Fine-tune start, end, split, or drag on the waveform below.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="timing-dock-toggle"
                      onClick={() => setDesktopTimelineDockOpen((v) => !v)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        desktopTimelineDockOpen
                          ? "border-accent/50 bg-accent-soft text-accent-hover"
                          : "border-ink/15 bg-page text-ink-secondary hover:text-ink"
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      <span>{desktopTimelineDockOpen ? "Waveform open" : "Show waveform"}</span>
                    </button>
                  </div>

                  {selectedCue ? (
                    <>
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-page px-3 py-2">
                        <span className="font-mono text-xs font-semibold text-accent-hover">
                          Cue #{Math.max(1, effectiveSelectedIndex + 1)} of {cues.length}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const prev = cues[effectiveSelectedIndex - 1];
                              if (prev) handleSelectTimelineCue(prev.id, prev.start_ms);
                            }}
                            disabled={effectiveSelectedIndex <= 0}
                            className="rounded-md border border-ink/12 bg-panel px-2 py-0.5 text-[11px] font-medium text-ink-secondary transition hover:text-ink disabled:opacity-40"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            onClick={() => void playSelectedCue()}
                            className="rounded-md border border-accent/40 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-hover transition hover:bg-accent hover:text-page"
                          >
                            Replay line
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = cues[effectiveSelectedIndex + 1];
                              if (next) handleSelectTimelineCue(next.id, next.start_ms);
                            }}
                            disabled={effectiveSelectedIndex >= cues.length - 1}
                            className="rounded-md border border-ink/12 bg-panel px-2 py-0.5 text-[11px] font-medium text-ink-secondary transition hover:text-ink disabled:opacity-40"
                          >
                            Next
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="timing-pane-cue-text"
                          className="block text-[11px] font-medium text-ink-secondary"
                        >
                          Selected line
                        </label>
                        <textarea
                          id="timing-pane-cue-text"
                          rows={2}
                          value={selectedCue.text}
                          onChange={(e) => updateCueText(selectedCue.id, e.target.value)}
                          className="w-full resize-none rounded-xl border border-ink/12 bg-page px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-ink/10 bg-page p-2.5">
                          <div className="flex items-center justify-between text-[11px] text-ink-muted">
                            <span>Start (sec)</span>
                            <span className="font-mono text-[10px]">
                              {formatMsClock(selectedCue.start_ms)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Nudge start 100ms earlier"
                              onClick={() =>
                                updateCueTiming(
                                  selectedCue.id,
                                  "start_ms",
                                  (Math.max(0, selectedCue.start_ms - 100) / 1000).toFixed(2)
                                )
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel font-mono text-xs text-ink-secondary hover:text-ink"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              max={(clipDurationMs / 1000).toFixed(2)}
                              aria-label="Timing panel start seconds"
                              value={(selectedCue.start_ms / 1000).toFixed(2)}
                              onChange={(e) =>
                                updateCueTiming(selectedCue.id, "start_ms", e.target.value)
                              }
                              className="min-w-0 flex-1 bg-transparent text-center font-mono text-xs tabular-nums text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label="Nudge start 100ms later"
                              onClick={() =>
                                updateCueTiming(
                                  selectedCue.id,
                                  "start_ms",
                                  ((selectedCue.start_ms + 100) / 1000).toFixed(2)
                                )
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel font-mono text-xs text-ink-secondary hover:text-ink"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl border border-ink/10 bg-page p-2.5">
                          <div className="flex items-center justify-between text-[11px] text-ink-muted">
                            <span>End (sec)</span>
                            <span className="font-mono text-[10px]">
                              {formatMsClock(selectedCue.end_ms)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Nudge end 100ms earlier"
                              onClick={() =>
                                updateCueTiming(
                                  selectedCue.id,
                                  "end_ms",
                                  (Math.max(0, selectedCue.end_ms - 100) / 1000).toFixed(2)
                                )
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel font-mono text-xs text-ink-secondary hover:text-ink"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              max={(clipDurationMs / 1000).toFixed(2)}
                              aria-label="Timing panel end seconds"
                              value={(selectedCue.end_ms / 1000).toFixed(2)}
                              onChange={(e) =>
                                updateCueTiming(selectedCue.id, "end_ms", e.target.value)
                              }
                              className="min-w-0 flex-1 bg-transparent text-center font-mono text-xs tabular-nums text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label="Nudge end 100ms later"
                              onClick={() =>
                                updateCueTiming(
                                  selectedCue.id,
                                  "end_ms",
                                  ((selectedCue.end_ms + 100) / 1000).toFixed(2)
                                )
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink/12 bg-panel font-mono text-xs text-ink-secondary hover:text-ink"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <p className="mt-auto text-[11px] text-ink-muted">
                        Duration:{" "}
                        <span className="font-mono text-ink-secondary">
                          {((selectedCue.end_ms - selectedCue.start_ms) / 1000).toFixed(2)}s
                        </span>{" "}
                        · Drag cue edges on the waveform below for visual alignment.
                      </p>
                    </>
                  ) : (
                    <p className="rounded-xl border border-ink/10 bg-page p-3 text-xs text-ink-muted">
                      Select a caption cue on the waveform or in Captions to adjust its timing.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              CHILD 4: FOCUSED FULL-WIDTH TIMELINE (Mobile) OR COLLAPSIBLE BOTTOM DOCK (Desktop)
             ================================================================= */}
          {(viewMode === "timeline" || desktopTimelineDockOpen) && (
            <section
              aria-label="Caption timeline dock"
              data-testid="focused-timeline-view"
              className={`cc-panel-enter order-5 flex min-w-0 flex-col gap-2.5 ${
                viewMode === "editor"
                  ? "hidden lg:col-span-full lg:flex"
                  : "order-2"
              }`}
            >
              <EditorTimeline
                cues={cues}
                style={style}
                durationMs={clipDurationMs}
                currentTimeMs={currentTimeMs}
                activeCueId={activeCue?.id ?? null}
                selectedCueId={selectedCue?.id ?? null}
                audioSourceUrl={previewUrl}
                onSeekMs={seekToMs}
                onSelectCue={handleSelectTimelineCue}
                onPreviewCuesChange={handleTimelinePreviewCues}
                onCommitCuesChange={handleTimelineCommitCues}
                onSplitAtPlayhead={handleSplitAtPlayhead}
                canSplitAtPlayhead={canSplitAtPlayhead}
                onMergeSelectedWithNext={handleMergeSelectedWithNext}
                canMergeSelected={canMergeSelected}
                onPlaySelectedCue={() => void playSelectedCue()}
                canPlaySelectedCue={Boolean(selectedCue)}
              />

              {selectedCue && viewMode === "timeline" && (
                <div
                  data-testid="timeline-selected-cue-inspector"
                  className="rounded-2xl border border-ink/10 bg-panel p-3 sm:px-4 sm:py-3"
                >
                  <div className="grid grid-cols-1 items-center gap-2.5 lg:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded-lg bg-inset px-2 py-1 font-mono text-xs font-semibold text-ink">
                        Cue #{Math.max(1, effectiveSelectedIndex + 1)}
                      </span>
                      <input
                        type="text"
                        aria-label="Selected timeline cue text"
                        value={selectedCue.text}
                        onChange={(e) =>
                          updateCueText(selectedCue.id, e.target.value)
                        }
                        className="min-w-0 flex-1 rounded-xl border border-ink/12 bg-page px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                      <div className="flex items-center gap-1 rounded-xl border border-ink/12 bg-page px-2 py-1 text-xs text-ink-muted focus-within:border-accent">
                        <span className="font-medium">Start</span>
                        <button
                          type="button"
                          data-testid="timeline-nudge-start-back"
                          aria-label="Move cue start 100ms earlier"
                          onClick={() =>
                            updateCueTiming(
                              selectedCue.id,
                              "start_ms",
                              ((Math.max(0, selectedCue.start_ms - 100)) / 1000).toFixed(2)
                            )
                          }
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-panel font-mono text-[11px] text-ink-secondary hover:text-ink"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max={(clipDurationMs / 1000).toFixed(2)}
                          data-testid="timeline-start-seconds-input"
                          aria-label="Selected cue start seconds"
                          value={(selectedCue.start_ms / 1000).toFixed(2)}
                          onChange={(e) =>
                            updateCueTiming(
                              selectedCue.id,
                              "start_ms",
                              e.target.value
                            )
                          }
                          className="w-14 bg-transparent text-right font-mono text-xs tabular-nums text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          data-testid="timeline-nudge-start-fwd"
                          aria-label="Move cue start 100ms later"
                          onClick={() =>
                            updateCueTiming(
                              selectedCue.id,
                              "start_ms",
                              ((selectedCue.start_ms + 100) / 1000).toFixed(2)
                            )
                          }
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-panel font-mono text-[11px] text-ink-secondary hover:text-ink"
                        >
                          +
                        </button>
                      </div>

                      <div className="flex items-center gap-1 rounded-xl border border-ink/12 bg-page px-2 py-1 text-xs text-ink-muted focus-within:border-accent">
                        <span className="font-medium">End</span>
                        <button
                          type="button"
                          data-testid="timeline-nudge-end-back"
                          aria-label="Move cue end 100ms earlier"
                          onClick={() =>
                            updateCueTiming(
                              selectedCue.id,
                              "end_ms",
                              ((Math.max(0, selectedCue.end_ms - 100)) / 1000).toFixed(2)
                            )
                          }
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-panel font-mono text-[11px] text-ink-secondary hover:text-ink"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max={(clipDurationMs / 1000).toFixed(2)}
                          data-testid="timeline-end-seconds-input"
                          aria-label="Selected cue end seconds"
                          value={(selectedCue.end_ms / 1000).toFixed(2)}
                          onChange={(e) =>
                            updateCueTiming(
                              selectedCue.id,
                              "end_ms",
                              e.target.value
                            )
                          }
                          className="w-14 bg-transparent text-right font-mono text-xs tabular-nums text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          data-testid="timeline-nudge-end-fwd"
                          aria-label="Move cue end 100ms later"
                          onClick={() =>
                            updateCueTiming(
                              selectedCue.id,
                              "end_ms",
                              ((Math.min(clipDurationMs, selectedCue.end_ms + 100)) / 1000).toFixed(2)
                            )
                          }
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-panel font-mono text-[11px] text-ink-secondary hover:text-ink"
                        >
                          +
                        </button>
                      </div>

                      <span className="hidden rounded-lg bg-inset px-2 py-1.5 font-mono text-[11px] tabular-nums text-ink-secondary sm:inline-block">
                        {(
                          (selectedCue.end_ms - selectedCue.start_ms) /
                          1000
                        ).toFixed(2)}
                        s
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* PERSISTENT SLIM DESKTOP BOTTOM TIMELINE DOCK STRIP (visible in Advanced tools mode) */}
        {viewMode === "editor" && advancedToolsOpen && (
          <div
            data-testid="desktop-timeline-dock-bar"
            className="mt-2 hidden shrink-0 items-center justify-between gap-3 rounded-xl border border-ink/10 bg-panel px-3 py-1.5 lg:flex"
          >
            <button
              type="button"
              data-testid="desktop-timeline-dock-toggle"
              aria-expanded={desktopTimelineDockOpen}
              onClick={() => setDesktopTimelineDockOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                desktopTimelineDockOpen
                  ? "border-accent bg-accent text-page"
                  : "border-ink/15 bg-page text-ink hover:border-ink/30"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {desktopTimelineDockOpen ? "Collapse timeline" : "Timeline"}
              </span>
              <ChevronUp
                className={`h-3.5 w-3.5 transition-transform ${
                  desktopTimelineDockOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-100"
                  style={{ width: `${playheadProgressPct}%` }}
                />
              </div>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-secondary">
                {formatMsClock(currentTimeMs)} / {formatMsClock(clipDurationMs)}
              </span>
            </div>

            <span className="shrink-0 font-mono text-[11px] text-ink-muted">
              {cues.length > 0
                ? `Cue #${Math.max(1, effectiveSelectedIndex + 1)}/${cues.length}`
                : "No cues"}
            </span>
          </div>
        )}
      </main>

      <StudioCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={commandPaletteActions}
      />

      <GeminiCaptionAssistantModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        projectId={projectId}
        isSampleMode={isSampleMode}
        projectTitle={projectTitle}
        cues={cues}
        onApplyCaptionUpdates={applyAiCaptionUpdates}
      />

      {!isSampleMode && projectId && (
        <ProjectExportModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          projectId={projectId}
          projectTitle={projectTitle}
          mediaKind={mediaKind}
          sourceWidth={sourceWidth}
          sourceHeight={sourceHeight}
          sourceRotationDeg={sourceRotationDeg}
          savedRevisionId={savedRevisionId}
          savedRevisionNumber={revisionNumber}
          hasUnsavedChanges={saveStatus !== "saved"}
          saveStatus={saveStatus}
          jobs={exportJobs}
          loadingList={loadingExports}
          onJobsUpdated={setExportJobs}
          onRefreshJobs={fetchProjectExports}
          initialTier={exportModalInitialTier}
          initialView={exportModalInitialView}
          captionCount={cues.length}
          previewCaptionText={activeCue?.text ?? cues[0]?.text ?? null}
          captionStyle={style}
          isPlaying={isPlaying}
          currentTimeMs={currentTimeMs}
          clipDurationMs={clipDurationMs}
          onTogglePlay={() => void togglePlay()}
          getPreviewVideoElement={() =>
            mediaRef.current instanceof HTMLVideoElement
              ? mediaRef.current
              : null
          }
        />
      )}
    </div>
  );
}
