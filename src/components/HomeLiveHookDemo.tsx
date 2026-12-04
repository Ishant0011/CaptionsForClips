"use client";

import { useState } from "react";

type HookLookId = "podcast" | "tech" | "vlog";

const DEFAULT_HOOK = "Most viewers scroll past in two seconds.";

const HOOK_LOOKS: Array<{
  id: HookLookId;
  label: string;
  badge: string;
}> = [
  { id: "podcast", label: "Podcast", badge: "Warm studio plate" },
  { id: "tech", label: "Tech Explainer", badge: "High-contrast slate" },
  { id: "vlog", label: "Vlog", badge: "Punchy creator pop" },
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
          data-look={activeLook.id}
          className="cp-hook-preview"
        >
          <span className="cp-hook-badge">{activeLook.badge}</span>
          <div className={`cp-hook-plate cp-hook-plate--${activeLook.id}`}>
            <p className={`cp-hook-text cp-hook-text--${activeLook.id}`}>
              {hookText.trim() || "Type a short hook above..."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
