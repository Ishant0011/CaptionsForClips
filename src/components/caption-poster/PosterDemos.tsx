"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Caption, Player, type Transport } from "./Player";
import { finishedFile, finishedPoster, mediaRoot, samples, styles, type CaptionStyle } from "./media";
import { HomeLiveHookDemo } from "@/components/HomeLiveHookDemo";

const coffee = samples[2];
const camera = samples[3];
const cameraPoster = { "--cp-preview-poster": `url(${mediaRoot + camera.poster})` } as CSSProperties;
const exportPoster = { "--cp-preview-poster": `url(${mediaRoot + finishedPoster})` } as CSSProperties;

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
    <div className="cp-shell">
      <div className="cp-split cp-styles-split">
        <div className="cp-style-copy">
          <h2>One clip. Your style.</h2>
          <p>Preview nine caption styles on the same clip without losing your place.</p>
          <Rail name="caption treatment">
            {styles.map((item) => <button type="button" key={item} className="cp-style-card" data-testid={`style-choice-${item.toLowerCase().replaceAll(" ", "-")}`} aria-pressed={item === style}
              onClick={() => setStyle(item)}>
              <span className="cp-thumbnail" style={{ backgroundImage: `url(${mediaRoot + coffee.poster})` }}>
                <Caption cue={coffee.cues[0]} style={item} time={0.9} />
              </span>
              <span className="cp-style-card-label">{item}</span>
            </button>)}
          </Rail>
          <div className="cp-styles-actions">
            <EditorLink>Open sample editor</EditorLink>
          </div>
        </div>
        <div className="cp-style-preview"><Player sample={coffee} label="Coffee sample" style={style} keepVisibleCue /></div>
      </div>
      <div className="cp-hook-wrap">
        <HomeLiveHookDemo />
      </div>
    </div>
  </section>;
}

const cameraPeaks = [
  6, 6, 6, 6, 6, 6, 8, 91, 33, 13, 100, 82, 13, 69, 79, 33, 8, 8, 76, 73, 54, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 67, 61, 6, 63, 59, 9, 88, 86, 15, 50, 25, 44, 43, 37, 40, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
];

function Waveform({ id, onSeek }: { id?: string; onSeek?: (time: number) => void }) {
  return <div className="cp-wave">
    <div aria-hidden="true">{cameraPeaks.map((peak, index) => <i key={index} style={{ height: `${peak}%` }} />)}</div>
    {onSeek && <input id={id} type="range" aria-label="Seek on waveform" min="0" max={camera.seconds} step="0.01" defaultValue="0" onChange={(event) => onSeek(event.currentTarget.valueAsNumber)} />}
  </div>;
}

const workflowSteps = [
  { num: "01", title: "Upload", desc: "Drop in a vertical, landscape, or audio-only clip up to 3 minutes." },
  { num: "02", title: "Caption & fix", desc: "Word-timed captions appear automatically — spot typos like “Take too steps back.” right away." },
  { num: "03", title: "Style & place", desc: "Pick a look, nudge cue timing, and keep text inside safe feed margins before export." },
] as const;

