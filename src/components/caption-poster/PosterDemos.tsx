"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Caption, Player, type Transport } from "./Player";
import { finishedFile, mediaRoot, samples, styles, type CaptionStyle } from "./media";

const coffee = samples[2];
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
  return <section className="cp-section cp-light cp-styles" id="styles" data-testid="home-style-picker">
    <div className="cp-shell cp-split">
      <div className="cp-style-copy">
        <h2>One clip. Your style.</h2>
        <p>Preview nine caption styles on the same clip.</p>
        <Rail name="caption treatment">
          {styles.map((item) => <button type="button" key={item} className="cp-style-card" data-testid={`style-choice-${item.toLowerCase().replaceAll(" ", "-")}`} aria-pressed={item === style}
            onClick={() => setStyle(item)}>
            <span className="cp-thumbnail" style={{ backgroundImage: `url(${mediaRoot + coffee.poster})` }}>
              <Caption cue={coffee.cues[0]} style={item} time={0.9} />
            </span>
            <span>{item}</span>
          </button>)}
        </Rail>
        <EditorLink>Open sample editor</EditorLink>
      </div>
      <div className="cp-style-preview"><Player sample={coffee} label="Coffee sample" style={style} /></div>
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

const workflowSteps = [
  { id: 0, title: "1. Upload", desc: "Start with your vertical, landscape, or audio-only clip." },
  { id: 1, title: "2. Caption", desc: "Generate word-timed captions and waveform cues from its audio." },
  { id: 2, title: "3. Style", desc: "Choose a look and fine-tune words, timing, and placement." },
] as const;

