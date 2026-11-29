import {
  BUILTIN_STYLE_TEMPLATES,
  normalizeCaptionStyle,
  type CaptionStyleConfig,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS } from "@/lib/captions";

export const STUDIO_HANDOFF_KEY = "clipcaptions:studio-handoff:v1";

export const HOME_STYLE_PRESET_IDS = [
  "clean",
  "punch-display",
  "editorial-serif",
] as const;

export type HomeStylePresetId = (typeof HOME_STYLE_PRESET_IDS)[number];

export const HOME_HIGHLIGHT_SWATCHES = [
  { id: "violet", label: "Violet", hex: "#BBA0FF" },
  { id: "lime", label: "Acid Lime", hex: "#DDF76A" },
  { id: "gold", label: "Gold", hex: "#FACC15" },
  { id: "mint", label: "Mint", hex: "#49E6B3" },
] as const;

export type HomeHighlightHex = (typeof HOME_HIGHLIGHT_SWATCHES)[number]["hex"];

export const HOME_POSITION_PRESETS = [
  { id: "bottom", label: "Bottom", verticalPosition: 14 },
  { id: "lower-mid", label: "Lower-mid", verticalPosition: 26 },
  { id: "center", label: "Center", verticalPosition: 44 },
] as const;

export interface StudioHandoffCueEdit {
  cueId: string;
  wordId: string;
  text: string;
}

export interface StudioHandoffPayload {
  presetId?: string;
  highlightColor?: string;
  verticalPosition?: number;
  cueEdit?: StudioHandoffCueEdit;
}

export interface ResolvedStudioHandoff {
  presetId?: string;
  presetName?: string;
  style?: CaptionStyleConfig;
  cueEdit?: StudioHandoffCueEdit;
}

export function getHomeStyleTemplate(presetId: string) {
  return (
    BUILTIN_STYLE_TEMPLATES.find((t) => t.id === presetId) ??
    BUILTIN_STYLE_TEMPLATES[0]
  );
}

function isAllowedHighlightHex(value: unknown): value is HomeHighlightHex {
  return (
    typeof value === "string" &&
    HOME_HIGHLIGHT_SWATCHES.some(
      (s) => s.hex.toLowerCase() === value.toLowerCase()
    )
  );
}

function isAllowedVerticalPosition(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 8 &&
    value <= 85
  );
}

/**
 * Stores a validated, session-local handoff from the homepage demo to /studio.
 * Keeps transcript text and drafts strictly out of URL query parameters.
 */
export function writeStudioHandoff(payload: StudioHandoffPayload): void {
  if (typeof window === "undefined") return;
  try {
    const clean: StudioHandoffPayload = {};
    if (
      payload.presetId &&
      BUILTIN_STYLE_TEMPLATES.some((t) => t.id === payload.presetId)
    ) {
      clean.presetId = payload.presetId;
    }
    if (isAllowedHighlightHex(payload.highlightColor)) {
      clean.highlightColor = payload.highlightColor;
    }
    if (isAllowedVerticalPosition(payload.verticalPosition)) {
      clean.verticalPosition = Math.round(payload.verticalPosition);
    }
    if (payload.cueEdit) {
      const trimmed = payload.cueEdit.text.trim().slice(0, 40);
      const cue = SAMPLE_CAPTIONS.find((c) => c.id === payload.cueEdit?.cueId);
      const wordExists = cue?.words.some(
        (w) => w.id === payload.cueEdit?.wordId
      );
      if (trimmed && cue && wordExists) {
        clean.cueEdit = {
          cueId: cue.id,
          wordId: payload.cueEdit.wordId,
          text: trimmed,
        };
      }
    }
    window.sessionStorage.setItem(STUDIO_HANDOFF_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota / privacy-mode errors; /studio falls back safely
  }
}

/**
 * Reads, validates, and clears any one-shot homepage handoff in Sample Studio.
 */
export function consumeStudioHandoff(): ResolvedStudioHandoff | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STUDIO_HANDOFF_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(STUDIO_HANDOFF_KEY);
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as Record<string, unknown>;

    const result: ResolvedStudioHandoff = {};

    const tpl =
      typeof rec.presetId === "string"
        ? BUILTIN_STYLE_TEMPLATES.find((t) => t.id === rec.presetId)
        : undefined;

    if (tpl || isAllowedHighlightHex(rec.highlightColor) || isAllowedVerticalPosition(rec.verticalPosition)) {
      const baseStyle = tpl ? tpl.style : BUILTIN_STYLE_TEMPLATES[0].style;
      const overrides: Partial<CaptionStyleConfig> = {};
      if (isAllowedHighlightHex(rec.highlightColor)) {
        overrides.activeWordColor = rec.highlightColor;
        overrides.highlightBgColor = rec.highlightColor;
      }
      if (isAllowedVerticalPosition(rec.verticalPosition)) {
        overrides.verticalPosition = Math.round(rec.verticalPosition);
      }
      result.presetId = tpl?.id;
      result.presetName = tpl?.name;
      result.style = normalizeCaptionStyle({ ...baseStyle, ...overrides });
    }

    if (rec.cueEdit && typeof rec.cueEdit === "object") {
      const edit = rec.cueEdit as Record<string, unknown>;
      if (
        typeof edit.cueId === "string" &&
        typeof edit.wordId === "string" &&
        typeof edit.text === "string"
      ) {
        const trimmed = edit.text.trim().slice(0, 40);
        const cue = SAMPLE_CAPTIONS.find((c) => c.id === edit.cueId);
        const wordExists = cue?.words.some((w) => w.id === edit.wordId);
        if (trimmed && cue && wordExists) {
          result.cueEdit = {
            cueId: cue.id,
            wordId: edit.wordId,
            text: trimmed,
          };
        }
      }
    }

    return result.style || result.cueEdit ? result : null;
  } catch {
    return null;
  }
}

/**
 * Coordinates playback across homepage demos so only one video plays at a time.
 */
export const HOME_PAUSE_MEDIA_EVENT = "clipcaptions:pause-home-media";

export function dispatchHomePauseOthers(sourceId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(HOME_PAUSE_MEDIA_EVENT, { detail: { sourceId } })
  );
}
