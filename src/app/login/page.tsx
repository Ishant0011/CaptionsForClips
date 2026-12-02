import "@/components/studio-workspace.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { ClipCaptionsLockup } from "@/components/ClipCaptionsLogo";
import { sanitizeNextPath } from "@/lib/security/http";
import { PRIVATE_PAGE_ROBOTS } from "@/lib/site";
import {
  getEnabledOAuthProviders,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Account access",
  description:
    "Sign in or create an account to upload clips, save private projects, and export captioned MP4s.",
  robots: PRIVATE_PAGE_ROBOTS,
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/projects");

  const initialMode =
    params.mode === "signup"
      ? "signup"
      : params.mode === "magic"
        ? "magic"
        : params.mode === "forgot"
          ? "forgot"
          : "signin";

  const initialError =
    params.error === "auth_cancelled"
      ? "Sign-in was cancelled before completing. Choose any option below to try again."
      : params.error === "auth_link_expired"
        ? "That email link has expired or was already used. Request a fresh link below."
        : params.error === "auth_callback_failed"
          ? "Sign-in callback failed. Please try signing in again."
          : null;

  const user = await getVerifiedUser();
  if (user) {
    redirect(nextPath);
  }

  return (
    <div className="workspace-tone relative min-h-screen overflow-x-clip bg-[#100C0B] text-[#FFF3E3]">
      <header className="relative z-10 border-b border-[#352924] bg-[#100C0B]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" aria-label="ClipCaptions home">
            <ClipCaptionsLockup markSize={28} />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#352924] bg-[#1A1412] px-3.5 py-1.5 text-xs font-semibold text-[#D8C8BC] transition hover:border-[#5E4940] hover:text-[#FFF3E3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex max-w-[1200px] justify-center px-4 py-8 sm:px-6 sm:py-14">
        <AuthForm
          nextPath={nextPath}
          initialMode={initialMode}
          initialError={initialError}
          supabaseConfigured={isSupabaseConfigured()}
          enabledProviders={getEnabledOAuthProviders()}
        />
      </main>
    </div>
  );
}
