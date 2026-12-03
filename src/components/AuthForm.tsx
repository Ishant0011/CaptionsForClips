"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { EnabledOAuthProviders } from "@/lib/supabase/env";

export type AuthFormMode = "signin" | "magic" | "signup" | "forgot";

interface AuthFormProps {
  nextPath: string;
  initialMode?: AuthFormMode;
  initialError?: string | null;
  supabaseConfigured: boolean;
  enabledProviders: EnabledOAuthProviders;
}

type OAuthChoice = "google";

const RESEND_COOLDOWN_SEC = 45;

/** Official 4-color Google "G" mark (24x24 viewBox, rendered at 18x18). */
function GoogleGIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm({
  nextPath,
  initialMode = "signin",
  initialError,
  supabaseConfigured,
  enabledProviders,
}: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthFormMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [oauthLoading, setOauthLoading] = useState<OAuthChoice | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [checkEmailFor, setCheckEmailFor] = useState<string | null>(null);
  const [showResendHelper, setShowResendHelper] = useState(false);

  const googleEnabled = enabledProviders.google;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  function switchMode(nextMode: AuthFormMode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setCheckEmailFor(null);
    if (nextMode !== "signin" && nextMode !== "signup") {
      setShowResendHelper(false);
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", nextMode);
      if (nextPath && nextPath !== "/projects") {
        url.searchParams.set("next", nextPath);
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleOAuth(provider: OAuthChoice) {
    if (!supabaseConfigured) {
      setError(
        "Supabase environment variables are not configured on this server."
      );
      return;
    }

    setError(null);
    setNotice(null);
    setOauthLoading(provider);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setOauthLoading(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start social sign-in."
      );
      setOauthLoading(null);
    }
  }

  async function handleResendConfirmation(targetEmail?: string) {
    const trimmed = (targetEmail ?? email).trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Enter your email address first to resend confirmation.");
      return;
    }
    if (resendCooldown > 0) return;

    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, nextPath }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not resend confirmation email.");
        return;
      }
      setResendCooldown(RESEND_COOLDOWN_SEC);
      setNotice(
        data.message ||
          "If an unconfirmed account exists for that email, we sent a fresh confirmation link."
      );
    } catch {
      setError("Network error while resending confirmation email.");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabaseConfigured) {
      setError(
        "Supabase environment variables are not configured on this server."
      );
      return;
    }

    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === "signin") {
        const res = await fetch("/api/auth/signin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(data.error || "Invalid email or password.");
          setShowResendHelper(true);
          return;
        }
        router.push(nextPath);
        router.refresh();
      } else if (mode === "magic") {
        const res = await fetch("/api/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            nextPath,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        if (!res.ok) {
          setError(data.error || "Could not send sign-in link.");
          return;
        }
        setResendCooldown(RESEND_COOLDOWN_SEC);
        setNotice(
          data.message || "Check your inbox for a one-time sign-in link."
        );
      } else if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        if (!res.ok) {
          setError(data.error || "Could not send password reset email.");
          return;
        }
        setNotice(
          data.message ||
            "If an account exists for that email, we sent a password reset link."
        );
      } else {
        const trimmedEmail = email.trim();
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
            nextPath,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          hasSession?: boolean;
        };
        if (!res.ok) {
          setError(data.error || "Could not create account.");
          return;
        }

        if (data.hasSession) {
          router.push(nextPath);
          router.refresh();
        } else {
          setCheckEmailFor(trimmedEmail);
          setResendCooldown(RESEND_COOLDOWN_SEC);
          setShowResendHelper(true);
        }
      }
    } catch {
      setError("Network error while authenticating. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const fromUpload = nextPath.startsWith("/upload");

  const heading =
    mode === "signup"
      ? "Create your account"
      : mode === "magic"
        ? "Email me a sign-in link"
        : mode === "forgot"
          ? "Reset your password"
          : "Sign in to ClipCaptions";

  const subcopy =
    mode === "signup"
      ? fromUpload
        ? "An account is needed to upload a personal clip. You'll return straight to Upload after confirming."
        : "Create a free account to upload clips, save projects, and export captioned MP4s."
      : mode === "magic"
        ? "We'll send a one-time sign-in link. If you're new, following the link also creates your account."
        : mode === "forgot"
          ? "Enter your account email and we'll send a password reset link."
          : fromUpload
            ? "Sign in to upload your clip — you'll return directly to Upload."
            : "Access your private projects, saved presets, and MP4 exports.";

  // Dedicated "Check your email" confirmation view after signup
  if (checkEmailFor) {
    return (
      <div
        data-testid="auth-check-email"
        className="w-full max-w-md rounded-[1.75rem] border border-[#383043] bg-[#1B1722] p-6 shadow-2xl sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B69ED8]/35 bg-[#B69ED8]/12 text-[#B69ED8]">
          <Mail className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#FEF8E6]">
          Check your email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#C6BDC7]">
          We sent a confirmation link to{" "}
          <span className="font-semibold text-[#FEF8E6]">{checkEmailFor}</span>.
          Open the link to finish creating your account and continue to{" "}
          <span className="font-semibold text-[#FEF8E6]">
            {fromUpload ? "Upload" : "Projects"}
          </span>
          .
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FEF8E6]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/10 px-3.5 py-2.5 text-xs text-[#FEF8E6]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
            <span>{notice}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="auth-resend-confirmation"
            disabled={resending || resendCooldown > 0}
            onClick={() => void handleResendConfirmation(checkEmailFor)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#FEF8E6] px-5 py-2.5 text-sm font-semibold text-[#20110C] transition hover:bg-white disabled:opacity-60"
          >
            {resending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>
              {resendCooldown > 0
                ? `Resend confirmation (${resendCooldown}s)`
                : "Resend confirmation email"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchMode("signin")}
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#383043] bg-[#211A16] px-4 py-2 text-xs font-semibold text-[#FEF8E6] hover:border-[#5E496C]"
          >
            Back to Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="auth-form-card"
      data-auth-mode={mode}
      className="w-full max-w-md rounded-[1.75rem] border border-[#383043] bg-[#1B1722] p-5 shadow-2xl sm:p-7"
    >
      {/* Top mode switcher: Sign in | Create account */}
      {(mode === "signin" || mode === "signup") && (
        <div
          role="tablist"
          aria-label="Account access mode"
          className="mb-5 grid grid-cols-2 rounded-full border border-[#383043] bg-[#100E13] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            data-testid="auth-tab-signin"
            onClick={() => switchMode("signin")}
            className={`min-h-[38px] rounded-full text-xs font-semibold transition sm:text-sm ${
              mode === "signin"
                ? "bg-[#B69ED8] text-[#20110C]"
                : "text-[#C6BDC7] hover:text-[#FEF8E6]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            data-testid="auth-tab-signup"
            onClick={() => switchMode("signup")}
            className={`min-h-[38px] rounded-full text-xs font-semibold transition sm:text-sm ${
              mode === "signup"
                ? "bg-[#B69ED8] text-[#20110C]"
                : "text-[#C6BDC7] hover:text-[#FEF8E6]"
            }`}
          >
            Create account
          </button>
        </div>
      )}

      <h1 className="text-2xl font-extrabold tracking-tight text-[#FEF8E6]">
        {heading}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-[#C6BDC7]">{subcopy}</p>

      {/* Gated Google OAuth — identical presentation on Sign in and Create account */}
      {googleEnabled && (mode === "signin" || mode === "signup") && (
        <div className="mt-4 space-y-3.5">
          <button
            type="button"
            data-testid="oauth-google-btn"
            disabled={oauthLoading !== null || loading}
            onClick={() => void handleOAuth("google")}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full border border-[#383043] bg-[#241E2C] px-4 py-2.5 text-sm font-semibold text-[#FEF8E6] transition hover:border-[#B69ED8]/60 hover:bg-[#2E2638] disabled:opacity-60"
          >
            {oauthLoading === "google" ? (
              <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin text-[#B69ED8]" />
            ) : (
              <GoogleGIcon />
            )}
            <span>
              {oauthLoading === "google"
                ? "Redirecting to Google…"
                : "Continue with Google"}
            </span>
          </button>

          <div className="relative py-0.5">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#383043]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-[#1B1722] px-2.5 text-[#A9988C]">
                Or continue with email
              </span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-testid="auth-error-banner"
          className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FEF8E6]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          data-testid="auth-notice-banner"
          className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/10 px-3.5 py-2.5 text-xs text-[#FEF8E6]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div>
          <label
            htmlFor="auth-email"
            className="block text-xs font-semibold text-[#C6BDC7]"
          >
            Email address
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#383043] bg-[#100E13] px-3.5 py-2.5 text-sm text-[#FEF8E6] placeholder:text-[#A9988C] focus:border-[#B69ED8] focus:outline-none"
          />
        </div>

        {(mode === "signin" || mode === "signup") && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#C6BDC7]"
              >
                Password
              </label>
              {mode === "signin" && (
                <button
                  type="button"
                  data-testid="auth-forgot-link"
                  onClick={() => switchMode("forgot")}
                  className="text-xs font-medium text-[#B69ED8] hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>

            <div className="relative mt-1.5">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "signup"
                    ? "At least 6 characters"
                    : "Enter your password"
                }
                className="min-h-[44px] w-full rounded-xl border border-[#383043] bg-[#100E13] py-2.5 pl-3.5 pr-11 text-sm text-[#FEF8E6] placeholder:text-[#A9988C] focus:border-[#B69ED8] focus:outline-none"
              />
              <button
                type="button"
                data-testid="auth-toggle-password"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#A9988C] hover:text-[#FEF8E6]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {mode === "signup" && (
              <p className="mt-1.5 text-[11px] text-[#A9988C]">
                We&apos;ll send a confirmation link to verify your email.
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          data-testid="auth-submit-btn"
          disabled={loading || oauthLoading !== null}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#B69ED8] px-5 py-2.5 text-sm font-semibold text-[#20110C] shadow-sm transition hover:bg-[#FF8E75] disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            {mode === "signup"
              ? "Create account"
              : mode === "magic"
                ? "Send sign-in link"
                : mode === "forgot"
                  ? "Send reset link"
                  : "Sign in"}
          </span>
        </button>

        {mode === "signup" && <p className="text-xs text-ink-secondary">
          <a className="underline" href="/privacy">Privacy</a>{" · "}
          <a className="underline" href="/terms">Terms</a>
        </p>}
        {showResendHelper && (mode === "signin" || mode === "signup") && (
          <button
            type="button"
            data-testid="auth-resend-inline"
            disabled={resending || resendCooldown > 0}
            onClick={() => void handleResendConfirmation()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-[#383043] bg-[#211A16] px-4 py-1.5 text-xs font-medium text-[#C6BDC7] hover:text-[#FEF8E6] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
            />
            <span>
              {resendCooldown > 0
                ? `Resend confirmation (${resendCooldown}s)`
                : "Didn't get the confirmation email? Resend"}
            </span>
          </button>
        )}
      </form>

      {/* Passwordless link option (Sign in) & sample studio link (both tabs) */}
      <div className="mt-4 space-y-3 border-t border-[#383043] pt-3.5 text-center">
        {mode === "signin" && (
          <button
            type="button"
            data-testid="auth-magic-link-btn"
            onClick={() => switchMode("magic")}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#383043] bg-[#100E13] px-4 py-2 text-xs font-semibold text-[#FEF8E6] transition hover:border-[#5E496C]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#B69ED8]" />
            <span>Email me a sign-in link</span>
          </button>
        )}

        {mode === "magic" && (
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className="text-xs font-semibold text-[#B69ED8] hover:underline"
          >
            Back to password sign-in
          </button>
        )}

        {mode === "forgot" && (
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className="block w-full text-xs font-semibold text-[#B69ED8] hover:underline"
          >
            Back to Sign in
          </button>
        )}

        <p className="text-xs text-[#A9988C]">
          Want to try without an account?{" "}
          <Link
            href="/studio"
            className="font-semibold text-[#FEF8E6] underline decoration-[#5E496C] underline-offset-2 hover:text-[#B69ED8]"
          >
            Open sample studio
          </Link>
        </p>
      </div>
    </div>
  );
}
