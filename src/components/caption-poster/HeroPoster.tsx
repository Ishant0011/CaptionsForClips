"use client";

import { useEffect, useRef } from "react";
import { Player } from "./Player";
import { samples } from "./media";

export function HeroPoster() {
  const heroRef = useRef<HTMLElement>(null);
  const inViewRef = useRef(true);
  const frame = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        inViewRef.current = visible;
        if (!visible) {
          cancelAnimationFrame(frame.current);
          frame.current = 0;
          for (const variable of ["--spot-x", "--spot-y", "--glass-x", "--glass-y"]) {
            el.style.removeProperty(variable);
          }
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  return <section ref={heroRef} className="cp-hero" onPointerMove={(event) => {
    if (!inViewRef.current || event.pointerType !== "mouse" || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const hero = event.currentTarget;
    const bounds = hero.getBoundingClientRect();
    const clamp = (value: number) => Math.min(1, Math.max(-1, value));
    pointer.current = {
      x: clamp(2 * (event.clientX - bounds.left) / bounds.width - 1),
      y: clamp(2 * (event.clientY - bounds.top) / bounds.height - 1),
    };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      hero.style.setProperty("--spot-x", `${(pointer.current.x * 12).toFixed(1)}px`);
      hero.style.setProperty("--spot-y", `${(pointer.current.y * 10).toFixed(1)}px`);
      hero.style.setProperty("--glass-x", `${(pointer.current.x * 5).toFixed(1)}px`);
      hero.style.setProperty("--glass-y", `${(pointer.current.y * 4).toFixed(1)}px`);
    });
  }} onPointerLeave={(event) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    for (const variable of ["--spot-x", "--spot-y", "--glass-x", "--glass-y"]) {
      event.currentTarget.style.removeProperty(variable);
    }
  }}>
    <link rel="preload" as="image" href="/home/caption-poster/01-hero-dance.webp" />
    <link rel="preload" as="font" type="font/ttf" href="/fonts/BarlowCondensed-Bold.ttf" crossOrigin="anonymous" />
    <div className="cp-light-layer" aria-hidden="true" />
    <div className="cp-glass-layer" aria-hidden="true" />
    <div className="cp-shell cp-hero-grid">
      <h1><span>Captions</span>{" "}<span>that</span>{" "}<span>stop the</span>{" "}<span>scroll.</span></h1>
      <p>Turn speech into animated captions for Shorts, Reels, and TikToks.</p>
      <div className="cp-actions">
        <a className="cp-button cp-primary" href="/upload">Upload a clip</a>
        <a className="cp-button" href="/studio">Try the editor</a>
      </div>
      <div className="cp-hero-player"><Player sample={samples[0]} label="Dance sample" style="Kinetic" hero /></div>
    </div>
  </section>;
}
