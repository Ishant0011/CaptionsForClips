"use client";

import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
}

const sizeStyles = {
  sm: "w-8 h-5",
  md: "w-11 h-6",
  lg: "w-14 h-7",
};

const thumbSizes = {
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-6 h-6",
};

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ label, description, size = "md", className = "", id, disabled = false, ...props }, ref) => {
    const switchId = id || `switch-${Math.random().toString(36).slice(2, 9)}`;

    return (
      <label className={cn("flex items-start gap-3 cursor-pointer", className)}>
        <div className="relative flex-shrink-0 mt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={switchId}
            disabled={disabled}
            className="peer absolute opacity-0 w-full h-full cursor-pointer z-10"
            {...props}
          />
          <div
            className={cn(
              "relative rounded-full transition-all duration-[var(--dur-fast)] ease-[var(--ease-spring)]",
              "bg-[var(--border-default)]",
              "peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-glow)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--bg-void)]",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "peer-checked:bg-[var(--accent)] peer-checked:shadow-[0_0_12px_rgba(var(--accent-rgb),0.4)]",
              sizeStyles[size]
            )}
            aria-hidden="true"
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 rounded-full bg-[var(--bg-void)] transition-transform duration-[var(--dur-fast)] ease-[var(--ease-spring)]",
                "peer-checked:translate-x-full",
                "shadow-[var(--shadow-sm)]",
                thumbSizes[size]
              )}
              aria-hidden="true"
            />
          </div>
        </div>
        {(label || description) && (
          <div className="min-w-0">
            {label && (
              <span className={cn("block text-sm font-medium text-[var(--text-primary)]", disabled && "opacity-50")}>
                {label}
              </span>
            )}
            {description && (
              <span className="block text-xs text-[var(--text-muted)] mt-0.5">{description}</span>
            )}
          </div>
        )}
      </label>
    );
  }
);

Switch.displayName = "Switch";