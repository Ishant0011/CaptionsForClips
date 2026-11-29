"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FolderKanban, Menu, X } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";

interface PublicHeaderProps {
  userEmail: string | null;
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
    <header className="sticky top-0 z-40 border-b border-[#30233D] bg-[#0A0710]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1376px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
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
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#C5BBD0] transition hover:bg-[#21182D] hover:text-[#F7F3FC]"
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
                className="hidden min-[480px]:inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#342842] bg-[#171020] px-3.5 py-1.5 text-xs font-semibold text-[#F7F3FC] transition hover:border-[#605071] hover:bg-[#21182D]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#BBA0FF]" />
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
                className="hidden min-h-[38px] items-center rounded-full px-3 py-1.5 text-xs font-semibold text-[#C5BBD0] transition hover:text-[#F7F3FC] sm:inline-flex sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                prefetch={false}
                data-testid="header-signup-link"
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#F7F3FC] px-3.5 py-1.5 text-xs font-semibold text-[#111113] transition hover:bg-white sm:px-4"
              >
                <span className="sm:hidden">Sign up</span>
                <span className="hidden sm:inline">Create account</span>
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#342842] bg-[#171020] px-3 py-1.5 text-xs font-semibold text-[#F7F3FC] transition hover:border-[#605071] hover:bg-[#21182D] lg:hidden"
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
          className="border-t border-[#342842] bg-[#0B0810] px-4 pb-4 pt-2 lg:hidden"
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
                className="mb-1 rounded-xl border border-[#605071] bg-[#171020] px-3 py-2.5 text-center text-sm font-semibold text-[#F7F3FC] transition hover:bg-[#21182D]"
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
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#F7F3FC] transition hover:bg-[#21182D]"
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
