"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Upload, Play, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui";
import { MotionReveal, useScrollReveal } from "@/components/layout";
import { cn } from "@/lib/utils";

interface HeroMidnightProps {
  isSignedIn: boolean;
}

export function HeroMidnight({ isSignedIn }: HeroMidnightProps) {
  const [mounted, setMounted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showCompare, setShowCompare] = useState(false);
  const [comparePosition, setComparePosition] = useState(50);
  const animationFrameRef = useRef<number | undefined>(undefined);

  // Scroll reveal for the hero section
  const { ref: sectionRef, isVisible: sectionVisible } = useScrollReveal({
    threshold: 0.1,
    rootMargin: "0px 0px -20% 0px",
    triggerOnce: true,
  });

  useEffect(() => {
    setMounted(true);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  // Simulated waveform data for demo
  const waveformData = Array.from({ length: 120 }, (_, i) => {
    const base = Math.sin(i * 0.3) * 0.5 + 0.5;
    const variation = Math.sin(i * 0.1) * 0.3;
    return Math.max(0.1, Math.min(1, base + variation));
  });

  const drawWaveform = () => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    const centerY = height / 2;
    const barWidth = width / waveformData.length;
    const maxBarHeight = height * 0.8;

    ctx.clearRect(0, 0, width, height);

    // Draw unplayed portion
    waveformData.forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;

      ctx.fillStyle = "#2a2a38";
      ctx.fillRect(x + 1, y, barWidth - 2, barHeight);
    });

    // Draw played portion
    const progress = duration > 0 ? currentTime / duration : 0;
    const playedBars = Math.floor(waveformData.length * progress);

    waveformData.slice(0, playedBars).forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;

      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, "#c8ff00");
      gradient.addColorStop(1, "#a8d800");

      ctx.fillStyle = gradient;
      ctx.fillRect(x + 1, y, barWidth - 2, barHeight);
    });

    // Draw playhead
    const playheadX = width * progress;
    ctx.strokeStyle = "#c8ff00";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, height);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  useEffect(() => {
    drawWaveform();
    const handleResize = () => drawWaveform();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [currentTime, duration, isPlaying]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (video) {
      setCurrentTime(video.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video) {
      setDuration(video.duration);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = x / rect.width;
    if (video) {
      video.currentTime = percent * video.duration;
      setCurrentTime(video.currentTime);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
  };

  if (!mounted) {
    return (
      <section
        ref={sectionRef}
        id="hero"
        className="relative min-h-[90vh] flex items-center justify-center overflow-hidden bg-[var(--bg-void)]"
        aria-label="Hero section"
      >
        <div className="absolute inset-0 bg-[var(--bg-void)]" />
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="relative min-h-[90vh] flex items-center justify-center overflow-hidden bg-[var(--bg-void)]"
      aria-label="Hero section"
    >
      {/* Background mesh gradient */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-[var(--accent)]/10 blur-[200px] animate-pulse-slow" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full bg-[var(--purple)]/10 blur-[200px] animate-pulse-slow animation-delay-2000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-[var(--accent)]/5 via-transparent to-[var(--purple)]/5 blur-[300px]" />
      </div>

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.03] pointer-events-none"
        aria-hidden="true"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <MotionReveal
          as="div"
          className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 lg:gap-12 items-center"
          animation="fade-up"
          duration={700}
          delay={0}
        >
          {/* Left: Copy */}
          <div className="text-center lg:text-left">
            <div className="mb-6 flex items-center justify-center lg:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold uppercase tracking-wider">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inset-0 rounded-full bg-[var(--accent)] animate-ping" />
                  <span className="relative block h-full w-full rounded-full bg-[var(--accent)]" />
                </span>
                NEW Midnight Release
              </span>
            </div>

            <h1 className="font-display font-bold italic text-[var(--text-pure)] leading-[1.05] tracking-tight text-4xl sm:text-5xl lg:text-6xl xl:text-7xl">
              Make every word{" "}
              <span className="relative inline-block">
                <span className="relative z-10">land.</span>
                <span className="absolute bottom-1 left-0 right-0 h-2 bg-[var(--accent)]/30 -z-10" aria-hidden="true" />
              </span>
            </h1>

            <p className="mt-5 max-w-lg mx-auto lg:mx-0 text-[var(--text-secondary)] text-base sm:text-lg leading-relaxed">
              Upload a clip. Edit words & style with precision. Export a
              ready-to-post MP4. The caption editor built for creators who care
              about craft.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
              <Link href="/upload" prefetch={false}>
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<Upload className="h-5 w-5" />}
                  className="min-w-[180px] shadow-[var(--shadow-glow)] hover:shadow-[0_0_32px_rgba(var(--accent-rgb),0.4)]"
                >
                  Upload a clip
                </Button>
              </Link>
              <Link href="/studio" prefetch={false}>
                <Button
                  variant="glass"
                  size="lg"
                  leftIcon={<Play className="h-5 w-5 fill-[var(--accent)]" />}
                  className="min-w-[180px]"
                >
                  Try the editor
                </Button>
              </Link>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                No account needed for sample editor
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--purple)]" />
                14 templates × 106 fonts
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--success)]" />
                240p–4K export
              </span>
            </div>
          </div>

          {/* Right: Video Stage + Waveform Dock */}
          <div className="relative">
            <div className="relative aspect-[16/10] max-w-[720px] mx-auto rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-deep)] border border-[var(--border-subtle)] shadow-[var(--shadow-xl)]">
              {/* Video Player */}
              <div className="absolute inset-0">
                <video
                  ref={videoRef}
                  src="/home/clipcaptions-example-export.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  poster="/home/use-case-product.jpg"
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  aria-label="Captioned video example"
                />
                {/* Caption overlay simulation */}
                <div className="absolute bottom-6 left-6 right-6 text-center pointer-events-none">
                  <span className="inline-block font-caption font-bold text-[var(--text-pure)] text-lg sm:text-xl px-4 py-2 rounded-[var(--radius-lg)] bg-[var(--bg-void)]/90 backdrop-blur-sm shadow-[var(--shadow-lg)]">
                    Make every word land.
                  </span>
                </div>
              </div>

              {/* Compare split overlay */}
              {showCompare && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    clipPath: `inset(0 ${100 - comparePosition}% 0 0)`,
                  }}
                >
                  <div className="absolute inset-0 bg-[var(--bg-deep)]">
                    <div className="absolute bottom-6 left-6 right-6 text-center">
                      <span className="inline-block font-caption font-bold text-[var(--text-secondary)] text-lg sm:text-xl px-4 py-2 rounded-[var(--radius-lg)] bg-[var(--bg-void)]/90 backdrop-blur-sm">
                        Raw footage
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Compare handle */}
              {showCompare && (
                <button
                  type="button"
                  className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[var(--accent)] pointer-events-auto cursor-col-resize z-10 transition-opacity hover:w-3"
                  style={{ left: `${comparePosition}%` }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const handleMove = (moveEvent: MouseEvent) => {
                      const rect = (
                        e.currentTarget as HTMLElement
                      ).parentElement?.getBoundingClientRect();
                      if (rect) {
                        const percent = Math.max(
                          0,
                          Math.min(100, ((moveEvent.clientX - rect.left) / rect.width) * 100)
                        );
                        setComparePosition(percent);
                      }
                    };
                    const handleUp = () => {
                      window.removeEventListener("mousemove", handleMove);
                      window.removeEventListener("mouseup", handleUp);
                    };
                    window.addEventListener("mousemove", handleMove);
                    window.addEventListener("mouseup", handleUp);
                  }}
                  aria-label="Compare captioned vs raw"
                  aria-valuenow={comparePosition}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  role="slider"
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-1 items-center justify-center">
                    <div className="w-px h-full bg-[var(--bg-void)]" />
                    <ChevronRight className="h-4 w-4 text-[var(--bg-void)] rotate-90" />
                    <ChevronRight className="h-4 w-4 text-[var(--bg-void)] -rotate-90" />
                  </div>
                </button>
              )}

              {/* Stage accent ring */}
              <div className="absolute inset-0 rounded-[var(--radius-2xl)] ring-1 ring-[var(--accent)]/20 pointer-events-none" />
            </div>

            {/* Waveform Dock */}
            <div className="mt-5 relative rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 sm:p-6 shadow-[var(--shadow-lg)]">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="p-2 rounded-full bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] transition-colors"
                    aria-label={isPlaying ? "Pause" : "Play"}
                    aria-pressed={isPlaying}
                  >
                    {isPlaying ? (
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    )}
                  </button>
                  <div className="hidden sm:flex items-center gap-1 font-mono text-[var(--text-muted)] text-xs">
                    <span className="text-[var(--text-primary)] tabular-nums">{formatTime(currentTime)}</span>
                    <span>/</span>
                    <span className="tabular-nums">{formatTime(duration)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCompare(!showCompare)}
                    className={cn(
                      "px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-medium transition-all",
                      showCompare
                        ? "bg-[var(--accent)] text-[var(--bg-void)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)]"
                    )}
                    aria-pressed={showCompare}
                  >
                    Compare
                  </button>
                </div>
              </div>

              <div
                className="relative h-16 cursor-pointer"
                onClick={handleSeek}
                role="slider"
                aria-label="Seek waveform"
                aria-valuenow={Math.round((currentTime / duration) * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                tabIndex={0}
                onKeyDown={(e) => {
                  const video = videoRef.current;
                  if (!video) return;
                  const step = video.duration * 0.05;
                  if (e.key === "ArrowRight") {
                    video.currentTime = Math.min(video.duration, video.currentTime + step);
                  } else if (e.key === "ArrowLeft") {
                    video.currentTime = Math.max(0, video.currentTime - step);
                  } else if (e.key === "Home") {
                    video.currentTime = 0;
                  } else if (e.key === "End") {
                    video.currentTime = video.duration;
                  }
                }}
              >
                <canvas ref={waveformCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
              </div>
            </div>
          </div>
        </MotionReveal>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce-slow" aria-hidden="true">
        <svg className="h-6 w-6 text-[var(--text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M12 5v14M19 12l-7 7-7-7" />
        </svg>
      </div>
    </section>
  );
}