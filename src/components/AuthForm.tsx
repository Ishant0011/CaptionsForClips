"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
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

type OAuthChoice = "google" | "apple" | "azure" | "discord";

const RESEND_COOLDOWN_SEC = 45;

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
  const [showMoreSocial, setShowMoreSocial] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [checkEmailFor, setCheckEmailFor] = useState<string | null>(null);
  const [showResendHelper, setShowResendHelper] = useState(false);

  const hasPrimarySocial =
    enabledProviders.google ||
    enabledProviders.apple ||
    enabledProviders.microsoft;
  const hasSecondarySocial = enabledProviders.discord;
  const hasAnySocial = hasPrimarySocial || hasSecondarySocial;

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
          ...(provider === "azure" ? { scopes: "email" } : {}),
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
        className="w-full max-w-md rounded-[1.75rem] border border-[#2B2C31] bg-[#141416] p-6 shadow-2xl sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#DDF76A]/35 bg-[#DDF76A]/12 text-[#DDF76A]">
          <Mail className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#F5F5F3]">
          Check your email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#B6B7BE]">
          We sent a confirmation link to{" "}
          <span className="font-semibold text-[#F5F5F3]">{checkEmailFor}</span>.
          Open the link to finish creating your account and continue to{" "}
          <span className="font-semibold text-[#F5F5F3]">
            {fromUpload ? "Upload" : "Projects"}
          </span>
          .
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#F5F5F3]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/10 px-3.5 py-2.5 text-xs text-[#F5F5F3]"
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
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white disabled:opacity-60"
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
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#2B2C31] bg-[#1C1D20] px-4 py-2 text-xs font-semibold text-[#F5F5F3] hover:border-[#50515B]"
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
      className="w-full max-w-md rounded-[1.75rem] border border-[#2B2C31] bg-[#141416] p-5 shadow-2xl sm:p-7"
    >
      {/* Top mode switcher: Sign in | Create account */}
      {(mode === "signin" || mode === "signup") && (
        <div
          role="tablist"
          aria-label="Account access mode"
          className="mb-5 grid grid-cols-2 rounded-full border border-[#2B2C31] bg-[#101113] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            data-testid="auth-tab-signin"
            onClick={() => switchMode("signin")}
            className={`min-h-[38px] rounded-full text-xs font-semibold transition sm:text-sm ${
              mode === "signin"
                ? "bg-[#DDF76A] text-[#111113]"
                : "text-[#B6B7BE] hover:text-[#F5F5F3]"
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
                ? "bg-[#DDF76A] text-[#111113]"
                : "text-[#B6B7BE] hover:text-[#F5F5F3]"
            }`}
          >
            Create account
          </button>
        </div>
      )}

      <h1 className="text-2xl font-extrabold tracking-tight text-[#F5F5F3]">
        {heading}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-[#B6B7BE]">{subcopy}</p>

      {/* Gated OAuth Providers — shown ONLY when intentionally enabled via env flags */}
      {hasAnySocial && (mode === "signin" || mode === "signup") && (
        <div className="mt-5 space-y-2.5">
          {enabledProviders.google && (
            <button
              type="button"
              data-testid="oauth-google-btn"
              disabled={oauthLoading !== null || loading}
              onClick={() => void handleOAuth("google")}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full bg-[#F5F5F3] px-4 py-2.5 text-sm font-semibold text-[#111113] transition hover:bg-white disabled:opacity-60"
            >
              {oauthLoading === "google" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>Continue with Google</span>
            </button>
          )}

          {enabledProviders.apple && (
            <button
              type="button"
              data-testid="oauth-apple-btn"
              disabled={oauthLoading !== null || loading}
              onClick={() => void handleOAuth("apple")}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31] disabled:opacity-60"
            >
              {oauthLoading === "apple" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>Continue with Apple</span>
            </button>
          )}

          {enabledProviders.microsoft && (
            <button
              type="button"
              data-testid="oauth-microsoft-btn"
              disabled={oauthLoading !== null || loading}
              onClick={() => void handleOAuth("azure")}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full border border-[#50515B] bg-[#1C1D20] px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:bg-[#2B2C31] disabled:opacity-60"
            >
              {oauthLoading === "azure" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>Continue with Microsoft</span>
            </button>
          )}

          {hasSecondarySocial && (
            <div className="pt-0.5">
              <button
                type="button"
                aria-expanded={showMoreSocial}
                onClick={() => setShowMoreSocial((v) => !v)}
                className="mx-auto inline-flex items-center gap-1 text-xs font-medium text-[#93959F] hover:text-[#F5F5F3]"
              >
                <span>More sign-in options</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showMoreSocial ? "rotate-180" : ""
                  }`}
                />
              </button>
              {showMoreSocial && enabledProviders.discord && (
                <button
                  type="button"
                  data-testid="oauth-discord-btn"
                  disabled={oauthLoading !== null || loading}
                  onClick={() => void handleOAuth("discord")}
                  className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full border border-[#2B2C31] bg-[#101113] px-4 py-2.5 text-sm font-semibold text-[#F5F5F3] transition hover:border-[#50515B]"
                >
                  {oauthLoading === "discord" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>Continue with Discord</span>
                </button>
              )}
            </div>
          )}

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#2B2C31]" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-[#141416] px-2.5 text-[#93959F]">
                or with email
              </span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-testid="auth-error-banner"
          className="mt-4 flex items-start gap-2 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#F5F5F3]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          data-testid="auth-notice-banner"
          className="mt-4 flex items-start gap-2 rounded-xl border border-[#4ADE80]/35 bg-[#4ADE80]/10 px-3.5 py-2.5 text-xs text-[#F5F5F3]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="auth-email"
            className="block text-xs font-semibold text-[#B6B7BE]"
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
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2B2C31] bg-[#101113] px-3.5 py-2.5 text-sm text-[#F5F5F3] placeholder:text-[#93959F] focus:border-[#DDF76A] focus:outline-none"
          />
        </div>

        {(mode === "signin" || mode === "signup") && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#B6B7BE]"
              >
                Password
              </label>
              {mode === "signin" && (
                <button
                  type="button"
                  data-testid="auth-forgot-link"
                  onClick={() => switchMode("forgot")}
                  className="text-xs font-medium text-[#DDF76A] hover:underline"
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
                className="min-h-[44px] w-full rounded-xl border border-[#2B2C31] bg-[#101113] py-2.5 pl-3.5 pr-11 text-sm text-[#F5F5F3] placeholder:text-[#93959F] focus:border-[#DDF76A] focus:outline-none"
              />
              <button
                type="button"
                data-testid="auth-toggle-password"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#93959F] hover:text-[#F5F5F3]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {mode === "signup" && (
              <p className="mt-1.5 text-[11px] text-[#93959F]">
                Use at least 6 characters. We&apos;ll send a confirmation link
                to verify your email.
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          data-testid="auth-submit-btn"
          disabled={loading || oauthLoading !== null}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F3] px-5 py-2.5 text-sm font-semibold text-[#111113] shadow-sm transition hover:bg-white disabled:opacity-60"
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

        {showResendHelper && (mode === "signin" || mode === "signup") && (
          <button
            type="button"
            data-testid="auth-resend-inline"
            disabled={resending || resendCooldown > 0}
            onClick={() => void handleResendConfirmation()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-[#2B2C31] bg-[#1C1D20] px-4 py-1.5 text-xs font-medium text-[#B6B7BE] hover:text-[#F5F5F3] disabled:opacity-60"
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

      {/* Passwordless link option & reciprocal switches */}
      <div className="mt-5 space-y-3 border-t border-[#2B2C31] pt-4 text-center">
        {mode !== "magic" ? (
          <button
            type="button"
            data-testid="auth-magic-link-btn"
            onClick={() => switchMode("magic")}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#2B2C31] bg-[#101113] px-4 py-2 text-xs font-semibold text-[#F5F5F3] transition hover:border-[#50515B]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#DDF76A]" />
            <span>Email me a sign-in link</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className="text-xs font-semibold text-[#DDF76A] hover:underline"
          >
            Back to password sign-in
          </button>
        )}

        {mode === "forgot" && (
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className="block w-full text-xs font-semibold text-[#DDF76A] hover:underline"
          >
            Back to Sign in
          </button>
        )}

        <p className="text-xs text-[#93959F]">
          Want to try without an account?{" "}
          <Link
            href="/studio"
            className="font-semibold text-[#F5F5F3] underline decoration-[#50515B] underline-offset-2 hover:text-[#DDF76A]"
          >
            Open sample studio
          </Link>
        </p>
      </div>
    </div>
  );
}
