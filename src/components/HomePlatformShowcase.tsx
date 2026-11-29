"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { EditorCaptionOverlay } from "@/components/EditorCaptionOverlay";
import {
  findActiveEditorCue,
  findActiveEditorWord,
  normalizeCaptionStyle,
  type EditorCue,
} from "@/lib/caption-editor";
import { SAMPLE_CAPTIONS, SAMPLE_CLIP } from "@/lib/captions";
import {
  HOME_PAUSE_MEDIA_EVENT,
  HOME_POSITION_PRESETS,
  dispatchHomePauseOthers,
  getHomeStyleTemplate,
  writeStudioHandoff,
} from "@/lib/home-studio-handoff";

type PlatformGuideId = "tiktok" | "reels" | "shorts" | "off";

const PLATFORM_GUIDES: Array<{
  id: PlatformGuideId;
  label: string;
  summary: string;
  bottomZonePct: number;
  rightRailPct: number;
}> = [
  {
    id: "tiktok",
    label: "TikTok",
    summary:
      "Right-edge action stack and lower caption/audio bar occupy the bottom ~24% of the frame.",
    bottomZonePct: 24,
    rightRailPct: 16,
  },
  {
    id: "reels",
    label: "Instagram Reels",
    summary:
      "Compact bottom profile & audio strip with right-side engagement buttons.",
    bottomZonePct: 21,
    rightRailPct: 14,
  },
  {
    id: "shorts",
    label: "YouTube Shorts",
    summary:
      "Wider bottom title/subscribe bar with right-side vertical controls.",
    bottomZonePct: 26,
    rightRailPct: 15,
  },
  {
    id: "off",
    label: "Guide off",
    summary: "View the clean vertical frame with no platform overlay.",
    bottomZonePct: 0,
    rightRailPct: 0,
  },
];

const PLATFORM_CUES: EditorCue[] = SAMPLE_CAPTIONS.map((cue) => ({
  id: cue.id,
  start_ms: Math.round(cue.start * 1000),
  end_ms: Math.round(cue.end * 1000),
  text: cue.text,
  timing_mode: "word",
  words: cue.words.map((w) => ({
    id: w.id,
    text: w.text,
    start_ms: Math.round(w.start * 1000),
    end_ms: Math.round(w.end * 1000),
    confidence: 0.99,
  })),
}));

