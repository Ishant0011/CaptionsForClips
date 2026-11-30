"use client";

import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface SeparatorProps extends HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
  variant?: "default" | "strong" | "dashed" | "gradient";
  className?: string;
}

export const Separator = forwardRef<HTMLDivElement, SeparatorProps>(
  ({ orientation = "horizontal", variant = "default", className = "", ...props }, ref) => {
    const variantStyles = {
      default: "bg-[var(--border-subtle)]",
      strong: "bg-[var(--border-default)]",
      dashed: "bg-[var(--border-subtle)] border-t-[1px] border-dashed",
      gradient: "bg-gradient-to-r from-transparent via-[var(--border-default)] to-transparent",
    };

    const orientationStyles = {
      horizontal: "w-full h-px",
      vertical: "h-full w-px",
    };

    return (
      <div
        ref={ref}
        role="separator"
        aria-orientation={orientation}
        className={cn(orientationStyles[orientation], variantStyles[variant], className)}
        {...props}
      />
    );
  }
);

Separator.displayName = "Separator";