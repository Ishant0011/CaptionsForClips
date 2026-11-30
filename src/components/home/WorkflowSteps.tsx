"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { MotionReveal, StaggerContainer } from "@/components/layout";
import {
  Upload,
  Edit3,
  Layers,
  Play,
  Download,
  Share2,
  ChevronRight,
  Check,
  Sparkles,
} from "lucide-react";

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  details: string[];
  videoPoster: string;
  videoSrc: string;
  accentColor: string;
}

const STEPS: WorkflowStep[] = [
  {
    number: "01",
    title: "Upload",
    description: "Drop your video or paste a link. We handle the rest.",
    icon: <Upload className="h-6 w-6" />,
    details: [
      "Drag & drop or paste URL",
      "Tus resumable uploads — survives network hiccups",
      "Auto-transcription starts immediately",
      "Supports up to 4K / 60fps / 10GB",
    ],
    videoPoster: "/home/use-case-upload.jpg",
    videoSrc: "/home/clipcaptions-upload-demo.mp4",
    accentColor: "#c8ff00",
  },
  {
    number: "02",
    title: "Transcribe",
    description: "AI-powered speech-to-text with word-level timestamps.",
    icon: <Edit3 className="h-6 w-6" />,
    details: [
      "99%+ accuracy on clear audio",
      "Word-level timestamps for precise editing",
      "Speaker diarization for interviews",
      "100+ languages supported",
    ],
    videoPoster: "/home/use-case-transcribe.jpg",
    videoSrc: "/home/clipcaptions-transcribe-demo.mp4",
    accentColor: "#c49dff",
  },
  {
    number: "03",
    title: "Style",
    description: "Pick from 14 pro templates or customize every detail.",
    icon: <Layers className="h-6 w-6" />,
    details: [
      "14 templates × 106 Google Fonts",
      "Per-word color, weight, animation",
      "Safe zones auto-applied per platform",
      "Real-time preview — no render wait",
    ],
    videoPoster: "/home/use-case-style.jpg",
    videoSrc: "/home/clipcaptions-style-demo.mp4",
    accentColor: "#00e676",
  },
  {
    number: "04",
    title: "Edit",
    description: "Fine-tune timing, split words, fix typos — frame perfect.",
    icon: <Play className="h-6 w-6" />,
    details: [
      "Waveform scrubber with word boundaries",
      "Click any word to seek instantly",
      "Split/merge cues with keyboard shortcuts",
      "Undo/redo history (50 steps)",
    ],
    videoPoster: "/home/use-case-edit.jpg",
    videoSrc: "/home/clipcaptions-edit-demo.mp4",
    accentColor: "#ff6b35",
  },
  {
    number: "05",
    title: "Export",
    description: "One click renders MP4, MOV (alpha), or SRT.",
    icon: <Download className="h-6 w-6" />,
    details: [
      "MP4 H.264/AAC — 240p to 4K",
      "MOV ProRes 4444 with alpha channel",
      "SRT UTF-8 for platform uploads",
      "Background rendering — keep working",
    ],
    videoPoster: "/home/use-case-export.jpg",
    videoSrc: "/home/clipcaptions-export-demo.mp4",
    accentColor: "#ff3366",
  },
  {
    number: "06",
    title: "Publish",
    description: "Post directly or download for any platform.",
    icon: <Share2 className="h-6 w-6" />,
    details: [
      "Direct publish to TikTok, Reels, Shorts",
      "Custom presets for each platform",
      "Scheduled posting (coming soon)",
      "Analytics dashboard (coming soon)",
    ],
    videoPoster: "/home/use-case-publish.jpg",
    videoSrc: "/home/clipcaptions-publish-demo.mp4",
    accentColor: "#00d4ff",
  },
];

