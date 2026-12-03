"use client";

import { useEffect, useRef } from "react";
import { Player } from "./Player";
import { samples } from "./media";

const ARC_LETTERS = [
  { char: "C", cls: "cp-arc-g1" },
  { char: "A", cls: "cp-arc-g2" },
  { char: "P", cls: "cp-arc-g3" },
  { char: "T", cls: "cp-arc-g4" },
  { char: "I", cls: "cp-arc-g5" },
  { char: "O", cls: "cp-arc-g6" },
  { char: "N", cls: "cp-arc-g7" },
  { char: "S", cls: "cp-arc-g8" },
];

const POINTER_VARS = [
  "--spot-x",
  "--spot-y",
  "--arc-x",
  "--arc-y",
  "--arc-ry",
  "--glass-x",
  "--glass-y",
];

export function HeroPoster() {
  const heroRef = useRef<HTMLElement>(null);
  const inViewRef = useRef(true);
  const frame = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });

  const resetPointer = () => {
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    }
    const el = heroRef.current;
    if (!el) return;
    for (const variable of POINTER_VARS) {
      el.style.removeProperty(variable);
    }
  };

  useEffect(() => {
    const el = heroRef.current;
    const handleBlur = () => resetPointer();
    window.addEventListener("blur", handleBlur);

    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          inViewRef.current = visible;
          if (!visible) resetPointer();
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    return () => {
      window.removeEventListener("blur", handleBlur);
      observer?.disconnect();
      if (frame.current) {
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      }
    };
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (
      !inViewRef.current ||
      event.pointerType === "touch" ||
      !window.matchMedia("(prefers-reduced-motion: no-preference)").matches
    ) {
      return;
    }
    const hero = heroRef.current;
    if (!hero) return;
    const bounds = hero.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const clamp = (value: number) => Math.min(1, Math.max(-1, value));
    pointer.current = {
      x: clamp((2 * (event.clientX - bounds.left)) / bounds.width - 1),
      y: clamp((2 * (event.clientY - bounds.top)) / bounds.height - 1),
    };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const target = heroRef.current;
      if (!target) return;
      const { x, y } = pointer.current;
      // Subtle desktop depth: 20px light, 12px rear letters, 2.6deg perspective turn
      target.style.setProperty("--spot-x", `${(x * 20).toFixed(1)}px`);
      target.style.setProperty("--spot-y", `${(y * 16).toFixed(1)}px`);
      target.style.setProperty("--arc-x", `${(x * -12).toFixed(1)}px`);
      target.style.setProperty("--arc-y", `${(y * -8).toFixed(1)}px`);
      target.style.setProperty("--arc-ry", `${(x * 2.6).toFixed(2)}deg`);
      target.style.setProperty("--glass-x", `${(x * 4).toFixed(1)}px`);
      target.style.setProperty("--glass-y", `${(y * 3).toFixed(1)}px`);
    });
  };

  return (
    <section
      ref={heroRef}
      className="cp-hero"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      onPointerCancel={resetPointer}
    >
      <link rel="preload" as="image" href="/home/caption-poster/01-hero-dance.webp" />
      <link
        rel="preload"
        as="font"
        type="font/ttf"
        href="/fonts/Anton-Regular.ttf"
        crossOrigin="anonymous"
      />
      <link
        rel="preload"
        as="font"
        type="font/ttf"
        href="/fonts/Inter-Bold.ttf"
        crossOrigin="anonymous"
      />
      {/* Background layer 1: Restrained dusty-lavender central halo */}
      <div className="cp-light-wrap" aria-hidden="true">
        <div className="cp-light-layer" />
      </div>
      {/* Midground layer 2: Curved 3D extruded CAPTIONS artwork behind portrait & headline */}
      <div className="cp-arc-stage" aria-hidden="true">
        <div className="cp-arc-layer">
          {ARC_LETTERS.map((g) => (
            <span key={g.cls} className={`cp-arc-glyph ${g.cls}`}>
              {g.char}
            </span>
          ))}
        </div>
      </div>
      <div className="cp-shell cp-hero-grid">
        <h1>
          <span>Captions</span> <span>that</span> <span>stop the</span>{" "}
          <span>scroll.</span>
        </h1>
        <div className="cp-hero-player">
          <Player sample={samples[0]} label="Creator sample" style="Kinetic" hero keepVisibleCue />
        </div>
        <div className="cp-hero-cta-block">
          <p className="cp-hero-desc">
            Add timed captions to your clips. Fix the words, choose a style, and
            download a video ready to post.
          </p>
          <div className="cp-actions">
            <a className="cp-button cp-primary" href="/upload">
              Upload a clip
            </a>
            <a className="cp-button cp-secondary" href="/studio">
              Try the sample editor
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
