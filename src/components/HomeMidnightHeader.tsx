import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";

interface HomeMidnightHeaderProps {
  userEmail: string | null;
}

export function HomeMidnightHeader({ userEmail }: HomeMidnightHeaderProps) {
  return (
    <header
      data-testid="home-midnight-header"
      className="relative z-40 border-b border-white/[0.06] bg-[#07060A]/90 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1140px] items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:px-12">
        {/* Left: Violet caption-bracket mark + warm-white ClipCaptions wordmark */}
        <Link
          href="/"
          aria-label="ClipCaptions home"
          className="inline-flex shrink-0 items-center gap-2.5 rounded-lg py-0.5 transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF]"
        >
          <svg
            width={26}
            height={26}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="64" height="64" rx="14" fill="#100D18" />
            <rect
              x="4"
              y="4"
              width="56"
              height="56"
              rx="11"
              stroke="#C49DFF"
              strokeWidth="4.5"
            />
            <rect x="16" y="22" width="32" height="7" rx="3.5" fill="#F5F5F3" />
            <rect x="16" y="35" width="22" height="7" rx="3.5" fill="#C49DFF" />
          </svg>
          <span className="text-[15px] font-bold tracking-[-0.02em] text-[#F5F5F3] sm:text-base">
            ClipCaptions
          </span>
        </Link>

        {/* Right: Signed-out desktop (How it works + Sign in), phone (Sign in), Signed-in (Projects + AccountMenu) */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          <a
            href="#how-it-works"
            data-testid="header-how-it-works"
            className="hidden rounded-lg px-2 py-1 text-sm font-medium text-[#C2BED0] transition hover:text-[#F5F5F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:inline-flex"
          >
            How it works
          </a>

          {userEmail ? (
            <div className="flex items-center gap-2">
              <Link
                href="/projects"
                prefetch={false}
                data-testid="header-projects-link"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#13111C] px-3 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:border-[#C49DFF]/50"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#C49DFF]" />
                <span>Projects</span>
              </Link>
              <AccountMenu userEmail={userEmail} compactMobile />
            </div>
          ) : (
            <Link
              href="/login?mode=signin"
              prefetch={false}
              data-testid="header-signin-link"
              className="inline-flex min-h-[36px] items-center rounded-xl border border-white/18 bg-[#12101A]/85 px-4 py-1.5 text-xs font-semibold text-[#F5F5F3] transition hover:border-[#C49DFF]/60 hover:bg-[#1B1726] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C49DFF] sm:text-sm"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
