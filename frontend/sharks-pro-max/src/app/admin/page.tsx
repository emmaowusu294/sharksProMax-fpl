"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, checkAdminAuth, loginAdmin } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();

  const [accessCode, setAccessCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function checkAuthentication() {
      try {
        // If the browser already has a valid admin session,
        // skip the login screen entirely.
        await checkAdminAuth();

        router.replace("/admin/dashboard");
      } catch (error) {
        // 401 means there is simply no active admin session.
        if (error instanceof ApiError && error.status === 401) {
          setIsCheckingAuth(false);
          return;
        }

        // If the API itself is unavailable, still allow the
        // administrator to attempt a login.
        setIsCheckingAuth(false);
      }
    }

    checkAuthentication();
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedAccessCode = accessCode.trim();

    if (!trimmedAccessCode) {
      setError("Enter your admin access code.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      // The backend validates the code and sets the HttpOnly
      // authentication cookie.
      await loginAdmin({
        accessCode: trimmedAccessCode,
      });

      // Replace prevents the login page from remaining in
      // browser history after successful authentication.
      router.replace("/admin/dashboard");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError("Invalid admin access code.");
      } else if (error instanceof ApiError) {
        setError(error.message);
      } else {
        setError("Unable to connect to Sharks Pro Max. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  if (isCheckingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-5 text-ink">
        <p className="text-sm text-ink-muted">Checking admin access...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center px-5 py-10 sm:px-8">
        <section className="w-full max-w-[420px]">
          {/* Header */}
          <div className="mb-9">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-cyan">
              Sharks Pro Max
            </p>

            <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
              Admin access
            </h1>

            <p className="mt-3 max-w-sm text-sm leading-6 text-ink-muted">
              Sign in to access the Sharks Pro Max admin control panel.
            </p>
          </div>

          {/* Login card */}
          <div className="rounded-[28px] border border-white/10 bg-surface p-5 shadow-2xl sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label
                  htmlFor="accessCode"
                  className="mb-2.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted"
                >
                  Access code
                </label>

                <input
                  id="accessCode"
                  name="accessCode"
                  type="password"
                  value={accessCode}
                  onChange={(event) => {
                    setAccessCode(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter your access code"
                  autoComplete="current-password"
                  autoFocus
                  disabled={isLoading}
                  className="h-14 w-full rounded-2xl border border-white/10 bg-raised px-4 text-base text-bg outline-none transition placeholder:text-ink-faint focus:border-cyan/50 focus:ring-4 focus:ring-cyan/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm leading-5 text-danger"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="h-14 w-full rounded-2xl bg-cyan px-5 text-sm font-bold text-bg transition hover:opacity-90 focus:outline-none focus:ring-4 focus:ring-cyan/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? "Authenticating..." : "Continue"}
              </button>
            </form>

            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="text-center text-xs leading-5 text-ink-faint">
                Authorized Sharks Pro Max administrators only.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-ink-faint">
            Sharks Pro Max · Admin Control
          </p>
        </section>
      </div>
    </main>
  );
}
