"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Upload, User } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import { AccountMenu } from "@/components/AccountMenu";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/studio", label: "Editor" },
  { href: "/projects", label: "Projects" },
  { href: "/upload", label: "Upload" },
] as const;

export function Header({ userEmail }: { userEmail?: string } = {}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Track scroll for background opacity
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-[var(--z-sticky)] transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)]",
        scrolled
          ? "glass-strong shadow-[var(--shadow-sm)]"
          : "bg-transparent"
      )}
      role="banner"
    >
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0"
            aria-label="ClipCaptions Home"
          >
            <ClipCaptionsLockup markSize={28} />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative px-3 py-2 text-sm font-medium transition-all duration-[var(--dur-fast)] ease-[var(--ease-swift)]",
                    "rounded-[var(--radius-md)]",
                    "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-glow)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-void)]",
                    isActive && "text-[var(--accent)] before:absolute before:bottom-1 before:left-1/2 before:-translate-x-1/2 before:w-0 before:h-[2px] before:bg-[var(--accent)] before:transition-all before:duration-[var(--dur-base)] before:ease-[var(--ease-cinema)] hover:before:w-[60%]"
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-3">
            <Link href="/upload" prefetch={false}>
              <Button variant="primary" size="sm" leftIcon={<Upload className="h-4 w-4" />}>
                Upload
              </Button>
            </Link>
            {userEmail && <AccountMenu userEmail={userEmail} />}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="md:hidden p-2 rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div
            id="mobile-menu"
            className="md:hidden overflow-hidden transition-all duration-[var(--dur-base)] ease-[var(--ease-cinema)] animate-in slide-in-from-top-2 fade-in-0"
            role="navigation"
            aria-label="Mobile navigation"
          >
            <div className="py-4 space-y-1 border-t border-[var(--border-subtle)]">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center px-3 py-2.5 text-sm font-medium rounded-[var(--radius-md)] transition-colors duration-[var(--dur-fast)]",
                      isActive
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-3">
                <Link
                  href="/upload"
                  prefetch={false}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1"
                >
                  <Button variant="primary" fullWidth leftIcon={<Upload className="h-4 w-4" />}>
                    Upload a clip
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}