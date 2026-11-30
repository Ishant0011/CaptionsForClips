"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "glass"
  | "outline";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const baseStyles =
  "inline-flex items-center justify-center gap-2 font-semibold transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none active:scale-[0.98] select-none";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent)] text-[var(--bg-void)] shadow-[0_4px_16px_rgba(var(--accent-rgb),0.3)] hover:shadow-[0_8px_24px_rgba(var(--accent-rgb),0.4)] hover:bg-[var(--accent-dim)] text-shadow-[0_1px_2px_rgba(0,0,0,0.1)]",
  secondary:
    "bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)]",
  ghost:
    "bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-interactive)]",
  danger:
    "bg-[var(--error)] text-white shadow-[0_4px_16px_rgba(255,61,74,0.3)] hover:shadow-[0_8px_24px_rgba(255,61,74,0.4)] hover:bg-[var(--error)]/90",
  glass:
    "bg-[var(--bg-glass)] backdrop-blur-md border border-[var(--border-glass)] text-[var(--text-primary)] hover:bg-[var(--bg-glass)]/80 hover:border-[var(--border-strong)]/50",
  outline:
    "bg-transparent border-2 border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
  xl: "h-14 px-8 text-lg gap-2.5",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      children,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        aria-busy={loading}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${fullWidth ? "w-full" : ""} ${className}`}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="shrink-0 flex" aria-hidden="true">{leftIcon}</span>
        ) : null}
        <span className="truncate">{children}</span>
        {!loading && rightIcon && (
          <span className="shrink-0 flex" aria-hidden="true">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";