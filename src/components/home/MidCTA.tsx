"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Zap, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui";
import { MotionReveal } from "@/components/layout";
import { cn } from "@/lib/utils";

interface MidCTAProps {
  variant?: "primary" | "secondary";
  className?: string;
}

const FEATURES = [
  {
    icon: Sparkles,
    title: "Word-level precision",
    description: "Edit timing per word, not per line. Split, merge, and nudge with frame accuracy.",
  },
  {
    icon: Zap,
    title: "Instant preview",
    description: "See changes in real-time. No rendering wait — your edits play back immediately.",
  },
  {
    icon: CheckCircle2,
    title: "Platform-ready export",
    description: "One click exports MP4, MOV with alpha, or SRT. Safe zones applied automatically.",
  },
];

export function MidCTA({ variant = "primary", className }: MidCTAProps) {
  const [mounted, setMounted] = useState(false);
  const particlesRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Create floating particles for visual interest
  useEffect(() => {
    if (!mounted || !particlesRef.current) return;

    const container = particlesRef.current;
    const particleCount = 30;
    const particles: HTMLElement[] = [];

    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement("div");
      const size = Math.random() * 3 + 1;
      const x = Math.random() * 100;
      const y = Math.random() * 100;
      const duration = Math.random() * 20 + 15;
      const delay = Math.random() * 5;

      particle.style.cssText = `
        position: absolute;
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        background: ${Math.random() > 0.5 ? "var(--accent)" : "var(--purple)"};
        opacity: ${Math.random() * 0.5 + 0.1};
        left: ${x}%;
        top: ${y}%;
        animation: float ${duration}s ease-in-out ${delay}s infinite;
        pointer-events: none;
      `;
      container.appendChild(particle);
      particles.push(particle);
    }

    // Add keyframes for float animation
    const style = document.createElement("style");
    style.textContent = `
      @keyframes float {
        0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.1; }
        25% { transform: translate(${Math.random() * 30 - 15}px, ${Math.random() * 30 - 15}px) scale(1.2); opacity: 0.4; }
        50% { transform: translate(${Math.random() * 30 - 15}px, ${Math.random() * 30 - 15}px) scale(0.8); opacity: 0.2; }
        75% { transform: translate(${Math.random() * 30 - 15}px, ${Math.random() * 30 - 15}px) scale(1.1); opacity: 0.3; }
      }
    `;
    document.head.appendChild(style);

    return () => {
      particles.forEach((p) => p.remove());
      style.remove();
    };
  }, [mounted]);

  if (!mounted) {
    return (
      <section
        id="mid-cta"
        className={cn("relative py-16 lg:py-24 overflow-hidden", className)}
        aria-labelledby="mid-cta-heading"
      >
        <div className="absolute inset-0 bg-[var(--bg-void)]" />
      </section>
    );
  }

  return (
    <section
      id="mid-cta"
      className={cn("relative py-16 lg:py-24 overflow-hidden", className)}
      aria-labelledby="mid-cta-heading"
    >
      {/* Background mesh gradients */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full bg-[var(--accent)]/8 blur-[200px] animate-pulse-slow" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-[var(--purple)]/8 blur-[200px] animate-pulse-slow animation-delay-2000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-gradient-to-r from-[var(--accent)]/4 via-transparent to-[var(--purple)]/4 blur-[200px]" />
      </div>

      {/* Particle field */}
      <div ref={particlesRef} className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true" />

      {/* Grid pattern */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.02] pointer-events-none"
        aria-hidden="true"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
          `,
          backgroundSize: "80px 80px",
        }}
      />

      <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <MotionReveal
          as="div"
          className="text-center mb-12 lg:mb-16"
          animation="fade-up"
          duration={600}
          delay={0}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold uppercase tracking-wider mb-4">
            Ready to level up?
          </span>
          <h2 id="mid-cta-heading" className="font-display font-bold italic text-[var(--text-pure)] leading-[1.1] tracking-tight text-3xl sm:text-4xl lg:text-5xl">
            Start captioning in{" "}
            <span className="relative inline-block">
              <span className="relative z-10">seconds, not minutes</span>
              <span className="absolute bottom-1 left-0 right-0 h-2 bg-[var(--accent)]/30 -z-10" aria-hidden="true" />
            </span>
          </h2>
          <p className="mt-4 max-w-2xl mx-auto text-[var(--text-secondary)] text-base sm:text-lg leading-relaxed">
            Upload a clip and see the magic. No credit card, no account required for the demo editor.
          </p>
        </MotionReveal>

        {/* Features */}
        <MotionReveal
          as="div"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 lg:mb-16"
          animation="fade-up"
          duration={600}
          delay={100}
          stagger={100}
        >
          {FEATURES.map((feature, index) => (
            <div
              key={index}
              className="group relative p-6 rounded-[var(--radius-2xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/50 hover:shadow-[var(--shadow-lg)] transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]"
            >
              {/* Accent line top */}
              <div className="absolute top-0 left-1/4 right-1/4 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

              <div className="relative flex items-start gap-4">
                <div className="shrink-0 p-3 rounded-[var(--radius-xl)] bg-[var(--accent-soft)] text-[var(--accent)] transition-all duration-[var(--dur-fast)] group-hover:scale-110 group-hover:bg-[var(--accent)] group-hover:text-[var(--bg-void)]">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-[var(--text-pure)] text-lg">{feature.title}</h3>
                  <p className="mt-2 text-[var(--text-secondary)] text-sm leading-relaxed">{feature.description}</p>
                </div>
              </div>
            </div>
          ))}
        </MotionReveal>

        {/* CTA Buttons */}
        <MotionReveal
          as="div"
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
          animation="fade-up"
          duration={600}
          delay={300}
        >
          <Link href="/upload" prefetch={false}>
            <Button
              variant="primary"
              size="xl"
              leftIcon={<ArrowRight className="h-5 w-5" />}
              className="min-w-[220px] shadow-[var(--shadow-glow)] hover:shadow-[0_0_40px_rgba(var(--accent-rgb),0.5)]"
            >
              Try the editor free
            </Button>
          </Link>
          <Link href="/studio" prefetch={false}>
            <Button variant="glass" size="xl" className="min-w-[220px]">
              See how it works
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </MotionReveal>

        {/* Trust indicators */}
        <MotionReveal
          as="div"
          className="mt-16 flex flex-wrap items-center justify-center gap-6 text-sm text-[var(--text-muted)]"
          animation="fade-up"
          duration={600}
          delay={400}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
            <span>No watermark on exports</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
            <span>Private by default</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
            <span>Cancel anytime</span>
          </div>
        </MotionReveal>
      </div>
    </section>
  );
}