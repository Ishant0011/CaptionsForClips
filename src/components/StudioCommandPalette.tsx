"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Command, Search, X } from "lucide-react";

export interface CommandPaletteAction {
  id: string;
  label: string;
  category: string;
  keywords?: string;
  onSelect: () => void;
}

interface StudioCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: CommandPaletteAction[];
}

export function StudioCommandPalette({
  open,
  onClose,
  actions,
}: StudioCommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.keywords && a.keywords.toLowerCase().includes(q))
    );
  }, [actions, query]);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setQuery("");
    setActiveIndex(0);
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(raf);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) prev.focus();
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
      return;
    }
    if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      const chosen = filtered[activeIndex];
      onClose();
      chosen.onSelect();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      data-testid="studio-command-palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-3 pt-[12vh] backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/12 bg-[#14181F] text-[#ECEFF4] shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[#8D99AB]" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to cue, apply motion, open Export..."
            className="w-full bg-transparent text-sm text-[#F3F5F8] placeholder:text-[#78859A] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-[#8D99AB] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[#8D99AB]">
              No matching Studio commands.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`command-item-${item.id}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onClose();
                    item.onSelect();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#222B37] text-white"
                      : "text-[#C5D0DF] hover:bg-white/5"
                  }`}
                >
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-[#8D99AB]">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-[#101319] px-3.5 py-2 text-[10px] text-[#7D8A9E]">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>Arrows to navigate · Enter to run · Esc to close</span>
          </span>
        </div>
      </div>
    </div>
  );
}
