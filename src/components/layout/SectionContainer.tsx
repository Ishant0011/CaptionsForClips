"use client";

import { cn } from "@/lib/utils";
import { type ReactNode } from "react";

export interface SectionContainerProps {
  children: ReactNode;
  id?: string;
  className?: string;
  variant?: "default" | "narrow" | "full" | "split";
  padding?: "none" | "sm" | "md" | "lg" | "xl";
  background?: "none" | "void" | "deep" | "elevated" | "gradient" | "mesh";
  divider?: boolean;
  ariaLabel?: string;
}

export function SectionContainer({
  children,
  id,
  className = "",
  variant = "default",
  padding = "md",
  background = "none",
  divider = false,
  ariaLabel,
}: SectionContainerProps) {
  const variantStyles = {
    default: "mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8",
    narrow: "mx-auto max-w-[900px] px-4 sm:px-6 lg:px-8",
    full: "w-full px-4 sm:px-6 lg:px-8",
    split: "mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8",
  };

  const paddingStyles = {
    none: "",
    sm: "py-8 sm:py-12",
    md: "py-16 sm:py-20 lg:py-24",
    lg: "py-20 sm:py-28 lg:py-32",
    xl: "py-28 sm:py-36 lg:py-44",
  };

  const backgroundStyles = {
    none: "",
    void: "bg-[var(--bg-void)]",
    deep: "bg-[var(--bg-deep)]",
    elevated: "bg-[var(--bg-elevated)]",
    gradient: "bg-gradient-to-b from-[var(--bg-deep)] via-[var(--bg-elevated)] to-[var(--bg-deep)]",
    mesh: "relative bg-[var(--bg-deep)] before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_at_20%_0%,rgba(var(--accent-rgb),0.08)_0%,transparent_50%),radial-gradient(ellipse_at_80%_100%,rgba(var(--purple-rgb),0.06)_0%,transparent_50%)] before:pointer-events-none",
  };

  return (
    <section
      id={id}
      className={cn(
        "relative",
        variantStyles[variant],
        paddingStyles[padding],
        backgroundStyles[background],
        className
      )}
      aria-labelledby={ariaLabel ? undefined : id}
      role={ariaLabel ? "region" : undefined}
      aria-label={ariaLabel}
    >
      {background === "mesh" && (
        <div className="absolute inset-0 -z-10 opacity-50" aria-hidden="true">
          <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] rounded-full bg-[var(--accent)] blur-[150px] animate-pulse-slow" />
          <div className="absolute bottom-1/4 right-1/4 w-[300px] h-[300px] rounded-full bg-[var(--purple)] blur-[150px] animate-pulse-slow animation-delay-2000" />
        </div>
      )}
      {divider && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[1400px] h-px bg-gradient-to-r from-transparent via-[var(--border-default)] to-transparent" aria-hidden="true" />
      )}
      {children}
    </section>
  );
}