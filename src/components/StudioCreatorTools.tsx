"use client";

import { useMemo, useState } from "react";
import { Sparkles, X } from "lucide-react";
import {
  POWER_WORD_EMOJIS,
  type EditorCue,
  type PowerWordEffect,
} from "@/lib/caption-editor";

/* -------------------------------------------------------------------------- */
/* Phase 2B #5: Manual Power Words & Emoji Selector                           */
/* -------------------------------------------------------------------------- */

interface StudioPowerWordsBarProps {
  cue: EditorCue;
  onUpdateWordEffect: (
    cueId: string,
    wordId: string,
    effect: PowerWordEffect | null
  ) => void;
}

export function StudioPowerWordsBar({
  cue,
  onUpdateWordEffect,
}: StudioPowerWordsBarProps) {
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);

  if (cue.timing_mode !== "word" || cue.words.length === 0) {
    return null;
  }

  const activeWord =
    cue.words.find((w) => w.id === selectedWordId) ?? null;
  const activeEffect = activeWord ? cue.wordEffects?.[activeWord.id] : undefined;

  return (
    <div
      data-testid="power-words-panel"
      className="rounded-xl border border-ink/10 bg-page p-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink">
          Power words &amp; emoji
        </span>
        <span className="text-[10px] text-ink-muted">
          Click a word to style it
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {cue.words.map((w) => {
          const fx = cue.wordEffects?.[w.id];
          const isSelected = selectedWordId === w.id;
          return (
            <button
              key={w.id}
              type="button"
              data-testid={`power-word-chip-${w.id}`}
              aria-pressed={isSelected}
              onClick={() =>
                setSelectedWordId((prev) => (prev === w.id ? null : w.id))
              }
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                isSelected
                  ? "border-accent bg-accent text-page font-semibold"
                  : fx
                    ? "border-accent/55 bg-accent-soft text-accent-hover"
                    : "border-ink/12 bg-inset text-ink-secondary hover:border-ink/25 hover:text-ink"
              }`}
            >
              <span>{w.text}</span>
              {fx?.effect === "emoji" && fx.emoji ? ` ${fx.emoji}` : ""}
              {fx?.effect === "accent" ? " · Accent" : ""}
              {fx?.effect === "pop" ? " · Pop" : ""}
            </button>
          );
        })}
      </div>

      {activeWord && (
        <div
          data-testid="power-word-controls"
          className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-ink/8 pt-2"
        >
          <button
            type="button"
            data-testid="power-word-effect-accent"
            onClick={() =>
              onUpdateWordEffect(cue.id, activeWord.id, { effect: "accent" })
            }
            className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
              activeEffect?.effect === "accent"
                ? "border-accent bg-accent text-page"
                : "border-ink/12 bg-inset text-ink-secondary hover:text-ink"
            }`}
          >
            Accent color
          </button>
          <button
            type="button"
            data-testid="power-word-effect-pop"
            onClick={() =>
              onUpdateWordEffect(cue.id, activeWord.id, { effect: "pop" })
            }
            className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
              activeEffect?.effect === "pop"
                ? "border-accent bg-accent text-page"
                : "border-ink/12 bg-inset text-ink-secondary hover:text-ink"
            }`}
          >
            Scale pop
          </button>
          <div className="inline-flex items-center gap-1">
            {POWER_WORD_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                aria-label={`Add ${em} emoji`}
                onClick={() =>
                  onUpdateWordEffect(cue.id, activeWord.id, {
                    effect: "emoji",
                    emoji: em,
                  })
                }
                className={`rounded border px-1.5 py-0.5 text-xs ${
                  activeEffect?.effect === "emoji" && activeEffect.emoji === em
                    ? "border-accent bg-accent-soft"
                    : "border-ink/10 bg-inset hover:border-ink/25"
                }`}
              >
                {em}
              </button>
            ))}
          </div>
          {activeEffect && (
            <button
              type="button"
              data-testid="power-word-remove-btn"
              onClick={() => onUpdateWordEffect(cue.id, activeWord.id, null)}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <X className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Phase 2B #7: Bilingual Secondary Line Input                                */
/* -------------------------------------------------------------------------- */

interface StudioBilingualCueInputProps {
  cue: EditorCue;
  onChangeTranslation: (cueId: string, nextTranslation: string) => void;
}

export function StudioBilingualCueInput({
  cue,
  onChangeTranslation,
}: StudioBilingualCueInputProps) {
  const val = cue.translation ?? "";
  return (
    <div
      data-testid="bilingual-cue-editor"
      className="rounded-xl border border-ink/10 bg-page p-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`cue-translation-${cue.id}`}
          className="text-[11px] font-semibold text-ink"
        >
          Translation line
        </label>
        {!val.trim() && (
          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
            Missing translation
          </span>
        )}
      </div>
      <input
        id={`cue-translation-${cue.id}`}
        type="text"
        data-testid="cue-translation-input"
        value={val}
        maxLength={240}
        onChange={(e) => onChangeTranslation(cue.id, e.target.value)}
        placeholder="Add secondary translation line for this cue..."
        className="mt-1.5 w-full rounded-lg border border-ink/12 bg-inset px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Phase 3 #9: Guest Sample Prepared AI Examples (zero live provider calls)   */
/* -------------------------------------------------------------------------- */

export interface GuestAiDemo {
  id: "filler" | "hinglish" | "hook";
  title: string;
  badge: string;
  description: string;
  apply: (cues: EditorCue[]) => EditorCue[];
  sampleBefore: string;
  sampleAfter: string;
}

export const GUEST_AI_EXAMPLES: GuestAiDemo[] = [
  {
    id: "filler",
    title: "Filler-word cleanup",
    badge: "Prepared demo",
    description: "Tightens spoken fillers while preserving timing.",
    sampleBefore: "So, um, most creators lose viewers in two seconds.",
    sampleAfter: "Most creators lose viewers in two seconds.",
    apply: (cues) =>
      cues.map((c) => ({
        ...c,
        text: c.text
          .replace(/\b(um|uh|like,|you know,)\s*/gi, "")
          .replace(/\s{2,}/g, " ")
          .trim() || c.text,
      })),
  },
  {
    id: "hinglish",
    title: "Hinglish subtitle line",
    badge: "Prepared demo",
    description: "Adds a Hinglish bilingual line below the first cue.",
    sampleBefore: "Captions that stop the scroll.",
    sampleAfter: "Aise captions jo scroll rok dein.",
    apply: (cues) =>
      cues.map((c, idx) =>
        idx === 0
          ? { ...c, translation: "Aise captions jo scroll rok dein." }
          : idx === 1
            ? { ...c, translation: "Har word timing ke saath sync hota hai." }
            : c
      ),
  },
  {
    id: "hook",
    title: "Hook rewrite",
    badge: "Prepared demo",
    description: "Sharpens the opening line for higher retention.",
    sampleBefore: "Here is a quick tip about captions.",
    sampleAfter: "Stop losing viewers before second three.",
    apply: (cues) =>
      cues.map((c, idx) =>
        idx === 0
          ? { ...c, text: "Stop losing viewers before second three." }
          : c
      ),
  },
];

interface StudioGuestAiExamplesProps {
  cues: EditorCue[];
  onApplyDemo: (demo: GuestAiDemo) => void;
}

export function StudioGuestAiExamples({
  cues,
  onApplyDemo,
}: StudioGuestAiExamplesProps) {
  const [selectedId, setSelectedId] = useState<GuestAiDemo["id"]>("filler");
  const active =
    GUEST_AI_EXAMPLES.find((d) => d.id === selectedId) ?? GUEST_AI_EXAMPLES[0];

  return (
    <div
      data-testid="guest-ai-examples"
      className="rounded-xl border border-ink/12 bg-page p-3 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <span>Try an AI example</span>
        </span>
        <span className="rounded bg-inset px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
          Prepared demo · Local only
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {GUEST_AI_EXAMPLES.map((demo) => (
          <button
            key={demo.id}
            type="button"
            data-testid={`guest-ai-demo-${demo.id}`}
            onClick={() => setSelectedId(demo.id)}
            className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
              selectedId === demo.id
                ? "border-accent bg-accent-soft text-accent-hover"
                : "border-ink/10 bg-inset text-ink-secondary hover:text-ink"
            }`}
          >
            {demo.title}
          </button>
        ))}
      </div>

      <div className="mt-2 space-y-1 rounded-lg border border-ink/8 bg-inset px-2.5 py-2 text-[11px]">
        <p className="text-ink-muted line-through">{active.sampleBefore}</p>
        <p className="font-medium text-ink">{active.sampleAfter}</p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[10px] text-ink-muted">{active.description}</span>
        <button
          type="button"
          data-testid="apply-guest-ai-demo-btn"
          disabled={cues.length === 0}
          onClick={() => onApplyDemo(active)}
          className="shrink-0 rounded-lg bg-[#FEF8E6] px-2.5 py-1 text-[11px] font-semibold text-[#100E13] transition hover:bg-white disabled:opacity-45"
        >
          Apply
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Phase 4 #13: Local Timeline Pacing Heatmap (WPS from trustworthy timings)  */
/* -------------------------------------------------------------------------- */

