"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Frame, RectangleVertical } from "lucide-react";
import { Player, type PlatformGuide } from "./Player";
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
    const gap = Number.parseFloat(getComputedStyle(target).columnGap) || 0;
    target.scrollBy({ left: direction * (card + gap), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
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
  { clip: samples[6], style: "Quiet Serif", genre: "Podcast" },
  { clip: samples[7], style: "Editorial Stack", genre: "Explainer" },
  { clip: samples[4], style: "Bold Stack", genre: "Action" },
] as const;

function Gallery() {
  return <section className="cp-section cp-gallery" id="gallery" aria-labelledby="gallery-title">
    <div className="cp-shell cp-gallery-inner">
      <h2 id="gallery-title">See the styles in motion.</h2>
      <Rail name="style example">
        {galleryExamples.map(({ clip, style, genre }) => (
          <article className="cp-gallery-card" key={style}>
            <div className="cp-gallery-head">
              <h3>{style}</h3>
              <span>{genre}</span>
            </div>
            <div className="cp-gallery-media">
              <Player sample={clip} label={`${style} example`} style={style} playLabel={style} deferMedia />
            </div>
          </article>
        ))}
      </Rail>
      <div className="cp-gallery-extras">
        <a href="/studio">Explore more styles in Studio</a>
        <HomeLiveHookDemo />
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

const PLATFORM_CHOICES = [
  { id: null, name: "No guide", icon: Frame },
  { id: "reels", name: "Instagram Reels", icon: RectangleVertical },
  { id: "tiktok", name: "TikTok", icon: RectangleVertical },
  { id: "shorts", name: "YouTube Shorts", icon: RectangleVertical },
] as const;

function PlatformShowcase() {
  const [platform, setPlatform] = useState<PlatformGuide | null>(null);
  return <section className="cp-section cp-light cp-platforms-showcase" id="platforms" aria-labelledby="platforms-title" data-testid="home-platforms-showcase">
    <div className="cp-shell cp-platforms-layout">
      <div className="cp-platforms-main">
        <header className="cp-platforms-header">
          <h2 id="platforms-title">Check caption placement for Reels, TikTok, and Shorts.</h2>
          <p>See where buttons and descriptions can cover your captions.</p>
        </header>
        <p id="platform-guides-help" className="cp-platforms-disclaimer">Guides are approximate and appear only in preview.</p>
        <fieldset className="cp-platforms-cards" aria-describedby="platform-guides-help" data-testid="platform-guides-selector">
          <legend className="cp-cd-sr">Platform placement guides</legend>
          {PLATFORM_CHOICES.map(({ id, name, icon: Icon }) => (
            <label key={name} className="cp-platform-card">
              <input type="radio" name="homepage-platform-guide" value={id ?? "none"}
                checked={platform === id} onChange={() => setPlatform(id)} />
              <Icon className="cp-platform-icon" aria-hidden="true" />
              <span className="cp-platform-card-name">{name}</span>
              <Check className="cp-platform-check" aria-hidden="true" />
            </label>
          ))}
        </fieldset>
      </div>
      <div className="cp-platforms-player-wrap">
        <Player sample={cameraExport} label="Platform guide preview" captions={false} platform={platform} />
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
