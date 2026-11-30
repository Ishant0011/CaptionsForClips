"use client";

import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "accent"
  | "success"
  | "warning"
  | "error"
  | "purple"
  | "outline";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]",
  accent: "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30",
  success: "bg-[var(--success-soft)] text-[var(--success)] border border-[var(--success)]/30",
  warning: "bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning)]/30",
  error: "bg-[var(--error-soft)] text-[var(--error)] border border-[var(--error)]/30",
  purple: "bg-[var(--purple-soft)] text-[var(--purple)] border border-[var(--purple)]/30",
  outline: "bg-transparent text-[var(--text-secondary)] border border-[var(--border-default)]",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-xs gap-1",
  md: "px-2.5 py-1 text-xs gap-1.5",
};

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ variant = "default", size = "md", dot = false, className = "", children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center font-medium rounded-[var(--radius-full)]",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-current shrink-0"
            aria-hidden="true"
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";