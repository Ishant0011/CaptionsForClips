import {
  BUILTIN_STYLE_TEMPLATES,
  normalizeCaptionStyle,
  type CaptionStyleConfig,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS } from "@/lib/captions";

export const STUDIO_HANDOFF_KEY = "clipcaptions:studio-handoff:v1";

export const HOME_STYLE_PRESET_IDS = [
  "word-highlight",
  "punch-display",
  "editorial-serif",
] as const;

export type HomeStylePresetId = (typeof HOME_STYLE_PRESET_IDS)[number];

export interface StudioHandoffCueEdit {
  cueId: string;
  wordId: string;
  text: string;
}

export interface StudioHandoffPayload {
  presetId?: string;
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

    if (typeof rec.presetId === "string") {
      const tpl = BUILTIN_STYLE_TEMPLATES.find((t) => t.id === rec.presetId);
      if (tpl) {
        result.presetId = tpl.id;
        result.presetName = tpl.name;
        result.style = normalizeCaptionStyle(tpl.style);
      }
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
