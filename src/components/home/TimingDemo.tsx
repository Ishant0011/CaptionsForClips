"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Volume2, VolumeX, SkipBack, SkipForward, Maximize2 } from "lucide-react";

interface WordToken {
  id: string;
  word: string;
  start: number;
  end: number;
  isActive: boolean;
}

const TRANSCRIPT: WordToken[] = [
  { id: "1", word: "Make", start: 0.2, end: 0.55, isActive: false },
  { id: "2", word: "every", start: 0.55, end: 0.95, isActive: false },
  { id: "3", word: "word", start: 0.95, end: 1.45, isActive: false },
  { id: "4", word: "land.", start: 1.45, end: 2.1, isActive: false },
  { id: "5", word: "Captions", start: 2.5, end: 3.1, isActive: false },
  { id: "6", word: "that", start: 3.1, end: 3.35, isActive: false },
  { id: "7", word: "move", start: 3.35, end: 3.8, isActive: false },
  { id: "8", word: "with", start: 3.8, end: 4.0, isActive: false },
  { id: "9", word: "your", start: 4.0, end: 4.25, isActive: false },
  { id: "10", word: "voice.", start: 4.25, end: 4.9, isActive: false },
  { id: "11", word: "Edit", start: 5.3, end: 5.7, isActive: false },
  { id: "12", word: "timing", start: 5.7, end: 6.1, isActive: false },
  { id: "13", word: "per", start: 6.1, end: 6.3, isActive: false },
  { id: "14", word: "word.", start: 6.3, end: 6.8, isActive: false },
  { id: "15", word: "Export", start: 7.2, end: 7.7, isActive: false },
  { id: "16", word: "in", start: 7.7, end: 7.85, isActive: false },
  { id: "17", word: "seconds.", start: 7.85, end: 8.5, isActive: false },
];

const WAVEFORM_SAMPLES = 200;
const DURATION = 10;

