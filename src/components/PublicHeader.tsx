"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FolderKanban, Menu, X } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";

interface PublicHeaderProps {
  userEmail: string | null;
  variant?: "dark" | "ivory";
}

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#platforms", label: "Platforms" },
  { href: "/#demo-styles", label: "Caption styles" },
  { href: "/#examples", label: "Examples" },
  { href: "/#faq", label: "FAQ" },
] as const;

export function PublicHeader({ userEmail }: PublicHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const firstItemRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    firstItemRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#2B2C31] bg-[#070709]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <Link
          href="/"
          aria-label="ClipCaptions home"
          className="shrink-0 rounded-lg transition hover:opacity-90"
        >
          <ClipCaptionsLockup markSize={28} />
        </Link>

        {/* Center: Desktop anchors */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#B6B7BE] transition hover:bg-[#1C1D20] hover:text-[#F5F5F3]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Clear signed-out Sign in + Create account OR signed-in Projects + AccountMenu */}
        <div className="flex shrink-0 items-center gap-2">
          {userEmail ? (
            <>
              <Link
                href="/projects"
                prefetch={false}
                data-testid="header-projects-link"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#2B2C31] bg-[#141416] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:border-[#50515B] hover:bg-[#1C1D20]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#DDF76A]" />
                <span>Projects</span>
              </Link>
              <AccountMenu userEmail={userEmail} compactMobile />
            </>
          ) : (
            <>
              <Link
                href="/login?mode=signin"
                prefetch={false}
                data-testid="header-signin-link"
                className="hidden min-h-[38px] items-center rounded-full px-3 py-1.5 text-xs font-semibold text-[#B6B7BE] transition hover:text-[#F5F5F3] sm:inline-flex sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                prefetch={false}
                data-testid="header-signup-link"
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#F5F5F3] px-3.5 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-white sm:px-4"
              >
                Create account
              </Link>
            </>
          )}

          {/* Mobile labeled Menu toggle */}
          <button
            ref={menuBtnRef}
            type="button"
            data-testid="mobile-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#2B2C31] bg-[#141416] px-3 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:border-[#50515B] hover:bg-[#1C1D20] lg:hidden"
          >
            {menuOpen ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Menu className="h-3.5 w-3.5" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile collapsible menu — puts Sign in at the very top for signed-out visitors */}
      {menuOpen && (
        <div
          id="mobile-nav-drawer"
          data-testid="mobile-nav-drawer"
          className="border-t border-[#2B2C31] bg-[#070709] px-4 pb-4 pt-2 lg:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col gap-1"
          >
            {!userEmail && (
              <Link
                ref={firstItemRef}
                href="/login?mode=signin"
                prefetch={false}
                data-testid="mobile-signin-link"
                onClick={() => setMenuOpen(false)}
                className="mb-1 rounded-xl border border-[#50515B] bg-[#141416] px-3 py-2.5 text-center text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                Sign in
              </Link>
            )}
            {NAV_LINKS.map((item, idx) => (
              <a
                key={item.href}
                ref={userEmail && idx === 0 ? firstItemRef : undefined}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#F5F5F3] transition hover:bg-[#1C1D20]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
