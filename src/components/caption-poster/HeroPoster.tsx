"use client";

import { useRef } from "react";
import { Player } from "./Player";
import { samples } from "./media";

export function HeroPoster() {
  const light = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  return <section className="cp-hero" onPointerMove={(event) => {
    if (event.pointerType !== "mouse" || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    if (light.current) light.current.style.translate = `${x * 100}px ${y * 70}px`;
    if (glass.current) glass.current.style.translate = `${x * 28}px ${y * 20}px`;
  }} onPointerLeave={() => {
    if (light.current) light.current.style.translate = "";
    if (glass.current) glass.current.style.translate = "";
  }}>
    <link rel="preload" as="image" href="/home/caption-poster/01-hero-dance.webp" />
    <div className="cp-light-layer" ref={light} aria-hidden="true" />
    <div className="cp-glass-layer" ref={glass} aria-hidden="true" />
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
