"use client";

import { forwardRef, type InputHTMLAttributes, useRef, useState, useEffect } from "react";
import { cn } from "@/lib/utils";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  onValueChange?: (value: number) => void;
  label?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
}

export const Slider = forwardRef<HTMLInputElement, SliderProps>(
  (
    {
      min = 0,
      max = 100,
      step = 1,
      value,
      onValueChange,
      label,
      showValue = false,
      formatValue = (v) => v.toString(),
      className = "",
      disabled = false,
      id,
      ...props
    },
    ref
  ) => {
    const [isDragging, setIsDragging] = useState(false);
    const [focused, setFocused] = useState(false);
    const trackRef = useRef<HTMLDivElement>(null);
    const sliderId = id || `slider-${Math.random().toString(36).slice(2, 9)}`;

    const percentage = ((value ?? min) - min) / (max - min) * 100;

    const handleMouseDown = (e: React.MouseEvent) => {
      if (disabled) return;
      setIsDragging(true);
      updateValue(e.clientX);
    };

    const handleTouchStart = (e: React.TouchEvent) => {
      if (disabled) return;
      setIsDragging(true);
      updateValue(e.touches[0].clientX);
    };

    const updateValue = (clientX: number) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const newValue = Math.round((min + ratio * (max - min)) / step) * step;
      const clampedValue = Math.max(min, Math.min(max, newValue));
      onValueChange?.(clampedValue);
    };

    useEffect(() => {
      const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging) return;
        updateValue(e.clientX);
      };

      const handleMouseUp = () => setIsDragging(false);

      if (isDragging) {
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
      }
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }, [isDragging, min, max, step]);

    useEffect(() => {
      const handleTouchMove = (e: TouchEvent) => {
        if (!isDragging) return;
        updateValue(e.touches[0].clientX);
      };

      const handleTouchEnd = () => setIsDragging(false);

      if (isDragging) {
        window.addEventListener("touchmove", handleTouchMove, { passive: true });
        window.addEventListener("touchend", handleTouchEnd);
      }
      return () => {
        window.removeEventListener("touchmove", handleTouchMove);
        window.removeEventListener("touchend", handleTouchEnd);
      };
    }, [isDragging, min, max, step]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;
      let newValue = value ?? min;
      const stepMultiplier = e.shiftKey ? 10 : 1;

      switch (e.key) {
        case "ArrowRight":
        case "ArrowUp":
          e.preventDefault();
          newValue = Math.min(max, newValue + step * stepMultiplier);
          break;
        case "ArrowLeft":
        case "ArrowDown":
          e.preventDefault();
          newValue = Math.max(min, newValue - step * stepMultiplier);
          break;
        case "Home":
          e.preventDefault();
          newValue = min;
          break;
        case "End":
          e.preventDefault();
          newValue = max;
          break;
        default:
          return;
      }
      onValueChange?.(newValue);
    };

    return (
      <div className={cn("w-full", className)}>
        {label && (
          <label htmlFor={sliderId} className="block text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center justify-between">
            {label}
            {showValue && <span className="text-[var(--accent)] font-mono text-xs">{formatValue(value ?? min)}</span>}
          </label>
        )}
        <div className="relative">
          <div
            ref={trackRef}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value ?? min}
            aria-orientation="horizontal"
            aria-label={label}
            aria-disabled={disabled}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="relative h-2 rounded-[var(--radius-full)] cursor-pointer touch-none select-none"
            style={{ background: "var(--border-subtle)" }}
          >
            {/* Filled track */}
            <div
              className="absolute inset-y-0 left-0 rounded-[var(--radius-full)] transition-all duration-[var(--dur-instant)] ease-[var(--ease-swift)]"
              style={{
                width: `${percentage}%`,
                background: "var(--accent)",
                boxShadow: "0 0 8px rgba(var(--accent-rgb), 0.4)",
              }}
            />
            {/* Thumb */}
            <div
              className={cn(
                "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[var(--accent)] border-2 border-[var(--bg-void)] shadow-[0_0_0_2px_rgba(var(--accent-rgb),0.35)]",
                "transition-transform duration-[var(--dur-instant)] ease-[var(--ease-swift)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-glow)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)]",
                isDragging && "scale-125",
                focused && !isDragging && "scale-110",
                disabled && "opacity-50 cursor-not-allowed"
              )}
              style={{ left: `${percentage}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    );
  }
);

Slider.displayName = "Slider";