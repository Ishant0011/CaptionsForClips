"use client";

import { Fragment, type ReactNode, useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  position?: "top" | "bottom" | "left" | "right";
  delay?: number;
  className?: string;
}

const positionStyles = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 mr-2",
  right: "left-full top-1/2 -translate-y-1/2 ml-2",
};

const arrowStyles = {
  top: "bottom-[-4px] left-1/2 -translate-x-1/2 border-t-[var(--bg-deep)]",
  bottom: "top-[-4px] left-1/2 -translate-x-1/2 border-b-[var(--bg-deep)]",
  left: "right-[-4px] top-1/2 -translate-y-1/2 border-l-[var(--bg-deep)]",
  right: "left-[-4px] top-1/2 -translate-y-1/2 border-r-[var(--bg-deep)]",
};

export function Tooltip({
  content,
  children,
  position = "top",
  delay = 300,
  className = "",
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [portalContent, setPortalContent] = useState<ReactNode>(null);
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const triggerRef = useRef<HTMLElement>(null);

  const show = () => {
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
    }, delay);
  };

  const hide = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsVisible(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") hide();
  };

  useEffect(() => {
    if (isVisible && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPortalContent(
        <div
          className={cn(
            "fixed z-[var(--z-tooltip)] pointer-events-none animate-in fade-in-0 zoom-in-95 duration-[var(--dur-fast)] ease-[var(--ease-gentle)] tooltip-enter",
            positionStyles[position],
            className
          )}
          style={{
            top: position === "top" ? rect.top : position === "bottom" ? rect.bottom : rect.top + rect.height / 2,
            left: position === "left" ? rect.left : position === "right" ? rect.right : rect.left + rect.width / 2,
          }}
          role="tooltip"
        >
          <div className="relative bg-[var(--bg-deep)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs text-[var(--text-primary)] whitespace-nowrap max-w-[240px]">
            {content}
            <div
              className={cn(
                "absolute w-0 h-0 border-4 border-transparent",
                arrowStyles[position]
              )}
              aria-hidden="true"
            />
          </div>
        </div>
      );
    } else {
      setPortalContent(null);
    }
  }, [isVisible, content, position, className]);

  return (
    <Fragment>
      <span
        ref={triggerRef}
        tabIndex={0}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={handleKeyDown}
        className="inline-block"
      >
        {children}
      </span>
      {portalContent && typeof window !== "undefined" && createPortal(portalContent, document.body)}
    </Fragment>
  );
}