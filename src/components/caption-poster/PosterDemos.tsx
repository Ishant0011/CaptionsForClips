"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Player } from "./Player";
import { CaptionDemo } from "./CaptionDemo";
import { mediaRoot, samples } from "./media";
import { HomeLiveHookDemo } from "@/components/HomeLiveHookDemo";

const cameraExport = {
  ...samples[3],
  filename: "04-camera-captioned-sample.mp4",
  poster: "04-camera-captioned-sample.webp",
};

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

const galleryExamples = [
  { clip: samples[4], style: "Bold Stack" },
  { clip: samples[5], style: "Neon Trace" },
  { clip: samples[2], style: "Quiet Serif" },
  { clip: samples[7], style: "Editorial Stack" },
] as const;

function Gallery() {
  const [open, setOpen] = useState(false);
  return <section className="cp-section cp-gallery" id="gallery">
    <div className="cp-shell">
      <details className="cp-gallery-more" onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary><h2>Explore caption styles.</h2></summary>
        {open && <Rail name="gallery card">
          {galleryExamples.map(({ clip, style }) => (
            <article className="cp-gallery-card" key={style}>
              <div className="cp-gallery-head"><h3>{style}</h3></div>
              <div className="cp-gallery-media">
                <Player sample={clip} label={`${style} example`} style={style} gallery keepVisibleCue />
              </div>
            </article>
          ))}
        </Rail>}
      </details>
      <HomeLiveHookDemo />
      <a href="/studio">Open Studio for more styles, timing, and placement</a>
    </div>
  </section>;
}

function FinishedExportDemo() {
  return <section className="cp-section cp-export-stage" id="finished" data-testid="home-finished-export">
    <div className="cp-shell cp-export-columns">
      <div className="cp-export-copy-lane">
        <div className="cp-export-copy">
          <h2>See the finished export.</h2>
          <p>The same camera clip, with the corrected captions baked into the video.</p>
          <div className="cp-export-download-row">
            <a
              className="cp-button cp-primary"
              data-testid="download-sample-mp4"
              href={mediaRoot + cameraExport.filename}
              download="captionmyclips-camera-sample.mp4"
            >
              Download sample MP4
            </a>
          </div>
          <p className="cp-export-next-note">
            This is a fixed example. Export your own edits in <a href="/studio">Studio</a>.
          </p>
        </div>
      </div>

      <div className="cp-export-preview-lane">
        <div className="cp-export-player-frame">
          <Player sample={cameraExport} label="Finished camera sample" captions={false} />
        </div>
      </div>
    </div>
  </section>;
}

/**
 * Official platform brand mark status (no imitation marks or repeated text pills):
 * - Instagram Reels: https://www.meta.com/brand/resources/instagram/instagram-brand/ (pending local official SVG)
 * - TikTok: https://developers.tiktok.com/docs/en/getting-started-design-guidelines (pending written brand permission)
 * - YouTube Shorts: https://brand.youtube/ (pending local official SVG)
 */
const PLATFORM_CHOICES = [
  {
    id: null,
    name: "No guide",
    hint: "Clean preview of the downloadable MP4",
  },
  {
    id: 1,
    name: "Instagram Reels",
    hint: "Approximate lower caption & right action rail",
  },
  {
    id: 2,
    name: "TikTok",
    hint: "Approximate lower handle stack & right action rail",
  },
  {
    id: 0,
    name: "YouTube Shorts",
    hint: "Approximate lower title area & right action column",
  },
] as const;

function PlatformShowcase() {
  const [platform, setPlatform] = useState<number | null>(null);
  return <section className="cp-section cp-light cp-platforms-showcase" id="platforms" data-testid="home-platforms-showcase">
    <div className="cp-shell">
      <div className="cp-platforms-layout">
        <div className="cp-platforms-main">
          <div className="cp-platforms-header">
            <h2>Made for Reels, TikTok, and Shorts.</h2>
            <p>See where platform buttons and descriptions may cover your captions.</p>
          </div>

          <div
            className="cp-platforms-cards"
            role="radiogroup"
            aria-label="Platform placement guides"
            data-testid="platform-guides-selector"
          >
            {PLATFORM_CHOICES.map((card) => {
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
                  <span className="cp-platform-card-top">
                    <span className="cp-platform-card-name">{card.name}</span>
                    {selected && <Check size={16} aria-hidden="true" className="cp-platform-check" />}
                  </span>
                  <span className="cp-platform-card-hint">{card.hint}</span>
                </button>
              );
            })}
          </div>

          <p className="cp-platforms-disclaimer">
            These approximate overlays show where each app places its interface. They stay on the preview.
          </p>
        </div>

        <div className="cp-platforms-player-wrap">
          <Player sample={cameraExport} label="Platform guide preview" captions={false} platform={platform} />
        </div>
      </div>
    </div>
  </section>;
}

export function PosterDemos() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = rootRef.current?.closest(".cp");
    if (!page) return;
    const targets = page.querySelectorAll(".cp-cd-preview, .cp-close");
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || document.hidden) continue;
        target.classList.add("cp-settle");
        observer.unobserve(target);
      }
    }, { threshold: 0.15 });

    function observeVisiblePage() {
      observer.disconnect();
      if (document.hidden) return;
      for (const target of targets) {
        if (!target.classList.contains("cp-settle")) observer.observe(target);
      }
    }

    observeVisiblePage();
    document.addEventListener("visibilitychange", observeVisiblePage);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", observeVisiblePage);
    };
  }, []);

  return <div ref={rootRef} className="cp-demos">
    <CaptionDemo />
    <FinishedExportDemo />
    <PlatformShowcase />
    <Gallery />
  </div>;
}