function WorkflowDemo() {
  return <section className="cp-section cp-how-compact" id="how-it-works" data-testid="home-workflow">
    <div className="cp-shell">
      <div className="cp-section-header">
        <h2>Upload. Caption. Style.</h2>
        <p>Three steps from raw clip to ready-to-post captions — try fixing a real sample typo right below.</p>
      </div>
      <ol className="cp-steps-grid">
        {workflowSteps.map((item) => (
          <li key={item.num} className="cp-step-card">
            <span className="cp-step-num" aria-hidden="true">{item.num}</span>
            <div className="cp-step-copy">
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </div>
          </li>
        ))}
      </ol>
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
    const query = matchMedia("(max-width: 900px)");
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
    const observer = new IntersectionObserver(([entry]) => setGuides(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return <div className="cp-section cp-camera-stage">
    <div className="cp-shell">
      <section className="cp-editor-heading" id="editor-demo">
        <h2>Make the captions yours.</h2>
        <p>One steady clip. Fix the typo, check cue timing, and place the caption inside safe margins.</p>
      </section>
      <div className="cp-camera-columns">
        <div className="cp-camera-preview-lane">
          <SharedPreview mobile={mobilePreview} poster={cameraPoster}>
            <Player sample={camera} label="Camera editor sample" style={style} cues={[cue, ...rest]} position={position} guides={guides} transport={player} keepVisibleCue />
          </SharedPreview>
        </div>

        <div className="cp-camera-controls-lane">
          <div className="cp-editor-block">
            <span className="cp-step-badge">Step 1 · Fix the words</span>
            <form onSubmit={(event) => {
              event.preventDefault();
              const value = draft.trim().replace(/\s+/g, " ");
              if (value.split(" ").length !== first.words.length) { setStatus("Keep four words to preserve the original word timings."); return; }
              if (value === text) return;
              setHistory([...history, text]); setText(value); setDraft(value); setStatus("Caption updated.");
            }}>
              <label htmlFor="cp-line">Transcript first line (try changing “too” to “two”)</label>
              <input id="cp-line" value={draft} maxLength={64} onChange={(event) => setDraft(event.target.value)} />
              <div className="cp-control-row">
                <button type="submit" className="cp-btn-primary-sm">Apply edit</button>
                <button type="button" disabled={!history.length} onClick={() => {
                  const previous = history.at(-1);
                  if (previous === undefined) return;
                  setHistory(history.slice(0, -1)); setText(previous); setDraft(previous); setStatus("Edit undone.");
                }}>Undo</button>
                <button type="button" onClick={() => player.current?.replay(cue.start, cue.end)}>Replay line</button>
              </div>
              <p className="cp-feedback" role="status">{status}</p>
            </form>
            <fieldset className="cp-inline-styles">
              <legend>Caption style</legend>
              <div className="cp-control-row">
                {editorStyles.map((item) => <button type="button" key={item} aria-pressed={item === style} onClick={() => setStyle(item)}>{item}</button>)}
              </div>
            </fieldset>
            <div className="cp-section-cta">
              <EditorLink>Open sample editor</EditorLink>
            </div>
          </div>

          <div className="cp-camera-timing-row" id="timing-demo">
            <span className="cp-step-badge">Step 2 · Check timing</span>
            <div className="cp-timing-group">
              <label htmlFor="cp-waveform-seek">Waveform seek</label>
              <Waveform id="cp-waveform-seek" onSeek={(time) => player.current?.seek(time)} />
            </div>
            <div className="cp-timing-group">
              <div className="cp-timing-row-head">
                <label htmlFor="cp-shift">Shift cue timing</label>
                <output htmlFor="cp-shift">{cue.start.toFixed(2)}&ndash;{cue.end.toFixed(2)} s</output>
              </div>
              <input id="cp-shift" type="range" min={-first.start} max={(rest[0].start - first.end - 0.01).toFixed(2)} step="0.01" value={shift}
                onChange={(event) => setShift(event.currentTarget.valueAsNumber)} />
            </div>
          </div>

          <section ref={placement} className="cp-placement-card" id="placement">
            <span className="cp-step-badge cp-step-badge--light">Step 3 · Caption placement</span>
            <h3>Caption placement.</h3>
            <p>Move the caption into the frame&rsquo;s safe area so platform buttons never cover your words.</p>
            <div ref={mobilePreview} className="cp-mobile-preview cp-preview-slot" style={cameraPoster} />
            <div className="cp-timing-row-head">
              <label htmlFor="cp-position">Caption position</label>
              <output htmlFor="cp-position">{position}% from top</output>
            </div>
            <input id="cp-position" type="range" min="23" max="77" value={position} onChange={(event) => setPosition(event.currentTarget.valueAsNumber)} />
            <div className="cp-control-row">{([["Top", 23], ["Middle", 50], ["Bottom", 77]] as const).map(([label, value]) => (
              <button type="button" key={label} aria-pressed={position === value} onClick={() => setPosition(value)}>{label}</button>
            ))}</div>
          </section>
        </div>
      </div>
    </div>
  </div>;
}

const galleryStyles = ["Bold Stack", "Neon Trace", "Quiet Serif", "Editorial Stack"] as const;

function Gallery() {
  const [selection, setSelection] = useState<number>(0);
  return <section className="cp-section cp-gallery" id="gallery">
    <div className="cp-shell">
      <div className="cp-section-header">
        <h2>See the styles in motion.</h2>
        <p>Select any card to play that caption look with real audio and synchronized timing.</p>
      </div>
      <Rail name="gallery card">
        {galleryStyles.map((style, index) => {
          const isActive = selection === index;
          const clip = samples[index + 4];
          return <article className={`cp-gallery-card${isActive ? " is-active" : ""}`} key={style}>
            <div className="cp-gallery-head">
              <h3>{style}</h3>
              <span className="cp-gallery-state">{isActive ? "Active preview" : "Ready"}</span>
            </div>
            {isActive ? (
              <div className="cp-gallery-media">
                <Player sample={clip} label={`${style} example`} style={style} gallery keepVisibleCue />
              </div>
            ) : (
              <div className="cp-gallery-media">
                <button className="cp-gallery-poster" type="button" aria-label={`Play ${style} example`} onClick={() => setSelection(index)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local, sized poster */}
                  <img src={mediaRoot + clip.poster} alt="" loading="lazy" width={540} height={960} />
                  <Caption cue={clip.cues[0]} style={style} time={clip.posterTime} />
                </button>
                <div className="cp-gallery-slot">
                  <button type="button" className="cp-gallery-action" onClick={() => setSelection(index)}>
                    <Play size={15} fill="currentColor" stroke="none" aria-hidden="true" />
                    <span>Play {style}</span>
                  </button>
                </div>
              </div>
            )}
          </article>;
        })}
      </Rail>
    </div>
  </section>;
}

function Download() {
  return <a className="cp-button cp-primary" href={mediaRoot + finishedFile} download="clipcaptions-ceramics-sample.mp4">Download sample MP4</a>;
}

const platformGuides = [
  { id: null, label: "Off (Clean MP4)" },
  { id: 0, label: "YouTube Shorts" },
  { id: 1, label: "Instagram Reels" },
  { id: 2, label: "TikTok" },
] as const;

function ExportDemo() {
  const [platform, setPlatform] = useState<number | null>(null);
  const mobilePreview = useRef<HTMLDivElement>(null);
  return <div className="cp-section cp-export-stage">
    <div className="cp-shell cp-export-columns">
      <div className="cp-export-copy-lane">
        <section className="cp-export-copy" id="finished">
          <h2>See the finished export.</h2>
          <p>MP4 includes the styled captions in the video. SRT carries editable text and timing.</p>
          <div className="cp-export-download-row">
            <Download />
          </div>
        </section>

        <section className="cp-feeds-card" id="platforms">
          <h2>One export. Three feeds.</h2>
          <p>Check how the same finished MP4 sits inside YouTube Shorts, Instagram Reels, or TikTok safe margins.</p>
          <div ref={mobilePreview} className="cp-mobile-preview cp-preview-slot" style={exportPoster} />
          <fieldset className="cp-feeds-selector">
            <legend>Preview guides</legend>
            <div className="cp-control-row">
              {platformGuides.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={platform === item.id}
                  onClick={() => setPlatform(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="cp-feeds-note">Preview guides only — your downloaded MP4 stays clean without platform UI overlays.</p>
          </fieldset>
        </section>
      </div>

      <div className="cp-export-preview-lane">
        <SharedPreview mobile={mobilePreview} poster={exportPoster}>
          <Player sample={samples[8]} label="Finished ceramics Short" baked platform={platform} />
        </SharedPreview>
      </div>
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
        const raw = (vh * 0.88 - rect.top) / (vh * 0.56);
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
    const target = (event.target as HTMLElement).closest<HTMLElement>(".cp-gallery-card, .cp-section, .cp-camera-stage, .cp-export-stage");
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
      <div className="cp-shell cp-split cp-compare-split">
        <div className="cp-scene-copy">
          <h2>Watch it on mute.</h2>
          <p>See what a timed caption adds when the sound is off.</p>
          <EditorLink>Try the sample editor</EditorLink>
        </div>
        <div className="cp-scene-media">
          <Player sample={samples[1]} label="Street comparison" style="Highlight" compare keepVisibleCue />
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
