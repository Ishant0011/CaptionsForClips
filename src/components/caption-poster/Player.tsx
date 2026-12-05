"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { Maximize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { finishedFile, finishedPoster, mediaRoot, styleClass, type Sample, type Cue, type CaptionStyle } from "./media";

function formatShortTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export type PlatformGuide = "reels" | "tiktok" | "shorts";

const guideDescriptions: Record<PlatformGuide, string> = {
  reels: "Reels controls can cover the top edge, lower left, and right edge.",
  tiktok: "TikTok controls can cover the top tabs, a tall action rail on the right, and a description across the bottom.",
  shorts: "Shorts controls can cover the lower right and the title and description along the lower left.",
};

export function pauseOtherHomeVideos(active: HTMLVideoElement) {
  for (const video of active.ownerDocument.querySelectorAll<HTMLVideoElement>(".cp video")) {
    if (video !== active && !video.paused) video.pause();
  }
}

export function Caption({ cue, style, time, position = 77 }: {
  cue?: Cue; style: CaptionStyle; time: number; position?: number;
}) {
  if (!cue) return null;
  return <span aria-hidden="true" className={styleClass(style)} style={{ "--caption-y": `${position}%` } as CSSProperties}>
    <span key={cue.id}>{cue.words.map((word, index) => (
      <Fragment key={index}><span data-active={time >= word.start && time < word.end || undefined}>{word.text}</span>{index < cue.words.length - 1 ? " " : ""}</Fragment>
    ))}</span>
  </span>;
}

export type Transport = { seek: (time: number) => void; replay: (start: number, end: number) => void };

