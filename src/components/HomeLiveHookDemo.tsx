"use client";

import { useState } from "react";

type HookLookId = "podcast" | "tech" | "vlog";

const DEFAULT_HOOK = "Here’s the part everyone skips.";

const HOOK_LOOKS: Array<{
  id: HookLookId;
  label: string;
}> = [
  { id: "podcast", label: "Podcast" },
  { id: "tech", label: "Tech Explainer" },
  { id: "vlog", label: "Vlog" },
];

export function HomeLiveHookDemo() {
  const [hookText, setHookText] = useState(DEFAULT_HOOK);
  const [lookId, setLookId] = useState<HookLookId>("podcast");
  const [feedback, setFeedback] = useState("Preview stays in your browser.");

  const activeLook =
    HOOK_LOOKS.find((l) => l.id === lookId) ?? HOOK_LOOKS[0];
  const isModified = hookText !== DEFAULT_HOOK;

  return (
    <details
      className="cp-hook-disclosure"
      data-testid="home-live-hook-demo"
      open
    >
      <summary className="cp-hook-summary">
        <span>Try your own line</span>
        <span className="cp-hook-summary-hint">Optional local line preview</span>
      </summary>

      <div className="cp-hook-card" aria-label="Try your own line demo">
        <div className="cp-hook-head">
          <div>
            <h3>Try your own line</h3>
            <p>
              Type any opening caption and switch styles — your words stay intact across presets.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Caption line style"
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
                    setFeedback(`Previewing ${look.label}.`);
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
              placeholder="Type a short line..."
              className="cp-hook-input"
            />
            <div className="cp-hook-meta-row">
              <span className="cp-hook-status" role="status" aria-live="polite">
                {feedback}
              </span>
              <button
                type="button"
                className="cp-hook-reset"
                disabled={!isModified}
                onClick={() => {
                  setHookText(DEFAULT_HOOK);
                  setFeedback("Default line restored.");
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
            <div className={`cp-hook-plate cp-hook-plate--${activeLook.id}`}>
              <p className={`cp-hook-text cp-hook-text--${activeLook.id}`}>
                {hookText.trim() || "Type a short line above..."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </details>
  );
}
