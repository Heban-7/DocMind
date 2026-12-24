"use client";

import { useCallback, useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FooterLinks } from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import EvidenceSnippet from "@/components/landing/EvidenceSnippet";
import Sky from "@/components/landing/Sky";
import { useAuth } from "@/context/AuthContext";
import { useHealth } from "@/hooks/useHealth";
import { API_IS_LOCAL, OfflineError } from "@/lib/api";
import Icon from "@/components/ui/Icon";

/** Shown while the API gives no answer: signing in cannot work, so say why before anyone types a password. */
function ServerOff({ onBack }: { onBack: () => void }) {
  // once the server is back, a failed try from before says nothing any more
  useEffect(() => onBack, [onBack]);
  return (
    <div role="alert" className="mb-6 rounded-md bg-query-wash p-4 text-small text-query">
      <p className="flex items-center gap-2 font-bold">
        <Icon name="error" size={18} />
        DocMind&apos;s server isn&apos;t answering
      </p>
      {API_IS_LOCAL ? (
        <p className="mt-1 text-ink">
          Open a terminal in the DocMind folder and run <code className="font-mono whitespace-nowrap">uv run python run_dev.py</code>. This message goes away once the
          server is up.
        </p>
      ) : (
        <p className="mt-1 text-ink">You can&apos;t sign in until it is back. This page keeps checking.</p>
      )}
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // only ever to a page of this site
  const wanted = searchParams?.get("redirect") ?? "";
  const redirectTarget = /^\/(?![/\\])/.test(wanted) ? wanted : "/dashboard";

  const { login, register, isLoading: authLoading, error: authError, clearError, isAuthenticated } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(searchParams?.get("mode") === "register");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { isOnline, checked, refresh } = useHealth(5000);
  const serverOff = checked && !isOnline;
  const forgetErrors = useCallback(() => {
    setLocalError(null);
    clearError();
  }, [clearError]);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(redirectTarget);
    }
  }, [isAuthenticated, router, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    forgetErrors();
    setIsSubmitting(true);
    try {
      if (isRegisterMode) {
        await register(email, password);
      } else {
        await login(email, password);
      }
      router.push(redirectTarget);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Authentication failed");
      if (err instanceof OfflineError) void refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="w-full max-w-md rounded-xl bg-glass p-7 shadow-lift ring-1 ring-line/60 backdrop-blur-lg sm:p-10">
      <h1 className="font-display text-heading font-semibold">{isRegisterMode ? "Create an account" : "Sign in to DocMind"}</h1>
      <p className="mt-2 mb-8 text-body text-graphite">Ask a financial report a question; every figure in the answer is boxed on its page.</p>

      {serverOff ? (
        <ServerOff onBack={forgetErrors} />
      ) : (
        displayError && (
          <p role="alert" className="mb-6 flex items-start gap-2 rounded-md bg-query-wash p-4 text-small text-query">
            <Icon name="error" size={18} className="mt-0.5 shrink-0" />
            {displayError}
          </p>
        )
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-small font-bold">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            autoComplete="email"
            className="field"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-small font-bold">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              aria-describedby={isRegisterMode ? "login-password-rule" : undefined}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={isRegisterMode ? "new-password" : "current-password"}
              className="field pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide the password" : "Show the password"}
              title={showPassword ? "Hide the password" : "Show the password"}
              className="absolute inset-y-0 right-1 my-auto flex h-10 w-10 items-center justify-center rounded-md text-graphite hover:text-ink"
            >
              <Icon name={showPassword ? "visibility_off" : "visibility"} size={18} />
            </button>
          </div>
          {isRegisterMode && (
            <p id="login-password-rule" className="mt-1.5 text-caption text-graphite">
              At least 6 characters.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || authLoading}
          className="mt-2 h-13 w-full rounded-full bg-action px-4 text-body font-bold text-on-action hover:bg-action-strong disabled:opacity-50"
        >
          {isSubmitting ? (isRegisterMode ? "Creating your account…" : "Signing in…") : isRegisterMode ? "Create an account" : "Sign in"}
        </button>
      </form>

      <p className="mt-8 text-small text-graphite">
        {isRegisterMode ? (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode(false);
                forgetErrors();
              }}
              className="font-bold text-brand underline underline-offset-2 hover:no-underline"
            >
              Sign in
            </button>
          </>
        ) : (
          <>
            Don&apos;t have an account?{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode(true);
                forgetErrors();
              }}
              className="font-bold text-brand underline underline-offset-2 hover:no-underline"
            >
              Create an account
            </button>
          </>
        )}
      </p>
      <p className="mt-2 text-small text-graphite">
        Not ready to sign up?{" "}
        <Link href="/demo" className="font-bold text-brand underline underline-offset-2 hover:no-underline">
          See the demo
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="dawn relative isolate flex min-h-dvh flex-col overflow-x-clip text-ink">
      <Sky className="-z-10" />
      <Navbar />

      <main className="mx-auto grid w-full max-w-page flex-1 items-center gap-12 px-(--gutter) pt-28 pb-16 lg:grid-cols-2 lg:gap-20">
        {/* what an account gets you, beside the form on a wide screen */}
        <div className="hidden lg:block">
          <h2 className="font-display text-display font-semibold">Every answer comes with its page</h2>
          <p className="mt-4 max-w-md text-lead text-ink/85">
            Upload a report, ask in plain language, and open any number to see it highlighted where the report prints it.
          </p>
          <div className="mt-10 max-w-lg">
            <EvidenceSnippet />
          </div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <Suspense
            fallback={
              <p className="flex items-center gap-2 text-graphite">
                <Icon name="progress_activity" className="animate-spin" />
                Loading the sign-in form…
              </p>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </main>

      <FooterLinks />
    </div>
  );
}
