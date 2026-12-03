"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileCode2,
  FileText,
  Film,
  Layers,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  X,
} from "lucide-react";
import { CAPTION_FONTS, type CaptionStyleConfig } from "@/lib/caption-editor";
import {
  buildExportFilename,
  computeDisplaySourceDimensions,
  formatResolutionTierLabel,
  getDefaultResolutionTier,
  getResolutionOptionsForSource,
  type ExportJobRow,
  type ExportResolutionTier,
} from "@/lib/exports";
import {
  FCPXML_SCHEMA_VERSION,
  SUPPORTED_FRAME_RATES,
  type SupportedFrameRateKey,
} from "@/lib/fcpxml";
import { formatBytes } from "@/lib/uploads";

const FCPXML_EXPORT_ENABLED =
  process.env.NEXT_PUBLIC_FCPXML_EXPORT_ENABLED === "true";
const FCPXML_FRAME_RATE_LIST = Object.values(SUPPORTED_FRAME_RATES);

type ExportChoice = "mp4" | "srt" | "mov_alpha";
type ModalView = "new" | "history";

export interface ProjectExportModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  mediaKind: "video" | "audio";
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  sourceRotationDeg?: number | null;
  savedRevisionId: string | null;
  savedRevisionNumber: number;
  hasUnsavedChanges: boolean;
  saveStatus: "saved" | "saving" | "error" | "conflict";
  jobs: ExportJobRow[];
  loadingList: boolean;
  onJobsUpdated: (nextJobs: ExportJobRow[]) => void;
  onRefreshJobs: () => Promise<void>;
  initialTier?: ExportResolutionTier | null;
  initialView?: ModalView;
  // Read-only preview wiring (reuses editor's single player, mounts no second media element)
  captionCount?: number;
  previewCaptionText?: string | null;
  captionStyle?: CaptionStyleConfig | null;
  isPlaying?: boolean;
  currentTimeMs?: number;
  clipDurationMs?: number;
  onTogglePlay?: () => void;
  getPreviewVideoElement?: () => HTMLVideoElement | null;
}

