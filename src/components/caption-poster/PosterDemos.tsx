"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Caption, Player, type Transport } from "./Player";
import { finishedFile, finishedPoster, mediaRoot, samples, styles, type CaptionStyle } from "./media";
import { HomeLiveHookDemo } from "@/components/HomeLiveHookDemo";

const coffee = samples[2];
const camera = samples[3];
const cameraPoster = { "--cp-preview-poster": `url(${mediaRoot + camera.poster})` } as CSSProperties;
const exportPoster = { "--cp-preview-poster": `url(${mediaRoot + finishedPoster})` } as CSSProperties;

function EditorLink({ children = "Try the sample editor" }: { children?: string }) {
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

function WhyClipCaptions() {
  const heroCues = samples[0].cues.slice(0, 2);
  const exportCue = samples[8].cues[0];
  return <section className="cp-section cp-why" id="why-clipcaptions" data-testid="home-why-clipcaptions">
    <div className="cp-shell">
      <div className="cp-why-header">
        <h2>Why ClipCaptions?</h2>
        <p>Start with timed captions. Keep the final say on every word, every cue, and how it looks.</p>
      </div>

      <div className="cp-why-grid">
        <article className="cp-why-card">
          <div className="cp-why-copy">
            <h3>Start with a timed draft.</h3>
            <p>Turn speech into captions you can review and edit. Skip typing and timing every line by hand.</p>
          </div>
          <div className="cp-why-proof cp-why-cues" aria-label="Sample timed draft cues">
            {heroCues.map((cue, idx) => (
              <div className="cp-why-cue-row" key={cue.id}>
                <span className="cp-why-tc">00:0{cue.start.toFixed(2)} &rarr; 00:0{cue.end.toFixed(2)}</span>
                <span className="cp-why-line">{idx + 1}. {cue.text}</span>
              </div>
            ))}
          </div>
          <a className="cp-why-link" href="#how-it-works">
            <span>See how it works</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </article>

        <article className="cp-why-card">
          <div className="cp-why-copy">
            <h3>Get the details right.</h3>
            <p>Correct a word, adjust when it appears, and move the caption while you watch.</p>
          </div>
          <div className="cp-why-proof cp-why-diff" aria-label="Before and after caption word correction">
            <div className="cp-why-diff-row cp-why-diff-before">
              <span className="cp-why-tag">Before</span>
              <span className="cp-why-diff-text">Take <del>too</del> steps back.</span>
            </div>
            <div className="cp-why-diff-row cp-why-diff-after">
              <span className="cp-why-tag">After</span>
              <span className="cp-why-diff-text">Take <ins>two</ins> steps back.</span>
            </div>
          </div>
          <a className="cp-why-link" href="#editor-demo">
            <span>Try the editing demo</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </article>

        <article className="cp-why-card">
          <div className="cp-why-copy">
            <h3>Take the file you need.</h3>
            <p>Download an MP4 with the styled captions visible, or an SRT with editable text and timing.</p>
          </div>
          <div className="cp-why-proof cp-why-files" aria-label="MP4 captioned still and SRT timed text comparison">
            <div className="cp-why-file-mp4">
              <span className="cp-why-file-label">MP4</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- local verified captioned frame from sample MP4 */}
              <img src={mediaRoot + finishedPoster} alt="Captioned MP4 frame reading Give it a spin." width={180} height={320} loading="lazy" />
            </div>
            <div className="cp-why-file-srt">
              <span className="cp-why-file-label">SRT</span>
              <pre>{`1\n00:00:00,540 --> 00:00:01,519\n${exportCue.text}\n\n2\n00:00:02,114 --> 00:00:03,803\nWatch the shape change.`}</pre>
            </div>
          </div>
          <a className="cp-why-link" href="#finished">
            <span>See the finished export</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </article>
      </div>

      <div className="cp-why-cta">
        <a className="cp-button cp-why-cta-btn" href="/studio">Try the sample editor</a>
        <p className="cp-why-cta-note">Try it without uploading a clip or signing in.</p>
      </div>
    </div>
  </section>;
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
  { num: "01", title: "Upload", desc: "Add a vertical, landscape, or audio-only clip up to 3 minutes." },
  { num: "02", title: "Edit and style", desc: "Fix a word like “Take too steps back.”, check timing, and choose your caption look." },
  { num: "03", title: "Download", desc: "Export a burned-in MP4 or editable SRT ready to upload to your feed." },
] as const;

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

function HowItWorksDemo() {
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

  return <section className="cp-section cp-camera-stage" id="how-it-works" data-testid="home-workflow">
    <div className="cp-shell">
      <div className="cp-editor-heading" id="editor-demo">
        <h2>How it works.</h2>
        <p>From raw clip to clean captions in three steps — try fixing the sample typo, checking timing, and moving the caption below.</p>
      </div>

      <ol className="cp-steps-grid cp-steps-grid--inline">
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

      <div className="cp-camera-columns">
        <div className="cp-camera-preview-lane">
          <SharedPreview mobile={mobilePreview} poster={cameraPoster}>
            <Player sample={camera} label="Camera editor sample" style={style} cues={[cue, ...rest]} position={position} guides={guides} transport={player} keepVisibleCue />
          </SharedPreview>
        </div>

        <div className="cp-camera-controls-lane">
          <div className="cp-editor-block">
            <span className="cp-step-badge">1 · Fix the words</span>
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
            <span className="cp-step-badge">2 · Check timing</span>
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
            <span className="cp-step-badge cp-step-badge--light">3 · Caption placement</span>
            <h3>Caption placement.</h3>
            <p>Move the caption into the frame&rsquo;s safe area so feed controls never cover your words.</p>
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
  </section>;
}

