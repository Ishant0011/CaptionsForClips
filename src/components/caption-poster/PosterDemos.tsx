"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Caption, Player, type Transport } from "./Player";
import { finishedFile, mediaRoot, samples, styles, type CaptionStyle } from "./media";

const camera = samples[3];
const cameraPoster = { "--cp-preview-poster": `url(${mediaRoot + camera.poster})` } as CSSProperties;
const exportPoster = { "--cp-preview-poster": `url(${mediaRoot + samples[8].poster})` } as CSSProperties;

function EditorLink({ children = "Open sample editor" }: { children?: string }) {
  return <a className="cp-button" href="/studio">{children}</a>;
}

function Rail({ name, children }: { name: string; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const target = rail.current;
    if (!target) return;
    const card = target.firstElementChild?.getBoundingClientRect().width ?? target.clientWidth;
    target.scrollBy({ left: direction * (card + 12), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <div className="cp-rail-wrap">
    <div className="cp-rail-controls">
      <button type="button" aria-label={`Previous ${name}`} onClick={() => move(-1)}><ChevronLeft /></button>
      <button type="button" aria-label={`Next ${name}`} onClick={() => move(1)}><ChevronRight /></button>
    </div>
    <div ref={rail} className="cp-rail">{children}</div>
  </div>;
}

function StyleDemo() {
  const [style, setStyle] = useState<CaptionStyle>("Soft Editorial");
  const sample = samples[2];
  return <section className="cp-section cp-light cp-styles" id="styles">
    <div className="cp-shell cp-split">
      <div className="cp-style-copy"><h2>One clip. Your style.</h2>
        <p>Choose a caption treatment to preview it on the same clip.</p>
        <Rail name="caption treatment">
          {styles.map((item) => <button type="button" key={item} className="cp-style-card" aria-pressed={item === style}
            onClick={() => setStyle(item)}>
            <span className="cp-thumbnail" style={{ backgroundImage: `url(${mediaRoot + sample.poster})` }}>
              <Caption cue={sample.cues[0]} style={item} time={0.9} />
            </span>
            <span>{item}</span>
          </button>)}
        </Rail>
        <EditorLink />
      </div>
      <div className="cp-style-preview"><Player sample={sample} label="Coffee sample" style={style} /></div>
    </div>
  </section>;
}

const cameraPeaks = [
  6, 6, 6, 6, 6, 6, 8, 91, 33, 13, 100, 82, 13, 69, 79, 33, 8, 8, 76, 73, 54, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 67, 61, 6, 63, 59, 9, 88, 86, 15, 50, 25, 44, 43, 37, 40, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
];

function Waveform({ onSeek }: { onSeek?: (time: number) => void }) {
  return <div className="cp-wave">
    <div aria-hidden="true">{cameraPeaks.map((peak, index) => <i key={index} style={{ height: `${peak}%` }} />)}</div>
    {onSeek && <input type="range" aria-label="Seek on waveform" min="0" max={camera.seconds} step="0.01" defaultValue="0" onChange={(event) => onSeek(event.currentTarget.valueAsNumber)} />}
  </div>;
}

// A single video element follows the two beats on phones, preserving its transport.
function SharedPreview({ mobile, poster, children }: { mobile: RefObject<HTMLDivElement | null>; poster: CSSProperties; children: ReactNode }) {
  const desktop = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const first = desktop.current;
    const second = mobile.current;
    if (!first || !second) return;
    const container = document.createElement("div");
    first.append(container);
    setHost(container);
    const query = matchMedia("(max-width: 700px)");
    function move(target: HTMLDivElement) {
      if (container.parentElement === target) return;
      if ("moveBefore" in target && typeof target.moveBefore === "function") target.moveBefore(container, null);
      else target.append(container);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (query.matches) move(entry.isIntersecting ? second : first);
    }, { rootMargin: "0px 0px -15% 0px" });
    observer.observe(second);
    const resize = () => { if (!query.matches) move(first); };
    query.addEventListener("change", resize);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", resize);
      container.remove();
    };
  }, [mobile]);

  return <div className="cp-shared-preview cp-preview-slot" style={poster} ref={desktop}>
    {host ? createPortal(children, host) : children}

  </div>;
}
const steps = [
  ["Upload a clip", "Start with a prepared camera clip.", "Raw footage"],
  ["Generate captions", "See the words and waveform from the sample audio.", "Timed transcript"],
  ["Make it yours", "Preview a caption treatment on the same footage.", "Styled output"],
];