export function WorkflowSteps() {
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (isPlaying && videoRefs.current[activeStep]) {
      videoRefs.current[activeStep]?.play().catch(() => {});
    } else {
      videoRefs.current.forEach((v) => v?.pause());
    }
  }, [activeStep, isPlaying]);

  const handleVideoEnd = (index: number) => {
    if (index === activeStep) {
      setIsPlaying(false);
    }
  };

  const handleStepClick = (index: number) => {
    setActiveStep(index);
    setIsPlaying(true);
    stepRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === "ArrowRight" && index < STEPS.length - 1) {
      handleStepClick(index + 1);
    } else if (e.key === "ArrowLeft" && index > 0) {
      handleStepClick(index - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleStepClick(index);
    }
  };

  return (
    <section
      id="workflow"
      className="relative py-16 lg:py-24 overflow-hidden"
      aria-labelledby="workflow-heading"
    >
      {/* Background */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-[var(--accent)]/4 via-transparent to-[var(--purple)]/4 blur-[300px]" />
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <MotionReveal
          as="div"
          className="text-center mb-12 lg:mb-16"
          animation="fade-up"
          duration={600}
          delay={0}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold uppercase tracking-wider mb-4">
            How it works
          </span>
          <h2 id="workflow-heading" className="font-display font-bold italic text-[var(--text-pure)] leading-[1.1] tracking-tight text-3xl sm:text-4xl lg:text-5xl">
            From clip to caption in{" "}
            <span className="relative inline-block">
              <span className="relative z-10">six smooth steps</span>
              <span className="absolute bottom-1 left-0 right-0 h-2 bg-[var(--accent)]/30 -z-10" aria-hidden="true" />
            </span>
          </h2>
          <p className="mt-4 max-w-2xl mx-auto text-[var(--text-secondary)] text-base sm:text-lg leading-relaxed">
            Each step is designed for speed. Upload → Transcribe → Style → Edit → Export → Publish.
            No context switching, no waiting on renders.
          </p>
        </MotionReveal>

        {/* Progress Tracker */}
        <div className="hidden lg:block mb-12">
          <div className="relative">
            {/* Connecting line */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-px h-full bg-gradient-to-b from-[var(--border-subtle)] via-[var(--accent)]/30 to-[var(--border-subtle)]" />
            <div className="flex items-start justify-between">
              {STEPS.map((step, index) => (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => handleStepClick(index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className={cn(
                    "relative flex flex-col items-center gap-3 w-full transition-all duration-[var(--dur-base)]",
                    activeStep === index && "z-10"
                  )}
                  aria-current={activeStep === index ? "step" : undefined}
                  aria-label={`Step ${step.number}: ${step.title}`}
                >
                  {/* Step number circle */}
                  <div
                    className={cn(
                      "relative flex h-10 w-10 items-center justify-center rounded-full border-2 font-mono font-bold text-xs transition-all duration-[var(--dur-fast)]",
                      activeStep === index
                        ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--bg-void)] shadow-[var(--shadow-glow)] scale-110"
                        : "bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
                    )}
                    style={{
                      borderColor: activeStep === index ? step.accentColor : undefined,
                      backgroundColor: activeStep === index ? step.accentColor : undefined,
                      boxShadow: activeStep === index ? `0 0 24px ${step.accentColor}80` : undefined,
                    }}
                  >
                    {activeStep === index ? <Check className="h-5 w-5" /> : step.number}
                  </div>

                  {/* Step title */}
                  <span
                    className={cn(
                      "font-heading font-medium text-sm transition-colors",
                      activeStep === index ? "text-[var(--text-pure)]" : "text-[var(--text-muted)]"
                    )}
                  >
                    {step.title}
                  </span>

                  {/* Active indicator pulse */}
                  {activeStep === index && (
                    <div
                      className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full opacity-0 animate-ping"
                      style={{ backgroundColor: step.accentColor, opacity: 0.3 }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Step Selector */}
        <div className="lg:hidden mb-8">
          <div className="relative overflow-x-auto pb-4 -mx-4 px-4 snap-x snap-mandatory flex gap-3">
            {STEPS.map((step, index) => (
              <button
                key={step.number}
                type="button"
                onClick={() => handleStepClick(index)}
                className={cn(
                  "shrink-0 flex flex-col items-center gap-2 w-36 p-4 rounded-[var(--radius-xl)] border transition-all duration-[var(--dur-base)] snap-center",
                  activeStep === index
                    ? "border-[var(--accent)] bg-[var(--bg-elevated)] shadow-[var(--shadow-glow)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/30"
                )}
                aria-current={activeStep === index ? "step" : undefined}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono font-bold text-xs",
                    activeStep === index
                      ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--bg-void)]"
                      : "bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-muted)]"
                  )}
                  style={{
                    borderColor: activeStep === index ? step.accentColor : undefined,
                    backgroundColor: activeStep === index ? step.accentColor : undefined,
                  }}
                >
                  {activeStep === index ? <Check className="h-4 w-4" /> : step.number}
                </div>
                <span className="font-heading font-medium text-xs text-center" style={{ color: activeStep === index ? "var(--text-pure)" : "var(--text-muted)" }}>
                  {step.title}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="grid lg:grid-cols-[1fr_1.2fr] gap-8 lg:gap-12 items-start">
          {/* Left: Step Details */}
          <div className="relative">
            <StaggerContainer
              as="div"
              stagger={80}
              staggerDirection="normal"
              animation="fade-right"
              duration={500}
              delay={0}
            >
              <div
                ref={(el) => { stepRefs.current[activeStep] = el; }}
                className="space-y-6"
                role="region"
                aria-label={`Step ${STEPS[activeStep].number}: ${STEPS[activeStep].title}`}
              >
                {/* Step number & title */}
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full font-mono font-bold text-xs text-[var(--accent)]"
                      style={{ backgroundColor: `${STEPS[activeStep].accentColor}1A`, border: `1px solid ${STEPS[activeStep].accentColor}40` }}
                    >
                      {STEPS[activeStep].number}
                    </span>
                    <div>
                      <h3 className="font-display font-bold italic text-[var(--text-pure)] text-2xl sm:text-3xl">
                        {STEPS[activeStep].title}
                      </h3>
                      <p className="text-[var(--text-secondary)] mt-1">{STEPS[activeStep].description}</p>
                    </div>
                  </div>

                  {/* Accent bar */}
                  <div className="w-16 h-px bg-gradient-to-r from-[var(--accent)] to-transparent" />
                </div>

                {/* Details list */}
                <ul className="space-y-3" role="list">
                  {STEPS[activeStep].details.map((detail, i) => (
                    <li key={i} className="flex items-start gap-3 p-3 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/30 transition-all">
                      <Sparkles className="shrink-0 h-5 w-5 text-[var(--accent)] mt-0.5" style={{ color: STEPS[activeStep].accentColor }} />
                      <span className="text-[var(--text-secondary)] text-sm leading-relaxed">{detail}</span>
                    </li>
                  ))}
                </ul>

                {/* Next step hint */}
                {activeStep < STEPS.length - 1 && (
                  <button
                    type="button"
                    onClick={() => handleStepClick(activeStep + 1)}
                    className="mt-6 w-full flex items-center justify-center gap-2 px-4 py-3 rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]/50 hover:bg-[var(--bg-surface)] transition-all"
                  >
                    <span className="font-medium">Continue to {STEPS[activeStep + 1].title}</span>
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
              </div>
            </StaggerContainer>
          </div>

          {/* Right: Video Demo */}
          <div className="relative">
            <MotionReveal
              as="div"
              animation="fade-left"
              duration={600}
              delay={100}
            >
              <div className="relative aspect-[16/10] rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-deep)] border border-[var(--border-subtle)] shadow-[var(--shadow-xl)]">
                <video
                  ref={(el) => { videoRefs.current[activeStep] = el; }}
                  src={STEPS[activeStep].videoSrc}
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  poster={STEPS[activeStep].videoPoster}
                  className="w-full h-full object-cover"
                  onEnded={() => handleVideoEnd(activeStep)}
                  aria-label={`${STEPS[activeStep].title} step demonstration`}
                />

                {/* Overlay gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-void)]/60 via-transparent to-transparent pointer-events-none" />

                {/* Step badge */}
                <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm">
                  <span className="font-mono font-bold text-xs text-[var(--accent)]" style={{ color: STEPS[activeStep].accentColor }}>
                    {STEPS[activeStep].number}
                  </span>
                  <span className="font-medium text-sm text-[var(--text-primary)]">{STEPS[activeStep].title}</span>
                </div>

                {/* Play/Pause overlay */}
                {!isPlaying && (
                  <button
                    type="button"
                    onClick={() => setIsPlaying(true)}
                    className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-[var(--bg-void)]/30 backdrop-blur-sm hover:bg-[var(--bg-void)]/10 transition-colors"
                    aria-label={`Play ${STEPS[activeStep].title} demo`}
                  >
                    <div className="p-5 rounded-full bg-[var(--accent)]/20 backdrop-blur-sm border border-[var(--accent)]/30 hover:bg-[var(--accent)]/30 transition-all">
                      <svg className="h-10 w-10 text-[var(--accent)] fill-current ml-1" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                  </button>
                )}

                {/* Progress bar at bottom */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--accent)]/20">
                  <div
                    className="h-full bg-[var(--accent)] transition-transform duration-[var(--dur-instant)]"
                    style={{
                      width: `${((activeStep + 1) / STEPS.length) * 100}%`,
                      backgroundColor: STEPS[activeStep].accentColor,
                    }}
                  />
                </div>
              </div>

              {/* Keyboard hint */}
              <p className="mt-4 text-center text-xs text-[var(--text-muted)]">
                Use ← → arrows to navigate steps. Press Enter to play.
              </p>
            </MotionReveal>
          </div>
        </div>
      </div>
    </section>
  );
}