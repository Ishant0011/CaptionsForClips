"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookA,
  Check,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { EditorCue } from "@/lib/caption-editor";
import type { GeminiTimestampSuggestion } from "@/lib/gemini";

interface BrandDictionaryTerm {
  id: string;
  spoken_term: string;
  preferred_term: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatSec(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/* -------------------------------------------------------------------------- */
/* Phase 4 #15: Personal Brand Dictionary (Signed-in, owner-isolated)         */
/* -------------------------------------------------------------------------- */

interface StudioBrandDictionaryProps {
  cues: EditorCue[];
  onAcceptMatch: (cueId: string, nextText: string) => void;
}

export function StudioBrandDictionary({
  cues,
  onAcceptMatch,
}: StudioBrandDictionaryProps) {
  const [terms, setTerms] = useState<BrandDictionaryTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [spoken, setSpoken] = useState("");
  const [preferred, setPreferred] = useState("");
  const [saving, setSaving] = useState(false);
  const [skippedKeys, setSkippedKeys] = useState<Record<string, boolean>>({});

  const loadTerms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dictionary", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load brand dictionary.");
        return;
      }
      setTerms(Array.isArray(data.terms) ? data.terms : []);
    } catch {
      setError("Network error while loading brand dictionary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTerms();
  }, [loadTerms]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spoken.trim() || !preferred.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dictionary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spokenTerm: spoken.trim(),
          preferredTerm: preferred.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not add term.");
        return;
      }
      setTerms((prev) => [data.term as BrandDictionaryTerm, ...prev]);
      setSpoken("");
      setPreferred("");
    } catch {
      setError("Network error while saving term.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/dictionary/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not delete term.");
        return;
      }
      setTerms((prev) => prev.filter((t) => t.id !== id));
    } catch {
      setError("Network error while deleting term.");
    }
  };

  const suggestions = useMemo(() => {
    const out: Array<{
      key: string;
      cueId: string;
      before: string;
      after: string;
      termLabel: string;
    }> = [];
    for (const cue of cues) {
      for (const term of terms) {
        const re = new RegExp(`\\b${escapeRegExp(term.spoken_term)}\\b`, "gi");
        if (!re.test(cue.text)) continue;
        const after = cue.text.replace(re, term.preferred_term);
        if (after === cue.text) continue;
        const key = `${cue.id}:${term.id}`;
        if (skippedKeys[key]) continue;
        out.push({
          key,
          cueId: cue.id,
          before: cue.text,
          after,
          termLabel: `${term.spoken_term} → ${term.preferred_term}`,
        });
      }
    }
    return out.slice(0, 8);
  }, [cues, terms, skippedKeys]);

  return (
    <div
      data-testid="brand-dictionary-panel"
      className="rounded-xl border border-ink/12 bg-page p-3 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <BookA className="h-3.5 w-3.5 text-accent" />
          <span>Brand dictionary</span>
        </span>
        <span className="text-[10px] text-ink-muted">
          Saved to your account
        </span>
      </div>

      {error && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <form onSubmit={(e) => void handleAdd(e)} className="mt-2 flex gap-1.5">
        <input
          type="text"
          value={spoken}
          onChange={(e) => setSpoken(e.target.value)}
          placeholder="Heard as (e.g. sub tide)"
          maxLength={80}
          className="min-w-0 flex-1 rounded-lg border border-ink/12 bg-inset px-2 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
        />
        <input
          type="text"
          value={preferred}
          onChange={(e) => setPreferred(e.target.value)}
          placeholder="Spell as (e.g. Subtide)"
          maxLength={80}
          className="min-w-0 flex-1 rounded-lg border border-ink/12 bg-inset px-2 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !spoken.trim() || !preferred.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FEF8E6] px-2.5 py-1 text-[11px] font-semibold text-[#100E13] transition hover:bg-white disabled:opacity-45"
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Plus className="h-3 w-3" />
          )}
          <span>Add</span>
        </button>
      </form>

      {loading ? (
        <p className="mt-2 text-[11px] text-ink-muted">Loading terms...</p>
      ) : terms.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {terms.map((t) => (
            <span
              key={t.id}
              className="inline-flex items-center gap-1 rounded-md border border-ink/10 bg-inset px-2 py-0.5 text-[10px] text-ink-secondary"
            >
              <span>
                {t.spoken_term} &rarr;{" "}
                <strong className="text-ink">{t.preferred_term}</strong>
              </span>
              <button
                type="button"
                aria-label={`Remove ${t.spoken_term}`}
                onClick={() => void handleDelete(t.id)}
                className="text-ink-muted hover:text-rose-300"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-ink-muted">
          Add brand names, products, or Hinglish spellings to spot fixes across
          your projects.
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="mt-2.5 space-y-1.5 border-t border-ink/8 pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
            Review matches ({suggestions.length})
          </p>
          {suggestions.map((s) => (
            <div
              key={s.key}
              className="rounded-lg border border-ink/10 bg-inset px-2.5 py-2 text-[11px]"
            >
              <p className="text-ink-muted line-through">{s.before}</p>
              <p className="font-medium text-ink">{s.after}</p>
              <div className="mt-1.5 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSkippedKeys((prev) => ({ ...prev, [s.key]: true }))
                  }
                  className="rounded border border-ink/12 px-2 py-0.5 text-[10px] text-ink-secondary hover:text-ink"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => onAcceptMatch(s.cueId, s.after)}
                  className="inline-flex items-center gap-1 rounded bg-[#FEF8E6] px-2 py-0.5 text-[10px] font-semibold text-[#100E13] hover:bg-white"
                >
                  <Check className="h-3 w-3" />
                  <span>Accept</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Phase 4 #14: Hook Check & Best Moment (Signed-in Gemini Integration)       */
/* -------------------------------------------------------------------------- */

interface StudioHookMomentsPanelProps {
  projectId: string;
  projectTitle: string;
  cues: EditorCue[];
  onSeekToMs: (ms: number) => void;
  onApplyHookText: (suggestedText: string) => void;
}

export function StudioHookMomentsPanel({
  projectId,
  projectTitle,
  cues,
  onSeekToMs,
  onApplyHookText,
}: StudioHookMomentsPanelProps) {
  const [loadingAction, setLoadingAction] = useState<
    "hook-check" | "best-moment" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GeminiTimestampSuggestion[]>(
    []
  );
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});

  const runAnalysis = async (action: "hook-check" | "best-moment") => {
    if (cues.length === 0 || loadingAction) return;
    setLoadingAction(action);
    setError(null);
    setDismissed({});
    try {
      const res = await fetch("/api/ai/captions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          projectId,
          projectTitle,
          cues: cues.map((c) => ({
            id: c.id,
            start_ms: c.start_ms,
            end_ms: c.end_ms,
            text: c.text,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not analyze transcript right now.");
        return;
      }
      setSummary(typeof data.summary === "string" ? data.summary : null);
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch {
      setError("Network error while contacting Gemini.");
    } finally {
      setLoadingAction(null);
    }
  };

  const visible = suggestions.filter((s) => !dismissed[s.id]);

  return (
    <div
      data-testid="hook-moments-panel"
      className="rounded-xl border border-ink/12 bg-page p-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <span>Hook Check &amp; Best Moment</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="run-hook-check-btn"
            disabled={loadingAction !== null || cues.length === 0}
            onClick={() => void runAnalysis("hook-check")}
            className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-accent/60 disabled:opacity-45"
          >
            {loadingAction === "hook-check" && (
              <Loader2 className="h-3 w-3 animate-spin" />
            )}
            <span>Hook Check (0–3s)</span>
          </button>
          <button
            type="button"
            data-testid="run-best-moment-btn"
            disabled={loadingAction !== null || cues.length === 0}
            onClick={() => void runAnalysis("best-moment")}
            className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-inset px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-accent/60 disabled:opacity-45"
          >
            {loadingAction === "best-moment" && (
              <Loader2 className="h-3 w-3 animate-spin" />
            )}
            <span>Best Moment</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {summary && (
        <p className="mt-2 text-[11px] text-ink-secondary">{summary}</p>
      )}

      {visible.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {visible.map((s) => (
            <div
              key={s.id}
              className="rounded-lg border border-ink/10 bg-inset px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink">{s.title}</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  {formatSec(s.start_ms)}–{formatSec(s.end_ms)}
                </span>
              </div>
              <p className="mt-0.5 text-ink-secondary">{s.reason}</p>
              {s.suggestedText && (
                <p className="mt-1 rounded bg-page px-2 py-1 font-medium text-ink">
                  &ldquo;{s.suggestedText}&rdquo;
                </p>
              )}
              <div className="mt-1.5 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => onSeekToMs(s.start_ms)}
                  className="inline-flex items-center gap-1 rounded border border-ink/15 bg-page px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-accent/60"
                >
                  <Play className="h-2.5 w-2.5" />
                  <span>Preview</span>
                </button>
                {s.suggestedText && (
                  <button
                    type="button"
                    onClick={() => onApplyHookText(s.suggestedText!)}
                    className="rounded bg-[#FEF8E6] px-2 py-0.5 text-[10px] font-semibold text-[#100E13] hover:bg-white"
                  >
                    Apply to opening
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Dismiss suggestion"
                  onClick={() =>
                    setDismissed((prev) => ({ ...prev, [s.id]: true }))
                  }
                  className="rounded p-0.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
