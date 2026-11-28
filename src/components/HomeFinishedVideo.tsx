"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Download, Upload } from "lucide-react";
import {
  HOME_PAUSE_MEDIA_EVENT,
  dispatchHomePauseOthers,
} from "@/lib/home-studio-handoff";

interface HomeFinishedVideoProps {
  isSignedIn: boolean;
}

export function HomeFinishedVideo({ isSignedIn }: HomeFinishedVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const onPauseOthers = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceId?: string }>).detail;
      if (detail?.sourceId === "finished-mp4") return;
      const v = videoRef.current;
      if (v && !v.paused) v.pause();
    };
    window.addEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
    return () =>
      window.removeEventListener(HOME_PAUSE_MEDIA_EVENT, onPauseOthers);
  }, []);

  return (
    <div
      data-testid="home-finished-video"
      className="mt-7 grid grid-cols-1 items-center gap-8 rounded-[2rem] border border-[#181B25]/10 bg-white p-6 shadow-sm sm:p-9 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-12"
    >
      <div className="mx-auto w-full max-w-[280px] lg:mx-0 lg:max-w-none">
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.4rem] bg-[#181B25] shadow-[0_20px_48px_rgba(24,27,37,0.18)]">
          <video
            ref={videoRef}
            data-testid="finished-export-video"
            src="/home/clipcaptions-example-export.mp4"
            poster="/home/clipcaptions-example-poster.jpg"
            controls
            playsInline
            preload="metadata"
            onPlay={() => dispatchHomePauseOthers("finished-mp4")}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div className="max-w-xl">
        <h3 className="text-xl font-extrabold tracking-tight text-[#181B25] sm:text-2xl">
          Rendered by ClipCaptions — captions burned in, speech intact.
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-[#50566A] sm:text-base">
          Play the real exported MP4 right here or download the exact file to
          check typography sharpness, word timing, and audio quality on your own
          device.
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#FAF7F0] p-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-[#50566A]">Resolution</dt>
            <dd className="mt-0.5 font-semibold text-[#181B25]">720×1280</dd>
          </div>
          <div>
            <dt className="text-[#50566A]">Codec</dt>
            <dd className="mt-0.5 font-semibold text-[#181B25]">
              H.264 / AAC MP4
            </dd>
          </div>
          <div>
            <dt className="text-[#50566A]">Duration</dt>
            <dd className="mt-0.5 font-semibold text-[#181B25]">17.6 sec</dd>
          </div>
          <div>
            <dt className="text-[#50566A]">File size</dt>
            <dd className="mt-0.5 font-semibold text-[#181B25]">1.5 MB</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isSignedIn ? (
            <Link
              href="/upload"
              prefetch={false}
              data-testid="finished-upload-cta"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Upload your clip</span>
            </Link>
          ) : (
            <a
              href="/upload"
              data-testid="finished-upload-cta"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2648DB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3BC0]"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Upload your clip</span>
            </a>
          )}

          <a
            href="/home/clipcaptions-example-export.mp4"
            download="clipcaptions-example-720x1280.mp4"
            data-testid="finished-download-mp4"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#181B25]/18 bg-white px-4 py-2.5 text-sm font-semibold text-[#181B25] transition hover:border-[#2648DB]/50 hover:bg-[#EEF2FF]"
          >
            <Download className="h-4 w-4 shrink-0 text-[#2648DB]" />
            <span>Download sample MP4</span>
          </a>
        </div>
      </div>
    </div>
  );
}
