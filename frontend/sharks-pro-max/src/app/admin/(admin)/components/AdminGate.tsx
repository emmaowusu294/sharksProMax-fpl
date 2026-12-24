"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, checkAdminAuth } from "@/lib/api";
import { rememberAdmin } from "@/lib/adminHint";
import ErrorState from "@/components/ui/ErrorState";

type AuthState = "checking" | "ok" | "failed";

// Shows the admin pages only to someone who is logged in.
// This is for convenience. The API checks the login again on every call.
export default function AdminGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>("checking");

  const verifyAdmin = useCallback(async () => {
    setAuth("checking");

    try {
      await checkAdminAuth();
      rememberAdmin(true);
      setAuth("ok");
    } catch (error) {
      // 401 means "not logged in", so go back to the login page.
      if (error instanceof ApiError && error.status === 401) {
        rememberAdmin(false);
        router.replace("/admin");
        return;
      }

      // Any other error means we could not reach the API.
      setAuth("failed");
    }
  }, [router]);

  useEffect(() => {
    verifyAdmin();
  }, [verifyAdmin]);

  if (auth === "checking") {
    return (
      <p className="py-16 text-center text-[15px] text-purple-soft">
        Loading admin...
      </p>
    );
  }

  if (auth === "failed") {
    return (
      <ErrorState
        title="We couldn't check your login."
        description="The server did not answer. Please try again."
        onRetry={verifyAdmin}
      />
    );
  }

  return <>{children}</>;
}
