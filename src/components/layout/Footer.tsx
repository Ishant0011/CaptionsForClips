"use client";

import type { JSX } from "react";
import Link from "next/link";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import { cn } from "@/lib/utils";

const FOOTER_LINKS = {
  product: [
    { href: "/upload", label: "Upload a clip" },
    { href: "/studio", label: "Sample editor" },
    { href: "/projects", label: "Projects" },
  ],
  explore: [
    { href: "#how-it-works", label: "How it works" },
    { href: "#platforms", label: "Platforms" },
    { href: "#demo-styles", label: "Caption styles" },
    { href: "#finished", label: "Finished examples" },
    { href: "#faq", label: "FAQ" },
  ],
  help: [
    { href: "#faq-formats", label: "File limits & formats" },
    { href: "#faq-privacy", label: "Private projects" },
    { href: "#faq-signin", label: "Account access" },
  ],
  legal: [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/cookies", label: "Cookie Policy" },
  ],
} as const;

const SOCIAL_LINKS = [
  { href: "https://twitter.com/clipcaptions", label: "Twitter", icon: "twitter" },
  { href: "https://github.com/clipcaptions", label: "GitHub", icon: "github" },
  { href: "https://discord.gg/clipcaptions", label: "Discord", icon: "discord" },
] as const;

function SocialIcon({ name }: { name: string }) {
  const icons: Record<string, JSX.Element> = {
    twitter: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 9.72-3.308.308-7.45-8.558-8.165 9.536-3.324-.307 8.536-9.743L.96 5.76h3.34l6.93 7.952L23.04 2.25h-4.796Z" />
      </svg>
    ),
    github: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.604-3.369-1.341-3.369-1.341-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.268 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.293 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.163 22 16.418 22 12c0-5.523-4.477-10-10-10Z" />
      </svg>
    ),
    discord: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.675 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.083.083 0 00.031.057 19.9 19.9 0 005.992 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-5.902.077.077 0 01.013-.128 10.2 10.2 0 00.372-1.328.074.074 0 01.077-.073h.007a.077.077 0 01.079.057c.07.32.156.644.253.969a.073.073 0 00.075.066h.005c.07.004.14-.024.194-.068a6.623 6.623 0 001.314-3.639.071.071 0 01.018-.116 11.26 11.26 0 011.68-2.473.077.077 0 01.128.019 15.842 15.842 0 015.119 1.97.072.072 0 01-.014.135 11.62 11.62 0 01-2.737 4.424.077.077 0 01-.127.018.07.07 0 01-.044-.126c-.266-.83-.386-1.696-.386-2.571 0-.715.111-1.42.34-2.104a.077.077 0 01.02-.123 19.78 19.78 0 004.775-4.823.061.061 0 00-.021-.097ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
      </svg>
    ),
  };
  return icons[name] || null;
}

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-deep)]" role="contentinfo">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:gap-12">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link href="/" className="inline-block mb-4" aria-label="ClipCaptions Home">
              <ClipCaptionsLockup markSize={28} />
            </Link>
            <p className="text-sm leading-relaxed text-[var(--text-muted)] max-w-xs">
              Word-timed captions for short-form video. Upload a clip, edit words and style, and export a ready-to-post MP4.
            </p>
            <div className="mt-6 flex items-center gap-4">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors duration-[var(--dur-fast)]"
                  aria-label={social.label}
                >
                  <SocialIcon name={social.icon} />
                </a>
              ))}
            </div>
          </div>

          {/* Product */}
          <nav aria-label="Product links">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">Product</h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_LINKS.product.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-[var(--accent)] transition-colors duration-[var(--dur-fast)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Explore */}
          <nav aria-label="Explore links">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">Explore</h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_LINKS.explore.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="hover:text-[var(--accent)] transition-colors duration-[var(--dur-fast)]">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Help & Trust */}
          <nav aria-label="Help and trust links">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">Help & Trust</h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_LINKS.help.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="hover:text-[var(--accent)] transition-colors duration-[var(--dur-fast)]">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mt-6 mb-3">Legal</h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {FOOTER_LINKS.legal.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-[var(--accent)] transition-colors duration-[var(--dur-fast)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-[var(--text-muted)]">
            © {new Date().getFullYear()} ClipCaptions. All rights reserved.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Made with care for creators everywhere.
          </p>
        </div>
      </div>
    </footer>
  );
}