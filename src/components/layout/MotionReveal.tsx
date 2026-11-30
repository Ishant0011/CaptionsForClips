"use client";

import { type ReactNode, useEffect, useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

export interface MotionRevealProps {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "span";
  triggerOnce?: boolean;
  threshold?: number | number[];
  rootMargin?: string;
  delay?: number;
  stagger?: number;
  staggerDirection?: "normal" | "reverse" | "center";
  animation?: "fade-up" | "fade-down" | "fade-left" | "fade-right" | "scale-up" | "scale-down" | "flip-up" | "slide-up" | "none";
  duration?: number;
  easing?: "swift" | "smooth" | "cinema" | "bounce" | "spring";
  onVisible?: (entry: IntersectionObserverEntry) => void;
  onHidden?: (entry: IntersectionObserverEntry) => void;
  disableMotion?: boolean;
}

const animationStyles = {
  "fade-up": "opacity-0 translate-y-8",
  "fade-down": "opacity-0 -translate-y-8",
  "fade-left": "opacity-0 translate-x-8",
  "fade-right": "opacity-0 -translate-x-8",
  "scale-up": "opacity-0 scale-95",
  "scale-down": "opacity-0 scale-105",
  "flip-up": "opacity-0 rotate-x-15 translate-y-8",
  "slide-up": "opacity-0 translate-y-12",
  none: "",
};

const easingStyles = {
  swift: "ease-[var(--ease-swift)]",
  smooth: "ease-[var(--ease-smooth)]",
  cinema: "ease-[var(--ease-cinema)]",
  bounce: "ease-[var(--ease-bounce)]",
  spring: "ease-[var(--ease-spring)]",
};

const durationStyles = {
  150: "duration-[var(--dur-instant)]",
  200: "duration-[var(--dur-fast)]",
  300: "duration-[var(--dur-base)]",
  400: "duration-[var(--dur-slow)]",
  500: "duration-[var(--dur-slower)]",
  700: "duration-[var(--dur-slowest)]",
};

function getClosestDuration(ms: number): keyof typeof durationStyles {
  const durations = [150, 200, 300, 400, 500, 700] as const;
  return durations.reduce((prev, curr) => Math.abs(curr - ms) < Math.abs(prev - ms) ? curr : prev);
}

export function MotionReveal({
  children,
  className = "",
  as: Component = "div",
  triggerOnce = true,
  threshold = 0.1,
  rootMargin = "0px 0px -10% 0px",
  delay = 0,
  stagger = 0,
  staggerDirection = "normal",
  animation = "fade-up",
  duration = 600,
  easing = "cinema",
  onVisible,
  onHidden,
  disableMotion = false,
}: MotionRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasAnimated, setHasAnimated] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const childrenRef = useRef<HTMLElement[]>([]);

  const handleIntersect = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          onVisible?.(entry);
          if (triggerOnce && observerRef.current && ref.current) {
            observerRef.current.unobserve(ref.current);
          }
        } else if (!triggerOnce) {
          setIsVisible(false);
          onHidden?.(entry);
        }
      });
    },
    [triggerOnce, onVisible, onHidden]
  );

  useEffect(() => {
    if (disableMotion || typeof window === "undefined") {
      setIsVisible(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setIsVisible(true);
      return;
    }

    observerRef.current = new IntersectionObserver(handleIntersect, {
      threshold,
      rootMargin,
    });

    if (ref.current) {
      observerRef.current.observe(ref.current);
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [handleIntersect, threshold, rootMargin, disableMotion]);

  const shouldAnimate = isVisible && !hasAnimated;

  useEffect(() => {
    if (shouldAnimate) {
      setHasAnimated(true);
    }
  }, [shouldAnimate]);

  const childArray = Array.isArray(children) ? children : [children];
  const validChildren = childArray.filter((child) => !!child) as React.ReactElement<{ style?: React.CSSProperties; className?: string; children?: ReactNode }>[];

  const animatedChildren = validChildren.map((child, index) => {
    if (!child || typeof child !== "object") return child;

    const staggerDelay = stagger * (staggerDirection === "reverse" ? validChildren.length - 1 - index : index);
    const centerStaggerDelay = stagger * Math.abs(index - (validChildren.length - 1) / 2);
    const finalDelay = delay + (staggerDirection === "center" ? centerStaggerDelay : staggerDelay);

    const animationClass = animationStyles[animation] || animationStyles["fade-up"];
    const easingClass = easingStyles[easing] || easingStyles["cinema"];
    const durationKey = getClosestDuration(duration);
    const durationClass = durationStyles[durationKey];

    const baseTransition = `transition-all ${durationClass} ${easingClass}`;
    const delayStyle = finalDelay > 0 ? `delay-[${finalDelay}ms]` : "";
    const visibleStyle = hasAnimated ? "opacity-100 translate-x-0 translate-y-0 scale-100 rotate-x-0" : "";

    const style = {
      ...(child.props.style as React.CSSProperties),
      transition: `all ${duration}ms ${easing.replace("-", "")}`,
      transitionDelay: `${finalDelay}ms`,
    } as React.CSSProperties;

    return (
      <Component
        key={child.key ?? index}
        ref={(el) => {
          if (el) childrenRef.current[index] = el;
        }}
        {...child.props}
        className={cn(
          child.props.className,
          animation !== "none" && !hasAnimated ? animationClass : "",
          animation !== "none" && hasAnimated ? visibleStyle : "",
          baseTransition,
          delayStyle
        )}
        style={style}
      >
        {child.props.children}
      </Component>
    );
  });

  return (
    <Component
      ref={(element) => { ref.current = element; }}
      className={cn(className)}
      role="group"
      aria-label="Animated content"
    >
      {animatedChildren.length === 1 ? animatedChildren[0] : animatedChildren}
    </Component>
  );
}

export interface StaggerContainerProps {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "span";
  stagger?: number;
  staggerDirection?: "normal" | "reverse" | "center";
  animation?: MotionRevealProps["animation"];
  duration?: number;
  easing?: MotionRevealProps["easing"];
  triggerOnce?: boolean;
  threshold?: number | number[];
  rootMargin?: string;
  delay?: number;
  disableMotion?: boolean;
}

export function StaggerContainer({
  children,
  className = "",
  as: Component = "div",
  stagger = 100,
  staggerDirection = "normal",
  animation = "fade-up",
  duration = 600,
  easing = "cinema",
  triggerOnce = true,
  threshold = 0.1,
  rootMargin = "0px 0px -10% 0px",
  delay = 0,
  disableMotion = false,
}: StaggerContainerProps) {
  const childArray = Array.isArray(children) ? children : [children];
  const validChildren = childArray.filter((child) => !!child) as React.ReactElement[];

  return (
    <Component className={className}>
      {validChildren.map((child, index) => {
        if (!child || typeof child !== "object") return child;

        const staggerDelay = stagger * (staggerDirection === "reverse" ? validChildren.length - 1 - index : index);
        const centerStaggerDelay = stagger * Math.abs(index - (validChildren.length - 1) / 2);
        const finalDelay = delay + (staggerDirection === "center" ? centerStaggerDelay : staggerDelay);

        return (
          <MotionReveal
            key={child.key ?? index}
            triggerOnce={triggerOnce}
            threshold={threshold}
            rootMargin={rootMargin}
            delay={finalDelay}
            animation={animation}
            duration={duration}
            easing={easing}
            disableMotion={disableMotion}
            as="div"
          >
            {child}
          </MotionReveal>
        );
      })}
    </Component>
  );
}

export interface RevealGroupProps {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "span";
  stagger?: number;
  staggerDirection?: "normal" | "reverse" | "center";
  animation?: MotionRevealProps["animation"];
  duration?: number;
  easing?: MotionRevealProps["easing"];
  triggerOnce?: boolean;
  threshold?: number | number[];
  rootMargin?: string;
  delay?: number;
  disableMotion?: boolean;
}

export function RevealGroup({
  children,
  className = "",
  as: Component = "div",
  stagger = 100,
  staggerDirection = "normal",
  animation = "fade-up",
  duration = 600,
  easing = "cinema",
  triggerOnce = true,
  threshold = 0.1,
  rootMargin = "0px 0px -10% 0px",
  delay = 0,
  disableMotion = false,
}: RevealGroupProps) {
  return (
    <StaggerContainer
      as={Component}
      className={className}
      stagger={stagger}
      staggerDirection={staggerDirection}
      animation={animation}
      duration={duration}
      easing={easing}
      triggerOnce={triggerOnce}
      threshold={threshold}
      rootMargin={rootMargin}
      delay={delay}
      disableMotion={disableMotion}
    >
      {children}
    </StaggerContainer>
  );
}

export function useScrollReveal(options?: {
  threshold?: number | number[];
  rootMargin?: string;
  triggerOnce?: boolean;
  onEnter?: () => void;
  onExit?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasTriggered, setHasTriggered] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (!hasTriggered) {
              options?.onEnter?.();
              setHasTriggered(true);
            }
            if (options?.triggerOnce !== false && observer) {
              observer.unobserve(element);
            }
          } else if (options?.triggerOnce === false) {
            setIsVisible(false);
            options?.onExit?.();
          }
        });
      },
      {
        threshold: options?.threshold ?? 0.1,
        rootMargin: options?.rootMargin ?? "0px 0px -10% 0px",
      }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [options?.threshold, options?.rootMargin, options?.triggerOnce, hasTriggered]);

  return { ref, isVisible, hasTriggered };
}