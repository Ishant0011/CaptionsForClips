"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Caption } from "./Player";
import { mediaRoot, samples, type CaptionStyle, type Cue } from "./media";

const camera = samples[3];
const [lineCue, ...laterCues] = camera.cues;

/** Intentional demo-only mistake. The repository transcript keeps "Take two steps back." */
const SEEDED_LINE = "Take too steps back.";
const MAX_LINE_LENGTH = 80;
/** Pause slightly before the cue end so the replayed line stays on screen after it stops. */
const REPLAY_STOP_LEAD = 0.03;
const DEMO_STYLES = ["Clean", "Highlight", "Boxed"] as const satisfies readonly CaptionStyle[];
type DemoStyle = (typeof DEMO_STYLES)[number];
type Mode = "original" | "captions";

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function normalizeLine(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** Keeps the cue interval. Reuses word timings when the word count matches, else spreads words by length. */
export function retimeCue(base: Cue, text: string): Cue {
  const words = text.split(" ");
  if (words.length === base.words.length) {
    return { ...base, text, words: base.words.map((word, index) => ({ ...word, text: words[index] })) };
  }
  const start = base.words[0]?.start ?? base.start;
  const end = base.words.at(-1)?.end ?? base.end;
  const weights = words.map((word) => Math.max(word.length, 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = start;
  return {
    ...base,
    text,
    words: words.map((word, index) => {
      const wordStart = cursor;
      cursor = index === words.length - 1 ? end : cursor + ((end - start) * weights[index]) / total;
      return { text: word, start: wordStart, end: cursor };
    }),
  };
}

function isInside(cue: Cue, time: number): boolean {
  return cue.start <= time && time < cue.end;
}

export function CaptionDemo() {
  const ids = useId();
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stopAt = useRef<number | null>(null);
  const touched = useRef(false);

  const [time, setTime] = useState<number>(camera.posterTime);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("captions");
  const [style, setStyle] = useState<DemoStyle>("Clean");
  const [line, setLine] = useState(SEEDED_LINE);
  const [draft, setDraft] = useState(SEEDED_LINE);
  const [history, setHistory] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const editedCue = retimeCue(lineCue, line);
  const cues = [editedCue, ...laterCues];
  const activeCue = cues.find((cue) => isInside(cue, time));
  const showCaptions = mode === "captions";

  // Keep the DOM muted state in sync and seek to the spoken poster frame if metadata loaded before hydration.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    element.muted = muted;
    if (!touched.current && element.readyState >= 1 && element.currentTime === 0) {
      element.currentTime = camera.posterTime;
    }
  }, [muted]);

  // One playback clock: frame-accurate updates while playing, with replay stop handling.
  useEffect(() => {
    const element = video.current;
    if (!playing || !element?.requestVideoFrameCallback) return;
    let handle = 0;
    const tick = (_now: number, meta: VideoFrameCallbackMetadata) => {
      if (!enforceStop(element, meta.mediaTime)) setTime(meta.mediaTime);
      handle = element.requestVideoFrameCallback(tick);
    };
    handle = element.requestVideoFrameCallback(tick);
    return () => element.cancelVideoFrameCallback(handle);
  }, [playing]);

  // Pause when the preview leaves the viewport or the tab is hidden.
  useEffect(() => {
    const element = video.current;
    const target = frame.current;
    if (!element || !target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause();
    }, { threshold: 0.2 });
    observer.observe(target);
    const pauseHidden = () => { if (document.hidden) element.pause(); };
    document.addEventListener("visibilitychange", pauseHidden);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", pauseHidden);
    };
  }, []);

  function enforceStop(element: HTMLVideoElement, mediaTime: number): boolean {
    const limit = stopAt.current;
    if (limit === null || mediaTime < limit) return false;
    stopAt.current = null;
    element.pause();
    element.currentTime = limit;
    setTime(limit);
    return true;
  }

  function seek(value: number) {
    const element = video.current;
    touched.current = true;
    setTime(value);
    setEnded(false);
    if (element) element.currentTime = value;
  }

  function play() {
    const element = video.current;
    if (!element) return;
    touched.current = true;
    void element.play().catch((reason: DOMException) => {
      if (reason.name === "NotSupportedError" || element.error) setFailed(true);
    });
  }

  function togglePlayback() {
    const element = video.current;
    if (!element) return;
    if (failed) {
      setFailed(false);
      element.load();
    }
    if (playing) {
      element.pause();
      return;
    }
    stopAt.current = null;
    if (ended) seek(0);
    play();
  }

  function chooseStyle(next: DemoStyle) {
    setStyle(next);
    setMode("captions");
  }

  function replayLine() {
    const preview = frame.current;
    const bounds = preview?.getBoundingClientRect();
    if (bounds && bounds.bottom <= 0) {
      preview?.scrollIntoView({ block: "center", behavior: "instant" });
    }
    setMode("captions");
    seek(editedCue.start);
    stopAt.current = editedCue.end - REPLAY_STOP_LEAD;
    play();
  }

  function revealLine() {
    setMode("captions");
    if (isInside(editedCue, time)) return;
    stopAt.current = null;
    video.current?.pause();
    seek(camera.posterTime);
  }

  function applyEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = normalizeLine(draft);
    if (!next) {
      setError("Type a line before applying.");
      setStatus("");
      input.current?.focus();
      return;
    }
    setError("");
    setDraft(next);
    revealLine();
    if (next === line) {
      setStatus("That line is already showing.");
      return;
    }
    setHistory((previous) => [...previous, line]);
    setLine(next);
    setStatus("Line updated. Same timing, new words.");
  }

  function undo() {
    const previous = history.at(-1);
    if (previous === undefined) return;
    setHistory(history.slice(0, -1));
    setLine(previous);
    setDraft(previous);
    setError("");
    revealLine();
    setStatus("Edit undone.");
  }

  // Keep the field and Apply edit above a phone's software keyboard.
  function keepActionsVisible() {
    const viewport = window.visualViewport;
    const row = actions.current;
    if (!viewport || !row) return;
    const bottom = row.getBoundingClientRect().bottom;
    const visibleBottom = viewport.offsetTop + viewport.height - 12;
    if (bottom > visibleBottom) window.scrollBy({ top: bottom - visibleBottom, behavior: "auto" });
  }

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => { if (document.activeElement === input.current) keepActionsVisible(); };
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, []);

  const errorId = `${ids}-error`;
  const hintId = `${ids}-hint`;

  return <section className="cp-cd" id="caption-demo" aria-labelledby={`${ids}-title`} data-testid="home-caption-demo">
    <div className="cp-shell cp-cd-grid">
      <header className="cp-cd-head">
        <h2 id={`${ids}-title`}>See what captions change.</h2>
        <p>Same clip. Same moment.</p>
      </header>

      <div className="cp-cd-preview">
        <div className="cp-cd-device" data-mode={mode}>
          <div ref={frame} className="cp-cd-frame">
            <video ref={video} src={mediaRoot + camera.filename} poster={mediaRoot + camera.poster} preload="metadata"
              muted playsInline aria-label="Camera sample clip" data-testid="caption-demo-video"
              onLoadedMetadata={(event) => { if (!touched.current) event.currentTarget.currentTime = camera.posterTime; }}
              onPlay={() => { setPlaying(true); setEnded(false); }}
              onPause={() => setPlaying(false)}
              onEnded={() => { stopAt.current = null; setEnded(true); }}
              onError={() => setFailed(true)}
              onSeeked={(event) => setTime(event.currentTarget.currentTime)}
              onTimeUpdate={(event) => {
                const element = event.currentTarget;
                if (enforceStop(element, element.currentTime)) return;
                if (!element.requestVideoFrameCallback || element.paused) setTime(element.currentTime);
              }} />
            <div className="cp-cd-caption-layer" aria-hidden={!showCaptions} data-testid="caption-demo-layer"
              data-visible={showCaptions || undefined}>
              <Caption cue={activeCue} style={style} time={time} />
            </div>
          </div>
          <div className="cp-cd-transport">
            <button type="button" onClick={togglePlayback} aria-label={failed ? "Retry" : playing ? "Pause" : ended ? "Replay" : "Play"}>
              {playing ? <Pause fill="currentColor" stroke="none" /> : ended || failed ? <RotateCcw /> : <Play fill="currentColor" stroke="none" />}
            </button>
            <span className="cp-cd-time" aria-hidden="true">{formatTime(time)} / {formatTime(camera.seconds)}</span>
            <input type="range" aria-label="Seek camera sample" min="0" max={camera.seconds} step="0.01" value={time}
              aria-valuetext={`${time.toFixed(1)} seconds`}
              onChange={(event) => { stopAt.current = null; seek(event.currentTarget.valueAsNumber); }} />
            <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"}>
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          </div>
          {failed && <p className="cp-cd-note" role="status">Playback unavailable. Use Retry to load the clip again.</p>}
        </div>
      </div>

      <div className="cp-cd-panel">
        <fieldset className="cp-cd-group">
          <legend className="cp-cd-sr">Comparison</legend>
          <div className="cp-cd-options cp-cd-options--compare">
            {([["original", "Original"], ["captions", "With captions"]] as const).map(([value, label]) => (
              <label key={value} className="cp-cd-option" data-testid={`caption-demo-mode-${value}`}>
                <input type="radio" name={`${ids}-mode`} value={value} checked={mode === value} onChange={() => setMode(value)} />
                <span>{label}</span>
                <Check aria-hidden="true" className="cp-cd-check" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="cp-cd-group">
          <legend className="cp-cd-label">Choose a style</legend>
          <div className="cp-cd-options cp-cd-options--styles">
            {DEMO_STYLES.map((item) => (
              <label key={item} className="cp-cd-option" data-testid={`caption-demo-style-${item.toLowerCase()}`}>
                <input type="radio" name={`${ids}-style`} value={item} checked={style === item} onChange={() => chooseStyle(item)} />
                <span>{item}</span>
                <Check aria-hidden="true" className="cp-cd-check" />
              </label>
            ))}
          </div>
        </fieldset>

        <form className="cp-cd-edit" onSubmit={applyEdit} noValidate>
          <label className="cp-cd-label" htmlFor={`${ids}-line`}>Edit this line</label>
          <p className="cp-cd-hint" id={hintId}>The voice says “Take two steps back.” Fix the mistake or write your own.</p>
          <input ref={input} id={`${ids}-line`} type="text" value={draft} maxLength={MAX_LINE_LENGTH} autoComplete="off"
            enterKeyHint="done" data-testid="caption-demo-input"
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            onFocus={() => window.setTimeout(keepActionsVisible, 320)}
            onChange={(event) => { setDraft(event.target.value); if (error) setError(""); }} />
          {error && <p className="cp-cd-error" id={errorId}>{error}</p>}
          <div ref={actions} className="cp-cd-actions">
            <button type="submit" className="cp-cd-apply">Apply edit</button>
            <button type="button" onClick={undo} disabled={!history.length}>Undo</button>
            <button type="button" onClick={replayLine}>Replay line</button>
          </div>
          <p className="cp-cd-status" role="status" data-testid="caption-demo-status">{status}</p>
        </form>

        <div className="cp-cd-next">
          <a className="cp-button" href="/studio">Try the sample editor</a>
          <p>No account needed for this demo.</p>
        </div>
      </div>
    </div>
  </section>;
}
