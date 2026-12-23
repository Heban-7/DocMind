"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Image from "next/image";
import Link from "next/link";
import EvidenceSnippet from "@/components/landing/EvidenceSnippet";
import { useAuth } from "@/context/AuthContext";
import Icon from "@/components/ui/Icon";

const GLOW = {
  backgroundImage: "radial-gradient(40rem 26rem at 85% 0%, rgb(59 75 219 / 0.45), transparent 65%)",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams?.get("redirect") || "/dashboard";

  const { login, register, isLoading: authLoading, error: authError, clearError, isAuthenticated } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(searchParams?.get("mode") === "register");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(redirectTarget);
    }
  }, [isAuthenticated, router, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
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
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="relative z-10 w-full max-w-md rounded-xl border border-rule bg-sheet p-8 shadow-lift sm:p-10">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md overflow-hidden mx-auto mb-4 border border-ink/20">
          <Image src="/logo.jpg" alt="DocMind Logo" width={48} height={48} className="w-full h-full object-cover" />
        </div>
        <h1 className="mb-2 font-display text-heading font-bold text-ink">{isRegisterMode ? "Create an account" : "Sign in to DocMind"}</h1>

        <p className="text-small text-graphite">Ask a financial report a question; every figure in the answer is boxed on its page.</p>
      </div>

      {/* Error Banner */}
      {displayError && (
        <div role="alert" className="mb-6 p-3 rounded-md bg-query-wash border border-query/40 text-small text-query flex items-center gap-2">
          <Icon name="error" size={18} />
          <span>{displayError}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-small font-semibold text-ink mb-1.5">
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
            className="w-full bg-paper border border-line rounded-md px-4 py-3 text-small text-ink placeholder-graphite focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 transition-all"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-small font-semibold text-ink mb-1.5">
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
              className="w-full bg-paper border border-line rounded-md py-3 pl-4 pr-12 text-small text-ink placeholder-graphite focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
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
          className="mt-2 w-full rounded-full bg-brand px-4 py-3 text-body font-bold text-on-brand hover:bg-brand-strong disabled:opacity-50"
        >
          {isSubmitting ? (isRegisterMode ? "Creating your account…" : "Signing in…") : isRegisterMode ? "Create an account" : "Sign in"}
        </button>
      </form>

      {/* Toggle Register / Login */}
      <div className="relative flex items-center justify-center my-6">
        <div className="w-full border-t border-rule" />
      </div>

      <p className="text-center text-small text-graphite">
        {isRegisterMode ? (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode(false);
                setLocalError(null);
                clearError();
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
                setLocalError(null);
                clearError();
              }}
              className="font-bold text-brand underline underline-offset-2 hover:no-underline"
            >
              Create an account
            </button>
          </>
        )}
      </p>
      <p className="mt-3 text-center text-small text-graphite">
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
    <>
      <Navbar />

      <main className="grid min-h-screen pt-16 lg:grid-cols-2">
        {/* what an account gets you, beside the form on a wide screen */}
        <aside className="night hidden flex-col justify-center px-12 py-16 lg:flex xl:px-20" style={GLOW}>
          <h2 className="max-w-md font-display text-display font-bold text-on-night">Every answer comes with its page</h2>
          <p className="mt-4 max-w-md text-lead text-on-night-muted">
            Upload a report, ask in plain language, and open any number to see it highlighted where the report prints it.
          </p>
          <div className="mt-10 max-w-lg">
            <EvidenceSnippet />
          </div>
          <ul className="mt-8 space-y-2 text-small text-on-night-muted">
            {[
              "Your reports are seen by your account only",
              "Start with a sample report if you have none to hand",
              "Pick the model and see what each answer cost",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Icon name="check_circle" size={16} className="text-night-brand" />
                {t}
              </li>
            ))}
          </ul>
        </aside>

        <div className="flex items-center justify-center bg-paper px-4 py-16">
          <Suspense
            fallback={
              <div className="flex items-center gap-2 text-graphite">
                <Icon name="progress_activity" className="animate-spin" />
                <span>Loading the sign-in form…</span>
              </div>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </main>

      <Footer />
    </>
  );
}
