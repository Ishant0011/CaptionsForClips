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
      <div className="flex flex-col items-center justify-center gap-2 min-[360px]:flex-row sm:gap-3">
        {/* PRIMARY SPLIT BUTTON — Upload a clip */}
        <div className="relative inline-flex w-full max-w-[240px] min-[360px]:w-auto min-[360px]:max-w-none">
          <div className="inline-flex w-full items-stretch rounded-full bg-[#F5F5F3] text-[#111113] shadow-sm min-[360px]:w-auto">
            {isSignedIn ? (
              <Link
                href="/upload"
                prefetch={false}
                data-testid="home-upload-cta"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-full pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-white sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="whitespace-nowrap">Upload a clip</span>
              </Link>
            ) : (
              <a
                href="/upload"
                data-testid="home-upload-cta"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-full pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-white sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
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
              className="inline-flex min-h-[44px] w-[38px] shrink-0 items-center justify-center rounded-r-full transition hover:bg-white sm:w-[42px]"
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
              className="absolute left-0 top-full z-50 mt-2 w-[264px] origin-top rounded-2xl border border-[#2B2C31] bg-[#141416] p-1.5 text-left shadow-2xl ring-1 ring-black/40 transition-all duration-150 motion-reduce:transition-none"
            >
              {isSignedIn ? (
                <Link
                  href="/upload"
                  prefetch={false}
                  data-testid="upload-menu-upload"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#1C1D20]"
                >
                  <span className="block text-sm font-semibold text-[#F5F5F3]">
                    Upload video or audio
                  </span>
                  <span className="mt-0.5 block text-xs text-[#93959F]">
                    MP4, MOV, MP3, or WAV · up to 150 MB &amp; 3 min
                  </span>
                </Link>
              ) : (
                <a
                  href="/upload"
                  data-testid="upload-menu-upload"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#1C1D20]"
                >
                  <span className="block text-sm font-semibold text-[#F5F5F3]">
                    Upload video or audio
                  </span>
                  <span className="mt-0.5 block text-xs text-[#93959F]">
                    MP4, MOV, MP3, or WAV · up to 150 MB &amp; 3 min
                  </span>
                </a>
              )}

              <button
                type="button"
                data-testid="upload-menu-formats"
                onClick={jumpToSupportedFilesFaq}
                className="block w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-[#1C1D20]"
              >
                <span className="block text-sm font-semibold text-[#F5F5F3]">
                  See supported files
                </span>
                <span className="mt-0.5 block text-xs text-[#93959F]">
                  Accepted formats, size, and duration limits
                </span>
              </button>

              {isSignedIn && (
                <Link
                  href="/projects"
                  prefetch={false}
                  data-testid="upload-menu-projects"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-xl px-3 py-2.5 transition hover:bg-[#1C1D20]"
                >
                  <span className="block text-sm font-semibold text-[#F5F5F3]">
                    My projects
                  </span>
                  <span className="mt-0.5 block text-xs text-[#93959F]">
                    Open your saved clips and exports
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* SECONDARY SPLIT BUTTON — Try the editor */}
        <div className="relative inline-flex w-full max-w-[240px] min-[360px]:w-auto min-[360px]:max-w-none">
          <div className="inline-flex w-full items-stretch rounded-full border border-[#50515B] bg-[#141416] text-[#F5F5F3] min-[360px]:w-auto">
            <Link
              href="/studio"
              data-testid="home-sample-cta"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-l-full pl-3.5 pr-2.5 text-xs font-semibold transition hover:bg-[#1C1D20] sm:flex-none sm:gap-2 sm:pl-5 sm:pr-3.5 sm:text-[15px]"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current text-[#DDF76A] sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">Try the editor</span>
            </Link>

            <span aria-hidden="true" className="my-2 w-px bg-[#2B2C31]" />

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
              className="inline-flex min-h-[44px] w-[38px] shrink-0 items-center justify-center rounded-r-full transition hover:bg-[#1C1D20] sm:w-[42px]"
            >
              <ChevronDown
                className={`h-4 w-4 text-[#B6B7BE] transition-transform duration-150 motion-reduce:transition-none ${
                  openMenu === "editor" ? "rotate-180 text-[#DDF76A]" : ""
                }`}
              />
            </button>
          </div>

          {openMenu === "editor" && (
            <div
              id="hero-editor-dropdown"
              data-testid="hero-editor-dropdown"
              className="absolute right-0 top-full z-50 mt-2 w-[264px] origin-top rounded-2xl border border-[#2B2C31] bg-[#141416] p-1.5 text-left shadow-2xl ring-1 ring-black/40 transition-all duration-150 motion-reduce:transition-none sm:left-0 sm:right-auto"
            >
              <Link
                href="/studio"
                data-testid="editor-menu-studio"
                onClick={() => setOpenMenu(null)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                Open sample studio
              </Link>
              <button
                type="button"
                data-testid="editor-menu-styles"
                onClick={() => jumpToWorkbenchTab("style")}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                Compare caption styles
              </button>
              <button
                type="button"
                data-testid="editor-menu-edit"
                onClick={() => jumpToWorkbenchTab("edit")}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                Try a word correction
              </button>
              <button
                type="button"
                data-testid="editor-menu-platforms"
                onClick={jumpToPlatforms}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                Preview platform guides
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs font-medium text-[#93959F]">
        No account needed for the sample.
      </p>
    </div>
  );
}
