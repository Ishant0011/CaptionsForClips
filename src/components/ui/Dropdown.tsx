"use client";

import { Fragment, type ReactNode, useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export interface DropdownOption {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
}

export interface DropdownProps {
  trigger?: ReactNode;
  options: DropdownOption[];
  onSelect?: (value: string) => void;
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  align?: "left" | "right";
  className?: string;
}

export function Dropdown({
  trigger,
  options,
  onSelect,
  placeholder,
  value,
  disabled = false,
  align = "left",
  className = "",
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [portalContent, setPortalContent] = useState<ReactNode>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPortalContent(
        <div
          ref={dropdownRef}
          className={cn(
            "fixed z-[var(--z-dropdown)] animate-in fade-in-0 zoom-in-95 duration-[var(--dur-fast)] ease-[var(--ease-gentle)]",
            align === "left" ? "left-0" : "right-0"
          )}
          style={{
            top: rect.bottom + 4,
            left: align === "left" ? rect.left : undefined,
            right: align === "right" ? window.innerWidth - rect.right : undefined,
            minWidth: rect.width,
          }}
          role="menu"
        >
          <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] py-1 min-w-[160px] max-h-[320px] overflow-auto">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="menuitem"
                disabled={option.disabled}
                onClick={() => {
                  if (!option.disabled) {
                    onSelect?.(option.value);
                    setIsOpen(false);
                  }
                }}
                className={cn(
                  "w-full px-3 py-2 text-left text-sm transition-colors duration-[var(--dur-instant)] flex items-center gap-2",
                  "focus-visible:outline-none focus-visible:bg-[var(--accent-soft)] focus-visible:text-[var(--accent)]",
                  "hover:bg-[var(--bg-interactive)]",
                  option.disabled && "opacity-50 cursor-not-allowed",
                  option.danger && "text-[var(--error)] hover:bg-[var(--error-soft)]",
                  option.value === value && "bg-[var(--accent-soft)] text-[var(--accent)]"
                )}
              >
                {option.icon && <span className="h-4 w-4 shrink-0" aria-hidden="true">{option.icon}</span>}
                <span className="flex-1 truncate">{option.label}</span>
                {option.value === value && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      );
    } else {
      setPortalContent(null);
    }
  }, [isOpen, options, value, onSelect, align]);

  return (
    <Fragment>
      <Button
        ref={triggerRef}
        variant="secondary"
        size="md"
        onClick={() => !disabled && setIsOpen((v) => !v)}
        disabled={disabled}
        rightIcon={<ChevronDown className="h-4 w-4" />}
        className={cn("w-full justify-between", className)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        {value ? (
          <>
            {selectedOption?.icon && <span className="h-4 w-4 shrink-0" aria-hidden="true">{selectedOption.icon}</span>}
            <span className="truncate flex-1">{selectedOption?.label || placeholder}</span>
          </>
        ) : (
          <span className="text-[var(--text-muted)]">{placeholder || "Select..."}</span>
        )}
      </Button>
      {portalContent && typeof window !== "undefined" && createPortal(portalContent, document.body)}
    </Fragment>
  );
}

export interface SelectProps extends Omit<DropdownProps, "trigger"> {
  label?: string;
  error?: string;
  name?: string;
}

export function Select({ label, error, name, className = "", ...props }: SelectProps) {
  const selectId = `select-${Math.random().toString(36).slice(2, 9)}`;
  const errorId = error ? `${selectId}-error` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          {label}
        </label>
      )}
      <Dropdown {...props} className={className} />
      {error && (
        <p id={errorId} className="mt-1.5 text-xs text-[var(--error)] flex items-center gap-1" role="alert">
          <span aria-hidden="true">⚠</span>
          {error}
        </p>
      )}
    </div>
  );
}