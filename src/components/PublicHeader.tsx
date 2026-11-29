"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FolderKanban, Menu, X } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";
import styles from "@/app/home.module.css";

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
    <header className={styles.header}>
      <div className={styles.headerInner}>
        {/* Left: Brand */}
        <Link
          href="/"
          aria-label="ClipCaptions home"
          className="shrink-0 rounded-lg transition hover:opacity-90"
        >
          <span className={styles.wordmark}>
            <svg width="43" height="32" viewBox="0 0 43 32" fill="none" aria-hidden="true">
              <path d="M10 4H7a3 3 0 0 0-3 3v18a3 3 0 0 0 3 3h3M33 4h3a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3h-3M14 11h15m-15 5h15m-15 5h15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            ClipCaptions
          </span>
        </Link>

        {/* Center: Desktop anchors */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          <Link href="/#how-it-works" className="rounded-lg px-3 py-2 text-base font-semibold text-white hover:text-[#CEB5FF]">
            How it works
          </Link>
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
            <Link
              href="/login?mode=signin"
              prefetch={false}
              data-testid="header-signin-link"
              className={styles.signIn}
            >
              Sign in
            </Link>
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
