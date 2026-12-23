"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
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
      <main className="mx-auto max-w-md px-5 py-16">
        <p>Checking admin access...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <p className="font-black">Sharks Pro Max</p>
      <h1 className="mt-1 text-[34px]">Admin login</h1>

      <form onSubmit={handleSubmit} className="mt-6">
        <label htmlFor="accessCode" className="font-bold">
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
          autoComplete="current-password"
          autoFocus
          disabled={isLoading}
          className="field mt-2 disabled:opacity-60"
        />

        {error && (
          <p role="alert" className="mt-3 font-semibold text-pink-dark">
            {error}
          </p>
        )}

        <button type="submit" disabled={isLoading} className="btn-primary mt-4 w-full">
          {isLoading ? "Checking..." : "Log in"}
        </button>
      </form>

      <Link href="/" className="text-link mt-6">
        Back to the website
      </Link>
    </main>
  );
}
