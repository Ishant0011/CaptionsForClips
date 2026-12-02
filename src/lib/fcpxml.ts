import type { EditorCue } from "@/lib/caption-editor";

/**
 * Deterministic Final Cut Pro XML (FCPXML v1.11) caption-only project serializer.
 *
 * Reference: Apple Final Cut Pro XML (FCPXML) v1.11 DTD
 * https://developer.apple.com/documentation/professional_video_applications/fcpxml_reference
 *
 * Output contains ONLY caption text, timing, and minimal project/sequence metadata:
 * zero media URLs, zero storage paths, zero signed URLs, zero credentials.
 */

export const FCPXML_SCHEMA_VERSION = "1.11" as const;

export type SupportedFrameRateKey =
  | "23.976"
  | "24"
  | "25"
  | "29.97"
  | "30"
  | "59.94"
  | "60";

export interface FrameRateSpec {
  key: SupportedFrameRateKey;
  label: string;
  frameDurationNum: number;
  frameDurationDen: number;
  tcFormat: "NDF" | "DF";
}

export const SUPPORTED_FRAME_RATES: Record<SupportedFrameRateKey, FrameRateSpec> = {
  "23.976": {
    key: "23.976",
    label: "23.976 fps",
    frameDurationNum: 1001,
    frameDurationDen: 24000,
    tcFormat: "NDF",
  },
  "24": {
    key: "24",
    label: "24 fps",
    frameDurationNum: 100,
    frameDurationDen: 2400,
    tcFormat: "NDF",
  },
  "25": {
    key: "25",
    label: "25 fps",
    frameDurationNum: 100,
    frameDurationDen: 2500,
    tcFormat: "NDF",
  },
  "29.97": {
    key: "29.97",
    label: "29.97 fps (Default)",
    frameDurationNum: 1001,
    frameDurationDen: 30000,
    tcFormat: "NDF",
  },
  "30": {
    key: "30",
    label: "30 fps",
    frameDurationNum: 100,
    frameDurationDen: 3000,
    tcFormat: "NDF",
  },
  "59.94": {
    key: "59.94",
    label: "59.94 fps",
    frameDurationNum: 1001,
    frameDurationDen: 60000,
    tcFormat: "NDF",
  },
  "60": {
    key: "60",
    label: "60 fps",
    frameDurationNum: 100,
    frameDurationDen: 6000,
    tcFormat: "NDF",
  },
};

export const DEFAULT_FCPXML_FRAME_RATE: SupportedFrameRateKey = "29.97";

export function resolveFrameRate(input?: string | null): FrameRateSpec {
  const key = (input ?? "").trim() as SupportedFrameRateKey;
  return SUPPORTED_FRAME_RATES[key] ?? SUPPORTED_FRAME_RATES[DEFAULT_FCPXML_FRAME_RATE];
}