interface StudioPacingHeatmapProps {
  cues: EditorCue[];
  clipDurationMs: number;
  onSeekToMs: (ms: number) => void;
}

export function StudioPacingHeatmap({
  cues,
  clipDurationMs,
  onSeekToMs,
}: StudioPacingHeatmapProps) {
  const segments = useMemo(() => {
    const safeDur = Math.max(1000, clipDurationMs);
    return cues.map((cue) => {
      const durSec = Math.max(0.1, (cue.end_ms - cue.start_ms) / 1000);
      const hasTiming = cue.timing_mode === "word" && cue.words.length > 0;
      const wps = hasTiming ? cue.words.length / durSec : null;
      const band: "slow" | "steady" | "fast" | "unknown" =
        wps === null
          ? "unknown"
          : wps < 2.0
            ? "slow"
            : wps <= 3.5
              ? "steady"
              : "fast";
      return {
        id: cue.id,
        startMs: cue.start_ms,
        leftPct: Math.max(0, Math.min(98, (cue.start_ms / safeDur) * 100)),
        widthPct: Math.max(
          2,
          Math.min(100, ((cue.end_ms - cue.start_ms) / safeDur) * 100)
        ),
        wps,
        band,
        text: cue.text,
      };
    });
  }, [cues, clipDurationMs]);

  return (
    <div
      data-testid="timeline-pacing-heatmap"
      className="rounded-xl border border-ink/10 bg-page p-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink">
          Speaking-rate heatmap
        </span>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-[#B69ED8]/75" />
            Slow (&lt;2 w/s)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-emerald-400/75" />
            Steady
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-amber-400/85" />
            Fast (&gt;3.5 w/s)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-white/20" />
            No word timing
          </span>
        </div>
      </div>

      <div className="relative mt-2 h-6 w-full overflow-hidden rounded-lg border border-ink/10 bg-inset">
        {segments.map((seg) => (
          <button
            key={seg.id}
            type="button"
            onClick={() => onSeekToMs(seg.startMs)}
            title={
              seg.wps !== null
                ? `${seg.wps.toFixed(1)} words/s (${seg.band}) — ${seg.text}`
                : `Timing unavailable — ${seg.text}`
            }
            style={{
              left: `${seg.leftPct}%`,
              width: `${seg.widthPct}%`,
            }}
            className={`absolute inset-y-0.5 rounded-sm transition hover:brightness-125 ${
              seg.band === "slow"
                ? "bg-[#B69ED8]/70"
                : seg.band === "steady"
                  ? "bg-emerald-400/70"
                  : seg.band === "fast"
                    ? "bg-amber-400/80"
                    : "bg-white/20"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