export function HomePlatformShowcase() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [guideId, setGuideId] = useState<PlatformGuideId>("tiktok");
  const [verticalPosition, setVerticalPosition] = useState<number>(26);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(1.2);

  const activeGuide =
    PLATFORM_GUIDES.find((g) => g.id === guideId) ?? PLATFORM_GUIDES[0];

  const captionStyle = useMemo(
    () =>
      normalizeCaptionStyle({
        ...getHomeStyleTemplate("word-highlight").style,
        activeWordColor: "#BBA0FF",
        highlightBgColor: "#BBA0FF",
        highlightBgOpacity: 100,
        verticalPosition,
      }),
    [verticalPosition]
  );

  const currentTimeMs = Math.round(currentTime * 1000);
  const activeCue = useMemo(
    () => findActiveEditorCue(PLATFORM_CUES, currentTimeMs) ?? PLATFORM_CUES[0],
    [currentTimeMs]
  );
  const activeWord = useMemo(
    () => findActiveEditorWord(activeCue, currentTimeMs),
    [activeCue, currentTimeMs]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) setCurrentTime(v.currentTime);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "platforms") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  const togglePlay = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused && !v.ended) {
      v.pause();
      return;
    }
    dispatchHomePauseOthers("platforms");
    if (v.ended || v.currentTime >= SAMPLE_CLIP.duration - 0.1) {
      v.currentTime = 0.64;
    }
    try {
      await v.play();
    } catch {
      v.muted = true;
      setIsMuted(true);
      await v.play().catch(() => {});
    }
  }, []);

  const toggleSound = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const openPlacementInEditor = useCallback(() => {
    writeStudioHandoff({
      presetId: "word-highlight",
      highlightColor: "#BBA0FF",
      verticalPosition,
    });
    router.push("/studio");
  }, [router, verticalPosition]);

  const overlapsBottomZone =
    activeGuide.bottomZonePct > 0 &&
    verticalPosition < activeGuide.bottomZonePct;

  return (
    <div
      data-testid="home-platform-showcase"
      data-platform-guide={guideId}
      data-vertical-position={String(verticalPosition)}
      className="mt-8 grid grid-cols-1 items-center gap-8 rounded-[2rem] border border-[#342842] bg-[#171020] p-5 sm:p-8 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-12"
    >
      {/* Left: Persistent Vertical Portrait Video with Illustrative Platform Guide Overlay */}
      <div className="mx-auto w-full max-w-[310px] lg:mx-0 lg:max-w-none">
        <div
          style={{ containerType: "inline-size" }}
          className="relative aspect-[9/15] w-full overflow-hidden rounded-[1.6rem] border border-[#605071]/60 bg-[#0B0810] shadow-2xl"
        >
          <video
            ref={videoRef}
            data-testid="platform-video"
            src="/home/showcase/placement-feature.mp4"
            poster="/home/showcase/placement-feature.webp"
            muted={isMuted}
            playsInline
            loop
            preload="none"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              if (!e.currentTarget.paused) {
                setCurrentTime(e.currentTarget.currentTime);
              }
            }}
            onClick={() => void togglePlay()}
            className="h-full w-full cursor-pointer object-cover object-[50%_18%]"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0B0810]/85 to-transparent" />

          {/* Live Caption Overlay (moves cleanly with verticalPosition) */}
          <div
            data-testid="platform-caption-overlay"
            className="pointer-events-none absolute inset-0 z-20 transition-all duration-200 motion-reduce:transition-none"
          >
            <EditorCaptionOverlay
              activeCue={activeCue}
              activeWord={activeWord}
              style={captionStyle}
              currentTimeMs={currentTimeMs}
            />
          </div>

          {/* Clearly Illustrative Platform Overlap Guide (preview-only) */}
          {guideId !== "off" && (
            <div
              data-testid="platform-guide-overlay"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 motion-reduce:transition-none"
            >
              {/* Right-edge illustrative control stack */}
              <div
                style={{ width: `${activeGuide.rightRailPct}%` }}
                className="absolute bottom-[28%] right-2 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-[#F7F3FC]/35 bg-[#0B0810]/45 py-2.5 transition-[width] duration-200 motion-reduce:transition-none"
              >
                <span className="h-6 w-6 rounded-full border border-[#F7F3FC]/40 bg-[#F7F3FC]/15" />
                <span className="h-6 w-6 rounded-full border border-[#F7F3FC]/40 bg-[#F7F3FC]/15" />
                <span className="h-6 w-6 rounded-full border border-[#F7F3FC]/40 bg-[#F7F3FC]/15" />
              </div>

              {/* Bottom illustrative UI zone */}
              <div
                style={{ height: `${activeGuide.bottomZonePct}%` }}
                className={`absolute inset-x-0 bottom-0 flex flex-col justify-end border-t-2 border-dashed p-3 transition-colors duration-200 ${
                  overlapsBottomZone
                    ? "border-[#FBBF24]/85 bg-[#FBBF24]/12"
                    : "border-[#BBA0FF]/65 bg-[#0B0810]/50"
                }`}
              >
                <div className="space-y-1.5 pr-12">
                  <div className="h-2.5 w-24 rounded-full bg-[#F7F3FC]/35" />
                  <div className="h-2 w-40 rounded-full bg-[#F7F3FC]/22" />
                  <span className="inline-block rounded bg-[#0B0810]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#C5BBD0]">
                    {activeGuide.label} UI zone (illustrative)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Compact Play / Sound controls */}
          <div className="absolute left-3 top-3 z-30 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="platform-play-btn"
              aria-label={isPlaying ? "Pause platform preview" : "Play platform preview"}
              onClick={() => void togglePlay()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B0810]/85 px-3 text-xs font-semibold text-[#F7F3FC] backdrop-blur-md ring-1 ring-[#342842] transition hover:bg-[#21182D]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Preview</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="platform-sound-btn"
              aria-label={isMuted ? "Turn sound on" : "Mute sound"}
              onClick={toggleSound}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0B0810]/85 text-[#F7F3FC] backdrop-blur-md ring-1 ring-[#342842] transition hover:bg-[#21182D]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-[#B6AAC6]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#BBA0FF]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Platform Guide Selector + Real Caption Placement Controls */}
      <div className="space-y-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#B6AAC6]">
              Preview overlay guide
            </span>
            <span className="text-xs text-[#B6AAC6]">
              Illustrative guides. Platform layouts can vary.
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Platform overlay guide"
            className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
          >
            {PLATFORM_GUIDES.map((g) => {
              const selected = guideId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`platform-btn-${g.id}`}
                  onClick={() => setGuideId(g.id)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                    selected
                      ? "border-[#BBA0FF] bg-[#BBA0FF]/14 text-[#BBA0FF]"
                      : "border-[#342842] bg-[#120D1B] text-[#C5BBD0] hover:border-[#605071] hover:text-[#F7F3FC]"
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-sm text-[#C5BBD0]">{activeGuide.summary}</p>
        </div>

        {/* Real supported caption vertical placement */}
        <div className="rounded-2xl border border-[#342842] bg-[#120D1B] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#F7F3FC]">
              Move caption position
            </span>
            {guideId !== "off" && (
              <span
                data-testid="platform-overlap-status"
                className={`text-xs font-semibold ${
                  overlapsBottomZone ? "text-[#FBBF24]" : "text-[#4ADE80]"
                }`}
              >
                {overlapsBottomZone
                  ? "Near bottom UI zone"
                  : "Clear of bottom UI zone"}
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {HOME_POSITION_PRESETS.map((pos) => {
              const active = verticalPosition === pos.verticalPosition;
              return (
                <button
                  key={pos.id}
                  type="button"
                  data-testid={`platform-pos-${pos.id}`}
                  aria-pressed={active}
                  onClick={() => setVerticalPosition(pos.verticalPosition)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "border-[#BBA0FF] bg-[#BBA0FF] text-[#111113]"
                      : "border-[#342842] bg-[#21182D] text-[#F7F3FC] hover:border-[#605071]"
                  }`}
                >
                  {pos.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="platform-open-editor"
            onClick={openPlacementInEditor}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F7F3FC] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
          >
            <span>Use this placement in the editor</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="text-xs text-[#B6AAC6]">
            Export a compatible MP4, then post directly in your chosen app.
          </span>
        </div>
      </div>
    </div>
  );
}