/** Escape XML 1.0 attribute & text content safely while preserving newlines and Unicode. */
export function escapeXml(raw: string): string {
  // Strip illegal XML 1.0 control characters except TAB (0x09), LF (0x0A), CR (0x0D)
  const cleaned = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
  return cleaned
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeCueLines(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .filter((line, idx, arr) => {
      if (line.trim().length > 0) return true;
      // Preserve intentional interior blank line only if surrounded by text
      return idx > 0 && idx < arr.length - 1;
    })
    .join("\n")
    .trim();
}

export function framesToRational(frames: number, spec: FrameRateSpec): string {
  if (frames <= 0) return "0s";
  return `${frames * spec.frameDurationNum}/${spec.frameDurationDen}s`;
}

export function msToFrames(ms: number, spec: FrameRateSpec): number {
  const clamped = Number.isFinite(ms) && ms > 0 ? ms : 0;
  return Math.round((clamped / 1000) * (spec.frameDurationDen / spec.frameDurationNum));
}

export function buildFcpxmlFilename(
  projectTitle: string,
  revisionNumber: number
): string {
  const slug =
    projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "clipcaptions-export";
  return `${slug}-rev${revisionNumber}.fcpxml`;
}

function normalizeIttLanguage(language?: string | null): string {
  const clean = (language ?? "en").trim().toLowerCase();
  if (/^[a-z]{2}(-[a-z]{2})?$/.test(clean)) {
    return clean;
  }
  return "en";
}

export interface GenerateFcpxmlOptions {
  projectTitle: string;
  revisionNumber: number;
  cues: EditorCue[];
  clipDurationMs?: number | null;
  frameRate?: SupportedFrameRateKey | string | null;
  width?: number | null;
  height?: number | null;
  language?: string | null;
}

export type GenerateFcpxmlResult =
  | {
      ok: true;
      xml: string;
      filename: string;
      schemaVersion: typeof FCPXML_SCHEMA_VERSION;
      frameRate: FrameRateSpec;
      captionCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export function generateFcpxmlFromCues(
  options: GenerateFcpxmlOptions
): GenerateFcpxmlResult {
  const spec = resolveFrameRate(options.frameRate);
  const rawCues = Array.isArray(options.cues) ? options.cues : [];

  if (rawCues.length === 0) {
    return {
      ok: false,
      error:
        "This revision has no captions to export. Add at least one caption or use SRT export.",
    };
  }

  // Stable chronological order by start_ms, end_ms, then original index
  const indexed = rawCues.map((cue, originalIndex) => ({ cue, originalIndex }));
  indexed.sort(
    (a, b) =>
      a.cue.start_ms - b.cue.start_ms ||
      a.cue.end_ms - b.cue.end_ms ||
      a.originalIndex - b.originalIndex
  );

  interface AlignedCue {
    index: number;
    startFrame: number;
    endFrame: number;
    text: string;
    name: string;
  }

  const aligned: AlignedCue[] = [];
  for (let i = 0; i < indexed.length; i++) {
    const { cue } = indexed[i];
    const num = i + 1;
    const text = normalizeCueLines(cue.text ?? "");
    if (!text) {
      return {
        ok: false,
        error: `Caption #${num} is empty. Remove or fill empty captions before exporting FCPXML, or use SRT export.`,
      };
    }
    if (
      !Number.isFinite(cue.start_ms) ||
      !Number.isFinite(cue.end_ms) ||
      cue.start_ms < 0 ||
      cue.end_ms <= cue.start_ms
    ) {
      return {
        ok: false,
        error: `Caption #${num} has invalid timing (${cue.start_ms}ms–${cue.end_ms}ms). Fix its timing in the editor or use SRT export.`,
      };
    }

    const startFrame = msToFrames(cue.start_ms, spec);
    let endFrame = msToFrames(cue.end_ms, spec);
    if (endFrame <= startFrame) {
      // Sub-frame cue: snap to 1 frame if it won't collide with next cue
      endFrame = startFrame + 1;
    }

    const prev = aligned[aligned.length - 1];
    if (prev && startFrame < prev.endFrame) {
      return {
        ok: false,
        error: `Caption #${num} overlaps Caption #${prev.index} after frame alignment at ${spec.label}. Adjust cue boundaries in the editor or use SRT export.`,
      };
    }

    const shortName = text.split("\n")[0].slice(0, 40) || `Caption ${num}`;
    aligned.push({
      index: num,
      startFrame,
      endFrame,
      text,
      name: shortName,
    });
  }

  const lastEndFrame = aligned[aligned.length - 1].endFrame;
  const clipEndFrame =
    options.clipDurationMs && options.clipDurationMs > 0
      ? msToFrames(options.clipDurationMs, spec)
      : 0;
  const totalFrames = Math.max(lastEndFrame, clipEndFrame, 1);

  const width =
    options.width && Number.isFinite(options.width) && options.width >= 320
      ? Math.round(options.width)
      : 1080;
  const height =
    options.height && Number.isFinite(options.height) && options.height >= 320
      ? Math.round(options.height)
      : 1920;

  const safeTitle =
    options.projectTitle.trim().slice(0, 80) || "ClipCaptions Captions";
  const eventName = `${safeTitle} Captions`;
  const projectName = `${safeTitle} (Rev ${options.revisionNumber})`;
  const lang = normalizeIttLanguage(options.language);
  const frameDurationStr = `${spec.frameDurationNum}/${spec.frameDurationDen}s`;
  const totalDurationStr = framesToRational(totalFrames, spec);

  const captionElements = aligned
    .map((item) => {
      const offsetStr = framesToRational(item.startFrame, spec);
      const durStr = framesToRational(item.endFrame - item.startFrame, spec);
      const escapedName = escapeXml(item.name);
      const escapedText = escapeXml(item.text);
      return [
        `            <caption lane="1" offset="${offsetStr}" name="${escapedName}" start="${offsetStr}" duration="${durStr}" role="iTT?captionFormat=ITT.${lang}">`,
        `              <text placement="bottom">`,
        `                <text-style ref="ts1">${escapedText}</text-style>`,
        `              </text>`,
        `              <text-style-def id="ts1">`,
        `                <text-style font="Helvetica" fontSize="36" fontFace="Regular" fontColor="1 1 1 1" backgroundColor="0 0 0 0.75" alignment="center"/>`,
        `              </text-style-def>`,
        `            </caption>`,
      ].join("\n");
    })
    .join("\n");

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!DOCTYPE fcpxml>`,
    `<fcpxml version="${FCPXML_SCHEMA_VERSION}">`,
    `  <resources>`,
    `    <format id="r1" name="FFVideoFormatRateUndefined" frameDuration="${frameDurationStr}" width="${width}" height="${height}" colorSpace="1-1-1 (Rec. 709)"/>`,
    `  </resources>`,
    `  <library>`,
    `    <event name="${escapeXml(eventName)}">`,
    `      <project name="${escapeXml(projectName)}">`,
    `        <sequence format="r1" duration="${totalDurationStr}" tcStart="0s" tcFormat="${spec.tcFormat}" audioLayout="stereo" audioRate="48k">`,
    `          <spine>`,
    `            <gap name="Gap" offset="0s" start="0s" duration="${totalDurationStr}">`,
    captionElements,
    `            </gap>`,
    `          </spine>`,
    `        </sequence>`,
    `      </project>`,
    `    </event>`,
    `  </library>`,
    `</fcpxml>`,
    ``,
  ].join("\n");

  return {
    ok: true,
    xml,
    filename: buildFcpxmlFilename(safeTitle, options.revisionNumber),
    schemaVersion: FCPXML_SCHEMA_VERSION,
    frameRate: spec,
    captionCount: aligned.length,
  };
}
