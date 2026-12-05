"use client";

import { useEffect, useRef } from "react";
import { Player } from "./Player";
import { samples } from "./media";

const ARC_GLYPHS = [
  { char: "C", x: 112, y: 526, rot: -8, sx: 0.94, sy: 1.0, dx: 20, dy: 14 },
  { char: "A", x: 306, y: 494, rot: -5, sx: 0.96, sy: 1.02, dx: 15, dy: 12 },
  { char: "P", x: 514, y: 470, rot: -2.5, sx: 0.98, sy: 1.03, dx: 10, dy: 10 },
  { char: "T", x: 716, y: 456, rot: -0.8, sx: 1.0, sy: 1.04, dx: 4, dy: 9 },
  { char: "I", x: 866, y: 454, rot: 0.8, sx: 1.0, sy: 1.04, dx: -4, dy: 9 },
  { char: "O", x: 1020, y: 464, rot: 2.5, sx: 0.98, sy: 1.03, dx: -10, dy: 10 },
  { char: "N", x: 1244, y: 488, rot: 5, sx: 0.96, sy: 1.02, dx: -15, dy: 12 },
  { char: "S", x: 1476, y: 524, rot: 8, sx: 0.94, sy: 1.0, dx: -20, dy: 14 },
];

const EXTRUDE_STEPS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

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
  const motionRef = useRef<MediaQueryList | null>(null);
  const frame = useRef(0);
  const scrollFrame = useRef(0);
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
    if (!el) return;
    const motion = window.matchMedia("(min-width: 901px) and (prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)");
    motionRef.current = motion;

    const updateScrollProgress = () => {
      scrollFrame.current = 0;
      if (!inViewRef.current || document.hidden || !motion.matches) return;
      const range = Math.max(320, window.innerHeight * 0.72);
      const progress = Math.min(1, Math.max(0, window.scrollY / range));
      el.style.setProperty("--hero-scroll", progress.toFixed(4));
    };

    const scheduleScroll = () => {
      if (!inViewRef.current || document.hidden || !motion.matches || scrollFrame.current) return;
      scrollFrame.current = requestAnimationFrame(updateScrollProgress);
    };

    const syncMotion = () => {
      resetPointer();
      cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = 0;
      if (!motion.matches) el.style.removeProperty("--hero-scroll");
      scheduleScroll();
    };

    const observer = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting;
      syncMotion();
    });
    observer.observe(el);
    scheduleScroll();
    window.addEventListener("blur", resetPointer);
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", scheduleScroll, { passive: true });
    document.addEventListener("visibilitychange", syncMotion);
    motion.addEventListener("change", syncMotion);

    return () => {
      window.removeEventListener("blur", resetPointer);
      window.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", scheduleScroll);
      document.removeEventListener("visibilitychange", syncMotion);
      motion.removeEventListener("change", syncMotion);
      observer.disconnect();
      resetPointer();
      cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = 0;
      motionRef.current = null;
    };
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (
      !inViewRef.current || document.hidden ||
      event.pointerType !== "mouse" || !motionRef.current?.matches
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
      target.style.setProperty("--spot-x", `${(x * 24).toFixed(1)}px`);
      target.style.setProperty("--spot-y", `${(y * 16).toFixed(1)}px`);
      target.style.setProperty("--arc-x", `${(x * -12).toFixed(1)}px`);
      target.style.setProperty("--arc-y", `${(y * -8).toFixed(1)}px`);
      target.style.setProperty("--arc-ry", `${(x * 3).toFixed(2)}deg`);
      target.style.setProperty("--glass-x", `${(x * 6).toFixed(1)}px`);
      target.style.setProperty("--glass-y", `${(y * 4).toFixed(1)}px`);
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
        type="font/woff2"
        href="/fonts/Anton-Regular.woff2"
        crossOrigin="anonymous"
      />
      <link
        rel="preload"
        as="font"
        type="font/woff2"
        href="/fonts/Inter-Bold.woff2"
        crossOrigin="anonymous"
      />
      {/* Background layer 1: Restrained dusty-lavender central halo */}
      <div className="cp-light-wrap" aria-hidden="true">
        <div className="cp-light-layer" />
      </div>
      {/* Midground layer 2: Real 3D extruded curved CAPTIONS sculpture behind portrait & headline */}
      <div className="cp-arc-stage" aria-hidden="true">
        <div className="cp-arc-scroll">
        <div className="cp-arc-layer">
          <svg
            className="cp-arc-svg"
            viewBox="0 0 1672 620"
            preserveAspectRatio="xMidYMin slice"
            focusable="false"
          >
            <defs>
              <linearGradient id="cp-arc-face" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#19151F" />
                <stop offset="48%" stopColor="#16131C" />
                <stop offset="86%" stopColor="#131018" />
                <stop offset="100%" stopColor="#0E0C12" />
              </linearGradient>
              <linearGradient id="cp-arc-rim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--arc-rim)" stopOpacity="0.61" />
                <stop offset="22%" stopColor="#8F76AA" stopOpacity="0.42" />
                <stop offset="58%" stopColor="#43374B" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#15121A" stopOpacity="0.04" />
              </linearGradient>
              <linearGradient id="cp-arc-wall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--arc-wall-light)" />
                <stop offset="32%" stopColor="var(--arc-wall-mid)" />
                <stop offset="70%" stopColor="#19151F" />
                <stop offset="100%" stopColor="#0E0C12" />
              </linearGradient>
              <filter id="cp-arc-glow" x="-12%" y="-12%" width="124%" height="124%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {ARC_GLYPHS.map((g) => (
              <g
                key={g.char}
                transform={`translate(${g.x}, ${g.y}) rotate(${g.rot}) skewX(-10) scale(${g.sx}, ${g.sy})`}
              >
                {EXTRUDE_STEPS.map((step) => {
                  const t = step / 10;
                  const ox = (g.dx * t).toFixed(1);
                  const oy = (g.dy * t).toFixed(1);
                  return (
                    <text
                      key={step}
                      x={ox}
                      y={oy}
                      textAnchor="middle"
                      className="cp-arc-svg-wall"
                      fill={step > 6 ? "var(--arc-wall-shadow)" : step > 3 ? "var(--arc-wall-mid)" : "url(#cp-arc-wall)"}
                      opacity={step === 10 ? 0.85 : 1}
                    >
                      {g.char}
                    </text>
                  );
                })}
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  className="cp-arc-svg-glow"
                  fill="none"
                  stroke="#9C80B2"
                  strokeWidth="2.8"
                  strokeOpacity="0.26"
                  filter="url(#cp-arc-glow)"
                >
                  {g.char}
                </text>
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  className="cp-arc-svg-face"
                  fill="url(#cp-arc-face)"
                  stroke="url(#cp-arc-rim)"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                >
                  {g.char}
                </text>
              </g>
            ))}
          </svg>
        </div>
        </div>
      </div>
      <div className="cp-shell cp-hero-grid">
        <h1>
          <span>Captions</span> <span>that</span> <span>stop the</span>{" "}
          <span>scroll.</span>
        </h1>
        <div className="cp-hero-cta-block">
          <p className="cp-hero-desc">
            Automatic captions for short videos. Edit, style, and download your clip.
          </p>
          <div className="cp-actions">
            <a className="cp-button cp-primary" href="/upload">
              Upload a clip
            </a>
            <a className="cp-button cp-secondary" href="/studio">
              Try the sample editor
            </a>
          </div>
          <p className="cp-hero-sample-note">No account needed for the sample</p>
        </div>
        <div className="cp-hero-player">
          <Player sample={samples[0]} label="Creator sample" style="Kinetic" hero keepVisibleCue />
        </div>
      </div>
    </section>
  );
}
