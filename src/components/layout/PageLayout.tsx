"use client";

import { type ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { cn } from "@/lib/utils";

export interface PageLayoutProps {
  children: ReactNode;
  className?: string;
  header?: ReactNode | false;
  footer?: ReactNode | false;
  headerProps?: React.ComponentProps<typeof Header>;
}

export function PageLayout({
  children,
  className = "",
  header,
  footer,
  headerProps,
}: PageLayoutProps) {
  return (
    <div className={cn("min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]", className)}>
      {header ?? <Header {...headerProps} />}
      <main id="main-content" className="pt-16 min-h-[calc(100vh-4rem)]" tabIndex={-1}>
        {children}
      </main>
      {footer ?? <Footer />}
    </div>
  );
}

export interface StackProps {
  children: ReactNode;
  className?: string;
  gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  align?: "start" | "center" | "end" | "stretch";
  direction?: "vertical" | "horizontal";
  wrap?: boolean;
}

const gapStyles = {
  none: "gap-0",
  xs: "gap-2",
  sm: "gap-4",
  md: "gap-6",
  lg: "gap-8",
  xl: "gap-12",
  "2xl": "gap-16",
};

const alignStyles = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
};

export function Stack({
  children,
  className = "",
  gap = "md",
  align = "stretch",
  direction = "vertical",
  wrap = false,
}: StackProps) {
  return (
    <div
      className={cn(
        "flex",
        direction === "vertical" ? "flex-col" : "flex-row",
        wrap && "flex-wrap",
        gapStyles[gap],
        alignStyles[align],
        className
      )}
    >
      {children}
    </div>
  );
}

export interface InlineProps {
  children: ReactNode;
  className?: string;
  gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  align?: "start" | "center" | "end" | "baseline";
  wrap?: boolean;
}

export function Inline({
  children,
  className = "",
  gap = "md",
  align = "center",
  wrap = false,
}: InlineProps) {
  return (
    <div
      className={cn(
        "flex flex-row",
        wrap && "flex-wrap",
        gapStyles[gap],
        align === "baseline" ? "items-baseline" : alignStyles[align],
        className
      )}
    >
      {children}
    </div>
  );
}

export interface GridProps {
  children: ReactNode;
  className?: string;
  columns?: 1 | 2 | 3 | 4 | 5 | 6 | "auto-fit" | "auto-fill";
  gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  responsive?: boolean;
}

const gridColumns = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5",
  6: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6",
  "auto-fit": "grid-cols-[repeat(auto-fit,minmax(280px,1fr))]",
  "auto-fill": "grid-cols-[repeat(auto-fill,minmax(240px,1fr))]",
};

export function Grid({
  children,
  className = "",
  columns = 3,
  gap = "md",
  responsive = true,
}: GridProps) {
  return (
    <div
      className={cn(
        "grid",
        responsive ? gridColumns[columns] : `grid-cols-${columns}`,
        gapStyles[gap],
        className
      )}
    >
      {children}
    </div>
  );
}

export interface ContainerProps {
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  padding?: "none" | "sm" | "md" | "lg";
}

const containerSizes = {
  sm: "max-w-[640px]",
  md: "max-w-[900px]",
  lg: "max-w-[1200px]",
  xl: "max-w-[1400px]",
  full: "max-w-full",
};

const containerPadding = {
  none: "px-0",
  sm: "px-4",
  md: "px-6",
  lg: "px-8",
};

export function Container({
  children,
  className = "",
  size = "xl",
  padding = "md",
}: ContainerProps) {
  return (
    <div className={cn("mx-auto", containerSizes[size], containerPadding[padding], className)}>
      {children}
    </div>
  );
}