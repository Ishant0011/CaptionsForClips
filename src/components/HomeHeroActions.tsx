"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Play, Upload } from "lucide-react";

interface HomeHeroActionsProps {
  isSignedIn: boolean;
}

type OpenMenu = "upload" | "editor" | null;

export const WORKBENCH_TAB_EVENT = "clipcaptions:workbench-tab";

export function HomeHeroActions({ isSignedIn }: HomeHeroActionsProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const uploadTriggerRef = useRef<HTMLButtonElement | null>(null);
  const editorTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closeMenu = useCallback(
    (restoreFocus: boolean) => {
      const prev = openMenu;
      setOpenMenu(null);
      if (restoreFocus) {
        if (prev === "upload") uploadTriggerRef.current?.focus();
        else if (prev === "editor") editorTriggerRef.current?.focus();
      }
    },
    [openMenu]
  );

  // Escape closes and returns focus; outside pointer closes without stealing focus
  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        closeMenu(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openMenu, closeMenu]);

  const jumpToSupportedFilesFaq = useCallback(() => {
    setOpenMenu(null);
    const details = document.getElementById(
      "faq-formats"
    ) as HTMLDetailsElement | null;
    if (!details) return;
    details.open = true;
    details.scrollIntoView({ behavior: "smooth", block: "start" });
    const summary = details.querySelector("summary");
    if (summary instanceof HTMLElement) {
      window.setTimeout(() => summary.focus({ preventScroll: true }), 180);
    }
  }, []);

  const jumpToWorkbenchTab = useCallback((tab: "style" | "edit") => {
    setOpenMenu(null);
    window.dispatchEvent(
      new CustomEvent(WORKBENCH_TAB_EVENT, { detail: { tab } })
    );
    const section = document.getElementById("how-it-works");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const jumpToPlatforms = useCallback(() => {
    setOpenMenu(null);
    const section = document.getElementById("platforms");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div ref={containerRef} className="relative z-30 mt-3.5 sm:mt-4">
      <div className="flex flex-wrap items-center justify-start gap-2 sm:gap-3">
        {/* PRIMARY SPLIT BUTTON — Upload a clip */}
        <div className="relative inline-flex max-w-full">
          <div className="inline-flex w-full items-stretch rounded-[0.8rem] bg-[#B78BFF] text-[#171022] shadow-sm min-[360px]:w-auto">
            {isSignedIn ? (
              <Link
                href="/upload"
                prefetch={false}
                data-testid="home-upload-cta"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-[0.8rem] pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-[#D3B9FF] sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="whitespace-nowrap">Upload a clip</span>
              </Link>
            ) : (
              <a
                href="/upload"
                data-testid="home-upload-cta"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-[0.8rem] pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-[#D3B9FF] sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="whitespace-nowrap">Upload a clip</span>
              </a>
            )}

            <span
              aria-hidden="true"
              className="my-2 w-px bg-[#111113]/15"
            />

            <button
              ref={uploadTriggerRef}
              type="button"
              data-testid="hero-upload-menu-trigger"
              aria-label="More upload options"
              aria-expanded={openMenu === "upload"}
              aria-controls="hero-upload-dropdown"
              onClick={() =>
                setOpenMenu((prev) => (prev === "upload" ? null : "upload"))
              }
              className="inline-flex min-h-[44px] w-[38px] shrink-0 items-center justify-center rounded-r-[0.8rem] transition hover:bg-[#D3B9FF] sm:w-[42px]"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 motion-reduce:transition-none ${
                  openMenu === "upload" ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          {openMenu === "upload" && (
            <div
              id="hero-upload-dropdown"
              data-testid="hero-upload-dropdown"
              className="absolute left-0 top-full z-50 mt-2 w-[min(264px,calc(100vw-36px))] origin-top rounded-2xl border border-[#342842] bg-[#171020] p-1.5 text-left shadow-2xl ring-1 ring-black/40 transition-all duration-150 motion-reduce:transition-none"
            >
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="upload-menu-upload"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#21182D]"
                >
                  <span className="block text-sm font-semibold text-[#F7F3FC]">
                    Upload video or audio
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B6AAC6]">
                    MP4, MOV, MP3, or WAV · up to 150 MB &amp; 3 min
                  </span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="upload-menu-upload"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#21182D]"
                >
                  <span className="block text-sm font-semibold text-[#F7F3FC]">
                    Upload video or audio
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B6AAC6]">
                    MP4, MOV, MP3, or WAV · up to 150 MB &amp; 3 min
                  </span>
                </a>
              )}

              <button
                type="button"
                data-testid="upload-menu-formats"
                onClick={jumpToSupportedFilesFaq}
                className="block w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-[#21182D]"
              >
                <span className="block text-sm font-semibold text-[#F7F3FC]">
                  See supported files
                </span>
                <span className="mt-0.5 block text-xs text-[#B6AAC6]">
                  Accepted formats, size, and duration limits
                </span>
              </button>

              {isSignedIn && (
                <Link
                  href="/projects"
                  prefetch={false}
                  data-testid="upload-menu-projects"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#21182D]"
                >
                  <span className="block text-sm font-semibold text-[#F7F3FC]">
                    My projects
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B6AAC6]">
                    Open your saved clips and exports
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* SECONDARY SPLIT BUTTON — Try the editor */}
        <div className="relative inline-flex max-w-full">
          <div className="inline-flex w-full items-stretch rounded-[0.8rem] border border-[#59496C] bg-[#17111F] text-[#F7F3FC] min-[360px]:w-auto">
            <Link
              href="/studio"
              data-testid="home-sample-cta"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-[0.8rem] pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-[#21182D] sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current text-[#BBA0FF] sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">Try the editor</span>
            </Link>

            <span aria-hidden="true" className="my-2 w-px bg-[#342842]" />

            <button
              ref={editorTriggerRef}
              type="button"
              data-testid="hero-editor-menu-trigger"
              aria-label="More editor and demo options"
              aria-expanded={openMenu === "editor"}
              aria-controls="hero-editor-dropdown"
              onClick={() =>
                setOpenMenu((prev) => (prev === "editor" ? null : "editor"))
              }
              className="inline-flex min-h-[44px] w-[38px] shrink-0 items-center justify-center rounded-r-[0.8rem] transition hover:bg-[#21182D] sm:w-[42px]"
            >
              <ChevronDown
                className={`h-4 w-4 text-[#C5BBD0] transition-transform duration-150 motion-reduce:transition-none ${
                  openMenu === "editor" ? "rotate-180 text-[#BBA0FF]" : ""
                }`}
              />
            </button>
          </div>

          {openMenu === "editor" && (
            <div
              id="hero-editor-dropdown"
              data-testid="hero-editor-dropdown"
              className="absolute right-0 top-full max-[359px]:left-0 max-[359px]:right-auto z-50 mt-2 w-[min(264px,calc(100vw-36px))] origin-top rounded-2xl border border-[#342842] bg-[#171020] p-1.5 text-left shadow-2xl ring-1 ring-black/40 transition-all duration-150 motion-reduce:transition-none sm:left-0 sm:right-auto"
            >
              <Link
                href="/studio"
                data-testid="editor-menu-studio"
                onClick={() => setOpenMenu(null)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#21182D]"
              >
                Open sample studio
              </Link>
              <button
                type="button"
                data-testid="editor-menu-styles"
                onClick={() => jumpToWorkbenchTab("style")}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#21182D]"
              >
                Compare caption styles
              </button>
              <button
                type="button"
                data-testid="editor-menu-edit"
                onClick={() => jumpToWorkbenchTab("edit")}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#21182D]"
              >
                Try a word correction
              </button>
              <button
                type="button"
                data-testid="editor-menu-platforms"
                onClick={jumpToPlatforms}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#21182D]"
              >
                Preview platform guides
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs font-medium text-[#B6AAC6]">
        No account needed for the sample.
      </p>
    </div>
  );
}
