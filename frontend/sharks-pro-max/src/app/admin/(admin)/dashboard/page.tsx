"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { ApiError, checkAdminAuth } from "@/lib/api";
import ErrorState from "@/components/ui/ErrorState";

type AuthState = "checking" | "ok" | "failed";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>("checking");

  async function verifyAdmin() {
    setAuth("checking");

    try {
      // The API checks the login cookie for us.
      await checkAdminAuth();
      setAuth("ok");
    } catch (error) {
      // 401 means "not logged in", so go back to the login page.
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/admin");
        return;
      }

      // Any other error means we could not reach the API.
      setAuth("failed");
    }
  }

  useEffect(() => {
    verifyAdmin();
    // We only want this to run once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (auth === "checking") {
    return (
      <p className="px-5 py-16 text-center text-sm text-ink-muted">
        Loading admin...
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
        Admin
      </h1>

      <div className="mt-8">
        {auth === "failed" ? (
          <ErrorState
            title="We couldn't check your login."
            description="The server did not answer. Please try again."
            onRetry={verifyAdmin}
          />
        ) : (
          <section className="surface-card px-6 py-10 text-center">
            <h2 className="font-display text-lg font-bold text-ink">
              Member management is coming
            </h2>

            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
              Soon you will be able to approve and remove members here.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
