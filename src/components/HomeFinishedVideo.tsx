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
      className="mt-8 grid grid-cols-1 items-center gap-8 rounded-[2rem] border border-[#2B2C31] bg-[#141416] p-6 sm:p-9 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-12"
    >
      <div className="mx-auto w-full max-w-[280px] lg:mx-0 lg:max-w-none">
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.4rem] border border-[#50515B]/60 bg-[#070709] shadow-2xl">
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
        <h3 className="text-xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-2xl">
          Rendered by ClipCaptions — captions burned in, speech intact.
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-[#B6B7BE] sm:text-base">
          Play the exported MP4 right here or download the exact file to inspect
          typography sharpness, word timing, and audio quality before signing
          in.
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-[#2B2C31] bg-[#101113] p-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-[#93959F]">Resolution</dt>
            <dd className="mt-0.5 font-semibold text-[#F5F5F3]">720×1280</dd>
          </div>
          <div>
            <dt className="text-[#93959F]">Format</dt>
            <dd className="mt-0.5 font-semibold text-[#F5F5F3]">
              H.264 / AAC MP4
            </dd>
          </div>
          <div>
            <dt className="text-[#93959F]">Duration</dt>
            <dd className="mt-0.5 font-semibold text-[#F5F5F3]">17.6 sec</dd>
          </div>
          <div>
            <dt className="text-[#93959F]">File size</dt>
            <dd className="mt-0.5 font-semibold text-[#F5F5F3]">1.5 MB</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isSignedIn ? (
            <Link
              href="/upload"
              prefetch={false}
              data-testid="finished-upload-cta"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Upload your clip</span>
            </Link>
          ) : (
            <a
              href="/upload"
              data-testid="finished-upload-cta"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Upload your clip</span>
            </a>
          )}

          <a
            href="/home/clipcaptions-example-export.mp4"
            download="clipcaptions-example-720x1280.mp4"
            data-testid="finished-download-mp4"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31]"
          >
            <Download className="h-4 w-4 shrink-0 text-[#DDF76A]" />
            <span>Download sample MP4</span>
          </a>
        </div>
      </div>
    </div>
  );
}