export function TimingDemo() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration] = useState(DURATION);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [hoveredWordIndex, setHoveredWordIndex] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);

  // Generate waveform data
  const waveformData = useRef<number[]>([]);
  if (waveformData.current.length === 0) {
    waveformData.current = Array.from({ length: WAVEFORM_SAMPLES }, (_, i) => {
      const t = i / WAVEFORM_SAMPLES * DURATION;
      let amplitude = 0;
      // Simulate speech patterns
      TRANSCRIPT.forEach((token) => {
        if (t >= token.start && t <= token.end) {
          amplitude = Math.max(amplitude, Math.sin((t - token.start) / (token.end - token.start) * Math.PI) * 0.8 + 0.2);
        }
      });
      // Add some noise
      amplitude += (Math.random() - 0.5) * 0.1;
      return Math.max(0.05, Math.min(1, amplitude));
    });
  }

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
    const barWidth = width / WAVEFORM_SAMPLES;
    const maxBarHeight = height * 0.9;

    ctx.clearRect(0, 0, width, height);

    // Draw unplayed portion
    waveformData.current.forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;

      ctx.fillStyle = "#2a2a38";
      ctx.fillRect(x + 0.5, y, Math.max(1, barWidth - 1), barHeight);
    });

    // Draw played portion
    const progress = duration > 0 ? currentTime / duration : 0;
    const playedSamples = Math.floor(WAVEFORM_SAMPLES * progress);

    waveformData.current.slice(0, playedSamples).forEach((value, i) => {
      const x = i * barWidth;
      const barHeight = value * maxBarHeight;
      const y = centerY - barHeight / 2;

      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, "#c8ff00");
      gradient.addColorStop(1, "#a8d800");

      ctx.fillStyle = gradient;
      ctx.fillRect(x + 0.5, y, Math.max(1, barWidth - 1), barHeight);
    });

    // Draw playhead
    const playheadX = width * progress;
    ctx.strokeStyle = "#c8ff00";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, height);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw word boundaries
    ctx.strokeStyle = "rgba(200, 255, 0, 0.3)";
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

  // Update active word based on current time
  useEffect(() => {
    const newIndex = TRANSCRIPT.findIndex(
      (token) => currentTime >= token.start && currentTime <= token.end
    );
    setActiveWordIndex(newIndex);

    // Scroll transcript to keep active word visible
    if (newIndex >= 0 && transcriptRef.current) {
      const words = transcriptRef.current.querySelectorAll("[data-word-index]");
      const activeWord = words[newIndex];
      if (activeWord) {
        activeWord.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  }, [currentTime]);

  // Animation loop for video sync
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const video = videoRef.current;
    if (!video) return;

    const step = 0.5;
    switch (e.key) {
      case " ":
      case "k":
        e.preventDefault();
        togglePlay();
        break;
      case "ArrowRight":
      case "l":
        e.preventDefault();
        video.currentTime = Math.min(video.duration, video.currentTime + step);
        break;
      case "ArrowLeft":
      case "j":
        e.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - step);
        break;
      case "Home":
      case "0":
        e.preventDefault();
        video.currentTime = 0;
        break;
      case "m":
        setIsMuted(!isMuted);
        break;
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
  };

  return (
    <div className="relative" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* Video Player */}
      <div className="relative aspect-[16/9] max-w-4xl mx-auto rounded-[var(--radius-2xl)] overflow-hidden bg-[var(--bg-deep)] border border-[var(--border-subtle)] shadow-[var(--shadow-xl)]">
        <video
          ref={videoRef}
          src="/home/clipcaptions-example-export.mp4"
          muted={isMuted}
          playsInline
          className="w-full h-full object-cover"
          poster="/home/use-case-product.jpg"
          aria-label="Caption timing demonstration"
        />
        {/* Caption overlay */}
        <div className="absolute bottom-6 left-6 right-6 pointer-events-none">
          <div className="inline-block font-caption font-bold text-[var(--text-pure)] text-xl sm:text-2xl px-5 py-3 rounded-[var(--radius-lg)] bg-[var(--bg-void)]/90 backdrop-blur-sm shadow-[var(--shadow-lg)] border border-[var(--border-default)]">
            {TRANSCRIPT
              .filter((t) => currentTime >= t.start && currentTime <= t.end)
              .map((t) => t.word)
              .join(" ") || "—"}
          </div>
        </div>
        {/* Focus ring */}
        <div className="absolute inset-0 ring-2 ring-[var(--accent)]/50 ring-offset-2 ring-offset-[var(--bg-void)] pointer-events-none opacity-0 focus-within:opacity-100" />
      </div>

      {/* Waveform Scrubber */}
      <div className="mt-6">
        <div
          className="relative h-20 cursor-pointer rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] touch-none select-none"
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
            const step = video.duration * 0.02;
            if (e.key === "ArrowRight") {
              video.currentTime = Math.min(video.duration, video.currentTime + step);
            } else if (e.key === "ArrowLeft") {
              video.currentTime = Math.max(0, video.currentTime - step);
            }
          }}
        >
          <canvas ref={waveformCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
          {/* Time tooltip */}
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 transform opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 whitespace-nowrap">
            <span className="px-2 py-1 text-xs font-mono bg-[var(--bg-void)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]">
              {formatTime(currentTime)}
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const video = videoRef.current;
              if (video) {
                video.currentTime = Math.max(0, video.currentTime - 5);
              }
            }}
            className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)] transition-all"
            aria-label="Rewind 5 seconds"
          >
            <SkipBack className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="p-3 rounded-full bg-[var(--accent)] text-[var(--bg-void)] hover:bg-[var(--accent-dim)] active:scale-95 transition-all shadow-[var(--shadow-glow)]"
            aria-label={isPlaying ? "Pause" : "Play"}
            aria-pressed={isPlaying}
          >
            {isPlaying ? (
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
              </svg>
            ) : (
              <svg className="h-6 w-6 ml-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const video = videoRef.current;
              if (video) {
                video.currentTime = Math.min(video.duration, video.currentTime + 5);
              }
            }}
            className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)] transition-all"
            aria-label="Forward 5 seconds"
          >
            <SkipForward className="h-5 w-5" />
          </button>
          <div className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono text-[var(--text-muted)] text-xs">
            <span className="text-[var(--text-primary)] tabular-nums">{formatTime(currentTime)}</span>
            <span>/</span>
            <span className="tabular-nums">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)] transition-all"
              aria-label={isMuted ? "Unmute" : "Mute"}
              aria-pressed={isMuted}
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
                className="w-24 h-1 appearance-none bg-[var(--border-subtle)] rounded-full cursor-pointer accent-[var(--accent)]"
                aria-label="Volume"
              />
            )}
          </div>
          <button
            type="button"
            className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] hover:border-[var(--border-strong)] transition-all"
            aria-label="Fullscreen"
          >
            <Maximize2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Transcript */}
      <div
        ref={transcriptRef}
        className="mt-8 max-w-4xl mx-auto"
        role="region"
        aria-label="Interactive transcript"
      >
        <div className="mb-3 flex items-center justify-between">
          <h4 className="font-heading font-semibold text-[var(--text-primary)]">Transcript — click any word to seek</h4>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {TRANSCRIPT.length} words
          </span>
        </div>
        <div
          className="flex flex-wrap items-center gap-1.5 px-4 py-4 rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] line-height-8"
          style={{ fontSize: "clamp(1rem, 1.5vw, 1.25rem)" }}
        >
          {TRANSCRIPT.map((token, index) => (
            <button
              key={token.id}
              type="button"
              data-word-index={index}
              onClick={() => handleWordClick(index)}
              onMouseEnter={() => setHoveredWordIndex(index)}
              onMouseLeave={() => setHoveredWordIndex(null)}
              className={cn(
                "relative px-1 py-0.5 rounded-[var(--radius-sm)] transition-all duration-[var(--dur-fast)] ease-[var(--ease-spring)]",
                "cursor-pointer select-none",
                index === activeWordIndex
                  ? "text-[var(--bg-void)] bg-[var(--accent)] shadow-[0_0_0_2px_var(--accent-glow)] scale-105 z-10"
                  : hoveredWordIndex === index
                  ? "text-[var(--accent)] bg-[var(--accent-soft)] scale-105"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
              )}
              style={{
                fontFamily: index === activeWordIndex ? "inherit" : "inherit",
                fontWeight: index === activeWordIndex ? 700 : 500,
              }}
              aria-current={index === activeWordIndex ? "true" : "false"}
              aria-label={`Seek to "${token.word}" at ${formatTime(token.start)}`}
            >
              {token.word}
              {index < TRANSCRIPT.length - 1 && <span className="text-[var(--text-muted)]"> </span>}
            </button>
          ))}
        </div>
      </div>

      {/* Keyboard hints */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--text-muted)]">
        <kbd className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">Space</kbd>
        <span className="text-[var(--text-secondary)]">Play/Pause</span>
        <kbd className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">←/→</kbd>
        <span className="text-[var(--text-secondary)]">Seek ±0.5s</span>
        <kbd className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">J/L</kbd>
        <span className="text-[var(--text-secondary)]">Seek ±5s</span>
        <kbd className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">0</kbd>
        <span className="text-[var(--text-secondary)]">Restart</span>
        <kbd className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono">M</kbd>
        <span className="text-[var(--text-secondary)]">Mute</span>
      </div>
    </div>
  );
}