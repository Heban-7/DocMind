"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import Icon from "@/components/ui/Icon";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams?.get("redirect") || "/dashboard";

  const { login, register, isLoading: authLoading, error: authError, clearError, isAuthenticated } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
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
    <div className="w-full max-w-md bg-sheet border border-rule rounded-md p-8 sm:p-10 shadow-dialog relative z-10">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md overflow-hidden mx-auto mb-4 border border-ink/20">
          <Image
            src="/logo.jpg"
            alt="DocMind Logo"
            width={48}
            height={48}
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="text-heading sm:text-heading font-bold text-ink tracking-tight mb-2">
          {isRegisterMode ? "Create Account" : "Sign In to DocMind"}
        </h1>

        <p className="text-small text-graphite">
          Enterprise Document Intelligence Refinery
        </p>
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
            className="w-full bg-paper border border-line rounded-md px-4 py-3 text-small text-ink placeholder-graphite focus:outline-none focus:ring-2 focus:ring-ink transition-all"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-small font-semibold text-ink mb-1.5">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            aria-describedby="login-password-rule"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete={isRegisterMode ? "new-password" : "current-password"}
            className="w-full bg-paper border border-line rounded-md px-4 py-3 text-small text-ink placeholder-graphite focus:outline-none focus:ring-2 focus:ring-ink transition-all"
          />
          <p id="login-password-rule" className="mt-1.5 text-caption text-graphite">
            At least 6 characters.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || authLoading}
          className="w-full bg-ink hover:bg-ink/85 text-on-ink py-3 px-4 rounded-md font-bold text-body disabled:opacity-50 mt-2"
        >
          {isSubmitting
            ? (isRegisterMode ? "Creating Account..." : "Signing In...")
            : (isRegisterMode ? "Create Account" : "Sign In to DocMind")}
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
              onClick={() => { setIsRegisterMode(false); setLocalError(null); clearError(); }}
              className="text-ink font-bold hover:underline"
            >
              Sign In
            </button>
          </>
        ) : (
          <>
            Don&apos;t have an account?{" "}
            <button
              onClick={() => { setIsRegisterMode(true); setLocalError(null); clearError(); }}
              className="text-ink font-bold hover:underline"
            >
              Create Account
            </button>
          </>
        )}
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      <Navbar />

      <main className="min-h-screen pt-24 pb-16 px-4 flex items-center justify-center relative bg-paper transition-colors duration-300">
        <Suspense fallback={
          <div className="text-graphite flex items-center gap-2">
            <Icon name="progress_activity" className="animate-spin" />
            <span>Loading authentication form...</span>
          </div>
        }>
          <LoginForm />
        </Suspense>
      </main>

      <Footer />
    </>
  );
}
