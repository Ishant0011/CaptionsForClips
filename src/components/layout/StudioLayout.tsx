"use client";

import { type ReactNode, type CSSProperties, useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Header } from "./Header";
import { Button } from "@/components/ui";
import { X, ChevronLeft, ChevronRight, PanelLeft, PanelRight, LayoutDashboard, Settings } from "lucide-react";

export interface StudioLayoutProps {
  children: ReactNode;
  className?: string;
  header?: ReactNode;
  leftPanel?: ReactNode;
  rightPanel?: ReactNode;
  leftPanelDefaultOpen?: boolean;
  rightPanelDefaultOpen?: boolean;
  leftPanelWidth?: number | string;
  rightPanelWidth?: number | string;
  onLeftPanelToggle?: (open: boolean) => void;
  onRightPanelToggle?: (open: boolean) => void;
}

export function StudioLayout({
  children,
  className = "",
  header,
  leftPanel,
  rightPanel,
  leftPanelDefaultOpen = true,
  rightPanelDefaultOpen = true,
  leftPanelWidth = 320,
  rightPanelWidth = 360,
  onLeftPanelToggle,
  onRightPanelToggle,
}: StudioLayoutProps) {
  const [leftOpen, setLeftOpen] = useState(leftPanelDefaultOpen);
  const [rightOpen, setRightOpen] = useState(rightPanelDefaultOpen);
  const [headerHeight, setHeaderHeight] = useState(64);

  useEffect(() => {
    const headerEl = document.querySelector("header");
    if (headerEl) {
      setHeaderHeight(headerEl.clientHeight);
    }
    const handleResize = () => {
      if (headerEl) setHeaderHeight(headerEl.clientHeight);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const leftStyle: CSSProperties = {
    width: leftOpen ? leftPanelWidth : 0,
    opacity: leftOpen ? 1 : 0,
    pointerEvents: leftOpen ? "auto" : "none",
  };

  const rightStyle: CSSProperties = {
    width: rightOpen ? rightPanelWidth : 0,
    opacity: rightOpen ? 1 : 0,
    pointerEvents: rightOpen ? "auto" : "none",
  };

  return (
    <div className={cn("min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)] flex", className)}>
      <Header />

      <div
        className="fixed top-0 left-0 right-0 bottom-0 z-[var(--z-sticky)] pt-16 pointer-events-none md:pointer-events-auto lg:static lg:pt-0 lg:z-auto lg:flex-1 lg:flex lg:min-h-[calc(100vh-4rem)]"
        style={{ height: `calc(100vh - ${headerHeight}px)` }}
      >
        {/* Left Panel - Mobile Drawer */}
        {leftPanel && (
          <>
            <button
              type="button"
              className={cn(
                "fixed bottom-6 left-6 z-[var(--z-toast)] md:hidden lg:flex",
                "p-3 rounded-full glass-strong shadow-[var(--shadow-lg)]",
                "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                "transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
                leftOpen && "rotate-180"
              )}
              onClick={() => {
                const next = !leftOpen;
                setLeftOpen(next);
                onLeftPanelToggle?.(next);
              }}
              aria-label={leftOpen ? "Close style panel" : "Open style panel"}
              aria-expanded={leftOpen}
            >
              <PanelLeft className="h-5 w-5" />
            </button>

            <div
              className={cn(
                "fixed inset-y-0 left-0 z-[var(--z-drawer)] md:hidden lg:relative lg:z-auto",
                "flex flex-col transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]",
                "bg-[var(--bg-deep)] border-r border-[var(--border-subtle)]",
                leftOpen ? "translate-x-0 w-[320px] shadow-[var(--shadow-xl)]" : "-translate-x-full w-0"
              )}
              style={leftStyle}
              role="complementary"
              aria-label="Style panel"
            >
              <div className="flex h-full flex-col overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)] lg:hidden">
                  <h2 className="font-semibold text-[var(--text-primary)]">Style</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setLeftOpen(false);
                      onLeftPanelToggle?.(false);
                    }}
                    className="p-2 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    aria-label="Close style panel"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  {leftPanel}
                </div>
              </div>
            </div>

            {leftOpen && !leftPanelDefaultOpen && (
              <div
                className="fixed inset-0 z-[var(--z-backdrop)] md:hidden lg:hidden bg-[var(--bg-void)]/50 backdrop-blur-sm"
                onClick={() => {
                  setLeftOpen(false);
                  onLeftPanelToggle?.(false);
                }}
                aria-hidden="true"
              />
            )}
          </>
        )}

        {/* Main Canvas Area */}
        <main
          id="studio-canvas"
          className={cn(
            "relative flex-1 min-w-0 flex flex-col overflow-hidden",
            "md:ml-0 lg:ml-0",
            Boolean(leftPanel) && !leftPanelDefaultOpen && !leftOpen && "md:ml-0",
            Boolean(leftPanel) && leftPanelDefaultOpen && leftOpen && "lg:ml-0"
          )}
          tabIndex={-1}
          role="main"
        >
          {header && (
            <div className="flex-shrink-0 px-4 sm:px-6 lg:px-8 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-deep)]/50 backdrop-blur-sm">
              {header}
            </div>
          )}
          <div className="flex-1 flex overflow-hidden relative">
            {children}
          </div>
        </main>

        {/* Right Panel - Mobile Drawer */}
        {rightPanel && (
          <>
            <button
              type="button"
              className={cn(
                "fixed bottom-6 right-6 z-[var(--z-toast)] md:hidden lg:flex",
                "p-3 rounded-full glass-strong shadow-[var(--shadow-lg)]",
                "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                "transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
                rightOpen && "rotate-180"
              )}
              onClick={() => {
                const next = !rightOpen;
                setRightOpen(next);
                onRightPanelToggle?.(next);
              }}
              aria-label={rightOpen ? "Close transcript panel" : "Open transcript panel"}
              aria-expanded={rightOpen}
            >
              <PanelRight className="h-5 w-5" />
            </button>

            <div
              className={cn(
                "fixed inset-y-0 right-0 z-[var(--z-drawer)] md:hidden lg:relative lg:z-auto",
                "flex flex-col transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]",
                "bg-[var(--bg-deep)] border-l border-[var(--border-subtle)]",
                rightOpen ? "translate-x-0 w-[360px] shadow-[var(--shadow-xl)]" : "translate-x-full w-0"
              )}
              style={rightStyle}
              role="complementary"
              aria-label="Transcript panel"
            >
              <div className="flex h-full flex-col overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)] lg:hidden">
                  <h2 className="font-semibold text-[var(--text-primary)]">Transcript</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setRightOpen(false);
                      onRightPanelToggle?.(false);
                    }}
                    className="p-2 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    aria-label="Close transcript panel"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  {rightPanel}
                </div>
              </div>
            </div>

            {rightOpen && !rightPanelDefaultOpen && (
              <div
                className="fixed inset-0 z-[var(--z-backdrop)] md:hidden lg:hidden bg-[var(--bg-void)]/50 backdrop-blur-sm"
                onClick={() => {
                  setRightOpen(false);
                  onRightPanelToggle?.(false);
                }}
                aria-hidden="true"
              />
            )}
          </>
        )}

        {/* Desktop Panel Toggles (when panels are collapsed) */}
        {(leftPanel && !leftOpen && leftPanelDefaultOpen) && (
          <button
            type="button"
            onClick={() => {
              setLeftOpen(true);
              onLeftPanelToggle?.(true);
            }}
            className="hidden lg:flex fixed left-4 top-1/2 -translate-y-1/2 z-[var(--z-sticky)] p-2 rounded-r-lg glass-strong shadow-[var(--shadow-lg)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Open style panel"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {(rightPanel && !rightOpen && rightPanelDefaultOpen) && (
          <button
            type="button"
            onClick={() => {
              setRightOpen(true);
              onRightPanelToggle?.(true);
            }}
            className="hidden lg:flex fixed right-4 top-1/2 -translate-y-1/2 z-[var(--z-sticky)] p-2 rounded-l-lg glass-strong shadow-[var(--shadow-lg)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Open transcript panel"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}

export interface StudioHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
  className?: string;
}

export function StudioHeader({
  title,
  description,
  actions,
  backHref,
  backLabel = "Back to projects",
  className = "",
}: StudioHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-4 flex-wrap", className)}>
      <div className="flex items-center gap-3">
        {backHref && (
          <a
            href={backHref}
            className="p-2 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            aria-label={backLabel}
          >
            <LayoutDashboard className="h-5 w-5" />
          </a>
        )}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">{title}</h1>
          {description && (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}