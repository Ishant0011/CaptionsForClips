"use client";

import { CAPTION_FONTS, type CaptionFontId } from "@/lib/caption-editor";

type FontLoadStatus = "idle" | "loading" | "loaded" | "error";

const loadPromises = new Map<string, Promise<boolean>>();
const statusMap = new Map<string, FontLoadStatus>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function subscribeFontLoads(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFontLoadStatus(fontId: CaptionFontId): FontLoadStatus {
  return statusMap.get(fontId) ?? "idle";
}

/**
 * Lazily loads a self-hosted caption font via the browser FontFace API.
 * Deduplicates requests and never triggers bulk downloads.
 */
export function loadCaptionFont(fontId: CaptionFontId): Promise<boolean> {
  if (typeof window === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve(true);
  }
  const desc = CAPTION_FONTS[fontId];
  if (!desc) return Promise.resolve(false);

  const existing = loadPromises.get(desc.id);
  if (existing) return existing;

  statusMap.set(desc.id, "loading");
  notify();

  const p = (async () => {
    try {
      const face = new FontFace(
        desc.assFamily,
        `url("/fonts/${desc.file}") format("truetype")`,
        {
          weight: "400 800",
          style: "normal",
          display: "swap",
        }
      );
      const loaded = await face.load();
      document.fonts.add(loaded);
      statusMap.set(desc.id, "loaded");
      notify();
      return true;
    } catch {
      statusMap.set(desc.id, "error");
      notify();
      return false;
    }
  })();

  loadPromises.set(desc.id, p);
  return p;
}

export function preloadCaptionFonts(fontIds: readonly CaptionFontId[]): void {
  for (const id of fontIds) {
    void loadCaptionFont(id);
  }
}
