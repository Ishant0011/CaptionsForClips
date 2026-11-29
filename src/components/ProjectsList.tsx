"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  AudioLines,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Film,
  Info,
  LayoutGrid,
  List,
  Loader2,
  MoreHorizontal,
  PanelRightOpen,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  VolumeX,
  X,
} from "lucide-react";
import {
  consumeProjectsReturnState,
  readAccountProjectsPrefs,
  saveProjectsReturnState,
  writeAccountProjectsPrefs,
  type ProjectsFilterBucket,
  type ProjectsMediaFilter,
  type ProjectsSortOrder,
  type ProjectsViewMode,
} from "@/lib/projects-prefs";
import {
  formatBytes,
  type CaptionRevisionRow,
  type IngestJobRow,
  type ProjectExportSummary,
  type ProjectWithMedia,
} from "@/lib/uploads";

interface ProjectsListProps {
  initialProjects: ProjectWithMedia[];
  userId: string;
}

interface ClipPreviewState {
  projectId: string;
  assetId: string;
  url: string | null;
  loading: boolean;
  error: string | null;
}

const ACTIVE_JOB_STATUSES = new Set([
  "queued",
  "probing",
  "transcoding",
  "transcribing",
]);

function formatErrorLabel(code: string | null | undefined): string {
  switch (code) {
    case "corrupt_media":
      return "Corrupt media file";
    case "missing_audio":
      return "No audio track found";
    case "duration_limit_exceeded":
      return "Exceeds 3-minute limit";
    case "bounds_exceeded":
      return "Exceeds media size bounds";
    case "provider_failure":
      return "Transcription service error";
    case "storage_error":
      return "Storage error";
    default:
      return "Processing failed";
  }
}

