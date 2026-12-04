"use client";

import { useState } from "react";

type HookLookId = "podcast" | "tech" | "vlog";

const DEFAULT_HOOK = "Most viewers scroll past in two seconds.";

const HOOK_LOOKS: Array<{
  id: HookLookId;
  label: string;
  badge: string;
  containerClass: string;
  textClass: string;
}> = [
  {
    id: "podcast",
    label: "Podcast",
    badge: "Warm studio plate",
    containerClass: "bg-[#19151F]/92 border border-[#FEF8E8]/15 px-4 py-2 rounded-xl",
    textClass: "text-[#FEF8E8] font-bold tracking-tight text-base sm:text-lg",
  },
  {
    id: "tech",
    label: "Tech Explainer",
    badge: "High-contrast slate",
    containerClass:
      "bg-[#101420]/95 border border-[#B59ED8]/45 px-4 py-2 rounded-lg shadow-lg",
    textClass:
      "text-[#EEF0FF] font-extrabold uppercase tracking-wide text-sm sm:text-base",
  },
  {
    id: "vlog",
    label: "Vlog",
    badge: "Punchy creator pop",
    containerClass: "bg-[#B59ED8] px-4 py-2 rounded-xl shadow-md",
    textClass: "text-[#151019] font-black uppercase tracking-tight text-base sm:text-lg",
  },
];

export function HomeLiveHookDemo() {
  const [hookText, setHookText] = useState(DEFAULT_HOOK);
  const [lookId, setLookId] = useState<HookLookId>("podcast");
  const [feedback, setFeedback] = useState("Local preview ready.");

  const activeLook =
    HOOK_LOOKS.find((l) => l.id === lookId) ?? HOOK_LOOKS[0];
  const isModified = hookText !== DEFAULT_HOOK;

  return (
    <section
      aria-label="Type your own hook demo"
      data-testid="home-live-hook-demo"
      className="cp-hook-card"
    >
      <div className="cp-hook-head">
        <div>
          <h3>Type your own hook</h3>
          <p>
            Test any opening line in your browser — your text stays intact as you switch creator looks.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Hook caption look"
          className="cp-hook-radiogroup"
        >
          {HOOK_LOOKS.map((look) => {
            const active = look.id === lookId;
            return (
              <button
                key={look.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`hook-look-${look.id}`}
                onClick={() => {
                  setLookId(look.id);
                  setFeedback(`Previewing ${look.label} look.`);
                }}
                className={active ? "cp-hook-pill is-active" : "cp-hook-pill"}
              >
                {look.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cp-hook-grid">
        <div className="cp-hook-input-col">
          <div className="cp-hook-label-row">
            <label htmlFor="home-hook-input">Your opening caption line</label>
            <span className="cp-hook-count" aria-hidden="true">
              {hookText.length}/90
            </span>
          </div>
          <input
            id="home-hook-input"
            type="text"
            data-testid="home-hook-input"
            value={hookText}
            maxLength={90}
            onChange={(e) => {
              setHookText(e.target.value);
              setFeedback("Live preview updated.");
            }}
            placeholder="Type a short hook..."
            className="cp-hook-input"
          />
          <div className="cp-hook-meta-row">
            <span className="cp-hook-status" role="status" aria-live="polite">
              {feedback} Stays local in your browser.
            </span>
            <button
              type="button"
              className="cp-hook-reset"
              disabled={!isModified}
              onClick={() => {
                setHookText(DEFAULT_HOOK);
                setFeedback("Default hook restored.");
              }}
            >
              Reset
            </button>
          </div>
        </div>

        <div
          data-testid="home-hook-preview"
          className="relative flex min-h-[124px] flex-col items-center justify-center rounded-xl border border-[#383043] bg-gradient-to-br from-[#1A1522] via-[#131018] to-[#0C0B10] p-5 text-center"
        >
          <span className="absolute right-2.5 top-2 rounded bg-[#B59ED8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D6C9EE]">
            {activeLook.badge}
          </span>
          <div className={activeLook.containerClass}>
            <p className={`!m-0 ${activeLook.textClass}`}>
              {hookText.trim() || "Type a short hook above..."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