function WorkflowDemo() {
  const [step, setStep] = useState<0 | 1 | 2>(2);
  const style: CaptionStyle = step === 2 ? "Highlight" : "Clean";
  return <section className="cp-section cp-workflow" id="how-it-works" data-testid="home-workflow">
    <div className="cp-shell cp-split">
      <div>
        <h2>Upload. Caption. Style.</h2>
        <p>Upload a clip. Generate captions from its audio. Choose a look and fine-tune the result.</p>
        <ol>
          {workflowSteps.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={step === item.id} onClick={() => setStep(item.id)}>
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="cp-workflow-preview">
        <Player sample={camera} label="Workflow camera preview" style={style} captions={step >= 1} />
        {step >= 1 && <Waveform />}
        <p>
          {step === 0
            ? "Original camera footage ready for transcription."
            : step === 1
              ? "Timed words and waveform aligned to the speech."
              : "Styled preview ready to edit below."}
        </p>
      </div>
    </div>
  </section>;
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

const initialText = "Take too steps back.";
const editorStyles = ["Clean", "Highlight", "Quiet Serif", "Editorial Stack"] as const;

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
      <section className="cp-editor-heading" id="editor-demo">
        <h2>Make the captions yours.</h2>
        <p>Fix a word, adjust the timing, and replay the line.</p>
      </section>
      <SharedPreview mobile={mobilePreview} poster={cameraPoster}>
        <Player sample={camera} label="Camera editor sample" style={style} cues={[cue, ...rest]} position={position} guides={guides} transport={player} />
      </SharedPreview>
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
        <EditorLink>Open sample editor</EditorLink>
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
      <section ref={placement} className="cp-placement" id="placement">
        <h2>Caption placement.</h2>
        <p>Move the text into the frame&rsquo;s safe area.</p>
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
  const [selection, setSelection] = useState(0);
  return <section className="cp-section cp-gallery" id="gallery">
    <div className="cp-shell">
      <h2>See the styles in motion.</h2>
      <Rail name="gallery card">
        {galleryStyles.map((style, index) => <article className="cp-gallery-card" key={style}>
          {selection === index ? <Player sample={samples[index + 4]} label={style + " example"} style={style} gallery /> : (
            <button className="cp-gallery-poster" type="button" aria-label={`Select ${style}`} onClick={() => setSelection(index)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local, sized poster */}
              <img src={mediaRoot + samples[index + 4].poster} alt="" loading="lazy" width={540} height={960} />
              <Caption cue={samples[index + 4].cues[0]} style={style} time={samples[index + 4].posterTime} />
            </button>
          )}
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
  const platforms = ["YouTube Shorts", "Instagram Reels", "TikTok"];
  const [platform, setPlatform] = useState(0);
  const mobilePreview = useRef<HTMLDivElement>(null);
  return <div className="cp-continuous cp-export">
    <div className="cp-shell cp-continuous-grid">
      <section className="cp-export-copy" id="finished">
        <h2>See the finished export.</h2>
        <p>MP4 burns your chosen caption look into the video. SRT carries editable text and timing for your editor.</p>
        <Download />
      </section>
      <SharedPreview mobile={mobilePreview} poster={exportPoster}>
        <Player sample={samples[8]} label="Finished ceramics Short" baked platform={platform} />
      </SharedPreview>
      <section className="cp-placement" id="platforms">
        <h2>One export. Three feeds.</h2>
        <p>Post your finished clip to YouTube Shorts, Instagram Reels, or TikTok.</p>
        <ol>{platforms.map((name, index) => <li key={name}><button type="button" aria-pressed={platform === index} onClick={() => setPlatform(index)}>{name}</button></li>)}</ol>
        <div ref={mobilePreview} className="cp-mobile-preview cp-preview-slot" style={exportPoster} />
        <Download />
      </section>
    </div>
  </div>;
}

export function PosterDemos() {
  const rootRef = useRef<HTMLDivElement>(null);
  const pending = useRef(0);
  const illuminated = useRef<HTMLElement | null>(null);
  function clearLight() {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    illuminated.current?.removeAttribute("data-lit");
    illuminated.current = null;
  }
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return () => cancelAnimationFrame(pending.current);

    const scenes = [...root.querySelectorAll<HTMLElement>("[data-scene]")];
    const active = new Set<HTMLElement>();
    let rafId = 0;

    const updateScenes = () => {
      rafId = 0;
      const reduced = !matchMedia("(prefers-reduced-motion: no-preference)").matches;
      const mobile = window.innerWidth <= 900;
      const vh = window.innerHeight || 900;
      for (const el of active) {
        if (reduced || mobile) {
          el.style.setProperty("--scene-p", "1");
          continue;
        }
        const rect = el.getBoundingClientRect();
        // Progress 0 as top enters lower 88% of viewport -> 1 when settled near upper 28%
        const raw = (vh * 0.88 - rect.top) / (vh * 0.6);
        const clamped = Math.min(1, Math.max(0, raw));
        el.style.setProperty("--scene-p", clamped.toFixed(4));
      }
    };

    const schedule = () => {
      if (!active.size || rafId) return;
      rafId = requestAnimationFrame(updateScenes);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) active.add(el);
          else active.delete(el);
        }
        if (active.size) schedule();
      },
      { rootMargin: "80px 0px 80px 0px", threshold: 0.01 }
    );
    for (const s of scenes) {
      s.style.setProperty("--scene-p", "1");
      observer.observe(s);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(pending.current);
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return <div ref={rootRef} className="cp-demos" onPointerLeave={clearLight} onPointerMove={(event) => {
    if (event.pointerType !== "mouse" || !matchMedia("(prefers-reduced-motion:no-preference)").matches) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>(".cp-gallery-card, .cp-section, .cp-continuous");
    if (!target) return;
    clearLight();
    const { clientX, clientY } = event;
    pending.current = requestAnimationFrame(() => {
      pending.current = 0;
      const bounds = target.getBoundingClientRect();
      target.style.setProperty("--section-light-x", `${clientX - bounds.left}px`);
      target.style.setProperty("--section-light-y", `${clientY - bounds.top}px`);
      target.dataset.lit = "";
      illuminated.current = target;
    });
  }}>
    <section className="cp-section cp-compare-demo" id="compare" data-scene="compare">
      <div className="cp-shell cp-split">
        <div className="cp-scene-copy">
          <h2>Watch it on mute.</h2>
          <p>See what a timed caption adds when the sound is off.</p>
          <EditorLink>Try the editor</EditorLink>
        </div>
        <div className="cp-scene-media">
          <Player sample={samples[1]} label="Street comparison" style="Highlight" compare />
        </div>
      </div>
    </section>
    <div data-scene="styles"><StyleDemo /></div>
    <div data-scene="workflow"><WorkflowDemo /></div>
    <div data-scene="camera"><CameraDemo /></div>
    <div data-scene="gallery"><Gallery /></div>
    <div data-scene="export"><ExportDemo /></div>
  </div>;
}
