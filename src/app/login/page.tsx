import "@/components/studio-workspace.css";
import { redirect } from "next/navigation";
import { AuthFilmStageShell } from "@/components/AuthFilmStageShell";
import { AuthForm } from "@/components/AuthForm";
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
    <AuthFilmStageShell>
      <AuthForm
        nextPath={nextPath}
        initialMode={initialMode}
        initialError={initialError}
        supabaseConfigured={isSupabaseConfigured()}
        enabledProviders={getEnabledOAuthProviders()}
      />
    </AuthFilmStageShell>
  );
}
