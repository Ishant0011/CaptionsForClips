"use client";

import type React from "react";
import { useCallback, useRef } from "react";
import { GripVertical } from "lucide-react";

export type PreviewGuidePlatform = "off" | "reels" | "shorts" | "tiktok";

export const PREVIEW_GUIDE_OPTIONS: Array<{
  id: PreviewGuidePlatform;
  label: string;
}> = [
  { id: "off", label: "Off" },
  { id: "reels", label: "Reels" },
  { id: "shorts", label: "Shorts" },
  { id: "tiktok", label: "TikTok" },
];

export const PLACEMENT_SNAP_TARGETS = [
  { label: "Bottom", value: 14 },
  { label: "Middle", value: 45 },
  { label: "Top", value: 74 },
] as const;

export function snapCaptionVerticalPosition(rawPct: number): {
  value: number;
  snappedLabel: "Top" | "Middle" | "Bottom" | null;
} {
  const clamped = Math.max(8, Math.min(82, Math.round(rawPct)));
  for (const target of PLACEMENT_SNAP_TARGETS) {
    if (Math.abs(clamped - target.value) <= 6) {
      return { value: target.value, snappedLabel: target.label };
    }
  }
  return { value: clamped, snappedLabel: null };
}

interface StudioPlatformGuideOverlayProps {
  platform: PreviewGuidePlatform;
  isLandscape: boolean;
}

/**
 * Subdued, original approximate UI safe-zone outlines anchored to the actual
 * visible image rectangle (.studio-caption-frame). Never saved to caption style
 * and never included in rendered MP4/MOV/SRT/FCPXML exports.
 */
export function StudioPlatformGuideOverlay({
  platform,
  isLandscape,
}: StudioPlatformGuideOverlayProps) {
  if (platform === "off") return null;

  const spec =
    platform === "reels"
      ? {
          name: "Reels",
          topH: "10%",
          bottomH: "18%",
          railW: "14%",
          railBottom: "20%",
          railH: "36%",
        }
      : platform === "shorts"
        ? {
            name: "Shorts",
            topH: "9%",
            bottomH: "16%",
            railW: "15%",
            railBottom: "17%",
            railH: "40%",
          }
        : {
            name: "TikTok",
            topH: "11%",
            bottomH: "22%",
            railW: "15%",
            railBottom: "23%",
            railH: "40%",
          };

  return (
    <div
      aria-hidden="true"
      data-testid="editor-preview-guide"
      data-guide-platform={platform}
      className="pointer-events-none absolute inset-0 z-10 select-none"
    >
      {/* Top chrome band */}
      <div
        className="absolute inset-x-0 top-0 border-b border-dashed border-[#9BB6D3]/45 bg-[#100E13]/25"
        style={{ height: spec.topH }}
      />

      {/* Right-hand action controls outline (portrait / short-form UI) */}
      {!isLandscape && (
        <div
          className="absolute right-[2.5%] flex flex-col items-center justify-end gap-2 rounded-lg border border-dashed border-[#9BB6D3]/45 bg-[#100E13]/20 p-1.5"
          style={{
            width: spec.railW,
            bottom: spec.railBottom,
            height: spec.railH,
          }}
        >
          <span className="h-3.5 w-3.5 rounded-full border border-[#9BB6D3]/40" />
          <span className="h-3.5 w-3.5 rounded-full border border-[#9BB6D3]/40" />
          <span className="h-3.5 w-3.5 rounded-full border border-[#9BB6D3]/40" />
        </div>
      )}

      {/* Lower metadata / caption bar zone */}
      <div
        className="absolute inset-x-0 bottom-0 border-t border-dashed border-[#9BB6D3]/45 bg-[#100E13]/30"
        style={{ height: spec.bottomH }}
      />

      {/* Quiet approximate label */}
      <span
        data-testid="editor-preview-guide-label"
        className="absolute left-2 top-2 rounded bg-[#100E13]/80 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-[#C4D5E8] backdrop-blur-sm"
      >
        {spec.name} · Approximate
      </span>
    </div>
  );
}

interface StudioSnapGuidesProps {
  activeLabel: "Top" | "Middle" | "Bottom" | null;
}

/**
 * Quiet horizontal snap lines shown ONLY while dragging a caption inside the frame.
 */
export function StudioSnapGuides({ activeLabel }: StudioSnapGuidesProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="caption-drag-snap-guides"
      className="pointer-events-none absolute inset-0 z-20 select-none"
    >
      {PLACEMENT_SNAP_TARGETS.map((target) => {
        const isSnapped = activeLabel === target.label;
        return (
          <div
            key={target.label}
            className="absolute inset-x-0 flex items-center"
            style={{ bottom: `${target.value}%` }}
          >
            <div
              className={`h-px w-full transition-opacity ${
                isSnapped
                  ? "bg-[#9BB6D3] opacity-95"
                  : "border-t border-dashed border-white/25 opacity-60"
              }`}
            />
            <span
              className={`absolute right-2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                isSnapped
                  ? "bg-[#5C7C99] text-[#100E13]"
                  : "bg-[#100E13]/75 text-[#9AA6B8]"
              }`}
            >
              {target.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface StudioCompareDividerProps {
  splitPct: number;
  onChangeSplit: (nextPct: number) => void;
  onExit: () => void;
}

/**
 * Draggable before/after comparison divider layered over Studio's single video.
 * Left of divider = Original (captions clipped out); right = With captions.
 */
export function StudioCompareDivider({
  splitPct,
  onChangeSplit,
  onExit,
}: StudioCompareDividerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      onChangeSplit(Math.max(0, Math.min(100, Math.round(pct))));
    },
    [onChangeSplit]
  );

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromClientX(e.clientX);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 1 : 5;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChangeSplit(Math.max(0, splitPct - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onChangeSplit(Math.min(100, splitPct + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeSplit(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeSplit(100);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onExit();
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="studio-compare-overlay"
      className="pointer-events-none absolute inset-0 z-30 select-none"
    >
      {/* Side labels */}
      {splitPct > 12 && (
        <span
          data-testid="compare-label-original"
          className="absolute left-2 top-2 rounded bg-[#100E13]/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#D6DDE7] backdrop-blur-sm"
        >
          Original
        </span>
      )}
      {splitPct < 88 && (
        <span
          data-testid="compare-label-captioned"
          className="absolute right-2 top-2 rounded bg-[#100E13]/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#C4D8EE] backdrop-blur-sm"
        >
          With captions
        </span>
      )}

      {/* Divider line */}
      <div
        className="absolute inset-y-0 w-px bg-white/80 shadow-[0_0_8px_rgba(0,0,0,0.85)]"
        style={{ left: `${splitPct}%` }}
      />

      {/* Interactive Slider Handle */}
      <button
        type="button"
        role="slider"
        data-testid="compare-divider-handle"
        aria-label="Compare original and captioned video"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(splitPct)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        style={{ left: `${splitPct}%` }}
        className="pointer-events-auto absolute top-1/2 flex h-9 w-6 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border border-white/40 bg-[#151920]/95 text-[#ECEFF4] shadow-lg transition hover:border-white focus:outline-none focus:ring-2 focus:ring-[#7C9BB8]"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
