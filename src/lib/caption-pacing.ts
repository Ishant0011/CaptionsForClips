import type { EditorCue } from "@/lib/caption-editor";
import type { NormalizedCaptionWord } from "@/lib/uploads";

export type CaptionPacingMode = "one-word" | "three-word" | "classic";

export interface PacingModeSpec {
  id: CaptionPacingMode;
  label: string;
  description: string;
}

export const CAPTION_PACING_MODES: PacingModeSpec[] = [
  {
    id: "one-word",
    label: "1-word rapid fire",
    description: "One timed word per beat for fast hooks and reels.",
  },
  {
    id: "three-word",
    label: "3-word punchy",
    description: "Short 2–3 word phrases that keep natural pauses.",
  },
  {
    id: "classic",
    label: "Classic two-line",
    description: "Balanced two-line subtitles that respect speech gaps.",
  },
];

export interface PacingPreviewResult {
  mode: CaptionPacingMode;
  beforeCount: number;
  afterCount: number;
  skippedCount: number;
  skippedReason: string | null;
  regroupedCues: EditorCue[];
  changed: boolean;
}

const SPEECH_GAP_MS = 450;
const CLASSIC_GAP_MS = 600;
const CLASSIC_MAX_LINE_CHARS = 34;

function makeRegroupedId(baseId: string, index: number): string {
  return `${baseId}-p${index + 1}`;
}

function hasTrustworthyWordTiming(cue: EditorCue): boolean {
  if (cue.timing_mode !== "word" || !Array.isArray(cue.words) || cue.words.length === 0) {
    return false;
  }
  for (const w of cue.words) {
    if (
      !w ||
      typeof w.text !== "string" ||
      !w.text.trim() ||
      !Number.isFinite(w.start_ms) ||
      !Number.isFinite(w.end_ms) ||
      w.end_ms <= w.start_ms
    ) {
      return false;
    }
  }
  // Ensure the cue's text still matches the word tokens so edited cues with drifted text aren't corrupted
  const joinedWords = cue.words
    .map((w) => w.text.trim())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const normalizedText = cue.text.replace(/\s+/g, " ").trim();
  return joinedWords.toLowerCase() === normalizedText.toLowerCase();
}

function buildCueFromWords(
  words: NormalizedCaptionWord[],
  baseCue: EditorCue,
  chunkIndex: number,
  twoLineWrap: boolean
): EditorCue {
  const start_ms = words[0].start_ms;
  const end_ms = Math.max(start_ms + 80, words[words.length - 1].end_ms);

  let text = words.map((w) => w.text.trim()).join(" ");
  if (twoLineWrap && text.length > CLASSIC_MAX_LINE_CHARS && words.length >= 4) {
    const mid = Math.ceil(words.length / 2);
    const line1 = words
      .slice(0, mid)
      .map((w) => w.text.trim())
      .join(" ");
    const line2 = words
      .slice(mid)
      .map((w) => w.text.trim())
      .join(" ");
    text = `${line1}\n${line2}`;
  }

  return {
    ...baseCue,
    id: makeRegroupedId(baseCue.id, chunkIndex),
    start_ms,
    end_ms,
    text,
    words,
    timing_mode: "word",
  };
}

function regroupSingleCue(cue: EditorCue, mode: CaptionPacingMode): EditorCue[] {
  const words = cue.words;
  if (mode === "one-word") {
    return words.map((w, idx) => buildCueFromWords([w], cue, idx, false));
  }

  const maxWords = mode === "three-word" ? 3 : 10;
  const gapLimit = mode === "three-word" ? SPEECH_GAP_MS : CLASSIC_GAP_MS;
  const chunks: NormalizedCaptionWord[][] = [];
  let current: NormalizedCaptionWord[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = current[current.length - 1];
    const gap = prev ? w.start_ms - prev.end_ms : 0;
    const prevEndsSentence = prev ? /[.!?]$/.test(prev.text.trim()) : false;

    if (
      current.length > 0 &&
      (current.length >= maxWords || gap > gapLimit || (mode === "three-word" && prevEndsSentence))
    ) {
      chunks.push(current);
      current = [w];
    } else {
      current.push(w);
    }
  }
  if (current.length > 0) chunks.push(current);

  return chunks.map((chunk, idx) =>
    buildCueFromWords(chunk, cue, idx, mode === "classic")
  );
}

/**
 * Computes a deterministic, undoable preview of regrouped cues using actual
 * word timestamps while keeping deliberate speech gaps and preserving wording.
 * Cues without trustworthy word-to-timing mapping are left unchanged.
 */
export function previewPacingRegroup(
  cues: EditorCue[],
  mode: CaptionPacingMode
): PacingPreviewResult {
  const result: EditorCue[] = [];
  let skippedCount = 0;

  for (const cue of cues) {
    if (!hasTrustworthyWordTiming(cue)) {
      skippedCount++;
      result.push(cue);
      continue;
    }
    const regrouped = regroupSingleCue(cue, mode);
    result.push(...regrouped);
  }

  const changed =
    result.length !== cues.length ||
    result.some(
      (c, i) =>
        !cues[i] ||
        c.text !== cues[i].text ||
        c.start_ms !== cues[i].start_ms ||
        c.end_ms !== cues[i].end_ms
    );

  return {
    mode,
    beforeCount: cues.length,
    afterCount: result.length,
    skippedCount,
    skippedReason:
      skippedCount > 0
        ? `${skippedCount} ${skippedCount === 1 ? "cue was" : "cues were"} left unchanged because manual edits no longer match word-level timestamps.`
        : null,
    regroupedCues: result,
    changed,
  };
}
