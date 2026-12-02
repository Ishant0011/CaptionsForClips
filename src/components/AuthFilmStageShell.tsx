"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import "./auth-film-stage.css";

interface AuthFilmStageShellProps {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
  stageKicker?: string;
  stageHeadline?: string;
  stageSubcopy?: string;
}

const AUTH_VARS = ["--auth-rx", "--auth-ry", "--auth-tx", "--auth-ty"];

export function AuthFilmStageShell({
  children,
  backHref = "/",
  backLabel = "Home",
  stageKicker = "Caption Studio",
  stageHeadline = "Frame every word before you export.",
  stageSubcopy = "Upload vertical clips, refine word timing, and render clean burned-in captions in one quiet darkroom.",
}: AuthFilmStageShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const pointerRef = useRef({ nx: 0, ny: 0 });

  const resetPointer = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const target = rootRef.current;
    if (!target) return;
    for (const v of AUTH_VARS) {
      target.style.removeProperty(v);
    }
  };

  useEffect(() => {
    const handleBlur = () => resetPointer();
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("blur", handleBlur);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      event.pointerType === "touch" ||
      !window.matchMedia("(prefers-reduced-motion: no-preference)").matches
    ) {
      return;
    }
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    pointerRef.current = {
      nx: clamp(((event.clientX - rect.left) / rect.width) * 2 - 1),
      ny: clamp(((event.clientY - rect.top) / rect.height) * 2 - 1),
    };
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const target = rootRef.current;
      if (!target) return;
      const { nx, ny } = pointerRef.current;
      target.style.setProperty("--auth-ry", `${(nx * 5).toFixed(2)}deg`);
      target.style.setProperty("--auth-rx", `${(-ny * 4).toFixed(2)}deg`);
      target.style.setProperty("--auth-tx", `${(nx * 16).toFixed(1)}px`);
      target.style.setProperty("--auth-ty", `${(ny * 12).toFixed(1)}px`);
    });
  };

  return (
    <div
      ref={rootRef}
      data-testid="auth-film-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      onPointerCancel={resetPointer}
      className="workspace-tone auth-stage-root"
    >
      {/* Decorative 3D suspended film frames — aria-hidden, pointer-events: none */}
      <div className="auth-stage-backdrop" aria-hidden="true">
        <div className="auth-stage-keylight" />
        <div className="auth-stage-floor" />
        <div className="auth-stage-scene">
          <div className="auth-film-plane auth-film-plane--far" />
          <div className="auth-film-plane auth-film-plane--mid" />
          <div className="auth-film-plane auth-film-plane--near" />
          <div className="auth-film-plane auth-film-plane--accent" />
        </div>
      </div>

      <header className="relative z-10 border-b border-[#3A2B24] bg-[#100D0B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" aria-label="ClipCaptions home">
            <ClipCaptionsLockup markSize={28} />
          </Link>

          <Link
            href={backHref}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#3A2B24] bg-[#171310] px-3.5 py-1.5 text-xs font-semibold text-[#C9B9AC] transition hover:border-[#5E4940] hover:text-[#FFF2E4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid min-h-[calc(100vh-65px)] max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-12">
        {/* Desktop left artwork stage copy — sits cleanly over the suspended 3D film frames */}
        <div className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-end lg:pr-6">
          <div className="max-w-md rounded-2xl border border-[#3A2B24]/85 bg-[#100D0B]/74 p-6 shadow-2xl backdrop-blur-md">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F6A14D]">
              {stageKicker}
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold leading-[1.08] tracking-tight text-[#FFF2E4]">
              {stageHeadline}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#C9B9AC]">
              {stageSubcopy}
            </p>
            <div className="mt-5 flex items-center gap-4 border-t border-[#3A2B24]/70 pt-4 text-xs text-[#C9B9AC]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#FF7658]" />
                Word-timed captions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F6A14D]" />
                9:16 burned-in MP4
              </span>
            </div>
          </div>
        </div>

        {/* Physically steady form surface on desktop right / centered on mobile */}
        <div className="flex w-full justify-center lg:col-span-6 lg:justify-end">
          {children}
        </div>
      </main>
    </div>
  );
}
