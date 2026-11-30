"use client";

import React, { forwardRef, type HTMLAttributes, useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabsProps {
  children: ReactNode;
  defaultValue: string;
  value?: string;
  onChange?: (value: string) => void;
  className?: string;
  variant?: "line" | "pills" | "segmented";
  orientation?: "horizontal" | "vertical";
}

export type TabsListProps = HTMLAttributes<HTMLDivElement>;

export interface TabsTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  value: string;
  disabled?: boolean;
}

export interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
  value: string;
}

const TabsContext = React.createContext<{
  value: string;
  onChange: (value: string) => void;
  variant: NonNullable<TabsProps["variant"]>;
  orientation: TabsProps["orientation"];
} | null>(null);

function useTabsContext() {
  const context = React.useContext(TabsContext);
  if (!context) {
    throw new Error("Tabs components must be used within Tabs");
  }
  return context;
}

export const Tabs = forwardRef<HTMLDivElement, TabsProps>(
  ({ children, defaultValue, value, onChange, className = "", variant = "line", orientation = "horizontal" }, ref) => {
    const [controlledValue, setControlledValue] = React.useState(defaultValue);
    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : controlledValue;

    const handleChange = (newValue: string) => {
      if (!isControlled) setControlledValue(newValue);
      onChange?.(newValue);
    };

    return (
      <TabsContext.Provider value={{ value: currentValue, onChange: handleChange, variant, orientation }}>
        <div ref={ref} className={cn("w-full", className)}>{children}</div>
      </TabsContext.Provider>
    );
  }
);

Tabs.displayName = "Tabs";

export const TabsList = forwardRef<HTMLDivElement, TabsListProps>(
  ({ className = "", children, ...props }, ref) => {
    const { orientation, variant } = useTabsContext();

    const baseStyles = "inline-flex items-center gap-1 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] p-1";
    const variantStyles = {
      line: "bg-transparent p-0",
      pills: baseStyles,
      segmented: baseStyles,
    };

    return (
      <div
        ref={ref}
        role="tablist"
        aria-orientation={orientation}
        className={cn(
          "flex",
          orientation === "vertical" && "flex-col",
          variantStyles[variant],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TabsList.displayName = "TabsList";

export const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ value, disabled = false, className = "", children, ...props }, ref) => {
    const { value: currentValue, onChange, variant, orientation } = useTabsContext();
    const isActive = currentValue === value;

    const variantTriggerStyles = {
      line: cn(
        "relative px-4 py-2 text-sm font-medium transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
        "rounded-[var(--radius-md)]",
        "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        "hover:bg-[var(--bg-interactive)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-glow)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        isActive &&
          "text-[var(--accent)] bg-[var(--accent-soft)] before:absolute before:bottom-0 before:left-1/2 before:-translate-x-1/2 before:w-0 before:h-[2px] before:bg-[var(--accent)] before:transition-all before:duration-[var(--dur-base)] before:ease-[var(--ease-cinema)] hover:before:w-full"
      ),
      pills: cn(
        "px-4 py-2 text-sm font-medium transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
        "rounded-[var(--radius-md)]",
        "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-glow)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        isActive && "bg-[var(--accent)] text-[var(--bg-void)] shadow-[0_2px_8px_rgba(var(--accent-rgb),0.3)]"
      ),
      segmented: cn(
        "px-4 py-2 text-sm font-medium transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
        "rounded-[var(--radius-md)]",
        "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-glow)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        isActive && "bg-[var(--bg-elevated)] text-[var(--text-pure)] shadow-[var(--shadow-sm)]"
      ),
    };

    return (
      <button
        ref={ref}
        role="tab"
        aria-selected={isActive}
        aria-controls={`panel-${value}`}
        id={`tab-${value}`}
        disabled={disabled}
        onClick={() => !disabled && onChange(value)}
        className={cn(variantTriggerStyles[variant], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);

TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(
  ({ value, className = "", children, ...props }, ref) => {
    const { value: currentValue } = useTabsContext();
    const isActive = currentValue === value;

    if (!isActive) return null;

    return (
      <div
        ref={ref}
        role="tabpanel"
        id={`panel-${value}`}
        aria-labelledby={`tab-${value}`}
        className={cn("animate-in fade-in-0 duration-[var(--dur-base)] ease-[var(--ease-cinema)]", className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TabsContent.displayName = "TabsContent";