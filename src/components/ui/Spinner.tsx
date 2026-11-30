"use client";

import { cn } from "@/lib/utils";

export type SpinnerSize = "xs" | "sm" | "md" | "lg" | "xl";

const sizeStyles: Record<SpinnerSize, string> = {
  xs: "w-3 h-3 border-[1.5px]",
  sm: "w-4 h-4 border-[2px]",
  md: "w-6 h-6 border-[2px]",
  lg: "w-8 h-8 border-[2.5px]",
  xl: "w-12 h-12 border-[3px]",
};

export interface SpinnerProps extends React.SVGProps<SVGSVGElement> {
  size?: SpinnerSize;
  color?: "accent" | "purple" | "white" | "muted";
  className?: string;
}

export function Spinner({ size = "md", color = "accent", className = "", ...props }: SpinnerProps) {
  const colorStyles = {
    accent: "border-[var(--accent)] border-t-transparent",
    purple: "border-[var(--purple)] border-t-transparent",
    white: "border-[var(--text-primary)] border-t-transparent",
    muted: "border-[var(--text-muted)] border-t-transparent",
  };

  return (
    <svg
      className={cn(
        "animate-spin text-[var(--accent)]",
        sizeStyles[size],
        colorStyles[color],
        className
      )}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface LoadingOverlayProps {
  isVisible: boolean;
  message?: string;
  size?: SpinnerSize;
}

export function LoadingOverlay({ isVisible, message, size = "lg" }: LoadingOverlayProps) {
  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-[var(--bg-void)]/80 backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-label={message || "Loading"}
    >
      <div className="flex flex-col items-center gap-4 text-center p-6">
        <Spinner size={size} />
        {message && <p className="text-sm text-[var(--text-secondary)]">{message}</p>}
      </div>
    </div>
  );
}

export interface ProgressRingProps {
  progress: number; // 0-100
  size?: number;
  strokeWidth?: number;
  className?: string;
  "aria-label"?: string;
}

export function ProgressRing({
  progress,
  size = 48,
  strokeWidth = 4,
  className = "",
  "aria-label": ariaLabel,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress / 100);

  return (
    <svg
      className={cn("transform -rotate-90", className)}
      width={size}
      height={size}
      role="img"
      aria-label={ariaLabel || `Progress: ${Math.round(progress)}%`}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--border-default)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]"
        style={{ filter: "drop-shadow(0 0 4px rgba(var(--accent-rgb), 0.5))" }}
      />
    </svg>
  );
}