"use client";

import React, { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const sizeStyles: Record<AvatarSize, string> = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-lg",
};

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  alt?: string;
  name?: string;
  size?: AvatarSize;
  shape?: "circle" | "square";
  status?: "online" | "offline" | "busy" | "away";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ src, alt, name, size = "md", shape = "circle", status, className = "", ...props }, ref) => {
    const shapeClass = shape === "circle" ? "rounded-full" : "rounded-[var(--radius-lg)]";

    if (src) {
      return (
        <div
          ref={ref}
          className={cn("relative inline-block overflow-hidden", shapeClass, sizeStyles[size], className)}
          {...props}
        >
          <img
            src={src}
            alt={alt || name || "Avatar"}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          {status && (
            <span
              className={cn(
                "absolute bottom-0 right-0 border-2 border-[var(--bg-void)] rounded-full",
                size === "xs" && "w-2 h-2",
                size === "sm" && "w-2.5 h-2.5",
                size === "md" && "w-3 h-3",
                size === "lg" && "w-3.5 h-3.5",
                size === "xl" && "w-4 h-4",
                status === "online" && "bg-[var(--success)]",
                status === "offline" && "bg-[var(--text-muted)]",
                status === "busy" && "bg-[var(--error)]",
                status === "away" && "bg-[var(--warning)]"
              )}
              aria-label={status}
            />
          )}
        </div>
      );
    }

    const bgColor = name
      ? `hsl(${name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 13 % 360} 70% 45%)`
      : "var(--bg-surface)";

    return (
      <div
        ref={ref}
        className={cn("inline-flex items-center justify-center font-semibold select-none", shapeClass, sizeStyles[size], className)}
        style={{ backgroundColor: bgColor }}
        {...props}
      >
        {name ? getInitials(name) : "?"}
        {status && (
          <span
            className={cn(
              "absolute bottom-0 right-0 border-2 border-[var(--bg-void)] rounded-full",
              size === "xs" && "w-2 h-2",
              size === "sm" && "w-2.5 h-2.5",
              size === "md" && "w-3 h-3",
              size === "lg" && "w-3.5 h-3.5",
              size === "xl" && "w-4 h-4",
              status === "online" && "bg-[var(--success)]",
              status === "offline" && "bg-[var(--text-muted)]",
              status === "busy" && "bg-[var(--error)]",
              status === "away" && "bg-[var(--warning)]"
            )}
            aria-label={status}
          />
        )}
      </div>
    );
  }
);

Avatar.displayName = "Avatar";

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  max?: number;
  size?: AvatarSize;
  className?: string;
}

export function AvatarGroup({ children, max = 5, size = "md", className = "", ...props }: AvatarGroupProps) {
  const childArray = React.Children.toArray(children);
  const visibleChildren = childArray.slice(0, max);
  const remainingCount = childArray.length - max;

  return (
    <div className={cn("flex -space-x-2", className)} {...props}>
      {visibleChildren.map((child, index) =>
        React.isValidElement<AvatarProps>(child) ? React.cloneElement(child, {
          key: child.key ?? index,
          size,
          className: cn("ring-2 ring-[var(--bg-void)]", index > 0 && "-ml-1"),
        }) : child
      )}
      {remainingCount > 0 && (
        <div
          className={cn(
            "inline-flex items-center justify-center font-medium ring-2 ring-[var(--bg-void)] -ml-1 bg-[var(--bg-surface)] text-[var(--text-secondary)]",
            "rounded-full",
            sizeStyles[size]
          )}
          aria-label={`${remainingCount} more people`}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
}