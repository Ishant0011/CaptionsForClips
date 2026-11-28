export type ProjectsViewMode = "grid" | "list";
export type ProjectsFilterBucket =
  | "all"
  | "ready"
  | "processing"
  | "attention"
  | "starred";
export type ProjectsMediaFilter = "all" | "video" | "audio";
export type ProjectsSortOrder =
  | "recent"
  | "oldest"
  | "title_asc"
  | "longest";

export interface AccountProjectsPrefs {
  starredIds: string[];
  lastOpenedProjectId: string | null;
  viewMode: ProjectsViewMode;
}

export interface ProjectsReturnState {
  viewMode: ProjectsViewMode;
  statusFilter: ProjectsFilterBucket;
  mediaFilter: ProjectsMediaFilter;
  sortOrder: ProjectsSortOrder;
  searchQuery: string;
  scrollY: number;
  originProjectId: string | null;
}

const PREFS_PREFIX = "clipcaptions:projects-prefs:v1:";
const RETURN_PREFIX = "clipcaptions:projects-return:v1:";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSafeId(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

const DEFAULT_PREFS: AccountProjectsPrefs = {
  starredIds: [],
  lastOpenedProjectId: null,
  viewMode: "grid",
};

/**
 * Reads account-scoped browser-local Projects conveniences (stars, last-opened ID, view mode).
 * Stores ONLY minimal project UUIDs and preference tokens — never titles, transcripts, signed URLs, or account info.
 */
export function readAccountProjectsPrefs(userId: string): AccountProjectsPrefs {
  if (typeof window === "undefined" || !userId) return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(`${PREFS_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PREFS };
    const rec = parsed as Record<string, unknown>;

    const starredIds = Array.isArray(rec.starredIds)
      ? Array.from(new Set(rec.starredIds.filter(isSafeId))).slice(0, 200)
      : [];
    const lastOpenedProjectId = isSafeId(rec.lastOpenedProjectId)
      ? rec.lastOpenedProjectId
      : null;
    const viewMode: ProjectsViewMode = rec.viewMode === "list" ? "list" : "grid";

    return { starredIds, lastOpenedProjectId, viewMode };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeAccountProjectsPrefs(
  userId: string,
  prefs: AccountProjectsPrefs
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const clean: AccountProjectsPrefs = {
      starredIds: Array.from(new Set(prefs.starredIds.filter(isSafeId))).slice(
        0,
        200
      ),
      lastOpenedProjectId: isSafeId(prefs.lastOpenedProjectId)
        ? prefs.lastOpenedProjectId
        : null,
      viewMode: prefs.viewMode === "list" ? "list" : "grid",
    };
    window.localStorage.setItem(
      `${PREFS_PREFIX}${userId}`,
      JSON.stringify(clean)
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

/**
 * Called ONLY after the editor successfully loads an authorized project for this user.
 */
export function recordLastOpenedProject(
  userId: string,
  projectId: string
): void {
  if (!userId || !isSafeId(projectId)) return;
  const current = readAccountProjectsPrefs(userId);
  writeAccountProjectsPrefs(userId, {
    ...current,
    lastOpenedProjectId: projectId,
  });
}

/**
 * Session-scoped return state so navigating Editor -> Back to Projects restores
 * view, search, filters, sort, scroll position, and originating project focus
 * without putting search text or private filenames in URLs.
 */
export function saveProjectsReturnState(
  userId: string,
  state: ProjectsReturnState
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.sessionStorage.setItem(
      `${RETURN_PREFIX}${userId}`,
      JSON.stringify({
        viewMode: state.viewMode === "list" ? "list" : "grid",
        statusFilter: state.statusFilter,
        mediaFilter: state.mediaFilter,
        sortOrder: state.sortOrder,
        searchQuery: state.searchQuery.slice(0, 120),
        scrollY: Number.isFinite(state.scrollY) ? Math.max(0, state.scrollY) : 0,
        originProjectId: isSafeId(state.originProjectId)
          ? state.originProjectId
          : null,
      })
    );
  } catch {
    // Ignore sessionStorage errors
  }
}

export function consumeProjectsReturnState(
  userId: string
): ProjectsReturnState | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const key = `${RETURN_PREFIX}${userId}`;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    window.sessionStorage.removeItem(key);
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as Record<string, unknown>;

    const validStatus = new Set([
      "all",
      "ready",
      "processing",
      "attention",
      "starred",
    ]);
    const validMedia = new Set(["all", "video", "audio"]);
    const validSort = new Set(["recent", "oldest", "title_asc", "longest"]);

    return {
      viewMode: rec.viewMode === "list" ? "list" : "grid",
      statusFilter:
        typeof rec.statusFilter === "string" && validStatus.has(rec.statusFilter)
          ? (rec.statusFilter as ProjectsFilterBucket)
          : "all",
      mediaFilter:
        typeof rec.mediaFilter === "string" && validMedia.has(rec.mediaFilter)
          ? (rec.mediaFilter as ProjectsMediaFilter)
          : "all",
      sortOrder:
        typeof rec.sortOrder === "string" && validSort.has(rec.sortOrder)
          ? (rec.sortOrder as ProjectsSortOrder)
          : "recent",
      searchQuery:
        typeof rec.searchQuery === "string" ? rec.searchQuery.slice(0, 120) : "",
      scrollY:
        typeof rec.scrollY === "number" && Number.isFinite(rec.scrollY)
          ? Math.max(0, rec.scrollY)
          : 0,
      originProjectId: isSafeId(rec.originProjectId)
        ? rec.originProjectId
        : null,
    };
  } catch {
    return null;
  }
}
