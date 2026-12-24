"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { rememberAdmin } from "@/lib/adminHint";
import { logoutAdmin } from "@/lib/api";
import { cn } from "@/lib/utils";

const PAGES = [
  { label: "Entries", href: "/admin/entries" },
  { label: "Members", href: "/admin/members" },
  { label: "Results", href: "/admin/results" },
];

// One plain bar with everything in it, so nothing is hidden behind a button.
export default function AdminMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      await logoutAdmin();
      rememberAdmin(false);
      router.replace("/admin");
    } catch {
      setIsLoggingOut(false);
      window.alert("We couldn't log you out. Please try again.");
    }
  }

  return (
    <header className="on-purple bg-purple text-white">
      <div className="mx-auto max-w-3xl px-4 pt-2">
        <div className="flex items-center justify-between">
          <Link href="/admin/dashboard" className="inline-flex min-h-11 items-center font-black">
            Sharks admin
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="min-h-11 px-1 font-semibold underline underline-offset-4 disabled:opacity-60"
          >
            {isLoggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>

        <nav aria-label="Admin menu" className="flex">
          {PAGES.map((page) => {
            const isHere = pathname.startsWith(page.href);

            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={isHere ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-1 items-center justify-center rounded-t-lg px-2 font-bold",
                  isHere && "bg-lilac text-purple",
                )}
              >
                {page.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