function Workflow() {
  const root = useRef<HTMLElement>(null);
  const manual = useRef(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const element = root.current;
    if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (manual.current || !element) return;
        const bounds = element.getBoundingClientRect();
        const progress = (innerHeight * 0.72 - bounds.top) / bounds.height;
        setStep(progress < 0.38 ? 0 : progress < 0.72 ? 1 : 2);
      });
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => { window.removeEventListener("scroll", update); cancelAnimationFrame(frame); };
  }, []);
  return <section ref={root} className="cp-section cp-workflow" id="how-it-works">
    <div className="cp-shell cp-split">
      <div><h2>From upload to captioned Short.</h2>
        <ol>{steps.map(([title, copy], index) => <li key={title}>
          <button type="button" aria-pressed={step === index} onClick={() => { manual.current = true; setStep(index); }}>
            <strong>{title}</strong><span>{copy}</span>
          </button>
        </li>)}</ol>
      </div>
      <div className="cp-workflow-preview">
        <p key={step} data-preview-step>{steps[step][2]}</p>
        <Player sample={camera} label="Workflow sample" captions={step > 0} style={step === 2 ? "Kinetic" : "Clean"} />
        {step === 1 && <><p>{camera.cues[0].text}</p><Waveform /></>}
      </div>
    </div>
  </section>;
}

const initialText = "Take too steps back.";
const editorStyles = ["Clean", "Highlight", "Boxed", "Kinetic"] as const;

