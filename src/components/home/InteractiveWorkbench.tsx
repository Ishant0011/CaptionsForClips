"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { MotionReveal } from "@/components/layout";
import {
  Download,
  Type,
  Palette,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Maximize2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui";

interface CaptionWord {
  id: string;
  text: string;
  start: number;
  end: number;
  style: {
    fontFamily: string;
    fontWeight: number;
    color: string;
    strokeColor: string;
    strokeWidth: number;
    animation: "none" | "pop" | "fade" | "typewriter";
  };
}

interface Template {
  id: string;
  name: string;
  preview: string;
  styles: CaptionWord["style"];
}

const TRANSCRIPT: CaptionWord[] = [
  { id: "1", text: "This", start: 0.0, end: 0.3, style: {} as CaptionWord["style"] },
  { id: "2", text: "is", start: 0.3, end: 0.5, style: {} as CaptionWord["style"] },
  { id: "3", text: "your", start: 0.5, end: 0.8, style: {} as CaptionWord["style"] },
  { id: "4", text: "caption", start: 0.8, end: 1.3, style: {} as CaptionWord["style"] },
  { id: "5", text: "editor.", start: 1.3, end: 1.9, style: {} as CaptionWord["style"] },
  { id: "6", text: "Edit", start: 2.3, end: 2.7, style: {} as CaptionWord["style"] },
  { id: "7", text: "every", start: 2.7, end: 3.1, style: {} as CaptionWord["style"] },
  { id: "8", text: "word", start: 3.1, end: 3.6, style: {} as CaptionWord["style"] },
  { id: "9", text: "with", start: 3.6, end: 3.8, style: {} as CaptionWord["style"] },
  { id: "10", text: "precision.", start: 3.8, end: 4.5, style: {} as CaptionWord["style"] },
  { id: "11", text: "Style", start: 4.9, end: 5.3, style: {} as CaptionWord["style"] },
  { id: "12", text: "it", start: 5.3, end: 5.5, style: {} as CaptionWord["style"] },
  { id: "13", text: "your", start: 5.5, end: 5.7, style: {} as CaptionWord["style"] },
  { id: "14", text: "way.", start: 5.7, end: 6.2, style: {} as CaptionWord["style"] },
  { id: "15", text: "Export", start: 6.6, end: 7.0, style: {} as CaptionWord["style"] },
  { id: "16", text: "in", start: 7.0, end: 7.15, style: {} as CaptionWord["style"] },
  { id: "17", text: "seconds.", start: 7.15, end: 7.8, style: {} as CaptionWord["style"] },
];

const TEMPLATES: Template[] = [
  {
    id: "kinetic",
    name: "Kinetic Bold",
    preview: "Kinetic Bold",
    styles: {
      fontFamily: "Bebas Neue",
      fontWeight: 700,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 4,
      animation: "pop",
    },
  },
  {
    id: "cinematic",
    name: "Cinematic Fade",
    preview: "Cinematic Fade",
    styles: {
      fontFamily: "DM Serif Display",
      fontWeight: 400,
      color: "#ffffff",
      strokeColor: "#1a1a22",
      strokeWidth: 3,
      animation: "fade",
    },
  },
  {
    id: "typewriter",
    name: "Typewriter Mono",
    preview: "Typewriter Mono",
    styles: {
      fontFamily: "Space Mono",
      fontWeight: 700,
      color: "#c8ff00",
      strokeColor: "#030305",
      strokeWidth: 2,
      animation: "typewriter",
    },
  },
  {
    id: "minimal",
    name: "Minimal Clean",
    preview: "Minimal Clean",
    styles: {
      fontFamily: "Inter",
      fontWeight: 500,
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 2,
      animation: "none",
    },
  },
  {
    id: "neon",
    name: "Neon Glow",
    preview: "Neon Glow",
    styles: {
      fontFamily: "Orbitron",
      fontWeight: 700,
      color: "#00ffff",
      strokeColor: "#000033",
      strokeWidth: 3,
      animation: "pop",
    },
  },
  {
    id: "handwritten",
    name: "Handwritten",
    preview: "Handwritten",
    styles: {
      fontFamily: "Caveat",
      fontWeight: 700,
      color: "#ffeb3b",
      strokeColor: "#332200",
      strokeWidth: 3,
      animation: "fade",
    },
  },
];

const FONTS = [
  "Inter", "Bebas Neue", "DM Serif Display", "Space Mono", "Orbitron",
  "Caveat", "Poppins", "Montserrat", "Roboto", "Oswald", "Playfair Display",
  "Nunito", "Rubik", "Outfit", "Plus Jakarta Sans", "Clash Display",
];

export function InteractiveWorkbench() {
  const [mounted, setMounted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration] = useState(8);
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [selectedTemplate, setSelectedTemplate] = useState(TEMPLATES[0]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showFonts, setShowFonts] = useState(false);
  const [selectedFont, setSelectedFont] = useState("Bebas Neue");
  const [fontSize, setFontSize] = useState(3.5);
  const [fontWeight, setFontWeight] = useState(700);
  const [textColor, setTextColor] = useState("#ffffff");
  const [strokeColor, setStrokeColor] = useState("#000000");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [animation, setAnimation] = useState<CaptionWord["style"]["animation"]>("pop");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [mounted, volume]);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const captionCanvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);

  // Apply template styles to all words
  useEffect(() => {
    TRANSCRIPT.forEach((word) => {
      word.style = { ...selectedTemplate.styles };
    });
    setSelectedFont(selectedTemplate.styles.fontFamily);
    setFontWeight(selectedTemplate.styles.fontWeight);
    setTextColor(selectedTemplate.styles.color);
    setStrokeColor(selectedTemplate.styles.strokeColor);
    setStrokeWidth(selectedTemplate.styles.strokeWidth);
    setAnimation(selectedTemplate.styles.animation);
  }, [selectedTemplate]);

  // Sync video time with word highlighting
  useEffect(() => {
    const newIndex = TRANSCRIPT.findIndex(
      (token) => currentTime >= token.start && currentTime <= token.end
    );
    setActiveWordIndex(newIndex);
  }, [currentTime]);

  // Video playback sync
  useEffect(() => {
    if (!isPlaying) return;

    const animate = () => {
      const video = videoRef.current;
      if (video && !video.paused) {
        setCurrentTime(video.currentTime);
        if (video.currentTime >= video.duration - 0.1) {
          video.pause();
          setIsPlaying(false);
          setCurrentTime(0);
          return;
        }
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying]);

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

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    const canvas = waveformCanvasRef.current;
    if (!video || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));
    video.currentTime = percent * video.duration;
    setCurrentTime(video.currentTime);
  };

  const handleWordClick = (index: number) => {
    const video = videoRef.current;
    if (!video) return;
    const token = TRANSCRIPT[index];
    video.currentTime = token.start;
    setCurrentTime(token.start);
    if (!isPlaying) {
      video.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
  };

  // Draw waveform
  const drawWaveform = useCallback(() => {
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
    const samples = 160;
    const barWidth = width / samples;
    const maxBarHeight = height * 0.85;

    // Generate waveform data
    const waveformData = Array.from({ length: samples }, (_, i) => {
      const t = (i / samples) * duration;
      let amplitude = 0;
      TRANSCRIPT.forEach((token) => {
        if (t >= token.start && t <= token.end) {
          amplitude = Math.max(amplitude, Math.sin((t - token.start) / (token.end - token.start) * Math.PI) * 0.7 + 0.3);
        }
      });
      amplitude += (Math.random() - 0.5) * 0.15;
      return Math.max(0.08, Math.min(1, amplitude));
    });

    ctx.clearRect(0, 0, width, height);

    // Unplayed
    waveformData.forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;
      ctx.fillStyle = "#2a2a38";
      ctx.fillRect(x + 0.5, y, Math.max(1, barWidth - 1), barHeight);
    });

    // Played
    const progress = duration > 0 ? currentTime / duration : 0;
    const playedSamples = Math.floor(samples * progress);
    waveformData.slice(0, playedSamples).forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;
      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, "#c8ff00");
      gradient.addColorStop(1, "#a8d800");
      ctx.fillStyle = gradient;
      ctx.fillRect(x + 0.5, y, Math.max(1, barWidth - 1), barHeight);
    });

    // Playhead
    const playheadX = width * progress;
    ctx.strokeStyle = "#c8ff00";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, height);
    ctx.stroke();
    ctx.setLineDash([]);

    // Word boundaries
    ctx.strokeStyle = "rgba(200, 255, 0, 0.25)";
    ctx.lineWidth = 1;
    TRANSCRIPT.forEach((token) => {
      const x = (token.start / duration) * width;
      ctx.beginPath();
      ctx.moveTo(x, height * 0.15);
      ctx.lineTo(x, height * 0.85);
      ctx.stroke();
    });
  }, [currentTime, duration]);

  useEffect(() => {
    drawWaveform();
    const handleResize = () => drawWaveform();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [drawWaveform]);

  // Draw caption preview on canvas
  const drawCaptionPreview = useCallback(() => {
    const canvas = captionCanvasRef.current;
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

    ctx.clearRect(0, 0, width, height);

    // Draw safe zone indicators
    ctx.strokeStyle = "rgba(200, 255, 0, 0.3)";
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    // Bottom safe zone (20% from bottom)
    const safeBottom = height * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, height - safeBottom);
    ctx.lineTo(width, height - safeBottom);
    ctx.stroke();
    // Top safe zone (15% from top)
    const safeTop = height * 0.15;
    ctx.beginPath();
    ctx.moveTo(0, safeTop);
    ctx.lineTo(width, safeTop);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw active word
    if (activeWordIndex >= 0) {
      const word = TRANSCRIPT[activeWordIndex];
      const style = word.style;

      const fontSizePx = fontSize * 16; // rem to px approx
      ctx.font = `${style.fontWeight} ${fontSizePx}px "${style.fontFamily}", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const x = width / 2;
      const y = height - safeBottom - 40; // Position above bottom safe zone

      // Stroke
      if (style.strokeWidth > 0) {
        ctx.strokeStyle = style.strokeColor;
        ctx.lineWidth = style.strokeWidth * dpr;
        ctx.strokeText(word.text, x, y);
      }

      // Fill
      ctx.fillStyle = style.color;
      ctx.fillText(word.text, x, y);

      // Animation indicator
      if (style.animation === "pop") {
        // Draw pop effect
        const scale = 1 + Math.sin(Date.now() / 100) * 0.1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.translate(-x, -y);
        ctx.restore();
      }
    } else {
      // Show placeholder
      ctx.font = `${fontWeight} ${fontSize * 16}px "${selectedFont}", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (strokeWidth > 0) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth * dpr;
        ctx.strokeText("Your caption appears here", width / 2, height / 2);
      }
      ctx.fillStyle = textColor;
      ctx.fillText("Your caption appears here", width / 2, height / 2);
    }
  }, [activeWordIndex, fontSize, fontWeight, selectedFont, textColor, strokeColor, strokeWidth, animation]);

  useEffect(() => {
    drawCaptionPreview();
    const handleResize = () => drawCaptionPreview();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [drawCaptionPreview]);

  // Trigger caption preview redraw when active word changes
  useEffect(() => {
    drawCaptionPreview();
  }, [activeWordIndex, drawCaptionPreview]);

  const applyStyleToAll = () => {
    const newStyle: CaptionWord["style"] = {
      fontFamily: selectedFont,
      fontWeight,
      color: textColor,
      strokeColor,
      strokeWidth,
      animation,
    };
    TRANSCRIPT.forEach((word) => {
      word.style = { ...newStyle };
    });
    drawCaptionPreview();
  };

  // Apply on any style change
  useEffect(() => {
    applyStyleToAll();
  }, [selectedFont, fontWeight, textColor, strokeColor, strokeWidth, animation]);

  if (!mounted) {
    return (
      <section
        id="workbench"
        className="relative py-16 lg:py-24 overflow-hidden"
        aria-labelledby="workbench-heading"
      >
        <div className="absolute inset-0 bg-[var(--bg-void)]" />
      </section>
    );
  }

  return (
    <section
      id="workbench"
      className="relative py-16 lg:py-24 overflow-hidden"
      aria-labelledby="workbench-heading"
    >
      {/* Background */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-[var(--accent)]/4 via-transparent to-[var(--purple)]/4 blur-[300px]" />
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <MotionReveal
          as="div"
          className="text-center mb-10 lg:mb-12"
          animation="fade-up"
          duration={600}
          delay={0}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold uppercase tracking-wider mb-4">
            Live Editor Demo
          </span>
          <h2 id="workbench-heading" className="font-display font-bold italic text-[var(--text-pure)] leading-[1.1] tracking-tight text-3xl sm:text-4xl lg:text-5xl">
            Try the{" "}
            <span className="relative inline-block">
              <span className="relative z-10">workbench</span>
              <span className="absolute bottom-1 left-0 right-0 h-2 bg-[var(--accent)]/30 -z-10" aria-hidden="true" />
            </span>
          </h2>
          <p className="mt-4 max-w-2xl mx-auto text-[var(--text-secondary)] text-base sm:text-lg leading-relaxed">
            This is a fully functional prototype. Play the video, click words to seek, switch templates,
            customize styles — everything updates in real time.
          </p>
        </MotionReveal>

        {/* Main Workbench Layout */}
        <div className="grid lg:grid-cols-[1fr_420px] gap-8">
          {/* Left: Video Stage + Transcript */}
          <div className="space-y-6">
            {/* Video Stage */}
            <div className="relative aspect-[16/9] rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-deep)] border border-[var(--border-subtle)] shadow-[var(--shadow-xl)]">
              <video
                ref={videoRef}
                src="/home/clipcaptions-example-export.mp4"
                muted={isMuted}
                playsInline
                className="w-full h-full object-cover"
                poster="/home/use-case-product.jpg"
                aria-label="Interactive caption editor preview"
              />

              {/* Caption overlay rendered on canvas */}
              <div className="absolute inset-0 pointer-events-none">
                <canvas
                  ref={captionCanvasRef}
                  className="w-full h-full"
                  aria-hidden="true"
                />
              </div>

              {/* Safe zone indicators on video */}
              <div className="absolute inset-0 pointer-events-none opacity-50" aria-hidden="true">
                <div className="absolute bottom-0 left-0 right-0 h-[20%] bg-gradient-to-t from-[var(--accent)]/30 to-transparent" />
                <div className="absolute top-0 left-0 right-0 h-[15%] bg-gradient-to-b from-[var(--accent)]/30 to-transparent" />
              </div>

              {/* Stage controls */}
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 pointer-events-auto">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="p-2 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label={isPlaying ? "Pause" : "Play"}
                    aria-pressed={isPlaying}
                  >
                    {isPlaying ? (
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
                    ) : (
                      <svg className="h-5 w-5 ml-1" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    )}
                  </button>
                  <span className="font-mono text-xs text-[var(--text-muted)] hidden sm:block">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-2 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label={isMuted ? "Unmute" : "Mute"}
                  >
                    {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  </button>
                  {!isMuted && (
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-20 h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]"
                      aria-label="Volume"
                    />
                  )}
                  <button
                    type="button"
                    className="p-2 rounded-full bg-[var(--bg-void)]/80 backdrop-blur-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    aria-label="Fullscreen"
                  >
                    <Maximize2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Waveform Scrubber */}
            <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
              <div className="flex items-center justify-between gap-4 mb-3">
                <h4 className="font-heading font-medium text-[var(--text-primary)]">Waveform Timeline</h4>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">Space</kbd>
                  <span>Play/Pause</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">←/→</kbd>
                  <span>Seek</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">Click word</kbd>
                  <span>Jump</span>
                </div>
              </div>
              <div
                className="relative h-16 cursor-pointer rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-default)] touch-none select-none"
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
                  if (e.key === "ArrowRight") video.currentTime = Math.min(video.duration, video.currentTime + step);
                  else if (e.key === "ArrowLeft") video.currentTime = Math.max(0, video.currentTime - step);
                }}
              >
                <canvas ref={waveformCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
              </div>
            </div>

            {/* Interactive Transcript */}
            <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h4 className="font-heading font-medium text-[var(--text-primary)]">Transcript — click any word to seek</h4>
                <span className="text-xs font-mono text-[var(--text-muted)]">{TRANSCRIPT.length} words</span>
              </div>
              <div className="p-4 max-h-64 overflow-y-auto">
                <div className="flex flex-wrap items-center gap-1.5 line-height-8" style={{ fontSize: "clamp(1rem, 1.5vw, 1.25rem)" }}>
                  {TRANSCRIPT.map((token, index) => (
                    <button
                      key={token.id}
                      type="button"
                      onClick={() => handleWordClick(index)}
                      className={cn(
                        "relative px-1.5 py-0.5 rounded-[var(--radius-sm)] transition-all duration-[var(--dur-fast)] ease-[var(--ease-spring)]",
                        "cursor-pointer select-none",
                        index === activeWordIndex
                          ? "text-[var(--bg-void)] bg-[var(--accent)] shadow-[0_0_0_2px_var(--accent-glow)] scale-105 z-10 font-bold"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] font-medium"
                      )}
                      aria-current={index === activeWordIndex ? "true" : "false"}
                      aria-label={`Seek to "${token.text}" at ${formatTime(token.start)}`}
                    >
                      {token.text}
                      {index < TRANSCRIPT.length - 1 && <span className="text-[var(--text-muted)]"> </span>}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Style Panel */}
          <div className="space-y-4">
            {/* Templates */}
            <MotionReveal
              as="div"
              animation="fade-left"
              duration={500}
              delay={100}
            >
              <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-[var(--accent)]" />
                    <h4 className="font-heading font-medium text-[var(--text-primary)]">Templates</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTemplates(!showTemplates)}
                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    aria-expanded={showTemplates}
                    aria-label={showTemplates ? "Collapse templates" : "Expand templates"}
                  >
                    {showTemplates ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
                <div className={cn("px-4 pb-4 transition-all duration-[var(--dur-base)]", showTemplates ? "" : "max-h-0 overflow-hidden")}>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATES.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(template);
                          setShowTemplates(false);
                        }}
                        className={cn(
                          "relative p-3 rounded-[var(--radius-lg)] border-2 text-left transition-all duration-[var(--dur-fast)]",
                          "hover:scale-[1.02] hover:shadow-[var(--shadow-md)]",
                          selectedTemplate.id === template.id
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--shadow-glow)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/30"
                        )}
                        aria-current={selectedTemplate.id === template.id ? "true" : "false"}
                      >
                        <div className="font-heading font-medium text-sm text-[var(--text-primary)]">{template.name}</div>
                        <div className="mt-1 text-xs text-[var(--text-muted)] font-mono" style={{ fontFamily: template.styles.fontFamily }}>
                          {template.preview}
                        </div>
                        {selectedTemplate.id === template.id && (
                          <Check className="absolute top-1.5 right-1.5 h-4 w-4 text-[var(--accent)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </MotionReveal>

            {/* Typography Controls */}
            <MotionReveal
              as="div"
              animation="fade-left"
              duration={500}
              delay={150}
            >
              <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Type className="h-5 w-5 text-[var(--accent)]" />
                    <h4 className="font-heading font-medium text-[var(--text-primary)]">Typography</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFonts(!showFonts)}
                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    aria-expanded={showFonts}
                    aria-label={showFonts ? "Collapse fonts" : "Expand fonts"}
                  >
                    {showFonts ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
                <div className={cn("px-4 pb-4 transition-all duration-[var(--dur-base)]", showFonts ? "" : "max-h-0 overflow-hidden")}>
                  {/* Font Family */}
                  <div className="mb-4">
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Font Family</label>
                    <div className="relative">
                      <select
                        value={selectedFont}
                        onChange={(e) => setSelectedFont(e.target.value)}
                        className="w-full appearance-none px-3 py-2 pr-10 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 focus:outline-none cursor-pointer"
                        style={{ fontFamily: selectedFont }}
                      >
                        {FONTS.map((font) => (
                          <option key={font} value={font} style={{ fontFamily: font }}>
                            {font}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)] pointer-events-none" />
                    </div>
                  </div>

                  {/* Font Weight */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-[var(--text-muted)]">Weight</label>
                      <span className="text-xs font-mono text-[var(--text-primary)]">{fontWeight}</span>
                    </div>
                    <input
                      type="range"
                      min="100"
                      max="900"
                      step="100"
                      value={fontWeight}
                      onChange={(e) => setFontWeight(Number(e.target.value))}
                      className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]"
                      aria-label="Font weight"
                    />
                    <div className="flex justify-between text-xs text-[var(--text-muted)] mt-1">
                      <span>Light</span>
                      <span>Regular</span>
                      <span>Medium</span>
                      <span>Bold</span>
                      <span>Black</span>
                    </div>
                  </div>

                  {/* Font Size */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-[var(--text-muted)]">Size</label>
                      <span className="text-xs font-mono text-[var(--text-primary)]">{fontSize}rem</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="6"
                      step="0.25"
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]"
                      aria-label="Font size"
                    />
                  </div>
                </div>
              </div>
            </MotionReveal>

            {/* Colors & Effects */}
            <MotionReveal
              as="div"
              animation="fade-left"
              duration={500}
              delay={200}
            >
              <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-5 w-5 text-[var(--accent)]" />
                    <h4 className="font-heading font-medium text-[var(--text-primary)]">Colors & Effects</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    aria-expanded={showAdvanced}
                    aria-label={showAdvanced ? "Hide advanced" : "Show advanced"}
                  >
                    {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
                <div className="px-4 pb-4">
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    {/* Text Color */}
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Text Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="w-10 h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] cursor-pointer appearance-none"
                          aria-label="Text color picker"
                        />
                        <input
                          type="text"
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-mono text-sm focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 focus:outline-none"
                          placeholder="#ffffff"
                        />
                      </div>
                    </div>
                    {/* Stroke Color */}
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Stroke Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={strokeColor}
                          onChange={(e) => setStrokeColor(e.target.value)}
                          className="w-10 h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] cursor-pointer appearance-none"
                          aria-label="Stroke color picker"
                        />
                        <input
                          type="text"
                          value={strokeColor}
                          onChange={(e) => setStrokeColor(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-mono text-sm focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 focus:outline-none"
                          placeholder="#000000"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Stroke Width */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-[var(--text-muted)]">Stroke Width</label>
                      <span className="text-xs font-mono text-[var(--text-primary)]">{strokeWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="8"
                      step="1"
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]"
                      aria-label="Stroke width"
                    />
                  </div>

                  {/* Animation */}
                  <div className="mb-4">
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Animation</label>
                    <div className="flex flex-wrap gap-2">
                      {(["none", "pop", "fade", "typewriter"] as const).map((anim) => (
                        <button
                          key={anim}
                          type="button"
                          onClick={() => setAnimation(anim)}
                          className={cn(
                            "px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-medium transition-all",
                            animation === anim
                              ? "bg-[var(--accent)] text-[var(--bg-void)] shadow-[var(--shadow-glow)]"
                              : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)] border border-[var(--border-default)]"
                          )}
                          aria-pressed={animation === anim}
                        >
                          {anim.charAt(0).toUpperCase() + anim.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Advanced options */}
                  <div className={cn("transition-all duration-[var(--dur-base)] overflow-hidden", showAdvanced ? "max-h-64 opacity-100" : "max-h-0 opacity-0")}>
                    <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Line Height</label>
                        <input type="range" min="1" max="2" step="0.1" defaultValue={1.2} className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Letter Spacing</label>
                        <input type="range" min="-0.05" max="0.2" step="0.01" defaultValue={0} className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Text Shadow</label>
                        <input type="range" min="0" max="20" step="1" defaultValue={0} className="w-full h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">Background Highlight</label>
                        <input type="color" defaultValue="#000000" className="w-10 h-10 rounded-[var(--radius-md)] border border-[var(--border-default)] cursor-pointer appearance-none" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </MotionReveal>

            {/* Export Preview */}
            <MotionReveal
              as="div"
              animation="fade-left"
              duration={500}
              delay={250}
            >
              <div className="rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
                <div className="flex items-center gap-2 mb-4">
                  <Download className="h-5 w-5 text-[var(--accent)]" />
                  <h4 className="font-heading font-medium text-[var(--text-primary)]">Export Preview</h4>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Format</span>
                    <span className="font-mono text-[var(--text-primary)]">MP4 (H.264/AAC)</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Resolution</span>
                    <span className="font-mono text-[var(--text-primary)]">1080p</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Duration</span>
                    <span className="font-mono text-[var(--text-primary)]">{formatTime(duration)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Words</span>
                    <span className="font-mono text-[var(--text-primary)]">{TRANSCRIPT.length}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>Template</span>
                    <span className="font-mono text-[var(--text-primary)]">{selectedTemplate.name}</span>
                  </div>
                </div>
                <div className="mt-4 flex gap-3">
                  <Button variant="primary" className="flex-1" leftIcon={<Download className="h-4 w-4" />}>
                    Export MP4
                  </Button>
                  <Button variant="outline" className="flex-1" leftIcon={<Copy className="h-4 w-4" />}>
                    Copy SRT
                  </Button>
                </div>
              </div>
            </MotionReveal>
          </div>
        </div>
      </div>
    </section>
  );
}