function formatDurationMs(ms: number | null | undefined): string | null {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return null;
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

function formatFullDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getLatestRevision(
  project: ProjectWithMedia
): CaptionRevisionRow | null {
  const revisions = project.caption_revisions ?? [];
  if (revisions.length === 0) return null;
  if (project.active_revision_id) {
    const active = revisions.find((r) => r.id === project.active_revision_id);
    if (active) return active;
  }
  return [...revisions].sort((a, b) => b.revision_number - a.revision_number)[0];
}

function getLatestReadyMp4(
  project: ProjectWithMedia
): ProjectExportSummary | null {
  const jobs = project.export_jobs ?? [];
  const readyMp4s = jobs
    .filter((j) => j.format === "mp4" && j.status === "ready")
    .sort(
      (a, b) =>
        new Date(b.completed_at || b.created_at).getTime() -
        new Date(a.completed_at || a.created_at).getTime()
    );
  return readyMp4s[0] ?? null;
}

function isAudioProject(project: ProjectWithMedia): boolean {
  const primaryAsset = project.media_assets?.[0] ?? null;
  return Boolean(
    project.media_kind === "audio" ||
      primaryAsset?.mime_type?.startsWith("audio/")
  );
}

function getProjectDurationMs(project: ProjectWithMedia): number | null {
  const d = project.duration_ms ?? project.media_assets?.[0]?.duration_ms;
  return typeof d === "number" && Number.isFinite(d) && d > 0 ? d : null;
}

function getLastEditedIso(project: ProjectWithMedia): string {
  const rev = getLatestRevision(project);
  const candidates = [project.updated_at, rev?.created_at, project.created_at]
    .filter((v): v is string => Boolean(v))
    .map((v) => ({ iso: v, ms: new Date(v).getTime() }))
    .filter((x) => !Number.isNaN(x.ms));
  if (candidates.length === 0) return project.created_at;
  candidates.sort((a, b) => b.ms - a.ms);
  return candidates[0].iso;
}

type CardStateKind =
  | "ready"
  | "no_speech"
  | "processing"
  | "failed"
  | "uploaded"
  | "uploading";

interface ProjectStateInfo {
  kind: CardStateKind;
  bucket: "ready" | "processing" | "attention";
  label: string;
  detail: string | null;
  editable: boolean;
  canStartOrRetry: boolean;
  actionLabel: string | null;
}

function getProjectState(project: ProjectWithMedia): ProjectStateInfo {
  const job: IngestJobRow | null = project.ingest_jobs?.[0] ?? null;
  const revision = getLatestRevision(project);
  const primaryAsset = project.media_assets?.[0] ?? null;
  const hasPreview = Boolean(
    project.preview_object_key || primaryAsset?.status === "uploaded"
  );

  if (job) {
    if (ACTIVE_JOB_STATUSES.has(job.status)) {
      const stageLabel =
        job.status === "queued"
          ? "Waiting to transcribe"
          : job.status === "probing"
            ? "Probing media"
            : job.status === "transcoding"
              ? "Preparing preview"
              : "Transcribing speech";
      return {
        kind: "processing",
        bucket: "processing",
        label: stageLabel,
        detail: job.stage_message ?? null,
        editable: false,
        canStartOrRetry: false,
        actionLabel: null,
      };
    }
    if (job.status === "failed") {
      return {
        kind: "failed",
        bucket: "attention",
        label: formatErrorLabel(job.error_code ?? project.last_error_code),
        detail: job.error_message || project.last_error_message || null,
        editable: false,
        canStartOrRetry: primaryAsset?.status === "uploaded",
        actionLabel:
          primaryAsset?.status === "uploaded" ? "Retry processing" : null,
      };
    }
    if (job.status === "completed") {
      if (revision?.speech_status === "no_speech") {
        return {
          kind: "no_speech",
          bucket: "ready",
          label: "No speech detected",
          detail: "You can still open the editor to add captions manually.",
          editable: hasPreview,
          canStartOrRetry: false,
          actionLabel: hasPreview ? "Open editor" : null,
        };
      }
      return {
        kind: "ready",
        bucket: "ready",
        label: "Ready",
        detail: null,
        editable: hasPreview,
        canStartOrRetry: false,
        actionLabel: hasPreview ? "Open editor" : null,
      };
    }
  }

  if (project.status === "failed") {
    return {
      kind: "failed",
      bucket: "attention",
      label: formatErrorLabel(project.last_error_code),
      detail: project.last_error_message || null,
      editable: false,
      canStartOrRetry: primaryAsset?.status === "uploaded",
      actionLabel:
        primaryAsset?.status === "uploaded" ? "Retry processing" : null,
    };
  }

  if (project.status === "queued" || project.status === "processing") {
    return {
      kind: "processing",
      bucket: "processing",
      label:
        project.status === "queued"
          ? "Waiting to transcribe"
          : "Transcribing speech",
      detail: null,
      editable: false,
      canStartOrRetry: false,
      actionLabel: null,
    };
  }

  if (
    project.status === "ready" &&
    (project.active_revision_id || project.preview_object_key)
  ) {
    if (revision?.speech_status === "no_speech") {
      return {
        kind: "no_speech",
        bucket: "ready",
        label: "No speech detected",
        detail: "Open the editor to add captions manually.",
        editable: hasPreview,
        canStartOrRetry: false,
        actionLabel: hasPreview ? "Open editor" : null,
      };
    }
    return {
      kind: "ready",
      bucket: "ready",
      label: "Ready",
      detail: null,
      editable: hasPreview,
      canStartOrRetry: false,
      actionLabel: hasPreview ? "Open editor" : null,
    };
  }

  if (primaryAsset?.status === "uploaded") {
    return {
      kind: "uploaded",
      bucket: "attention",
      label: "Uploaded · Not processed",
      detail: "Start transcription to generate timed captions.",
      editable: false,
      canStartOrRetry: true,
      actionLabel: "Start processing",
    };
  }

  return {
    kind: "uploading",
    bucket: "processing",
    label: "Upload incomplete",
    detail: null,
    editable: false,
    canStartOrRetry: false,
    actionLabel: null,
  };
}

export function ProjectsList({ initialProjects, userId }: ProjectsListProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectWithMedia[]>(initialProjects);

  // Account-scoped browser-local conveniences
  const [prefsReady, setPrefsReady] = useState(false);
  const [starredIds, setStarredIds] = useState<string[]>([]);
  const [lastOpenedProjectId, setLastOpenedProjectId] = useState<string | null>(
    null
  );
  const [viewMode, setViewMode] = useState<ProjectsViewMode>("grid");

  // Search, filters, sort
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectsFilterBucket>("all");
  const [mediaFilter, setMediaFilter] = useState<ProjectsMediaFilter>("all");
  const [sortOrder, setSortOrder] = useState<ProjectsSortOrder>("recent");

  // Interactive states
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjects[0]?.id ?? null
  );
  const [detailPanelOpen, setDetailPanelOpen] = useState(true);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [detailsProjectId, setDetailsProjectId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renameNotice, setRenameNotice] = useState<string | null>(null);

  const [startingId, setStartingId] = useState<string | null>(null);
  const [openingEditorId, setOpeningEditorId] = useState<string | null>(null);
  const [clipPreview, setClipPreview] = useState<ClipPreviewState | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>(
    {}
  );
  const [loadedThumbIds, setLoadedThumbIds] = useState<Record<string, boolean>>(
    {}
  );
  const [newlyReadyIds, setNewlyReadyIds] = useState<Record<string, boolean>>(
    {}
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryingFetch, setRetryingFetch] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const pollSeqRef = useRef(0);
  const prevBucketsRef = useRef<Record<string, string>>({});
  const menuTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const cardFocusRefs = useRef<Record<string, HTMLElement | null>>({});
  const detailsCloseRef = useRef<HTMLButtonElement | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);
  const previewMediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(
    null
  );

  // Hydrate account-scoped prefs + restore return state from Editor -> Back to Projects
  useEffect(() => {
    const prefs = readAccountProjectsPrefs(userId);
    setStarredIds(prefs.starredIds);
    setLastOpenedProjectId(prefs.lastOpenedProjectId);
    setViewMode(prefs.viewMode);

    const ret = consumeProjectsReturnState(userId);
    if (ret) {
      setViewMode(ret.viewMode);
      setStatusFilter(ret.statusFilter);
      setMediaFilter(ret.mediaFilter);
      setSortOrder(ret.sortOrder);
      setSearchQuery(ret.searchQuery);
      window.requestAnimationFrame(() => {
        if (ret.scrollY > 0) {
          window.scrollTo({ top: ret.scrollY, behavior: "instant" as ScrollBehavior });
        }
        if (ret.originProjectId) {
          cardFocusRefs.current[ret.originProjectId]?.focus({
            preventScroll: true,
          });
        }
      });
    }
    setPrefsReady(true);
  }, [userId]);

  const persistPrefs = useCallback(
    (next: {
      starredIds?: string[];
      lastOpenedProjectId?: string | null;
      viewMode?: ProjectsViewMode;
    }) => {
      const merged = {
        starredIds: next.starredIds ?? starredIds,
        lastOpenedProjectId:
          next.lastOpenedProjectId !== undefined
            ? next.lastOpenedProjectId
            : lastOpenedProjectId,
        viewMode: next.viewMode ?? viewMode,
      };
      writeAccountProjectsPrefs(userId, merged);
    },
    [userId, starredIds, lastOpenedProjectId, viewMode]
  );

  const toggleStar = useCallback(
    (projectId: string) => {
      setStarredIds((prev) => {
        const exists = prev.includes(projectId);
        const next = exists
          ? prev.filter((id) => id !== projectId)
          : [projectId, ...prev];
        persistPrefs({ starredIds: next });
        return next;
      });
    },
    [persistPrefs]
  );

  const changeViewMode = useCallback(
    (next: ProjectsViewMode) => {
      setViewMode(next);
      persistPrefs({ viewMode: next });
    },
    [persistPrefs]
  );

  // Track Processing -> Ready transitions once
  useEffect(() => {
    const prev = prevBucketsRef.current;
    const nextBuckets: Record<string, string> = {};
    const transitioned: string[] = [];
    for (const p of projects) {
      const b = getProjectState(p).bucket;
      nextBuckets[p.id] = b;
      if (prev[p.id] === "processing" && b === "ready") {
        transitioned.push(p.id);
      }
    }
    prevBucketsRef.current = nextBuckets;
    if (transitioned.length > 0) {
      setNewlyReadyIds((curr) => {
        const updated = { ...curr };
        for (const id of transitioned) updated[id] = true;
        return updated;
      });
      setLiveAnnouncement("A project finished processing and is ready to edit.");
    }
  }, [projects]);

  const activeJobsCount = useMemo(
    () =>
      projects.filter((p) => getProjectState(p).bucket === "processing").length,
    [projects]
  );

  const refreshProjects = useCallback(async (manual = false) => {
    const seq = ++pollSeqRef.current;
    if (manual) setRetryingFetch(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (!res.ok) {
        if (manual || res.status >= 500) {
          setFetchError("Could not refresh projects. Check your connection.");
        }
        return;
      }
      const data = await res.json();
      if (seq === pollSeqRef.current && Array.isArray(data.projects)) {
        const incoming = data.projects as ProjectWithMedia[];
        setProjects((prev) => {
          const prevThumbById = new Map(
            prev.map((p) => [p.id, p.thumbnail_url] as const)
          );
          return incoming.map((row) => {
            const existingUrl = prevThumbById.get(row.id);
            if (!manual && existingUrl && row.thumbnail_url && !failedThumbIds[row.id]) {
              return { ...row, thumbnail_url: existingUrl };
            }
            return row;
          });
        });
        if (manual) {
          setFailedThumbIds({});
        }
        setFetchError(null);
      }
    } catch {
      if (seq === pollSeqRef.current) {
        setFetchError("Network error while refreshing projects.");
      }
    } finally {
      if (manual) setRetryingFetch(false);
    }
  }, [failedThumbIds]);

  // Visibility-aware authenticated polling only when jobs are active
  useEffect(() => {
    if (activeJobsCount === 0) return;
    let cancelled = false;
    let delayMs = 2500;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (
        !cancelled &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        await refreshProjects(false);
      }
      if (!cancelled) {
        delayMs = Math.min(8000, Math.round(delayMs * 1.35));
        timerId = setTimeout(tick, delayMs);
      }
    };

    timerId = setTimeout(tick, delayMs);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [activeJobsCount, refreshProjects]);

  // Close open card menu on Escape or outside click
  useEffect(() => {
    if (!openMenuId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        const prev = openMenuId;
        setOpenMenuId(null);
        menuTriggerRefs.current[prev]?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-card-menu-root]")) return;
      setOpenMenuId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openMenuId]);

  // Close open filters popover on Escape or outside click
  useEffect(() => {
    if (!filtersMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFiltersMenuOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-filters-popover-root]")) return;
      setFiltersMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [filtersMenuOpen]);

  const stopPreviewPlayback = useCallback(() => {
    if (previewMediaRef.current && !previewMediaRef.current.paused) {
      previewMediaRef.current.pause();
    }
    setClipPreview(null);
  }, []);

  const closeDesktopDetailPanel = useCallback(() => {
    stopPreviewPlayback();
    setDetailPanelOpen(false);
  }, [stopPreviewPlayback]);

  const stopAndCloseDetails = useCallback(() => {
    stopPreviewPlayback();
    setDetailsProjectId(null);
    setDeleteConfirmed(false);
    setDeleteError("");
    detailsTriggerRef.current?.focus();
    window.requestAnimationFrame(() => {
      detailsTriggerRef.current?.focus();
    });
  }, [stopPreviewPlayback]);

  // Escape closes Details modal and stops preview audio cleanly
  useEffect(() => {
    if (!detailsProjectId) return;
    detailsCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        stopAndCloseDetails();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailsProjectId, stopAndCloseDetails]);

  const starredSet = useMemo(() => new Set(starredIds), [starredIds]);

  const statusCounts = useMemo(() => {
    const counts: Record<ProjectsFilterBucket, number> = {
      all: projects.length,
      ready: 0,
      processing: 0,
      attention: 0,
      starred: 0,
    };
    for (const p of projects) {
      const b = getProjectState(p).bucket;
      counts[b] += 1;
      if (starredSet.has(p.id)) counts.starred += 1;
    }
    return counts;
  }, [projects, starredSet]);

  // Continue editing candidate — verified owner-scoped & editable, hidden during filtered views
  const continueProject = useMemo(() => {
    if (!prefsReady || !lastOpenedProjectId) return null;
    if (statusFilter !== "all" || mediaFilter !== "all" || searchQuery.trim()) {
      return null;
    }
    const found = projects.find((p) => p.id === lastOpenedProjectId) ?? null;
    if (!found) return null;
    return getProjectState(found).editable ? found : null;
  }, [
    prefsReady,
    lastOpenedProjectId,
    projects,
    statusFilter,
    mediaFilter,
    searchQuery,
  ]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((project) => {
      const state = getProjectState(project);
      if (statusFilter === "starred") {
        if (!starredSet.has(project.id)) return false;
      } else if (statusFilter !== "all" && state.bucket !== statusFilter) {
        return false;
      }

      if (mediaFilter !== "all") {
        const audio = isAudioProject(project);
        if (mediaFilter === "audio" && !audio) return false;
        if (mediaFilter === "video" && audio) return false;
      }

      if (!q) return true;
      const filename =
        project.media_assets?.[0]?.original_filename?.toLowerCase() ?? "";
      return (
        project.title.toLowerCase().includes(q) || filename.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "oldest") {
        const diff =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      }
      if (sortOrder === "title_asc") {
        const diff = a.title.localeCompare(b.title, undefined, {
          sensitivity: "base",
        });
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      }
      if (sortOrder === "longest") {
        const aDur = getProjectDurationMs(a);
        const bDur = getProjectDurationMs(b);
        if (aDur !== null && bDur === null) return -1;
        if (aDur === null && bDur !== null) return 1;
        if (aDur !== null && bDur !== null && aDur !== bDur) {
          return bDur - aDur;
        }
        const createdDiff =
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return createdDiff !== 0 ? createdDiff : a.id.localeCompare(b.id);
      }
      // Recently edited (default)
      const diff =
        new Date(getLastEditedIso(b)).getTime() -
        new Date(getLastEditedIso(a)).getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
  }, [projects, searchQuery, statusFilter, mediaFilter, sortOrder, starredSet]);

  // Announce search/filter count changes politely (not on poll)
  useEffect(() => {
    if (!prefsReady) return;
    if (searchQuery.trim() || statusFilter !== "all" || mediaFilter !== "all") {
      setLiveAnnouncement(
        `Showing ${filteredProjects.length} of ${projects.length} projects.`
      );
    }
  }, [
    prefsReady,
    searchQuery,
    statusFilter,
    mediaFilter,
    filteredProjects.length,
    projects.length,
  ]);

  const hasActiveFilters =
    statusFilter !== "all" ||
    mediaFilter !== "all" ||
    searchQuery.trim().length > 0;

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setStatusFilter("all");
    setMediaFilter("all");
    setRenameNotice(null);
  }, []);

  const navigateToEditor = useCallback(
    (projectId: string) => {
      setOpeningEditorId(projectId);
      saveProjectsReturnState(userId, {
        viewMode,
        statusFilter,
        mediaFilter,
        sortOrder,
        searchQuery,
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        originProjectId: projectId,
      });
      router.push(`/projects/${projectId}/editor`);
    },
    [
      userId,
      viewMode,
      statusFilter,
      mediaFilter,
      sortOrder,
      searchQuery,
      router,
    ]
  );

  const loadSignedPreview = useCallback(
    async (project: ProjectWithMedia) => {
      const primaryAsset = project.media_assets?.[0] ?? null;
      if (!primaryAsset) {
        setClipPreview({
          projectId: project.id,
          assetId: "",
          url: null,
          loading: false,
          error: "No media asset is attached to this project.",
        });
        return;
      }

      setClipPreview({
        projectId: project.id,
        assetId: primaryAsset.id,
        url: null,
        loading: true,
        error: null,
      });

      try {
        const query = project.preview_object_key ? "?kind=preview" : "";
        const res = await fetch(
          `/api/media/${primaryAsset.id}/signed-url${query}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok || !data.signedUrl) {
          setClipPreview({
            projectId: project.id,
            assetId: primaryAsset.id,
            url: null,
            loading: false,
            error: data.error || "Could not load private preview.",
          });
          return;
        }
        setClipPreview({
          projectId: project.id,
          assetId: primaryAsset.id,
          url: data.signedUrl,
          loading: false,
          error: null,
        });
      } catch {
        setClipPreview({
          projectId: project.id,
          assetId: primaryAsset.id,
          url: null,
          loading: false,
          error: "Network error while requesting preview.",
        });
      }
    },
    []
  );

  const selectProject = useCallback(
    (
      project: ProjectWithMedia,
      triggerEl?: HTMLElement | null,
      options?: { openMobileSheet?: boolean; autoPreview?: boolean }
    ) => {
      if (selectedProjectId !== project.id) {
        stopPreviewPlayback();
      }
      setSelectedProjectId(project.id);
      setOpenMenuId(null);

      const isDesktop =
        typeof window !== "undefined" && window.innerWidth >= 1024;
      if (isDesktop && !options?.openMobileSheet) {
        setDetailPanelOpen(true);
        if (options?.autoPreview) {
          void loadSignedPreview(project);
        }
      } else {
        detailsTriggerRef.current =
          triggerEl ?? cardFocusRefs.current[project.id] ?? null;
        setDetailsProjectId(project.id);
        if (options?.autoPreview) {
          void loadSignedPreview(project);
        }
      }
    },
    [selectedProjectId, stopPreviewPlayback, loadSignedPreview]
  );

  const openDetailsFor = useCallback(
    (
      project: ProjectWithMedia,
      triggerEl: HTMLElement | null,
      autoPreview: boolean
    ) => {
      selectProject(project, triggerEl, { autoPreview });
    },
    [selectProject]
  );

  // Keep selectedProjectId valid against filteredProjects; prefer continueProject on first load
  const hasInitializedSelectionRef = useRef(false);
  useEffect(() => {
    if (!prefsReady) return;
    if (!hasInitializedSelectionRef.current) {
      hasInitializedSelectionRef.current = true;
      if (
        continueProject &&
        filteredProjects.some((p) => p.id === continueProject.id)
      ) {
        setSelectedProjectId(continueProject.id);
        return;
      }
    }
    if (filteredProjects.length === 0) {
      if (selectedProjectId !== null) {
        stopPreviewPlayback();
        setSelectedProjectId(null);
      }
      return;
    }
    const stillVisible = filteredProjects.some(
      (p) => p.id === selectedProjectId
    );
    if (!stillVisible) {
      stopPreviewPlayback();
      setSelectedProjectId(filteredProjects[0].id);
    }
  }, [
    prefsReady,
    continueProject,
    filteredProjects,
    selectedProjectId,
    stopPreviewPlayback,
  ]);

  async function saveRename(projectId: string) {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setRenameError("Title cannot be empty.");
      return;
    }
    setSavingId(projectId);
    setRenameError(null);
    setRenameNotice(null);

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRenameError(data.error || "Could not rename project.");
        return;
      }
      const nextTitle = data.project.title as string;
      const nextUpdatedAt = (data.project.updated_at as string) || new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, title: nextTitle, updated_at: nextUpdatedAt }
            : p
        )
      );
      setEditingId(null);

      const q = searchQuery.trim().toLowerCase();
      if (q && !nextTitle.toLowerCase().includes(q)) {
        setRenameNotice(
          `Renamed to "${nextTitle}" — hidden by your current search filter.`
        );
      } else {
        window.requestAnimationFrame(() => {
          cardFocusRefs.current[projectId]?.focus();
        });
      }
    } catch {
      setRenameError("Network error while renaming project.");
    } finally {
      setSavingId(null);
    }
  }

  async function startOrRetryProcessing(projectId: string) {
    if (startingId === projectId) return;
    setStartingId(projectId);
    setFetchError(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/process`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error || "Could not start processing.");
        return;
      }
      await refreshProjects(false);
    } catch {
      setFetchError("Network error while starting processing.");
    } finally {
      setStartingId(null);
    }
  }

  const selectedProject = useMemo(
    () =>
      filteredProjects.find((p) => p.id === selectedProjectId) ?? null,
    [filteredProjects, selectedProjectId]
  );

  const detailsProject = useMemo(
    () => projects.find((p) => p.id === detailsProjectId) ?? null,
    [projects, detailsProjectId]
  );

  const activeSecondaryFilterCount =
    (statusFilter === "starred" ? 1 : 0) + (mediaFilter !== "all" ? 1 : 0);

  // Empty account state
  if (projects.length === 0) {
    return (
      <div
        data-testid="projects-empty-state"
        className="rounded-[1.75rem] border border-[#2B2C31] bg-[#141416] px-6 py-14 text-center sm:px-10"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2B2C31] bg-[#1C1D20]">
          <Film className="h-5 w-5 text-[#DDF76A]" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-[#F5F5F3]">
          No projects yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#B6B7BE]">
          Upload your first MP4, MOV, MP3, or WAV clip to generate word-timed
          captions and export a ready-to-post MP4.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/upload"
            data-testid="empty-new-project-btn"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            <span>New project</span>
          </Link>
          <Link
            href="/studio"
            data-testid="empty-sample-studio-link"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
          >
            <Play className="h-4 w-4 fill-current text-[#DDF76A]" />
            <span>Try the public sample</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="projects-workspace" data-view-mode={viewMode}>
      {/* Polite screen-reader announcements for filter/search/completion */}
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Network / Action error banner with Retry */}
      {fetchError && (
        <div
          role="alert"
          data-testid="projects-error-banner"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs text-[#F5F5F3]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#F87171]" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            data-testid="projects-retry-fetch-btn"
            disabled={retryingFetch}
            onClick={() => void refreshProjects(true)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3 py-1 text-xs font-semibold text-[#111113] transition hover:bg-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${retryingFetch ? "animate-spin" : ""}`}
            />
            <span>Retry</span>
          </button>
        </div>
      )}

      {renameNotice && (
        <div
          role="status"
          data-testid="projects-rename-notice"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#DDF76A]/35 bg-[#DDF76A]/10 px-4 py-2.5 text-xs text-[#F5F5F3]"
        >
          <span>{renameNotice}</span>
          <button
            type="button"
            onClick={() => setRenameNotice(null)}
            aria-label="Dismiss notice"
            className="text-[#B6B7BE] hover:text-[#F5F5F3]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1. COMPACT SINGLE TITLE ROW: Projects + Inline Continue Chip (desktop) + New Project */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="text-xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-2xl">
            Projects
          </h1>
          <span className="rounded-full border border-[#2B2C31] bg-[#141416] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#93959F]">
            {projects.length}
          </span>

          {/* Wide-screen compact inline Resume last project pill */}
          {continueProject && (
            <button
              type="button"
              data-testid="projects-continue-row"
              onClick={() => navigateToEditor(continueProject.id)}
              className="ml-2 hidden max-w-[360px] items-center gap-2 rounded-full border border-[#2B2C31] bg-[#141416] py-1 pl-1.5 pr-3 text-left transition hover:border-[#DDF76A]/55 hover:bg-[#1C1D20] lg:inline-flex"
            >
              <span className="relative h-6 w-10 shrink-0 overflow-hidden rounded-full bg-[#070709]">
                {isAudioProject(continueProject) ? (
                  <span className="flex h-full w-full items-center justify-center">
                    <AudioLines className="h-3 w-3 text-[#DDF76A]" />
                  </span>
                ) : continueProject.thumbnail_url &&
                  !failedThumbIds[continueProject.id] ? (
                  <video
                    src={`${continueProject.thumbnail_url}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover object-[50%_20%]"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center">
                    <Film className="h-3 w-3 text-[#93959F]" />
                  </span>
                )}
              </span>
              <span className="min-w-0 truncate text-xs font-medium text-[#B6B7BE]">
                <span className="font-semibold text-[#DDF76A]">Resume last project:</span>{" "}
                <span className="text-[#F5F5F3]">{continueProject.title}</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#DDF76A]" />
            </button>
          )}
        </div>

        <Link
          href="/upload"
          data-testid="new-project-header-btn"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-4 py-1.5 text-xs font-semibold text-[#111113] shadow-sm transition hover:bg-white sm:min-h-[40px] sm:px-5 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New project</span>
        </Link>
      </div>

      {/* Slim Phone-only Resume last project row (hidden when searching/filtering) */}
      {continueProject && (
        <button
          type="button"
          data-testid="projects-continue-btn"
          onClick={() => navigateToEditor(continueProject.id)}
          className="mb-3 flex w-full items-center justify-between gap-2 rounded-xl border border-[#2B2C31] bg-[#141416] px-3 py-2 text-left transition hover:border-[#DDF76A]/55 lg:hidden"
        >
          <span className="min-w-0 truncate text-xs text-[#B6B7BE]">
            <span className="font-semibold text-[#DDF76A]">Resume last project:</span>{" "}
            <span className="font-medium text-[#F5F5F3]">
              {continueProject.title}
            </span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#DDF76A]" />
        </button>
      )}

      {/* 2. COMPACT UNIFIED SEARCH, FILTERS, SORT, VIEW & STATUS TOOLBAR */}
      <div
        data-testid="projects-controls"
        className="mb-4 space-y-2 rounded-2xl border border-[#2B2C31] bg-[#141416] p-2.5 sm:p-3"
      >
        {/* Top toolbar row: Search + Filters popover + Sort + Grid/List + Inspector toggle */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#2B2C31] bg-[#101113] px-3 py-1.5 focus-within:border-[#DDF76A]">
            <Search className="h-4 w-4 shrink-0 text-[#93959F]" />
            <input
              type="text"
              data-testid="projects-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by title or filename..."
              aria-label="Search projects"
              className="min-w-0 flex-1 bg-transparent text-sm text-[#F5F5F3] placeholder:text-[#93959F] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                data-testid="projects-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="rounded p-0.5 text-[#93959F] hover:text-[#F5F5F3]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Labeled Filters popover (Starred + Media type) */}
            <div data-filters-popover-root className="relative">
              <button
                type="button"
                data-testid="projects-filters-popover-btn"
                aria-expanded={filtersMenuOpen}
                onClick={() => setFiltersMenuOpen((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  activeSecondaryFilterCount > 0 || filtersMenuOpen
                    ? "border-[#DDF76A]/60 bg-[#DDF76A]/10 text-[#DDF76A]"
                    : "border-[#2B2C31] bg-[#101113] text-[#F5F5F3] hover:border-[#50515B]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
                {activeSecondaryFilterCount > 0 && (
                  <span className="rounded-full bg-[#DDF76A] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#111113]">
                    {activeSecondaryFilterCount}
                  </span>
                )}
              </button>

              {filtersMenuOpen && (
                <div
                  data-testid="projects-filters-popover"
                  className="absolute left-0 top-full z-30 mt-1.5 w-60 rounded-2xl border border-[#2B2C31] bg-[#1C1D20] p-3 shadow-2xl lg:left-auto lg:right-0"
                >
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#93959F]">
                        Saved
                      </p>
                      <button
                        type="button"
                        data-testid="projects-filter-starred"
                        aria-pressed={statusFilter === "starred"}
                        onClick={() =>
                          setStatusFilter((curr) =>
                            curr === "starred" ? "all" : "starred"
                          )
                        }
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          statusFilter === "starred"
                            ? "border-[#DDF76A]/60 bg-[#DDF76A]/12 text-[#DDF76A]"
                            : "border-[#2B2C31] bg-[#141416] text-[#F5F5F3] hover:border-[#50515B]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Star
                            className={`h-3.5 w-3.5 ${
                              statusFilter === "starred" ? "fill-current" : ""
                            }`}
                          />
                          <span>Starred only</span>
                        </span>
                        <span className="font-mono text-[11px]">
                          {statusCounts.starred}
                        </span>
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="projects-media-filter"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#93959F]"
                      >
                        Media type
                      </label>
                      <select
                        id="projects-media-filter"
                        data-testid="projects-media-filter"
                        value={mediaFilter}
                        onChange={(e) =>
                          setMediaFilter(e.target.value as ProjectsMediaFilter)
                        }
                        className="min-h-[38px] w-full rounded-xl border border-[#2B2C31] bg-[#141416] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F3] focus:border-[#DDF76A] focus:outline-none"
                      >
                        <option value="all">All media</option>
                        <option value="video">Video only</option>
                        <option value="audio">Audio only</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sort order */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B2C31] bg-[#101113] px-2.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#93959F]" />
              <label className="sr-only" htmlFor="projects-sort-select">
                Sort projects
              </label>
              <select
                id="projects-sort-select"
                data-testid="projects-sort-select"
                value={sortOrder}
                onChange={(e) =>
                  setSortOrder(e.target.value as ProjectsSortOrder)
                }
                className="min-h-[38px] bg-[#101113] py-1.5 text-xs font-medium text-[#F5F5F3] focus:outline-none"
              >
                <option value="recent">Recently edited</option>
                <option value="oldest">Oldest</option>
                <option value="title_asc">Title A–Z</option>
                <option value="longest">Longest</option>
              </select>
            </div>

            {/* Grid / List toggle */}
            <div
              role="group"
              aria-label="Library view"
              className="inline-flex rounded-xl border border-[#2B2C31] bg-[#101113] p-0.5"
            >
              <button
                type="button"
                data-testid="projects-view-grid"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => changeViewMode("grid")}
                className={`inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg transition ${
                  viewMode === "grid"
                    ? "bg-[#DDF76A] text-[#111113]"
                    : "text-[#93959F] hover:text-[#F5F5F3]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="projects-view-list"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => changeViewMode("list")}
                className={`inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg transition ${
                  viewMode === "list"
                    ? "bg-[#DDF76A] text-[#111113]"
                    : "text-[#93959F] hover:text-[#F5F5F3]"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            {/* Reopen desktop detail panel when collapsed */}
            {!detailPanelOpen && selectedProject && (
              <button
                type="button"
                data-testid="projects-detail-reopen"
                onClick={() => setDetailPanelOpen(true)}
                className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2B2C31] bg-[#101113] px-3 py-1.5 text-xs font-medium text-[#B6B7BE] transition hover:border-[#50515B] hover:text-[#F5F5F3] lg:inline-flex"
              >
                <PanelRightOpen className="h-3.5 w-3.5 text-[#DDF76A]" />
                <span>Details</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom toolbar row: Status filters + In progress shortcut + Result count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B2C31] pt-2">
          <div
            role="group"
            aria-label="Filter projects by status"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "ready", label: "Ready" },
                { id: "processing", label: "Processing" },
                { id: "attention", label: "Needs attention" },
              ] as const
            ).map((chip) => {
              const active = statusFilter === chip.id;
              const count = statusCounts[chip.id];
              return (
                <button
                  key={chip.id}
                  type="button"
                  data-testid={`projects-filter-${chip.id}`}
                  aria-pressed={active}
                  onClick={() => setStatusFilter(chip.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[#DDF76A] text-[#111113]"
                      : "border border-[#2B2C31] bg-[#1C1D20] text-[#B6B7BE] hover:border-[#50515B] hover:text-[#F5F5F3]"
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      active ? "text-[#111113]/75" : "text-[#93959F]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* Compact "In progress" shortcut shown ONLY when jobs are actively processing */}
            {activeJobsCount > 0 && statusFilter !== "processing" && (
              <button
                type="button"
                data-testid="projects-in-progress-shortcut"
                onClick={() => setStatusFilter("processing")}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/12 px-3 py-1 text-xs font-semibold text-[#FBBF24] transition hover:bg-[#FBBF24]/20"
              >
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>In progress ({activeJobsCount})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#93959F]">
            <span data-testid="projects-result-count">
              {filteredProjects.length}{" "}
              {filteredProjects.length === 1 ? "project" : "projects"}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                data-testid="projects-clear-filters"
                onClick={clearFilters}
                className="font-semibold text-[#DDF76A] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. MASTER-DETAIL MEDIA LIBRARY (2/3 Browsing + 1/3 Selected-Project Panel on wide desktop) */}
      {filteredProjects.length === 0 ? (
        <div
          data-testid="projects-no-matches"
          className="rounded-2xl border border-[#2B2C31] bg-[#141416] px-6 py-12 text-center"
        >
          {statusFilter === "starred" && !searchQuery.trim() ? (
            <>
              <Star className="mx-auto h-6 w-6 text-[#93959F]" />
              <p className="mt-3 text-base font-bold text-[#F5F5F3]">
                No starred projects yet
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#93959F]">
                Use the options menu on any project to star it. Stars and recent
                shortcuts are saved locally in this browser for your account.
              </p>
            </>
          ) : (
            <>
              <Search className="mx-auto h-6 w-6 text-[#93959F]" />
              <p className="mt-3 text-base font-bold text-[#F5F5F3]">
                No matching projects
              </p>
              <p className="mt-1 text-xs text-[#93959F]">
                Try a different search term or clear your active filters.
              </p>
            </>
          )}
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#F5F5F3] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white"
          >
            Show all projects
          </button>
        </div>
      ) : (
        <div
          data-testid="projects-master-detail"
          data-detail-open={detailPanelOpen && selectedProject ? "true" : "false"}
          className="lg:flex lg:items-start lg:gap-5"
        >
          <div className="min-w-0 flex-1">
            {viewMode === "grid" ? (
        /* 5A. GRID VIEW (2 cols beside detail panel, expands to 3 cols when panel is closed) */
        <div
          data-testid="projects-grid"
          className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
            detailPanelOpen && selectedProject ? "lg:grid-cols-2" : "lg:grid-cols-3 lg:gap-5"
          }`}
        >
          {filteredProjects.map((project) => {
            const state = getProjectState(project);
            const audio = isAudioProject(project);
            const durationStr = formatDurationMs(getProjectDurationMs(project));
            const readyMp4 = getLatestReadyMp4(project);
            const isStarred = starredSet.has(project.id);
            const isEditing = editingId === project.id;
            const isNewlyReady = Boolean(newlyReadyIds[project.id]);
            const isSelected = selectedProjectId === project.id;
            const isOpening = openingEditorId === project.id;
            const isStarting = startingId === project.id;

            return (
              <article
                key={project.id}
                ref={(el) => {
                  cardFocusRefs.current[project.id] = el;
                }}
                tabIndex={0}
                data-testid={`project-card-${project.id}`}
                data-project-state={state.kind}
                data-selected={isSelected ? "true" : "false"}
                onClick={(e) => {
                  if (isEditing) return;
                  const target = e.target as HTMLElement | null;
                  if (
                    target?.closest(
                      "button, a, input, select, form, [data-card-menu-root]"
                    )
                  ) {
                    return;
                  }
                  selectProject(project, e.currentTarget);
                }}
                onKeyDown={(e) => {
                  if (isEditing) return;
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectProject(project, e.currentTarget);
                  }
                }}
                className={`group relative flex cursor-pointer flex-col rounded-2xl border bg-[#141416] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDF76A] ${
                  isSelected
                    ? "border-[#DDF76A]/80 ring-1 ring-[#DDF76A]/35 shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
                    : isNewlyReady
                      ? "border-[#DDF76A]/55 shadow-[0_0_0_1px_rgba(221,247,106,0.2)]"
                      : "border-[#2B2C31] hover:border-[#50515B]"
                }`}
              >
                {/* Reserved 16:9 Media Thumbnail Frame */}
                <div className="relative aspect-video w-full overflow-hidden rounded-t-2xl bg-[#070709]">
                  {audio ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#141416] to-[#070709]">
                      <AudioLines className="h-8 w-8 text-[#DDF76A]" />
                      <span className="text-xs font-medium text-[#93959F]">
                        Audio clip
                      </span>
                    </div>
                  ) : project.thumbnail_url && !failedThumbIds[project.id] ? (
                    <>
                      {!loadedThumbIds[project.id] && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#101113]"
                        >
                          <Film className="h-6 w-6 text-[#50515B]" />
                          <span className="text-[11px] text-[#93959F]">
                            Loading preview...
                          </span>
                        </div>
                      )}
                      <video
                        src={`${project.thumbnail_url}#t=0.1`}
                        muted
                        playsInline
                        preload="metadata"
                        onLoadedData={() =>
                          setLoadedThumbIds((p) =>
                            p[project.id] ? p : { ...p, [project.id]: true }
                          )
                        }
                        onError={() =>
                          setFailedThumbIds((p) => ({
                            ...p,
                            [project.id]: true,
                          }))
                        }
                        className={`h-full w-full object-cover object-[50%_20%] transition-opacity duration-200 motion-reduce:transition-none ${
                          loadedThumbIds[project.id] ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#101113]">
                      <Film className="h-7 w-7 text-[#50515B]" />
                      <span className="text-xs text-[#93959F]">
                        No preview poster
                      </span>
                    </div>
                  )}

                  {/* Top-left Status Badge */}
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                        state.kind === "ready"
                          ? "bg-[#070709]/80 text-[#DDF76A] ring-1 ring-[#DDF76A]/35"
                          : state.kind === "no_speech"
                            ? "bg-[#070709]/80 text-[#B6B7BE] ring-1 ring-[#50515B]"
                            : state.kind === "processing" ||
                                state.kind === "uploading"
                              ? "bg-[#070709]/80 text-[#FBBF24] ring-1 ring-[#FBBF24]/40"
                              : state.kind === "failed"
                                ? "bg-[#070709]/85 text-[#F87171] ring-1 ring-[#F87171]/45"
                                : "bg-[#070709]/80 text-[#F5F5F3] ring-1 ring-[#50515B]"
                      }`}
                    >
                      {state.kind === "processing" && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {state.kind === "ready" && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {state.kind === "no_speech" && (
                        <VolumeX className="h-3 w-3" />
                      )}
                      {state.kind === "failed" && (
                        <AlertCircle className="h-3 w-3" />
                      )}
                      <span>{state.label}</span>
                    </span>
                  </div>

                  {/* Top-right Star indicator (only if starred) + Duration pill */}
                  <div className="absolute right-3 top-3 flex items-center gap-1.5">
                    {isStarred && (
                      <span
                        data-testid={`project-starred-badge-${project.id}`}
                        aria-label="Starred project"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#070709]/80 text-[#DDF76A] ring-1 ring-[#DDF76A]/40"
                      >
                        <Star className="h-3.5 w-3.5 fill-current" />
                      </span>
                    )}
                  </div>

                  {durationStr && (
                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-[#070709]/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F5F5F3]">
                      {durationStr}
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void saveRename(project.id);
                        }}
                        className="space-y-2"
                      >
                        <label
                          htmlFor={`rename-input-${project.id}`}
                          className="sr-only"
                        >
                          Project title
                        </label>
                        <input
                          id={`rename-input-${project.id}`}
                          data-testid={`rename-input-${project.id}`}
                          type="text"
                          value={draftTitle}
                          maxLength={120}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingId(null);
                              setRenameError(null);
                            }
                          }}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="w-full rounded-xl border border-[#DDF76A] bg-[#101113] px-3 py-1.5 text-sm font-semibold text-[#F5F5F3] focus:outline-none"
                        />
                        {renameError && (
                          <p
                            role="alert"
                            data-testid="rename-inline-error"
                            className="text-xs text-[#F87171]"
                          >
                            {renameError}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            data-testid={`rename-save-${project.id}`}
                            disabled={savingId === project.id}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#F5F5F3] px-3.5 py-1 text-xs font-semibold text-[#111113] transition hover:bg-white disabled:opacity-60"
                          >
                            {savingId === project.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`rename-cancel-${project.id}`}
                            onClick={() => {
                              setEditingId(null);
                              setRenameError(null);
                            }}
                            className="inline-flex min-h-[34px] items-center rounded-full border border-[#2B2C31] bg-[#1C1D20] px-3 py-1 text-xs font-semibold text-[#B6B7BE] hover:text-[#F5F5F3]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-[#F5F5F3]">
                          {project.title}
                        </h3>

                        {/* Always-visible Options Menu Trigger */}
                        <div
                          data-card-menu-root
                          className="relative shrink-0"
                        >
                          <button
                            ref={(el) => {
                              menuTriggerRefs.current[project.id] = el;
                            }}
                            type="button"
                            data-testid={`project-options-${project.id}`}
                            aria-label={`Options for ${project.title}`}
                            aria-expanded={openMenuId === project.id}
                            onClick={() =>
                              setOpenMenuId((curr) =>
                                curr === project.id ? null : project.id
                              )
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2C31] bg-[#1C1D20] text-[#B6B7BE] transition hover:border-[#50515B] hover:text-[#F5F5F3]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {openMenuId === project.id && (
                            <div
                              data-testid={`project-menu-${project.id}`}
                              className="absolute right-0 top-full z-30 mt-1.5 w-44 rounded-xl border border-[#2B2C31] bg-[#1C1D20] p-1 shadow-2xl"
                            >
                              <button
                                type="button"
                                data-testid={`menu-rename-${project.id}`}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingId(project.id);
                                  setDraftTitle(project.title);
                                  setRenameError(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#93959F]" />
                                <span>Rename</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`menu-preview-${project.id}`}
                                onClick={() =>
                                  openDetailsFor(
                                    project,
                                    menuTriggerRefs.current[project.id],
                                    true
                                  )
                                }
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                              >
                                <Play className="h-3.5 w-3.5 text-[#DDF76A]" />
                                <span>Preview clip</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`menu-details-${project.id}`}
                                onClick={() =>
                                  openDetailsFor(
                                    project,
                                    menuTriggerRefs.current[project.id],
                                    false
                                  )
                                }
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                              >
                                <Info className="h-3.5 w-3.5 text-[#93959F]" />
                                <span>Details</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`menu-star-${project.id}`}
                                onClick={() => {
                                  toggleStar(project.id);
                                  setOpenMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    isStarred
                                      ? "fill-[#DDF76A] text-[#DDF76A]"
                                      : "text-[#93959F]"
                                  }`}
                                />
                                <span>{isStarred ? "Unstar" : "Star"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Compact Meta Line */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#93959F]">
                      <span>
                        Edited {formatRelativeDate(getLastEditedIso(project))}
                      </span>
                      {readyMp4 && (
                        <>
                          <span>·</span>
                          <span
                            data-testid={`project-mp4-ready-${project.id}`}
                            className="font-medium text-[#4ADE80]"
                          >
                            MP4 ready
                          </span>
                        </>
                      )}
                    </div>

                    {state.detail &&
                      (state.kind === "failed" ||
                        state.kind === "no_speech") && (
                        <p className="mt-2 line-clamp-2 text-xs text-[#B6B7BE]">
                          {state.detail}
                        </p>
                      )}
                  </div>

                  {/* Single Clear Primary Next Action */}
                  <div className="mt-4 pt-3 border-t border-[#2B2C31]">
                    {state.editable ? (
                      <button
                        type="button"
                        data-testid={`project-open-editor-${project.id}`}
                        disabled={isOpening}
                        onClick={() => navigateToEditor(project.id)}
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F3] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white disabled:opacity-65"
                      >
                        {isOpening ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening editor...</span>
                          </>
                        ) : (
                          <span>Open editor</span>
                        )}
                      </button>
                    ) : state.canStartOrRetry && state.actionLabel ? (
                      <button
                        type="button"
                        data-testid={`project-process-btn-${project.id}`}
                        disabled={isStarting}
                        onClick={() => void startOrRetryProcessing(project.id)}
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2 text-xs font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31] disabled:opacity-60"
                      >
                        {isStarting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DDF76A]" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5 text-[#DDF76A]" />
                        )}
                        <span>
                          {isStarting ? "Starting..." : state.actionLabel}
                        </span>
                      </button>
                    ) : (
                      <div className="flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-[#2B2C31] bg-[#101113] px-4 py-2 text-xs font-medium text-[#93959F]">
                        {state.kind === "processing" && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FBBF24]" />
                        )}
                        <span>{state.label}</span>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* 5B. LIST VIEW (Compact scannable rows on desktop, stacked rows on phone — zero sideways scroll) */
        <div
          data-testid="projects-list"
          className="divide-y divide-[#2B2C31] rounded-2xl border border-[#2B2C31] bg-[#141416]"
        >
          {filteredProjects.map((project) => {
            const state = getProjectState(project);
            const audio = isAudioProject(project);
            const durationStr = formatDurationMs(getProjectDurationMs(project));
            const readyMp4 = getLatestReadyMp4(project);
            const isStarred = starredSet.has(project.id);
            const isEditing = editingId === project.id;
            const isSelected = selectedProjectId === project.id;
            const isOpening = openingEditorId === project.id;
            const isStarting = startingId === project.id;

            return (
              <div
                key={project.id}
                ref={(el) => {
                  cardFocusRefs.current[project.id] = el;
                }}
                tabIndex={0}
                data-testid={`project-row-${project.id}`}
                data-selected={isSelected ? "true" : "false"}
                onClick={(e) => {
                  if (isEditing) return;
                  const target = e.target as HTMLElement | null;
                  if (
                    target?.closest(
                      "button, a, input, select, form, [data-card-menu-root]"
                    )
                  ) {
                    return;
                  }
                  selectProject(project, e.currentTarget);
                }}
                onKeyDown={(e) => {
                  if (isEditing) return;
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectProject(project, e.currentTarget);
                  }
                }}
                className={`flex cursor-pointer flex-col gap-3 p-4 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DDF76A] sm:flex-row sm:items-center sm:justify-between ${
                  isSelected
                    ? "bg-[#1C1D20] shadow-[inset_3px_0_0_#DDF76A]"
                    : "hover:bg-[#1C1D20]/60"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-xl border border-[#2B2C31] bg-[#070709]">
                    {audio ? (
                      <div className="flex h-full w-full items-center justify-center">
                        <AudioLines className="h-4 w-4 text-[#DDF76A]" />
                      </div>
                    ) : project.thumbnail_url && !failedThumbIds[project.id] ? (
                      <video
                        src={project.thumbnail_url}
                        muted
                        playsInline
                        preload="metadata"
                        onError={() =>
                          setFailedThumbIds((p) => ({
                            ...p,
                            [project.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover object-[50%_20%]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Film className="h-4 w-4 text-[#50515B]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void saveRename(project.id);
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          data-testid={`rename-input-${project.id}`}
                          type="text"
                          value={draftTitle}
                          maxLength={120}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingId(null);
                              setRenameError(null);
                            }
                          }}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-[#DDF76A] bg-[#101113] px-2.5 py-1 text-sm font-semibold text-[#F5F5F3]"
                        />
                        <button
                          type="submit"
                          data-testid={`rename-save-${project.id}`}
                          className="rounded-full bg-[#F5F5F3] px-3 py-1 text-xs font-semibold text-[#111113]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setRenameError(null);
                          }}
                          className="rounded-full border border-[#2B2C31] px-3 py-1 text-xs text-[#B6B7BE]"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#F5F5F3]">
                          {project.title}
                        </p>
                        {isStarred && (
                          <Star className="h-3.5 w-3.5 shrink-0 fill-[#DDF76A] text-[#DDF76A]" />
                        )}
                      </div>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#93959F]">
                      <span
                        className={`font-semibold ${
                          state.kind === "ready"
                            ? "text-[#DDF76A]"
                            : state.kind === "failed"
                              ? "text-[#F87171]"
                              : state.kind === "processing"
                                ? "text-[#FBBF24]"
                                : "text-[#B6B7BE]"
                        }`}
                      >
                        {state.label}
                      </span>
                      {durationStr && (
                        <>
                          <span>·</span>
                          <span className="font-mono">{durationStr}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>
                        Edited {formatRelativeDate(getLastEditedIso(project))}
                      </span>
                      {readyMp4 && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-[#4ADE80]">
                            MP4 ready
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex shrink-0 items-center gap-2">
                  {state.editable ? (
                    <button
                      type="button"
                      data-testid={`project-open-editor-${project.id}`}
                      disabled={isOpening}
                      onClick={() => navigateToEditor(project.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-4 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-white"
                    >
                      {isOpening ? "Opening..." : "Open editor"}
                    </button>
                  ) : state.canStartOrRetry && state.actionLabel ? (
                    <button
                      type="button"
                      data-testid={`project-process-btn-${project.id}`}
                      disabled={isStarting}
                      onClick={() => void startOrRetryProcessing(project.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#50515B] bg-[#1C1D20] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F3]"
                    >
                      <span>
                        {isStarting ? "Starting..." : state.actionLabel}
                      </span>
                    </button>
                  ) : null}

                  <div data-card-menu-root className="relative">
                    <button
                      ref={(el) => {
                        menuTriggerRefs.current[project.id] = el;
                      }}
                      type="button"
                      data-testid={`project-options-${project.id}`}
                      aria-label={`Options for ${project.title}`}
                      aria-expanded={openMenuId === project.id}
                      onClick={() =>
                        setOpenMenuId((curr) =>
                          curr === project.id ? null : project.id
                        )
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2B2C31] bg-[#1C1D20] text-[#B6B7BE] hover:border-[#50515B] hover:text-[#F5F5F3]"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {openMenuId === project.id && (
                      <div
                        data-testid={`project-menu-${project.id}`}
                        className="absolute right-0 top-full z-30 mt-1.5 w-44 rounded-xl border border-[#2B2C31] bg-[#1C1D20] p-1 shadow-2xl"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingId(project.id);
                            setDraftTitle(project.title);
                            setRenameError(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                        >
                          <Pencil className="h-3.5 w-3.5 text-[#93959F]" />
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openDetailsFor(
                              project,
                              menuTriggerRefs.current[project.id],
                              true
                            )
                          }
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                        >
                          <Play className="h-3.5 w-3.5 text-[#DDF76A]" />
                          <span>Preview clip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openDetailsFor(
                              project,
                              menuTriggerRefs.current[project.id],
                              false
                            )
                          }
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                        >
                          <Info className="h-3.5 w-3.5 text-[#93959F]" />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleStar(project.id);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#F5F5F3] hover:bg-[#2B2C31]"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              isStarred
                                ? "fill-[#DDF76A] text-[#DDF76A]"
                                : "text-[#93959F]"
                            }`}
                          />
                          <span>{isStarred ? "Unstar" : "Star"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
            )}
          </div>

          {/* 5C. DESKTOP SELECTED-PROJECT PANEL (~1/3 width, sticky, collapsible) */}
          {detailPanelOpen && selectedProject && (() => {
            const pState = getProjectState(selectedProject);
            const primaryAsset = selectedProject.media_assets?.[0] ?? null;
            const pAudio = isAudioProject(selectedProject);
            const pDur = formatDurationMs(getProjectDurationMs(selectedProject));
            const dims =
              selectedProject.preview_width && selectedProject.preview_height
                ? `${selectedProject.preview_width}×${selectedProject.preview_height}`
                : primaryAsset?.width && primaryAsset?.height
                  ? `${primaryAsset.width}×${primaryAsset.height}`
                  : null;
            const isPortrait = Boolean(
              (selectedProject.preview_width &&
                selectedProject.preview_height &&
                selectedProject.preview_height > selectedProject.preview_width) ||
                (primaryAsset?.width &&
                  primaryAsset?.height &&
                  primaryAsset.height > primaryAsset.width)
            );
            const readyMp4 = getLatestReadyMp4(selectedProject);
            const mp4MatchesCurrent = Boolean(
              readyMp4 &&
                selectedProject.active_revision_id &&
                readyMp4.revision_id === selectedProject.active_revision_id
            );
            const isOpening = openingEditorId === selectedProject.id;
            const isStarting = startingId === selectedProject.id;

            return (
              <aside
                aria-label="Selected project details"
                data-testid="projects-detail-panel"
                data-selected-project-id={selectedProject.id}
                className="hidden lg:sticky lg:top-20 lg:flex lg:w-[360px] lg:shrink-0 lg:flex-col xl:w-[396px]"
              >
                <div className="overflow-hidden rounded-2xl border border-[#2B2C31] bg-[#141416] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
                  {/* Panel Header */}
                  <div className="flex items-start justify-between gap-2.5 border-b border-[#2B2C31] px-4 py-3.5">
                    <div className="min-w-0">
                      <h2
                        data-testid="detail-panel-title"
                        className="truncate text-sm font-bold text-[#F5F5F3]"
                      >
                        {selectedProject.title}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#93959F]">
                        <span
                          className={`font-semibold ${
                            pState.kind === "ready"
                              ? "text-[#DDF76A]"
                              : pState.kind === "failed"
                                ? "text-[#F87171]"
                                : pState.kind === "processing"
                                  ? "text-[#FBBF24]"
                                  : "text-[#B6B7BE]"
                          }`}
                        >
                          {pState.label}
                        </span>
                        {pDur && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{pDur}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="projects-detail-close"
                      aria-label="Close selected project panel"
                      onClick={closeDesktopDetailPanel}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2B2C31] bg-[#1C1D20] text-[#B6B7BE] transition hover:border-[#50515B] hover:text-[#F5F5F3]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Generous Natural-Aspect Preview Area (explicit Play — NO autoplay) */}
                  <div className="p-4 pb-0">
                    <div className="relative overflow-hidden rounded-xl border border-[#2B2C31] bg-[#070709]">
                      {clipPreview?.projectId === selectedProject.id ? (
                        clipPreview.loading ? (
                          <div className="flex aspect-video items-center justify-center gap-2 text-xs text-[#B6B7BE]">
                            <Loader2 className="h-4 w-4 animate-spin text-[#DDF76A]" />
                            <span>Loading authorized preview...</span>
                          </div>
                        ) : clipPreview.error ? (
                          <div
                            data-testid="detail-panel-preview-error"
                            className="flex aspect-video flex-col items-center justify-center gap-2.5 p-4 text-center"
                          >
                            <AlertCircle className="h-5 w-5 text-[#F87171]" />
                            <p className="text-xs text-[#F5F5F3]">
                              {clipPreview.error}
                            </p>
                            <button
                              type="button"
                              data-testid="detail-panel-preview-retry"
                              onClick={() => void loadSignedPreview(selectedProject)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3 py-1 text-xs font-semibold text-[#111113]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Retry</span>
                            </button>
                          </div>
                        ) : clipPreview.url ? (
                          pAudio ? (
                            <div className="flex flex-col items-center gap-3 p-5">
                              <AudioLines className="h-8 w-8 text-[#DDF76A]" />
                              <audio
                                ref={(el) => {
                                  previewMediaRef.current = el;
                                }}
                                data-testid="detail-panel-preview-media"
                                src={clipPreview.url}
                                controls
                                autoPlay
                                onError={() =>
                                  setClipPreview((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          error:
                                            "Preview link expired or failed to play.",
                                        }
                                      : prev
                                  )
                                }
                                className="w-full"
                              />
                            </div>
                          ) : (
                            <video
                              ref={(el) => {
                                previewMediaRef.current = el;
                              }}
                              data-testid="detail-panel-preview-media"
                              src={clipPreview.url}
                              controls
                              autoPlay
                              playsInline
                              onError={() =>
                                setClipPreview((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        error:
                                          "Preview link expired or failed to play.",
                                      }
                                    : prev
                                )
                              }
                              className={`w-full object-contain bg-[#070709] ${
                                isPortrait ? "max-h-[300px]" : "aspect-video"
                              }`}
                            />
                          )
                        ) : null
                      ) : (
                        <div
                          className={`relative flex w-full items-center justify-center bg-[#070709] ${
                            pAudio
                              ? "aspect-video"
                              : isPortrait
                                ? "h-[248px]"
                                : "aspect-video"
                          }`}
                        >
                          {pAudio ? (
                            <div className="flex flex-col items-center gap-2">
                              <AudioLines className="h-9 w-9 text-[#DDF76A]" />
                              <span className="text-xs text-[#93959F]">
                                Audio clip
                              </span>
                            </div>
                          ) : selectedProject.thumbnail_url &&
                            !failedThumbIds[selectedProject.id] ? (
                            <video
                              key={selectedProject.id}
                              src={`${selectedProject.thumbnail_url}#t=0.1`}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <Film className="h-8 w-8 text-[#50515B]" />
                          )}

                          {primaryAsset && (
                            <button
                              type="button"
                              data-testid="detail-play-preview-btn"
                              onClick={() => void loadSignedPreview(selectedProject)}
                              className="absolute inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#070709]/85 px-4 py-2 text-xs font-semibold text-[#F5F5F3] shadow-lg backdrop-blur-md transition hover:border-[#DDF76A]/70 hover:bg-[#111113]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current text-[#DDF76A]" />
                              <span>Play preview</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Body: Status detail, Obvious Next Action, Ready MP4, Collapsible Technical Details */}
                  <div className="space-y-3.5 p-4">
                    {pState.detail && (
                      <p className="text-xs leading-relaxed text-[#B6B7BE]">
                        {pState.detail}
                      </p>
                    )}

                    {/* Obvious Next Action */}
                    {pState.editable ? (
                      <button
                        type="button"
                        data-testid="detail-panel-open-editor"
                        disabled={isOpening}
                        onClick={() => navigateToEditor(selectedProject.id)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F3] px-4 py-2 text-xs font-semibold text-[#111113] transition hover:bg-white disabled:opacity-65"
                      >
                        {isOpening ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening editor...</span>
                          </>
                        ) : (
                          <span>Open editor</span>
                        )}
                      </button>
                    ) : pState.canStartOrRetry && pState.actionLabel ? (
                      <button
                        type="button"
                        data-testid="detail-panel-process-btn"
                        disabled={isStarting}
                        onClick={() => void startOrRetryProcessing(selectedProject.id)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2 text-xs font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31] disabled:opacity-60"
                      >
                        {isStarting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DDF76A]" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5 text-[#DDF76A]" />
                        )}
                        <span>{isStarting ? "Starting..." : pState.actionLabel}</span>
                      </button>
                    ) : (
                      <div className="flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-[#2B2C31] bg-[#101113] px-4 py-2 text-xs font-medium text-[#93959F]">
                        {pState.kind === "processing" && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FBBF24]" />
                        )}
                        <span>{pState.label}</span>
                      </div>
                    )}

                    {/* Newest Ready MP4 (only when confirmed ready; earlier revisions clearly labeled) */}
                    {readyMp4 && (
                      <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#4ADE80]/30 bg-[#4ADE80]/8 p-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F5F5F3]">
                            MP4 ready
                            {readyMp4.output_width && readyMp4.output_height
                              ? ` · ${readyMp4.output_width}×${readyMp4.output_height}`
                              : ""}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#B6B7BE]">
                            {mp4MatchesCurrent
                              ? "Latest saved edit"
                              : "Earlier revision"}
                          </p>
                        </div>
                        <a
                          href={`/api/exports/${readyMp4.id}/download`}
                          data-testid="detail-panel-download-mp4"
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3 py-1 text-xs font-semibold text-[#111113] hover:bg-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    )}

                    {/* Collapsible Technical Details */}
                    <details
                      data-testid="detail-panel-tech-details"
                      className="group rounded-xl border border-[#2B2C31] bg-[#101113]"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-semibold text-[#B6B7BE] hover:text-[#F5F5F3]">
                        <span>Technical details</span>
                        <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                      </summary>
                      <dl className="grid grid-cols-2 gap-2.5 border-t border-[#2B2C31] px-3 py-3 text-[11px]">
                        <div>
                          <dt className="text-[#93959F]">Media type</dt>
                          <dd className="mt-0.5 font-medium text-[#F5F5F3]">
                            {pAudio ? "Audio" : "Video"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#93959F]">Duration</dt>
                          <dd className="mt-0.5 font-mono text-[#F5F5F3]">
                            {pDur ?? "Unavailable"}
                          </dd>
                        </div>
                        {dims && (
                          <div>
                            <dt className="text-[#93959F]">Dimensions</dt>
                            <dd className="mt-0.5 font-mono text-[#F5F5F3]">
                              {dims}
                            </dd>
                          </div>
                        )}
                        {primaryAsset?.verified_size_bytes && (
                          <div>
                            <dt className="text-[#93959F]">File size</dt>
                            <dd className="mt-0.5 font-mono text-[#F5F5F3]">
                              {formatBytes(primaryAsset.verified_size_bytes)}
                            </dd>
                          </div>
                        )}
                        {primaryAsset?.original_filename && (
                          <div className="col-span-2">
                            <dt className="text-[#93959F]">Original file</dt>
                            <dd className="mt-0.5 break-all font-mono text-[10px] text-[#F5F5F3]">
                              {primaryAsset.original_filename}
                            </dd>
                          </div>
                        )}
                        <div>
                          <dt className="text-[#93959F]">Edited</dt>
                          <dd className="mt-0.5 text-[#F5F5F3]">
                            {formatRelativeDate(getLastEditedIso(selectedProject))}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#93959F]">Created</dt>
                          <dd className="mt-0.5 text-[#F5F5F3]">
                            {formatRelativeDate(selectedProject.created_at)}
                          </dd>
                        </div>
                      </dl>
                    </details>
                  </div>
                </div>
              </aside>
            );
          })()}
        </div>
      )}

      {/* 6. ACCESSIBLE PROJECT DETAILS & AUTHORIZED CLIP PREVIEW DIALOG */}
      {detailsProject && (() => {
        const dState = getProjectState(detailsProject);
        const primaryAsset = detailsProject.media_assets?.[0] ?? null;
        const dAudio = isAudioProject(detailsProject);
        const dDur = formatDurationMs(getProjectDurationMs(detailsProject));
        const dims =
          detailsProject.preview_width && detailsProject.preview_height
            ? `${detailsProject.preview_width}×${detailsProject.preview_height}`
            : primaryAsset?.width && primaryAsset?.height
              ? `${primaryAsset.width}×${primaryAsset.height}`
              : null;
        const readyMp4 = getLatestReadyMp4(detailsProject);
        const mp4MatchesCurrent = Boolean(
          readyMp4 &&
            detailsProject.active_revision_id &&
            readyMp4.revision_id === detailsProject.active_revision_id
        );

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-details-title"
            data-testid="project-details-modal"
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#070709]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) stopAndCloseDetails();
            }}
          >
            <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-[1.75rem] border border-[#2B2C31] bg-[#141416] shadow-2xl sm:rounded-[1.75rem]">
              <div className="flex items-start justify-between gap-3 border-b border-[#2B2C31] px-5 py-4">
                <div className="min-w-0">
                  <h2
                    id="project-details-title"
                    className="truncate text-base font-extrabold text-[#F5F5F3]"
                  >
                    {detailsProject.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#93959F]">
                    {dState.label}
                  </p>
                </div>
                <button
                  ref={detailsCloseRef}
                  type="button"
                  data-testid="details-close-btn"
                  aria-label="Close project details"
                  onClick={stopAndCloseDetails}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2B2C31] bg-[#1C1D20] text-[#F5F5F3] hover:border-[#50515B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-5 p-5">
                {/* Explicit Authorized Clip Preview Area */}
                <div className="overflow-hidden rounded-2xl border border-[#2B2C31] bg-[#070709]">
                  {clipPreview?.projectId === detailsProject.id ? (
                    clipPreview.loading ? (
                      <div className="flex aspect-video items-center justify-center gap-2 text-xs text-[#B6B7BE]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#DDF76A]" />
                        <span>Loading authorized preview...</span>
                      </div>
                    ) : clipPreview.error ? (
                      <div
                        data-testid="details-preview-error"
                        className="flex aspect-video flex-col items-center justify-center gap-2.5 p-4 text-center"
                      >
                        <AlertCircle className="h-5 w-5 text-[#F87171]" />
                        <p className="text-xs text-[#F5F5F3]">
                          {clipPreview.error}
                        </p>
                        <button
                          type="button"
                          data-testid="details-preview-retry"
                          onClick={() => void loadSignedPreview(detailsProject)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3.5 py-1.5 text-xs font-semibold text-[#111113]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Retry preview</span>
                        </button>
                      </div>
                    ) : clipPreview.url ? (
                      dAudio ? (
                        <div className="flex flex-col items-center gap-3 p-6">
                          <AudioLines className="h-8 w-8 text-[#DDF76A]" />
                          <audio
                            ref={(el) => {
                              previewMediaRef.current = el;
                            }}
                            data-testid="details-preview-media"
                            src={clipPreview.url}
                            controls
                            autoPlay
                            onError={() =>
                              setClipPreview((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      error:
                                        "Preview link expired or failed to play.",
                                    }
                                  : prev
                              )
                            }
                            className="w-full"
                          />
                        </div>
                      ) : (
                        <video
                          ref={(el) => {
                            previewMediaRef.current = el;
                          }}
                          data-testid="details-preview-media"
                          src={clipPreview.url}
                          controls
                          autoPlay
                          playsInline
                          onError={() =>
                            setClipPreview((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    error:
                                      "Preview link expired or failed to play.",
                                  }
                                : prev
                            )
                          }
                          className="aspect-video w-full object-contain"
                        />
                      )
                    ) : null
                  ) : (
                    <div className="flex items-center justify-between gap-3 p-4">
                      <span className="text-xs text-[#B6B7BE]">
                        Stream a private preview directly from your account.
                      </span>
                      <button
                        type="button"
                        data-testid="details-load-preview-btn"
                        onClick={() => void loadSignedPreview(detailsProject)}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#50515B] bg-[#1C1D20] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F3] hover:bg-[#2B2C31]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current text-[#DDF76A]" />
                        <span>Preview clip</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Collapsible Technical Details (mobile sheet) */}
                <details
                  data-testid="mobile-sheet-tech-details"
                  className="group rounded-2xl border border-[#2B2C31] bg-[#101113]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-semibold text-[#B6B7BE] hover:text-[#F5F5F3]">
                    <span>Technical details</span>
                    <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                  </summary>
                  <dl className="grid grid-cols-2 gap-3 border-t border-[#2B2C31] p-4 text-xs">
                    <div>
                      <dt className="text-[#93959F]">Media type</dt>
                      <dd className="mt-0.5 font-semibold text-[#F5F5F3]">
                        {dAudio ? "Audio" : "Video"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#93959F]">Duration</dt>
                      <dd className="mt-0.5 font-semibold text-[#F5F5F3]">
                        {dDur ?? "Unavailable"}
                      </dd>
                    </div>
                    {primaryAsset?.original_filename && (
                      <div className="col-span-2">
                        <dt className="text-[#93959F]">Original filename</dt>
                        <dd className="mt-0.5 break-all font-mono text-[11px] text-[#F5F5F3]">
                          {primaryAsset.original_filename}
                        </dd>
                      </div>
                    )}
                    {dims && (
                      <div>
                        <dt className="text-[#93959F]">Dimensions</dt>
                        <dd className="mt-0.5 font-semibold text-[#F5F5F3]">
                          {dims}
                        </dd>
                      </div>
                    )}
                    {primaryAsset?.verified_size_bytes && (
                      <div>
                        <dt className="text-[#93959F]">File size</dt>
                        <dd className="mt-0.5 font-semibold text-[#F5F5F3]">
                          {formatBytes(primaryAsset.verified_size_bytes)}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[#93959F]">Created</dt>
                      <dd className="mt-0.5 text-[#F5F5F3]">
                        {formatFullDate(detailsProject.created_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#93959F]">Last edited</dt>
                      <dd className="mt-0.5 text-[#F5F5F3]">
                        {formatFullDate(getLastEditedIso(detailsProject))}
                      </dd>
                    </div>
                  </dl>
                </details>

                {/* Ready MP4 Export Availability (honest revision status + authorized download route) */}
                {readyMp4 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4ADE80]/30 bg-[#4ADE80]/8 p-4">
                    <div>
                      <p className="text-xs font-bold text-[#F5F5F3]">
                        MP4 export ready
                        {readyMp4.output_width && readyMp4.output_height
                          ? ` · ${readyMp4.output_width}×${readyMp4.output_height}`
                          : ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#B6B7BE]">
                        {mp4MatchesCurrent
                          ? "Matches your latest saved edit."
                          : "From an earlier saved revision — open editor to re-export."}
                      </p>
                    </div>
                    <a
                      href={`/api/exports/${readyMp4.id}/download`}
                      data-testid="details-download-mp4"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F5F5F3] px-3.5 py-1.5 text-xs font-semibold text-[#111113] hover:bg-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download MP4</span>
                    </a>
                  </div>
                )}

                <details className="rounded-xl border border-rose-300/25 p-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-rose-200">Delete project</summary>
                  <p className="mt-2">This removes the project, media, captions, and exports. Download anything you want to keep first.</p>
                  <label className="my-3 flex items-center gap-2">
                    <input type="checkbox" checked={deleteConfirmed}
                      onChange={(event) => setDeleteConfirmed(event.target.checked)} />
                    I want to permanently delete this project
                  </label>
                  <button
                    type="button" disabled={!deleteConfirmed || deletePending}
                    className="rounded-lg border border-rose-300 px-3 py-2 text-rose-200 disabled:opacity-50"
                    onClick={async () => {
                      if (!deleteConfirmed || deletePending) return;
                      setDeletePending(true);
                      setDeleteError("");
                      try {
                        const response = await fetch(`/api/projects/${detailsProject.id}`, { method: "DELETE" });
                        if (!response.ok) {
                          const data = await response.json();
                          setDeleteError(data.error ?? "Could not request deletion.");
                          return;
                        }
                        setProjects((items) => items.filter((item) => item.id !== detailsProject.id));
                        stopAndCloseDetails();
                      } catch {
                        setDeleteError("Could not request deletion. Please retry.");
                      } finally {
                        setDeletePending(false);
                      }
                    }}
                  >{deletePending ? "Requesting deletion…" : "Confirm deletion"}</button>
                  {deleteError && <p role="alert" className="mt-2">{deleteError}</p>}
                </details>

                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#2B2C31] pt-4">
                  {dState.editable && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = detailsProject.id;
                        stopAndCloseDetails();
                        navigateToEditor(id);
                      }}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2 text-xs font-semibold text-[#111113] hover:bg-white"
                    >
                      <span>Open editor</span>
                      <Clock className="hidden" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={stopAndCloseDetails}
                    className="inline-flex min-h-[42px] items-center rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2 text-xs font-semibold text-[#F5F5F3] hover:bg-[#2B2C31]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
