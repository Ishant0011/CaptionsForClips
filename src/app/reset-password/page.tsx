import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { AuthFilmStageShell } from "@/components/AuthFilmStageShell";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { PRIVATE_PAGE_ROBOTS, SITE_NAME } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Reset password",
  description: `Set a new password for your ${SITE_NAME} account.`,
  robots: PRIVATE_PAGE_ROBOTS,
};

export default async function ResetPasswordPage() {
  const user = await getVerifiedUser();

  return (
    <AuthFilmStageShell
      backHref="/login"
      backLabel="Sign in"
      stageKicker="Account Recovery"
      stageHeadline="Get back into your editing room."
      stageSubcopy="Choose a new password to keep your private clips, caption revisions, and rendered exports protected."
    >
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="cc-panel-enter w-full max-w-md rounded-2xl border border-[#383043] bg-[#1B1722] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.6)] sm:p-7">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-200">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">
            Reset link expired or missing
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            Password reset links expire quickly for security. Request a new
            link from the sign-in screen.
          </p>
          <Link
            href="/login?mode=forgot"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-page transition hover:bg-accent-hover"
          >
            Request a new reset link
          </Link>
        </div>
      )}
    </AuthFilmStageShell>
  );
}