function FinishedExportDemo() {
  return <section className="cp-section cp-export-stage" id="finished" data-testid="home-finished-export">
    <div className="cp-shell cp-export-columns">
      <div className="cp-export-copy-lane">
        <div className="cp-export-copy">
          <h2>See the finished export.</h2>
          <p>Download an MP4 with your styled captions baked directly into the video, or export an SRT file with editable subtitle text and timing.</p>
          <div className="cp-export-meta-row">
            <span className="cp-sample-spec" data-testid="export-sample-spec">MP4 &middot; 9:16 &middot; 720 &times; 1280</span>
          </div>
          <div className="cp-export-download-row">
            <a
              className="cp-button cp-primary"
              data-testid="download-sample-mp4"
              href={mediaRoot + finishedFile}
              download="clipcaptions-ceramics-sample.mp4"
            >
              Download sample MP4
            </a>
          </div>
          <p className="cp-export-next-note">
            Want to check where feed controls sit on top of this clip? <a href="#platforms">Preview platform guides below</a>.
          </p>
        </div>
      </div>

      <div className="cp-export-preview-lane" style={exportPoster}>
        <div className="cp-export-player-frame">
          <Player sample={samples[8]} label="Finished ceramics Short" baked />
        </div>
      </div>
    </div>
  </section>;
}

/**
 * Official platform logo provenance & permission status:
 * - Instagram Reels: https://www.meta.com/brand/resources/instagram/instagram-brand/ (pending local official Meta SVG download)
 * - TikTok: https://developers.tiktok.com/docs/en/getting-started-design-guidelines (pending documented TikTok brand permission)
 * - YouTube Shorts: https://brand.youtube/ (pending local official YouTube Shorts SVG download)
 * Per brand rules, no lookalike marks, unlicensed icon-pack brand glyphs, or hotlinked remote SVGs are used.
 * Each platform uses an equally weighted text-labeled card with a clean slot ready for verified local official marks.
 */
const PLATFORM_CARDS = [
  {
    id: 1,
    name: "Instagram Reels",
    slotCode: "REELS",
    hint: "Check bottom caption & right action rail",
  },
  {
    id: 2,
    name: "TikTok",
    slotCode: "TIKTOK",
    hint: "Check lower handle stack & right action rail",
  },
  {
    id: 0,
    name: "YouTube Shorts",
    slotCode: "SHORTS",
    hint: "Check lower title area & right action column",
  },
] as const;

function PlatformShowcase() {
  const [platform, setPlatform] = useState<number | null>(null);
  return <section className="cp-section cp-light cp-platforms-showcase" id="platforms" data-testid="home-platforms-showcase">
    <div className="cp-shell">
      <div className="cp-platforms-header">
        <h2>One export. Three feeds.</h2>
        <p>Download a vertical MP4 with captions, then upload it to Instagram Reels, TikTok, or YouTube Shorts.</p>
      </div>

      <div
        className="cp-platforms-cards"
        role="radiogroup"
        aria-label="Preview platform guides"
        data-testid="platform-guides-selector"
      >
        {PLATFORM_CARDS.map((card) => {
          const selected = platform === card.id;
          return (
            <button
              key={card.name}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={`guide-choice-${card.name.toLowerCase().replaceAll(" ", "-")}`}
              className={selected ? "cp-platform-card is-selected" : "cp-platform-card"}
              onClick={() => setPlatform(card.id)}
            >
              <span className="cp-platform-logo-slot" aria-hidden="true">{card.slotCode}</span>
              <span className="cp-platform-card-name">{card.name}</span>
              <span className="cp-platform-card-hint">{card.hint}</span>
            </button>
          );
        })}
      </div>

      <div className="cp-platforms-stage">
        <div className="cp-platforms-controls">
          <button
            type="button"
            aria-pressed={platform === null}
            data-testid="guide-choice-clean"
            className={platform === null ? "cp-clean-btn is-selected" : "cp-clean-btn"}
            onClick={() => setPlatform(null)}
          >
            Clean preview
          </button>
          <p className="cp-platforms-disclaimer">
            Preview guides are approximate and vary by device and placement. Guides aren&rsquo;t included in the downloaded video.
          </p>
        </div>

        <div className="cp-platforms-player-wrap" style={exportPoster}>
          <Player sample={samples[8]} label="Platform guide preview" baked platform={platform} />
        </div>
      </div>
    </div>
  </section>;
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
    <div data-scene="why"><WhyClipCaptions /></div>
    <div data-scene="styles"><StyleDemo /></div>
    <div data-scene="gallery"><Gallery /></div>
    <div data-scene="camera"><HowItWorksDemo /></div>
    <div data-scene="export"><FinishedExportDemo /></div>
    <div data-scene="platforms"><PlatformShowcase /></div>
  </div>;
}
