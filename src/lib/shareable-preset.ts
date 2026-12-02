import {
  CAPTION_FONTS,
  DEFAULT_CAPTION_STYLE,
  normalizeCaptionStyle,
  type CaptionStyleConfig,
} from "@/lib/caption-editor";

export const SHAREABLE_PRESET_VERSION = 1 as const;

const HEX_RE = /^#[0-9a-f]{6}$/i;

/**
 * Encodes ONLY a versioned, bounded set of visual caption style properties.
 * Never includes caption text, project IDs, account IDs, or media URLs.
 */
export function encodeShareablePresetParam(style: CaptionStyleConfig): string {
  const norm = normalizeCaptionStyle(style);
  const payload = {
    v: SHAREABLE_PRESET_VERSION,
    p: norm.preset,
    fs: norm.fontSize,
    vp: norm.verticalPosition,
    ff: norm.fontFamily,
    tc: norm.textColor,
    ac: norm.activeWordColor,
    cs: norm.casing,
    be: norm.backgroundEnabled,
    bc: norm.backgroundColor,
    bo: norm.backgroundOpacity,
    kp: norm.kineticPreset ?? "none",
  };
  const json = JSON.stringify(payload);
  // Base64url encoding safe for query strings
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type DecodePresetResult =
  | { ok: true; style: CaptionStyleConfig }
  | { ok: false; reason: string; fallback: CaptionStyleConfig };

/**
 * Strictly validates a versioned shareable preset token before applying.
 * Falls back to DEFAULT_CAPTION_STYLE with a clear reason on malformed or unsupported tokens.
 */
export function decodeShareablePresetParam(raw: string): DecodePresetResult {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 600) {
    return {
      ok: false,
      reason: "Shared preset link is empty or exceeds maximum length.",
      fallback: DEFAULT_CAPTION_STYLE,
    };
  }

  try {
    const b64 = trimmed.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<
      string,
      unknown
    >;

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid payload");
    }
    if (parsed.v !== SHAREABLE_PRESET_VERSION) {
      return {
        ok: false,
        reason: `Unsupported preset link version (${String(parsed.v ?? "unknown")}). Loaded default style instead.`,
        fallback: DEFAULT_CAPTION_STYLE,
      };
    }

    const patch: Partial<CaptionStyleConfig> = {};
    if (
      parsed.p === "clean" ||
      parsed.p === "boxed" ||
      parsed.p === "word-highlight"
    ) {
      patch.preset = parsed.p;
    }
    if (parsed.fs === "sm" || parsed.fs === "md" || parsed.fs === "lg") {
      patch.fontSize = parsed.fs;
    }
    if (
      typeof parsed.vp === "number" &&
      Number.isFinite(parsed.vp) &&
      parsed.vp >= 8 &&
      parsed.vp <= 85
    ) {
      patch.verticalPosition = Math.round(parsed.vp);
    }
    if (typeof parsed.ff === "string" && parsed.ff in CAPTION_FONTS) {
      patch.fontFamily = parsed.ff;
    }
    if (typeof parsed.tc === "string" && HEX_RE.test(parsed.tc)) {
      patch.textColor = parsed.tc;
    }
    if (typeof parsed.ac === "string" && HEX_RE.test(parsed.ac)) {
      patch.activeWordColor = parsed.ac;
    }
    if (
      parsed.cs === "original" ||
      parsed.cs === "uppercase" ||
      parsed.cs === "lowercase"
    ) {
      patch.casing = parsed.cs;
    }
    if (typeof parsed.be === "boolean") {
      patch.backgroundEnabled = parsed.be;
    }
    if (typeof parsed.bc === "string" && HEX_RE.test(parsed.bc)) {
      patch.backgroundColor = parsed.bc;
    }
    if (
      typeof parsed.bo === "number" &&
      Number.isFinite(parsed.bo) &&
      parsed.bo >= 0 &&
      parsed.bo <= 100
    ) {
      patch.backgroundOpacity = Math.round(parsed.bo);
    }
    if (
      parsed.kp === "none" ||
      parsed.kp === "karaoke-fill" ||
      parsed.kp === "slide-up" ||
      parsed.kp === "typewriter" ||
      parsed.kp === "blur-pop"
    ) {
      patch.kineticPreset = parsed.kp;
    }

    if (Object.keys(patch).length === 0) {
      return {
        ok: false,
        reason: "Shared preset link contained no valid visual settings.",
        fallback: DEFAULT_CAPTION_STYLE,
      };
    }

    return {
      ok: true,
      style: normalizeCaptionStyle({ ...DEFAULT_CAPTION_STYLE, ...patch }),
    };
  } catch {
    return {
      ok: false,
      reason: "Shared preset link could not be read. Loaded default style instead.",
      fallback: DEFAULT_CAPTION_STYLE,
    };
  }
}