function CameraDemo() {
  const player = useRef<Transport>(null);
  const placement = useRef<HTMLElement>(null);
  const mobilePreview = useRef<HTMLDivElement>(null);
  const [guides, setGuides] = useState(false);
  const [style, setStyle] = useState<CaptionStyle>("Clean");
  const [position, setPosition] = useState(77);
  const [draft, setDraft] = useState(initialText);
  const [text, setText] = useState(initialText);
  const [history, setHistory] = useState<string[]>([]);
  const [shift, setShift] = useState(0);
  const [status, setStatus] = useState("");
  const [first, ...rest] = camera.cues;
  const words = text.split(/\s+/);
  const cue = { ...first, text, start: first.start + shift, end: first.end + shift,
    words: first.words.map((word, index) => ({ ...word, text: words[index], start: word.start + shift, end: word.end + shift })) };

  useEffect(() => {
    const target = placement.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setGuides(entry.isIntersecting), { threshold: 0.42 });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return <div className="cp-continuous cp-camera">
    <div className="cp-shell cp-continuous-grid">
      <section className="cp-editor-heading"><h2>Make the captions yours.</h2><p>Edit the prepared transcript and hear the original line.</p></section>
      <SharedPreview mobile={mobilePreview} poster={cameraPoster}><Player sample={camera} label="Camera editor sample" style={style} cues={[cue, ...rest]} position={position} guides={guides} transport={player} /></SharedPreview>
      <div className="cp-editor-text">
        <form onSubmit={(event) => {
          event.preventDefault();
          const value = draft.trim().replace(/\s+/g, " ");
          if (value.split(" ").length !== first.words.length) { setStatus("Keep four words to preserve the original word timings."); return; }
          if (value === text) return;
          setHistory([...history, text]); setText(value); setDraft(value); setStatus("Caption updated.");
        }}>
          <label htmlFor="cp-line">Transcript first line</label>
          <input id="cp-line" value={draft} maxLength={64} onChange={(event) => setDraft(event.target.value)} />
          <div className="cp-control-row">
            <button type="submit">Apply edit</button>
            <button type="button" disabled={!history.length} onClick={() => {
              const previous = history.at(-1);
              if (previous === undefined) return;
              setHistory(history.slice(0, -1)); setText(previous); setDraft(previous); setStatus("Edit undone.");
            }}>Undo</button>
            <button type="button" onClick={() => player.current?.replay(cue.start, cue.end)}>Replay line</button>
          </div>
          <p className="cp-feedback" role="status">{status}</p>
        </form>
        <EditorLink />
      </div>
      <div className="cp-editor-style"><fieldset><legend>Caption style</legend>
        {editorStyles.map((item) => <button type="button" key={item} aria-pressed={item === style} onClick={() => setStyle(item)}>{item}</button>)}
      </fieldset></div>
      <div className="cp-editor-timing">
        <Waveform onSeek={(time) => player.current?.seek(time)} />
        <label htmlFor="cp-shift">Shift cue timing <output>{cue.start.toFixed(2)}&ndash;{cue.end.toFixed(2)} s</output></label>
        <input id="cp-shift" type="range" min={-first.start} max={(rest[0].start - first.end - 0.01).toFixed(2)} step="0.01" value={shift}
          onChange={(event) => setShift(event.currentTarget.valueAsNumber)} />
      </div>
      <section ref={placement} className="cp-placement">
        <h2>Keep the words in frame.</h2>
        <p>Move your captions inside the guides. Your edits carry through to this preview.</p>
        <div ref={mobilePreview} className="cp-mobile-preview cp-preview-slot" style={cameraPoster} />
        <label htmlFor="cp-position">Caption position</label>
        <input id="cp-position" type="range" min="23" max="77" value={position} onChange={(event) => setPosition(event.currentTarget.valueAsNumber)} />
        <div className="cp-control-row">{([["Top", 23], ["Middle", 50], ["Bottom", 77]] as const).map(([label, value]) => (
          <button type="button" key={label} aria-pressed={position === value} onClick={() => setPosition(value)}>{label}</button>
        ))}</div>
      </section>
    </div>
  </div>;
}

const galleryStyles = ["Bold Stack", "Neon Trace", "Quiet Serif", "Editorial Stack"] as const;

function Gallery() {
  return <section className="cp-section cp-gallery" id="gallery">
    <div className="cp-shell">
      <h2>See the styles in motion.</h2>
      <Rail name="gallery card">
        {galleryStyles.map((style, index) => <article className="cp-gallery-card" key={style}>
          <Player sample={samples[index + 4]} label={style + " example"} style={style} gallery />
          <h3>{style}</h3>
        </article>)}
      </Rail>
    </div>
  </section>;
}

function Download() {
  return <a className="cp-button cp-primary" href={mediaRoot + finishedFile} download="clipcaptions-ceramics-sample.mp4">Download sample MP4</a>;
}

function ExportDemo() {
  const mobilePreview = useRef<HTMLDivElement>(null);
  return <div className="cp-continuous cp-export">
    <div className="cp-shell cp-continuous-grid">
      <section className="cp-export-copy" id="finished"><h2>Ready for the feed.</h2>
        <p>Play the finished Short or download this prepared example with captions baked into the picture.</p>
        <Download />
      </section>
      <SharedPreview mobile={mobilePreview} poster={exportPoster}><Player sample={samples[8]} label="Finished ceramics Short" baked /></SharedPreview>
      <section className="cp-placement" id="platforms"><h2>One export. Three feeds.</h2>
        <ol><li>YouTube Shorts</li><li>Instagram Reels</li><li>TikTok</li></ol>
        <div ref={mobilePreview} className="cp-mobile-preview cp-preview-slot" style={exportPoster} />
        <Download />
      </section>
    </div>
  </div>;
}

export function PosterDemos() {
  return <>
    <section className="cp-section cp-compare-demo" id="compare">
      <div className="cp-shell cp-split">
        <div><h2>Watch it on mute.</h2>
          <p>Follow the same moment with and without captions. Both views share one playhead.</p>
          <EditorLink>Try the editor</EditorLink>
        </div>
        <Player sample={samples[1]} label="Street comparison" style="Highlight" compare />
      </div>
    </section>
    <StyleDemo />
    <Workflow />
    <CameraDemo />
    <Gallery />
    <ExportDemo />
  </>;
}
