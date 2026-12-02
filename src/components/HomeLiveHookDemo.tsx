"use client";

import { useState } from "react";

type HookLookId = "podcast" | "tech" | "vlog";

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
    containerClass: "bg-[#15181F]/90 border border-white/15 px-4 py-2 rounded-xl",
    textClass: "text-[#F5F1E8] font-bold tracking-tight text-base sm:text-lg",
  },
  {
    id: "tech",
    label: "Tech Explainer",
    badge: "High-contrast slate",
    containerClass:
      "bg-[#0B1220]/95 border border-[#7C9BB8]/50 px-4 py-2 rounded-lg shadow-lg",
    textClass:
      "text-[#E2F1FF] font-extrabold uppercase tracking-wide text-sm sm:text-base",
  },
  {
    id: "vlog",
    label: "Vlog",
    badge: "Punchy creator pop",
    containerClass: "bg-[#FF5A1F] px-4 py-2 rounded-xl shadow-md",
    textClass: "text-[#0D0F12] font-black uppercase tracking-tight text-base sm:text-lg",
  },
];

export function HomeLiveHookDemo() {
  const [hookText, setHookText] = useState(
    "Most viewers scroll past in two seconds."
  );
  const [lookId, setLookId] = useState<HookLookId>("podcast");

  const activeLook =
    HOOK_LOOKS.find((l) => l.id === lookId) ?? HOOK_LOOKS[0];

  return (
    <section
      aria-label="Type your own hook demo"
      data-testid="home-live-hook-demo"
      className="mx-auto mt-10 max-w-4xl rounded-2xl border border-[#2A2520]/15 bg-[#FAF6F0] p-5 text-[#1B1714] shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-bold tracking-tight text-[#14110F] sm:text-lg">
            Type your own hook
          </h3>
          <p className="mt-0.5 text-xs text-[#574E46]">
            Local styling preview only — type any opening line and switch looks
            without uploading.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Hook caption look"
          className="inline-flex rounded-xl border border-[#2A2520]/15 bg-white p-0.5 text-xs"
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
                onClick={() => setLookId(look.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  active
                    ? "bg-[#1B1714] text-[#FAF6F0]"
                    : "text-[#574E46] hover:text-[#14110F]"
                }`}
              >
                {look.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="home-hook-input"
            className="text-xs font-semibold text-[#3B342E]"
          >
            Your opening caption line
          </label>
          <input
            id="home-hook-input"
            type="text"
            data-testid="home-hook-input"
            value={hookText}
            maxLength={90}
            onChange={(e) => setHookText(e.target.value)}
            placeholder="Type a short hook..."
            className="rounded-xl border border-[#2A2520]/20 bg-white px-3.5 py-2.5 text-sm text-[#14110F] placeholder:text-[#8A7F75] focus:border-[#FF5A1F] focus:outline-none"
          />
          <span className="text-[11px] text-[#6E6359]">
            Stays in your browser. Preserved when switching looks.
          </span>
        </div>

        <div
          data-testid="home-hook-preview"
          className="relative flex min-h-[120px] flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#171B22] via-[#101318] to-[#0B0D10] p-5 text-center"
        >
          <span className="absolute right-2.5 top-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-[#C5D0DF]">
            {activeLook.badge}
          </span>
          <div className={activeLook.containerClass}>
            <p className={activeLook.textClass}>
              {hookText.trim() || "Type a short hook above..."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