export function Player({ sample, label, style = "Clean", captions = true, cues = sample.cues, position, hero = false, compare = false, baked = false, guides = false, keepVisibleCue = false, platform, deferMedia = false, playLabel, transport, onSeek }: {
  sample: Sample; label: string; style?: CaptionStyle; captions?: boolean; cues?: Cue[];
  position?: number; hero?: boolean; compare?: boolean; baked?: boolean;
  guides?: boolean; keepVisibleCue?: boolean; platform?: PlatformGuide | null; deferMedia?: boolean; playLabel?: string;
  transport?: Ref<Transport>; onSeek?: (time: number) => void;
}) {
  const main = useRef<HTMLVideoElement>(null);
  const mirror = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const attempted = useRef(false);
  const stopped = useRef<number | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [captioned, setCaptioned] = useState(true);
  const playbackAction = failed ? "Retry" : playing ? "Pause" : ended ? "Replay" : "Play";
  const source = mediaRoot + (baked ? finishedFile : sample.filename);
  const poster = mediaRoot + (baked ? finishedPoster : sample.poster);
  const displayTime = time ?? sample.posterTime;
  const fallbackCue = cues.find((item) => item.text === sample.initialCaption) ?? cues[0];
  const matchedCue = time === null
    ? fallbackCue
    : cues.find((item) => item.start <= time && time < item.end);
  const cue = matchedCue ?? (keepVisibleCue || (!playing && (time === null || ended)) ? fallbackCue : undefined);

  function paintOriginal() {
    const video = main.current;
    const canvas = mirror.current;
    if (!video || !canvas?.getClientRects().length || video.readyState < 2) return;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.dataset.hasFrame = "true";
  }

  function loadSource(video: HTMLVideoElement) {
    if (!video.hasAttribute("src")) video.src = source;
  }

  function seek(value: number) {
    if (!main.current) return;
    loadSource(main.current);
    main.current.currentTime = value;
    setTime(value);
    setEnded(false);

  }

  function play() {
    const video = main.current;
    if (!video) return;
    attempted.current = true;
    loadSource(video);
    void video.play().catch((error: DOMException) => {
      if (error.name === "NotSupportedError" || video.error) setFailed(true);
    });
  }

  useEffect(() => {
    const video = main.current;
    if (!(hero || compare) || !playing || !video?.requestVideoFrameCallback) return;
    let frameId = 0;
    const updateCaption = (_now: number, media: VideoFrameCallbackMetadata) => {
      setTime(media.mediaTime);
      if (compare) paintOriginal();
      frameId = video.requestVideoFrameCallback(updateCaption);
    };
    frameId = video.requestVideoFrameCallback(updateCaption);
    return () => video.cancelVideoFrameCallback(frameId);
  }, [hero, compare, playing]);

  useEffect(() => {
    const video = main.current;
    const target = frame.current;
    if (!video || !target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
    }, { threshold: [0, 0.55] });
    observer.observe(target);
    const pauseHidden = () => { if (document.hidden) video.pause(); };
    document.addEventListener("visibilitychange", pauseHidden);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", pauseHidden);
    };
  }, [hero]);

  useEffect(() => {
    if (!transport) return;
    const api = {
      seek(value: number) { stopped.current = null; seek(value); },
      replay(start: number, end: number) { seek(start); stopped.current = end; play(); },
    };
    if (typeof transport === "function") {
      transport(api);
      return () => { transport(null); };
    }
    transport.current = api;
    return () => { transport.current = null; };
  });

  return <div ref={frame} className={`cp-player${compare ? " cp-compare-player" : ""}`} aria-label={label}>
    {compare && <div className="cp-mobile-toggle" aria-label="Comparison view">
      <button type="button" aria-pressed={!captioned} onClick={() => setCaptioned(false)}>Original</button>
      <button type="button" aria-pressed={captioned} onClick={() => setCaptioned(true)}>With captions</button>
    </div>}
    <div className="cp-video-grid">
      {compare && <div className="cp-original"><span className="cp-frame-label">Original</span><div className="cp-frame">
        <canvas ref={mirror} width={360} height={640} aria-hidden="true" style={{ backgroundImage: `url(${poster})` }} />
      </div></div>}
      <div className="cp-main-video">
        {compare && <span className="cp-frame-label">With captions</span>}
        <div className="cp-frame">
          <video ref={main} src={deferMedia || platform !== undefined ? undefined : source} poster={poster} preload="none" muted={muted} playsInline aria-label={label}
            onPlay={(event) => {
              pauseOtherHomeVideos(event.currentTarget);
              setPlaying(true);
              setEnded(false);
              setTime(event.currentTarget.currentTime);
            }}
            onLoadedData={paintOriginal} onSeeked={paintOriginal}
            onPause={() => { setPlaying(false); }}
            onEnded={() => { stopped.current = null; setEnded(true); }}
            onError={() => setFailed(true)}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              if (stopped.current !== null && video.currentTime >= stopped.current) {
                const end = stopped.current;
                stopped.current = null;
                video.pause();
                video.currentTime = end;
              }
              setTime(video.currentTime);
              if (!video.requestVideoFrameCallback) paintOriginal();
            }} />
          {platform && (
            <div key={platform} className="cp-platform-guide" data-platform={platform} role="img" aria-label={guideDescriptions[platform]}>
              {platform !== "shorts" && <div className="cp-pg-top">{platform === "tiktok" ? "Tabs" : "Header"}</div>}
              <div className="cp-pg-rail">Actions</div>
              <div className="cp-pg-bottom">Description</div>
            </div>
          )}
          {guides && <div className="cp-guides" role="img" aria-label="Caption safe area" />}
          {!baked && captions && <div className={compare && !captioned ? "cp-desktop-caption" : undefined}><Caption cue={cue} style={style} time={displayTime} position={position} /></div>}
        </div>
      </div>
    </div>
    <div className={hero ? "cp-transport cp-transport--hero" : "cp-transport"}>
      <button type="button" className={playLabel ? "cp-gallery-play" : undefined} aria-label={playLabel ? `${playbackAction} ${playLabel}` : playbackAction} onClick={() => {
        if (failed) { setFailed(false); main.current?.load(); }
        if (playing) { main.current?.pause(); return; }
        stopped.current = null;
        if (ended) seek(0);
        play();
      }}>{playing ? <Pause fill="currentColor" stroke="none" /> : ended || failed ? <RotateCcw /> : <Play fill="currentColor" stroke="none" />}
        {playLabel && <span>{playbackAction} {playLabel}</span>}
      </button>
      {hero && (
        <span className="cp-time" aria-live="off">
          {formatShortTime(time ?? 0)} / {formatShortTime(sample.seconds)}
        </span>
      )}
      <input type="range" aria-label={`Seek ${label}`} min="0" max={sample.seconds} step="0.01" value={time ?? 0} disabled={deferMedia && time === null}
        onChange={(event) => { attempted.current = true; stopped.current = null; seek(event.currentTarget.valueAsNumber); onSeek?.(event.currentTarget.valueAsNumber); }} />
      <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => {
        const video = main.current;
        if (!video) return;
        attempted.current = true;
        video.muted = !muted;
          setMuted(!muted);
      }}>{muted ? <VolumeX /> : <Volume2 />}</button>
      {hero && (
        <button
          type="button"
          aria-label="Fullscreen"
          onClick={() => {
            const video = main.current;
            if (!video) return;
            if (document.fullscreenElement) {
              void document.exitFullscreen?.().catch(() => undefined);
            } else if (video.requestFullscreen) {
              void video.requestFullscreen().catch(() => undefined);
            }
          }}
        >
          <Maximize />
        </button>
      )}
    </div>
    {failed && <p role="status">Playback unavailable. Use Retry to load the clip again.</p>}
    <details className="cp-transcript"><summary>Transcript</summary><p>{cues.map((item) => item.text).join(" ")}</p></details>
  </div>;
}