function formatClock(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function StatusBadge({
  job,
  testIdPrefix,
}: {
  job: ExportJobRow;
  testIdPrefix?: string;
}) {
  const testId = testIdPrefix
    ? `${testIdPrefix}-${job.resolution_tier || job.format}`
    : undefined;

  if (job.status === "queued") {
    return (
      <span
        data-testid={testId}
        data-status="queued"
        className="inline-flex items-center gap-1 rounded-full border border-[#7C9BB8]/35 bg-[#5C7C99]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#C3D7EA]"
      >
        <Clock className="h-3 w-3" />
        <span>Queued</span>
      </span>
    );
  }
  if (job.status === "rendering") {
    return (
      <span
        data-testid={testId}
        data-status="rendering"
        className="inline-flex items-center gap-1 rounded-full border border-[#7C9BB8]/50 bg-[#5C7C99]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#E4EFFA]"
      >
        <Loader2 className="h-3 w-3 animate-spin" />
        <span>Rendering</span>
      </span>
    );
  }
  if (job.status === "ready") {
    return (
      <span
        data-testid={testId}
        data-status="ready"
        className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200"
      >
        <CheckCircle2 className="h-3 w-3" />
        <span>Ready</span>
      </span>
    );
  }
  return (
    <span
      data-testid={testId}
      data-status="failed"
      className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200"
    >
      <AlertCircle className="h-3 w-3" />
      <span>Failed</span>
    </span>
  );
}

function getActionableFailureText(job: ExportJobRow): string {
  const code = job.error_code ?? "";
  if (code === "bounds_exceeded") {
    return "The rendered output exceeded size or runtime limits. Try a lower resolution tier and retry.";
  }
  if (code === "corrupt_media") {
    return "Source media could not be read cleanly for export. Re-upload the source file or try another resolution.";
  }
  if (code === "storage_error") {
    return "Temporary storage error while reading media or saving the export. Retry to run the export again.";
  }
  if (code === "render_failed") {
    return (
      job.error_message ||
      "Video rendering failed while encoding captions. Retry or try a different resolution."
    );
  }
  return (
    job.error_message ||
    "Export could not finish. Retry to queue a fresh render attempt."
  );
}

function hexToRgba(hex: string, opacityPct: number): string {
  const alpha = Math.max(0, Math.min(100, opacityPct)) / 100;
  const clean = hex.replace("#", "").trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(13, 15, 18, ${alpha})`;
}

function formatCaptionPreviewText(
  raw: string,
  casing?: CaptionStyleConfig["casing"]
): string {
  if (casing === "uppercase") return raw.toUpperCase();
  if (casing === "lowercase") return raw.toLowerCase();
  return raw;
}

export function ProjectExportModal({
  open,
  onClose,
  projectId,
  projectTitle,
  mediaKind,
  sourceWidth = null,
  sourceHeight = null,
  sourceRotationDeg = 0,
  savedRevisionId,
  savedRevisionNumber,
  hasUnsavedChanges,
  saveStatus,
  jobs,
  loadingList,
  onJobsUpdated,
  onRefreshJobs,
  initialTier = null,
  initialView = "new",
  captionCount,
  previewCaptionText = null,
  captionStyle = null,
  isPlaying = false,
  currentTimeMs = 0,
  clipDurationMs = 0,
  onTogglePlay,
  getPreviewVideoElement,
}: ProjectExportModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolutionOptions = useMemo(
    () =>
      getResolutionOptionsForSource({
        mediaKind,
        sourceWidth,
        sourceHeight,
        sourceRotationDeg,
      }),
    [mediaKind, sourceWidth, sourceHeight, sourceRotationDeg]
  );

  const defaultTier = useMemo(
    () => getDefaultResolutionTier(resolutionOptions),
    [resolutionOptions]
  );

  const displaySource = useMemo(
    () =>
      computeDisplaySourceDimensions({
        mediaKind,
        sourceWidth,
        sourceHeight,
        sourceRotationDeg,
      }),
    [mediaKind, sourceWidth, sourceHeight, sourceRotationDeg]
  );

  const [view, setView] = useState<ModalView>(initialView);
  const [selectedFormat, setSelectedFormat] = useState<ExportChoice>("mp4");
  const [selectedTier, setSelectedTier] =
    useState<ExportResolutionTier>(defaultTier);
  const [submittingExport, setSubmittingExport] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [exportingSrt, setExportingSrt] = useState(false);
  const [fcpxmlFps, setFcpxmlFps] = useState<SupportedFrameRateKey>("29.97");
  const [exportingFcpxml, setExportingFcpxml] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [highlightedJobId, setHighlightedJobId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<
    "ready" | "loading" | "unavailable" | "audio"
  >(mediaKind === "audio" ? "audio" : "loading");

  // Reset modal state and refresh jobs on open
  useEffect(() => {
    if (!open) return;
    setError(null);
    setView(initialView);
    setHighlightedJobId(null);
    if (
      initialTier &&
      resolutionOptions.some((o) => o.tier === initialTier && o.enabled)
    ) {
      setSelectedTier(initialTier);
    }
    void onRefreshJobs();
  }, [open, initialTier, initialView, resolutionOptions, onRefreshJobs]);

  // Mirror Studio's single <video> element onto our preview <canvas> (zero second player)
  useEffect(() => {
    if (!open || view !== "new") return;
    if (mediaKind === "audio") {
      setPreviewState("audio");
      return;
    }

    const video = getPreviewVideoElement?.() ?? null;
    if (!video) {
      setPreviewState("unavailable");
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const drawFrame = (): boolean => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return false;
      if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        return false;
      }
      const maxSide = 540;
      const scale = Math.min(
        1,
        maxSide / Math.max(video.videoWidth, video.videoHeight)
      );
      const targetW = Math.max(2, Math.round(video.videoWidth * scale));
      const targetH = Math.max(2, Math.round(video.videoHeight * scale));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return false;
      try {
        ctx.drawImage(video, 0, 0, targetW, targetH);
        return true;
      } catch {
        return false;
      }
    };

    const syncOnce = () => {
      if (cancelled) return;
      if (drawFrame()) {
        setPreviewState("ready");
      } else if (video.error) {
        setPreviewState("unavailable");
      } else {
        setPreviewState("loading");
      }
    };

    syncOnce();

    const onMediaFrame = () => syncOnce();
    const onMediaError = () => {
      if (!cancelled) setPreviewState("unavailable");
    };
    video.addEventListener("loadeddata", onMediaFrame);
    video.addEventListener("canplay", onMediaFrame);
    video.addEventListener("seeked", onMediaFrame);
    video.addEventListener("timeupdate", onMediaFrame);
    video.addEventListener("error", onMediaError);

    const tick = () => {
      if (cancelled) return;
      if (!video.paused && !video.ended) {
        if (drawFrame()) setPreviewState("ready");
        rafId = window.requestAnimationFrame(tick);
      }
    };
    if (isPlaying) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      video.removeEventListener("loadeddata", onMediaFrame);
      video.removeEventListener("canplay", onMediaFrame);
      video.removeEventListener("seeked", onMediaFrame);
      video.removeEventListener("timeupdate", onMediaFrame);
      video.removeEventListener("error", onMediaError);
    };
  }, [open, view, mediaKind, isPlaying, getPreviewVideoElement]);

  // Scroll highlighted job into view when jumping from "View export status"
  useEffect(() => {
    if (!open || view !== "history" || !highlightedJobId) return;
    const el = dialogRef.current?.querySelector(
      `[data-testid="export-history-item-${highlightedJobId}"]`
    );
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [open, view, highlightedJobId]);

  // Sync default tier when source options change
  useEffect(() => {
    const currentOpt = resolutionOptions.find(
      (o) => o.tier === selectedTier && o.enabled
    );
    if (!currentOpt) {
      setSelectedTier(defaultTier);
    }
  }, [resolutionOptions, selectedTier, defaultTier]);

  // Focus management: focus into dialog on open, restore previous focus on close
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const raf = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(raf);
      const prev = previousFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [open]);

  // Escape to close + Tab focus trap inside dialog
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const activeJobsCount = useMemo(
    () =>
      jobs.filter((j) => j.status === "queued" || j.status === "rendering")
        .length,
    [jobs]
  );

  // Tick every 2s while open and any job is queued so wait notices stay accurate
  useEffect(() => {
    if (!open || activeJobsCount === 0) return;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 2000);
    return () => clearInterval(timer);
  }, [open, activeJobsCount]);

  const currentRevMp4JobsByTier = useMemo(() => {
    const map: Partial<Record<ExportResolutionTier, ExportJobRow>> = {};
    if (!savedRevisionId) return map;
    for (const job of jobs) {
      if (job.revision_id === savedRevisionId && job.format === "mp4") {
        const tier = (job.resolution_tier || "1080p") as ExportResolutionTier;
        if (!map[tier]) map[tier] = job;
      }
    }
    return map;
  }, [jobs, savedRevisionId]);

  const currentRevMovJob = useMemo(() => {
    if (!savedRevisionId) return null;
    return (
      jobs.find(
        (j) => j.revision_id === savedRevisionId && j.format === "mov_alpha"
      ) ?? null
    );
  }, [jobs, savedRevisionId]);

  const selectedOption = useMemo(
    () =>
      resolutionOptions.find((o) => o.tier === selectedTier) ??
      resolutionOptions.find((o) => o.enabled) ??
      resolutionOptions[0],
    [resolutionOptions, selectedTier]
  );

  const selectedMp4Job = currentRevMp4JobsByTier[selectedTier] ?? null;

  const canExportCurrentDraft =
    !hasUnsavedChanges && saveStatus === "saved" && Boolean(savedRevisionId);

  const requestRenderExport = useCallback(
    async (
      format: "mp4" | "mov_alpha",
      tier?: ExportResolutionTier,
      retryJobId?: string
    ) => {
      if (!canExportCurrentDraft || !savedRevisionId) return;
      if (submittingExport || retryingJobId) return;

      if (retryJobId) {
        setRetryingJobId(retryJobId);
      } else {
        setSubmittingExport(true);
      }
      setError(null);

      try {
        const res = await fetch(`/api/projects/${projectId}/exports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            revisionId: savedRevisionId,
            format,
            ...(format === "mp4" && tier ? { resolutionTier: tier } : {}),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(
            data.error ||
              (format === "mp4"
                ? "Could not start MP4 export."
                : "Could not start transparent overlay export.")
          );
          return;
        }

        const nextJob = data.job as ExportJobRow;
        onJobsUpdated([nextJob, ...jobs.filter((j) => j.id !== nextJob.id)]);
        setView("history");
      } catch {
        setError(
          format === "mp4"
            ? "Network error while requesting MP4 export."
            : "Network error while requesting transparent overlay export."
        );
      } finally {
        setSubmittingExport(false);
        setRetryingJobId(null);
      }
    },
    [
      canExportCurrentDraft,
      savedRevisionId,
      submittingExport,
      retryingJobId,
      projectId,
      jobs,
      onJobsUpdated,
    ]
  );

  const downloadExport = useCallback(async (job: ExportJobRow) => {
    setDownloadingId(job.id);
    setError(null);

    try {
      const res = await fetch(`/api/exports/${job.id}/download`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.signedUrl) {
        setError(
          data.error ||
            "Could not create download link. Your rendered export is still saved — try downloading again."
        );
        return;
      }

      const link = document.createElement("a");
      link.href = data.signedUrl as string;
      link.download =
        (data.filename as string) ||
        job.output_filename ||
        buildExportFilename(
          "clipcaptions",
          job.revision_number,
          job.format,
          job.resolution_tier
        );
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setError(
        "Network error while starting download. Your rendered export is still available — try again."
      );
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const downloadSrt = useCallback(async () => {
    if (!canExportCurrentDraft || !savedRevisionId || exportingSrt) return;

    setExportingSrt(true);
    setError(null);

    try {
      const params = new URLSearchParams({ revisionId: savedRevisionId });
      const res = await fetch(
        `/api/projects/${projectId}/exports/srt?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          (typeof data.error === "string" && data.error) ||
            "Could not download Editable captions (.srt). Save your edits and try again."
        );
        return;
      }

      const srtText = await res.text();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename =
        filenameMatch?.[1] ||
        buildExportFilename(projectTitle, savedRevisionNumber, "srt");

      const blob = new Blob([srtText], {
        type: "application/x-subrip;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Network error while downloading Editable captions (.srt).");
    } finally {
      setExportingSrt(false);
    }
  }, [
    canExportCurrentDraft,
    savedRevisionId,
    exportingSrt,
    projectId,
    projectTitle,
    savedRevisionNumber,
  ]);

  const downloadFcpxml = useCallback(async () => {
    if (
      !FCPXML_EXPORT_ENABLED ||
      !canExportCurrentDraft ||
      !savedRevisionId ||
      exportingFcpxml
    ) {
      return;
    }

    setExportingFcpxml(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        revisionId: savedRevisionId,
        fps: fcpxmlFps,
      });
      const res = await fetch(
        `/api/projects/${projectId}/exports/fcpxml?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          (typeof data.error === "string" && data.error) ||
            "Could not generate Final Cut Pro XML (.fcpxml). Use Editable captions (.srt) instead."
        );
        return;
      }

      const xmlText = await res.text();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename =
        filenameMatch?.[1] || `clipcaptions-rev${savedRevisionNumber}.fcpxml`;

      const blob = new Blob([xmlText], {
        type: "application/xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Network error while exporting Final Cut Pro XML (.fcpxml).");
    } finally {
      setExportingFcpxml(false);
    }
  }, [
    canExportCurrentDraft,
    savedRevisionId,
    exportingFcpxml,
    fcpxmlFps,
    projectId,
    savedRevisionNumber,
  ]);

  if (!open) return null;

  const mp4Filename = buildExportFilename(
    projectTitle,
    savedRevisionNumber,
    "mp4",
    selectedOption?.tier ?? selectedTier
  );
  const srtFilename = buildExportFilename(
    projectTitle,
    savedRevisionNumber,
    "srt"
  );
  const movFilename = buildExportFilename(
    projectTitle,
    savedRevisionNumber,
    "mov_alpha"
  );

  const isPortrait =
    displaySource.height > displaySource.width || mediaKind === "audio";
  const previewText = previewCaptionText
    ? formatCaptionPreviewText(previewCaptionText, captionStyle?.casing)
    : "Your saved caption style";

  const selectedMp4Active =
    selectedMp4Job?.status === "queued" ||
    selectedMp4Job?.status === "rendering";
  const currentMovActive =
    currentRevMovJob?.status === "queued" ||
    currentRevMovJob?.status === "rendering";

  const handlePrimaryAction = () => {
    if (selectedFormat === "mp4") {
      if (selectedMp4Job?.status === "ready") {
        void downloadExport(selectedMp4Job);
      } else if (selectedMp4Active && selectedMp4Job) {
        setHighlightedJobId(selectedMp4Job.id);
        setView("history");
      } else if (selectedOption?.enabled) {
        void requestRenderExport("mp4", selectedOption.tier);
      }
      return;
    }
    if (selectedFormat === "srt") {
      void downloadSrt();
      return;
    }
    if (selectedFormat === "mov_alpha") {
      if (currentRevMovJob?.status === "ready") {
        void downloadExport(currentRevMovJob);
      } else if (currentMovActive && currentRevMovJob) {
        setHighlightedJobId(currentRevMovJob.id);
        setView("history");
      } else {
        void requestRenderExport("mov_alpha");
      }
    }
  };

  const primaryButtonLabel =
    selectedFormat === "mp4"
      ? selectedMp4Job?.status === "ready"
        ? "Download MP4"
        : selectedMp4Active
          ? "View export status"
          : "Export MP4"
      : selectedFormat === "srt"
        ? "Download SRT"
        : currentRevMovJob?.status === "ready"
          ? "Download MOV"
          : currentMovActive
            ? "View export status"
            : "Export overlay";

  const primaryButtonDisabled =
    selectedFormat === "mp4"
      ? selectedMp4Job?.status === "ready"
        ? downloadingId === selectedMp4Job.id
        : selectedMp4Active
          ? false
          : !canExportCurrentDraft ||
            !selectedOption?.enabled ||
            submittingExport
      : selectedFormat === "srt"
        ? !canExportCurrentDraft || exportingSrt
        : currentRevMovJob?.status === "ready"
          ? downloadingId === currentRevMovJob.id
          : currentMovActive
            ? false
            : !canExportCurrentDraft || submittingExport;

  const primaryButtonLoading =
    (selectedFormat === "mp4" &&
      (submittingExport ||
        (selectedMp4Job?.status === "ready" &&
          downloadingId === selectedMp4Job.id))) ||
    (selectedFormat === "srt" && exportingSrt) ||
    (selectedFormat === "mov_alpha" &&
      (submittingExport ||
        (currentRevMovJob?.status === "ready" &&
          downloadingId === currentRevMovJob.id)));

  const primaryTestId =
    selectedFormat === "mp4"
      ? selectedMp4Job?.status === "ready"
        ? "export-download-mp4"
        : selectedMp4Active
          ? "export-view-status-btn"
          : "export-trigger-mp4"
      : selectedFormat === "srt"
        ? "export-download-srt"
        : currentRevMovJob?.status === "ready"
          ? "export-download-mov"
          : currentMovActive
            ? "export-view-status-btn"
            : "export-trigger-mov";

  const resolvedFontFamily = captionStyle?.fontFamily
    ? CAPTION_FONTS[captionStyle.fontFamily]?.cssFamily
    : undefined;
  const captionBgEnabled =
    captionStyle?.preset === "boxed" ||
    (captionStyle?.preset !== "clean" &&
      captionStyle?.backgroundEnabled !== false);
  const captionBgColor = captionBgEnabled
    ? hexToRgba(
        captionStyle?.backgroundColor || "#100E13",
        captionStyle?.backgroundOpacity ?? (captionStyle?.preset === "boxed" ? 75 : 60)
      )
    : "transparent";
  const captionOutlineStroke =
    captionStyle?.outlineWidth && captionStyle.outlineWidth > 0
      ? `${Math.min(2, captionStyle.outlineWidth * 0.5)}px ${captionStyle.outlineColor || "#0D0E12"}`
      : undefined;
  const captionLetterSpacing =
    captionStyle?.letterSpacing === "wide"
      ? "0.06em"
      : captionStyle?.letterSpacing === "tight"
        ? "-0.02em"
        : "normal";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
      data-testid="export-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="flex h-[100dvh] w-full flex-col overflow-hidden border border-white/10 bg-[#12151A] text-[#ECEFF4] shadow-[0_28px_90px_rgba(0,0,0,0.82)] sm:h-auto sm:max-h-[88vh] sm:max-w-[880px] sm:rounded-2xl"
      >
        {/* Sticky Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151920] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <h2
              id="export-dialog-title"
              className="text-base font-semibold tracking-tight text-[#F3F5F8]"
            >
              Export
            </h2>

            <div
              role="tablist"
              aria-label="Export views"
              className="inline-flex rounded-lg border border-white/10 bg-[#100E13] p-0.5 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "new"}
                data-testid="export-tab-new"
                onClick={() => setView("new")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  view === "new"
                    ? "bg-[#222832] text-[#F3F5F8]"
                    : "text-[#94A0B2] hover:text-[#ECEFF4]"
                }`}
              >
                New export
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "history"}
                data-testid="export-tab-history"
                onClick={() => setView("history")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  view === "history"
                    ? "bg-[#222832] text-[#F3F5F8]"
                    : "text-[#94A0B2] hover:text-[#ECEFF4]"
                }`}
              >
                <span>Export history</span>
                {jobs.length > 0 && (
                  <span className="rounded bg-white/10 px-1.5 py-0.2 font-mono text-[10px] tabular-nums text-[#D4DCE7]">
                    {jobs.length}
                  </span>
                )}
                {activeJobsCount > 0 && (
                  <span
                    data-testid="export-active-indicator"
                    aria-label={`${activeJobsCount} active export`}
                    className="h-2 w-2 rounded-full bg-[#7C9BB8] animate-pulse"
                  />
                )}
              </button>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            data-testid="export-close-btn"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1B2028] text-[#A8B2C1] transition hover:border-white/25 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#7C9BB8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {/* Unsaved / Conflict Notice */}
          {!canExportCurrentDraft && (
            <div
              role="alert"
              data-testid="export-unsaved-notice"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-3 text-xs text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div className="min-w-0">
                <p className="font-semibold">
                  Save your edits before exporting
                </p>
                <p className="mt-0.5 leading-relaxed text-amber-200/85">
                  {saveStatus === "saving"
                    ? "Autosave is finishing your latest edit. Wait for Saved in the header so your export uses that revision."
                    : saveStatus === "conflict"
                      ? "Resolve the save conflict in Studio first so your export starts from the intended saved revision."
                      : saveStatus === "error"
                        ? "Your latest edits could not be saved. Retry saving in Studio before exporting."
                        : "Save a caption revision in Studio before exporting."}
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              data-testid="export-error-banner"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          {view === "new" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
              {/* Left Column: Project Preview (reuses editor player, no second audio/video element) */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D6DDE7]">
                    Project preview
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#8D99AB]">
                    Rev #{savedRevisionNumber}
                  </span>
                </div>

                <div
                  data-testid="export-project-preview"
                  data-preview-state={previewState}
                  className="relative flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0B0D10]"
                  style={{
                    aspectRatio: isPortrait ? "9 / 14" : "16 / 10",
                    maxHeight: "320px",
                  }}
                >
                  {mediaKind === "video" && (
                    <canvas
                      ref={previewCanvasRef}
                      aria-label="Project preview frame"
                      className={`h-full w-full object-contain transition-opacity ${
                        previewState === "ready" ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  )}

                  {previewState !== "ready" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-b from-[#171C24] to-[#100E13] px-4 text-center">
                      {previewState === "loading" ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin text-[#7C9BB8]" />
                          <span className="text-[11px] font-medium text-[#9AA6B8]">
                            Loading preview...
                          </span>
                        </>
                      ) : previewState === "audio" ? (
                        <>
                          <Film className="h-6 w-6 text-[#6B7A90]" />
                          <span className="text-[11px] font-medium text-[#9AA6B8]">
                            Audio-only project
                          </span>
                        </>
                      ) : (
                        <>
                          <Film className="h-6 w-6 text-[#6B7A90]" />
                          <span className="text-[11px] font-medium text-[#9AA6B8]">
                            Preview frame unavailable
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Saved Caption Style Preview Overlay */}
                  <div
                    className="pointer-events-none absolute inset-x-3 flex justify-center"
                    style={{
                      bottom: `${Math.max(8, Math.min(72, captionStyle?.verticalPosition ?? 14))}%`,
                    }}
                  >
                    <span
                      className="max-w-full whitespace-pre-line rounded px-2 py-1 text-center font-semibold leading-snug"
                      style={{
                        fontFamily: resolvedFontFamily,
                        fontSize:
                          captionStyle?.fontSize === "lg"
                            ? "13px"
                            : captionStyle?.fontSize === "sm"
                              ? "10px"
                              : "11.5px",
                        color: captionStyle?.textColor || "#F5F1E8",
                        backgroundColor: captionBgColor,
                        textAlign: captionStyle?.alignment || "center",
                        fontStyle: captionStyle?.italic ? "italic" : "normal",
                        letterSpacing: captionLetterSpacing,
                        WebkitTextStroke: captionOutlineStroke,
                        textShadow:
                          captionStyle?.shadowStrength === "none"
                            ? "none"
                            : captionStyle?.shadowStrength === "strong"
                              ? "0 2px 8px rgba(0,0,0,0.95)"
                              : "0 1px 4px rgba(0,0,0,0.8)",
                      }}
                    >
                      {previewText}
                    </span>
                  </div>
                </div>

                {/* Single-player Transport Control (Play/Pause + Elapsed Time) */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171B22] px-3 py-2">
                  <button
                    type="button"
                    data-testid="export-preview-play-toggle"
                    disabled={!onTogglePlay}
                    onClick={() => onTogglePlay?.()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#212731] px-2.5 py-1 text-xs font-medium text-[#ECEFF4] transition hover:border-white/25 hover:bg-[#2A313D] disabled:opacity-45"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  <span
                    data-testid="export-preview-time"
                    className="font-mono text-[11px] tabular-nums text-[#9AA6B8]"
                  >
                    {formatClock(currentTimeMs)} / {formatClock(clipDurationMs)}
                  </span>
                </div>
              </div>

              {/* Right Column: Format Choices, Context Settings, Output Summary */}
              <div className="flex min-w-0 flex-col gap-4">
                {/* Format Single-Select Radio Group */}
                <div>
                  <span
                    id="export-format-group-label"
                    className="text-xs font-semibold text-[#D6DDE7]"
                  >
                    Format
                  </span>

                  <div
                    role="radiogroup"
                    aria-labelledby="export-format-group-label"
                    data-testid="export-format-group"
                    className="mt-2 flex flex-col gap-2"
                  >
                    {(
                      [
                        {
                          id: "mp4" as const,
                          title: "Video with captions (.mp4)",
                          desc: "A finished video with your caption styling, ready to post.",
                          icon: Film,
                        },
                        {
                          id: "srt" as const,
                          title: "Editable captions (.srt)",
                          desc: "Caption text and timing for Premiere Pro, DaVinci Resolve, or Final Cut Pro. Use with your original video.",
                          icon: FileText,
                        },
                        {
                          id: "mov_alpha" as const,
                          title: "Transparent overlay (.mov)",
                          desc: "A captions-only video layer to place over your footage.",
                          icon: Layers,
                        },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const isSelected = selectedFormat === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          data-testid={`export-choice-${item.id}`}
                          onClick={() => {
                            setSelectedFormat(item.id);
                            setError(null);
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-[#7C9BB8] ${
                            isSelected
                              ? "border-[#7C9BB8]/70 bg-[#1B232E]"
                              : "border-white/10 bg-[#161A21] hover:border-white/20"
                          }`}
                        >
                          <span
                            className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                              isSelected
                                ? "border-[#7C9BB8]/50 bg-[#5C7C99]/20 text-[#D4E6F8]"
                                : "border-white/10 bg-[#15121B] text-[#8E9AAF]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#F3F5F8] sm:text-[13px]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[#98A4B7]">
                              {item.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* MP4-Only Settings & Summary */}
                {selectedFormat === "mp4" && (
                  <div className="space-y-3" data-testid="export-settings-mp4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#D6DDE7]">
                          Resolution
                        </span>
                        <span className="text-[11px] text-[#8D99AB]">
                          Matches source aspect ratio &amp; audio
                        </span>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="MP4 resolution"
                        data-testid="export-resolution-list"
                        className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2"
                      >
                        {resolutionOptions.map((opt) => {
                          const isSelected = selectedTier === opt.tier;
                          const tierJob =
                            currentRevMp4JobsByTier[opt.tier] ?? null;

                          return (
                            <button
                              key={opt.tier}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              disabled={!opt.enabled}
                              data-testid={`export-tier-${opt.tier}`}
                              onClick={() => {
                                if (opt.enabled) setSelectedTier(opt.tier);
                              }}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                                !opt.enabled
                                  ? "cursor-not-allowed border-white/5 bg-[#101318] opacity-40"
                                  : isSelected
                                    ? "border-[#7C9BB8]/70 bg-[#1B232E]"
                                    : "border-white/10 bg-[#161A21] hover:border-white/20"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-[#F3F5F8]">
                                    {opt.label}
                                  </span>
                                  {opt.tier === defaultTier && opt.enabled && (
                                    <span className="rounded bg-[#5C7C99]/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#C9DDF1]">
                                      Recommended
                                    </span>
                                  )}
                                  {tierJob?.status === "ready" && (
                                    <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-emerald-200">
                                      Ready
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 truncate text-[10px] text-[#8D99AB]">
                                  {opt.enabled
                                    ? `${opt.width} × ${opt.height} px`
                                    : opt.disabledReason}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Concise MP4 Output Summary */}
                    <div
                      data-testid="export-summary-mp4"
                      className="rounded-xl border border-white/10 bg-[#161A21] px-3.5 py-2.5 text-[11px]"
                    >
                      <p className="truncate font-mono text-[#E2E8F0]">
                        {mp4Filename}
                      </p>
                      <p className="mt-1 text-[#98A4B7]">
                        MP4 (H.264/AAC)
                        {selectedOption?.enabled
                          ? ` · ${selectedOption.width}×${selectedOption.height}`
                          : ""}
                        {" · "}Captions burned into video · Rev #
                        {savedRevisionNumber}
                      </p>
                    </div>
                  </div>
                )}

                {/* SRT-Only Settings & Summary (Video settings hidden) */}
                {selectedFormat === "srt" && (
                  <div className="space-y-3" data-testid="export-settings-srt">
                    <div
                      data-testid="export-summary-srt"
                      className="rounded-xl border border-white/10 bg-[#161A21] px-3.5 py-2.5 text-[11px]"
                    >
                      <p className="truncate font-mono text-[#E2E8F0]">
                        {srtFilename}
                      </p>
                      <p className="mt-1 text-[#98A4B7]">
                        UTF-8 SRT · Text &amp; timing only
                        {typeof captionCount === "number"
                          ? ` · ${captionCount} ${captionCount === 1 ? "caption" : "captions"}`
                          : ""}
                        {" · "}Rev #{savedRevisionNumber}
                      </p>
                      <p className="mt-1 text-[#8D99AB]">
                        SRT carries text and timing. MP4 carries the rendered
                        look.
                      </p>
                    </div>

                    <details
                      data-testid="export-editor-import-guide"
                      className="group rounded-xl border border-white/10 bg-[#161A21] px-3.5 py-2.5 text-[11px] text-[#98A4B7]"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-[#D6DDE7] hover:text-white [&::-webkit-details-marker]:hidden">
                        <span>
                          Import instructions (Premiere Pro, DaVinci Resolve,
                          Final Cut Pro)
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5 leading-relaxed">
                        <p className="text-[#C5D0DF]">
                          SRT timestamps begin at{" "}
                          <code className="font-mono text-white">
                            00:00:00,000
                          </code>{" "}
                          of your original clip and preserve any silence before
                          the first caption. Align the subtitle track to the
                          original clip&apos;s start; if trimmed or placed later
                          in a sequence, shift the subtitle track to match.
                        </p>
                        <p>
                          <strong className="text-[#E2E8F0]">
                            Adobe Premiere Pro:
                          </strong>{" "}
                          Open Text &rarr; Captions &rarr; Import captions from
                          file, choose the .srt, and align its start to the
                          clip&apos;s un-trimmed head.
                        </p>
                        <p>
                          <strong className="text-[#E2E8F0]">
                            DaVinci Resolve:
                          </strong>{" "}
                          Import the .srt into the Media Pool, right-click it,
                          and choose Insert Selected Subtitles to Timeline Using
                          Timecode. Shift if the clip starts later.
                        </p>
                        <p>
                          <strong className="text-[#E2E8F0]">
                            Final Cut Pro:
                          </strong>{" "}
                          Choose File &rarr; Import &rarr; Captions..., pick the
                          .srt, and insert relative to the clip/timeline start.
                        </p>
                      </div>
                    </details>

                    {/* Advanced Editor Formats (FCPXML — hidden unless release gate is enabled) */}
                    {FCPXML_EXPORT_ENABLED && (
                      <details
                        data-testid="export-fcpxml-card"
                        className="group rounded-xl border border-white/10 bg-[#161A21] px-3.5 py-2.5 text-[11px] text-[#98A4B7]"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-[#D6DDE7] hover:text-white [&::-webkit-details-marker]:hidden">
                          <span className="inline-flex items-center gap-1.5">
                            <FileCode2 className="h-3.5 w-3.5 text-[#7C9BB8]" />
                            <span>
                              Advanced editor formats (Final Cut Pro XML v
                              {FCPXML_SCHEMA_VERSION})
                            </span>
                          </span>
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="mt-2.5 space-y-2.5 border-t border-white/10 pt-2.5">
                          <p>
                            Open a caption-only project in Final Cut Pro. Edit
                            the caption text and timing there, and add your
                            original video separately.
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2">
                              <span className="font-medium text-[#D6DDE7]">
                                Timeline rate
                              </span>
                              <select
                                aria-label="Final Cut Pro timeline frame rate"
                                data-testid="export-fcpxml-fps"
                                value={fcpxmlFps}
                                disabled={exportingFcpxml}
                                onChange={(e) =>
                                  setFcpxmlFps(
                                    e.target.value as SupportedFrameRateKey
                                  )
                                }
                                className="rounded-lg border border-white/15 bg-[#100E13] px-2 py-1 font-mono text-[11px] text-[#ECEFF4]"
                              >
                                {FCPXML_FRAME_RATE_LIST.map((spec) => (
                                  <option key={spec.key} value={spec.key}>
                                    {spec.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <button
                              type="button"
                              data-testid="export-download-fcpxml"
                              disabled={
                                !canExportCurrentDraft || exportingFcpxml
                              }
                              onClick={() => void downloadFcpxml()}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#222832] px-3 py-1.5 text-xs font-semibold text-[#F3F5F8] transition hover:border-white/30 disabled:opacity-45"
                            >
                              {exportingFcpxml ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              <span>Export XML for Final Cut Pro (.fcpxml)</span>
                            </button>
                          </div>
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* MOV-Only Settings & Summary */}
                {selectedFormat === "mov_alpha" && (
                  <div className="space-y-3" data-testid="export-settings-mov">
                    <div
                      data-testid="export-summary-mov"
                      className="rounded-xl border border-white/10 bg-[#161A21] px-3.5 py-3 text-[11px]"
                    >
                      <p className="truncate font-mono text-[#E2E8F0]">
                        {movFilename}
                      </p>
                      <p className="mt-1 text-[#98A4B7]">
                        Transparent ProRes 4444 (.mov) · Alpha channel ·{" "}
                        {displaySource.width}×{displaySource.height} · No audio
                        · Rev #{savedRevisionNumber}
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#8D99AB]">
                        Contains only your styled caption layer on a transparent
                        background so you can drop it directly above your
                        original footage in Premiere Pro, DaVinci Resolve, or
                        Final Cut Pro.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Export History View */
            <div data-testid="export-history-section" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#98A4B7]">
                  Rendered exports stay available here even after closing Studio
                  or refreshing the page.
                </p>
                <button
                  type="button"
                  onClick={() => void onRefreshJobs()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#191E26] px-2.5 py-1 text-[11px] font-medium text-[#C8D2E0] transition hover:border-white/25 hover:text-white"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingList && jobs.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#161A21] px-4 py-8 text-center text-xs text-[#8D99AB]">
                  Loading export history...
                </div>
              ) : jobs.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#161A21] px-4 py-8 text-center">
                  <p className="text-sm font-medium text-[#D6DDE7]">
                    No rendered exports yet
                  </p>
                  <p className="mt-1 text-xs text-[#8D99AB]">
                    Start an MP4 or transparent overlay export from New export
                    and track its status here.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {jobs.map((job) => {
                    const queuedSec =
                      job.status === "queued"
                        ? Math.max(
                            0,
                            Math.floor(
                              (nowMs - new Date(job.updated_at).getTime()) /
                                1000
                            )
                          )
                        : 0;
                    const displayFilename =
                      job.output_filename ||
                      buildExportFilename(
                        projectTitle,
                        job.revision_number,
                        job.format,
                        job.resolution_tier
                      );
                    const canRetry =
                      job.status === "failed" &&
                      (job.format === "mp4" || job.format === "mov_alpha") &&
                      job.revision_id === savedRevisionId &&
                      canExportCurrentDraft;

                    return (
                      <div
                        key={job.id}
                        data-testid={`export-history-item-${job.id}`}
                        className={`rounded-xl border p-3.5 transition ${
                          highlightedJobId === job.id
                            ? "border-[#7C9BB8]/80 bg-[#1B232E]"
                            : "border-white/10 bg-[#161A21]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-mono text-xs font-medium text-[#F3F5F8]">
                                {displayFilename}
                              </p>
                              <StatusBadge
                                job={job}
                                testIdPrefix="export-status"
                              />
                            </div>
                            <p className="mt-1 text-[11px] text-[#98A4B7]">
                              {job.format === "mp4"
                                ? `MP4 · ${formatResolutionTierLabel(job.resolution_tier)}`
                                : job.format === "mov_alpha"
                                  ? "Transparent overlay (.mov)"
                                  : "SRT"}
                              {job.output_width && job.output_height
                                ? ` · ${job.output_width}×${job.output_height}`
                                : ""}
                              {job.output_size_bytes
                                ? ` · ${formatBytes(job.output_size_bytes)}`
                                : ""}
                              {" · "}Rev #{job.revision_number}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {job.status === "ready" && (
                              <button
                                type="button"
                                disabled={downloadingId === job.id}
                                data-testid={
                                  job.format === "mp4"
                                    ? "export-history-download-mp4"
                                    : "export-history-download"
                                }
                                onClick={() => void downloadExport(job)}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#B69ED8] px-3.5 py-1.5 text-xs font-semibold text-[#171321] transition hover:bg-[#C5B1E3] disabled:opacity-60"
                              >
                                {downloadingId === job.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {job.format === "mp4"
                                    ? "Download MP4"
                                    : job.format === "mov_alpha"
                                      ? "Download MOV"
                                      : "Download"}
                                </span>
                              </button>
                            )}

                            {canRetry && (
                              <button
                                type="button"
                                disabled={retryingJobId !== null}
                                data-testid="export-retry-btn"
                                onClick={() =>
                                  void requestRenderExport(
                                    job.format as "mp4" | "mov_alpha",
                                    job.format === "mp4"
                                      ? ((job.resolution_tier ||
                                          "1080p") as ExportResolutionTier)
                                      : undefined,
                                    job.id
                                  )
                                }
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#222832] px-3 py-1.5 text-xs font-semibold text-[#F3F5F8] transition hover:border-white/30 disabled:opacity-45"
                              >
                                {retryingJobId === job.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3.5 w-3.5" />
                                )}
                                <span>Retry</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {job.status === "queued" && (
                          <div className="mt-2 border-t border-white/8 pt-2 text-[11px] text-[#98A4B7]">
                            <p>
                              {job.stage_message || "Queued for render."}
                              {job.attempt_count > 0 && job.max_attempts > 1
                                ? ` · Retry ${job.attempt_count}/${job.max_attempts}`
                                : ""}
                            </p>
                            {queuedSec >= 10 && (
                              <p
                                data-testid="export-long-queue-note"
                                className="mt-1.5 rounded-lg border border-amber-400/25 bg-amber-400/10 px-2.5 py-1.5 text-amber-200"
                              >
                                Queued on the server for {queuedSec}s without a
                                worker claim yet. You can close this window and
                                keep editing; status updates automatically once
                                claimed.
                              </p>
                            )}
                          </div>
                        )}

                        {job.status === "rendering" && (
                          <p className="mt-2 border-t border-white/8 pt-2 text-[11px] text-[#B8C5D6]">
                            {job.stage_message || "Rendering video..."} You can
                            close this dialog and keep editing.
                          </p>
                        )}

                        {job.status === "failed" && (
                          <p
                            data-testid="export-failure-detail"
                            className="mt-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
                          >
                            {getActionableFailureText(job)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#151920] px-4 py-3 sm:px-5">
          {view === "new" ? (
            <>
              <span className="text-[11px] text-[#8D99AB]">
                {selectedFormat === "mp4" &&
                (selectedMp4Job?.status === "queued" ||
                  selectedMp4Job?.status === "rendering")
                  ? "This MP4 resolution is already in progress."
                  : selectedFormat === "mov_alpha" &&
                      (currentRevMovJob?.status === "queued" ||
                        currentRevMovJob?.status === "rendering")
                    ? "Transparent overlay render is already in progress."
                    : `Bound to saved Rev #${savedRevisionNumber}`}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-white/12 bg-[#1B2028] px-3.5 py-1.5 text-xs font-medium text-[#C8D2E0] transition hover:border-white/25 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid={primaryTestId}
                  disabled={primaryButtonDisabled}
                  onClick={handlePrimaryAction}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#B69ED8] px-4 py-1.5 text-xs font-semibold text-[#171321] transition hover:bg-[#C5B1E3] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {primaryButtonLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>{primaryButtonLabel}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] text-[#8D99AB]">
                {activeJobsCount > 0
                  ? `${activeJobsCount} active ${activeJobsCount === 1 ? "job" : "jobs"} running in the background`
                  : "All exports stay pinned to their saved revision"}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView("new")}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-white/12 bg-[#1B2028] px-3.5 py-1.5 text-xs font-medium text-[#C8D2E0] transition hover:border-white/25 hover:text-white"
                >
                  New export
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[36px] items-center rounded-lg bg-[#B69ED8] px-4 py-1.5 text-xs font-semibold text-[#171321] transition hover:bg-[#C5B1E3]"
                >
                  Done
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
