"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { logoutAdmin } from "@/lib/api";

const navigationItems = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
  },
  {
    label: "Members",
    href: "/admin/members",
  },
  {
    label: "Weekly entries",
    href: "/admin/entries",
  },
  {
    label: "Results",
    href: "/admin/results",
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function closeMobileMenu() {
    setIsMobileOpen(false);
  }

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);

    try {
      await logoutAdmin();
      router.replace("/admin");
    } catch (error) {
      console.error("Failed to log out:", error);
      setIsLoggingOut(false);
    }
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[244px] border-r border-white/10 bg-bg lg:flex lg:flex-col">
        <SidebarContent
          pathname={pathname}
          isActive={isActive}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />
      </aside>

      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-bg px-4 lg:hidden">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan">
            Sharks Pro Max
          </p>

          <p className="mt-0.5 text-sm font-semibold text-ink">Admin</p>
        </div>

        <button
          type="button"
          onClick={() => setIsMobileOpen(true)}
          aria-label="Open admin navigation"
          aria-expanded={isMobileOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-surface text-ink-muted transition hover:border-white/20 hover:text-ink focus:outline-none focus:ring-4 focus:ring-cyan/10"
        >
          <MenuIcon />
        </button>
      </header>

      {/* Mobile navigation */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <button
            type="button"
            aria-label="Close admin navigation"
            onClick={closeMobileMenu}
            className="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-[2px]"
          />

          {/* Drawer */}
          <aside className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-white/10 bg-bg shadow-2xl">
            {/* Mobile drawer header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan">
                  Sharks Pro Max
                </p>

                <p className="mt-1 text-sm font-semibold text-ink">
                  Admin Control
                </p>
              </div>

              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label="Close admin navigation"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-surface text-ink-muted transition hover:border-white/20 hover:text-ink focus:outline-none focus:ring-4 focus:ring-cyan/10"
              >
                <CloseIcon />
              </button>
            </div>

            <SidebarNavigation
              pathname={pathname}
              isActive={isActive}
              onNavigate={closeMobileMenu}
            />

            {/* Mobile logout */}
            <div className="mt-auto border-t border-white/10 p-4">
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-bg text-sm font-semibold text-ink-muted transition hover:border-danger/30 hover:bg-danger/5 hover:text-danger focus:outline-none focus:ring-4 focus:ring-danger/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function SidebarContent({
  pathname,
  isActive,
  onLogout,
  isLoggingOut,
}: {
  pathname: string;
  isActive: (href: string) => boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
}) {
  return (
    <>
      {/* Brand */}
      <div className="px-7 py-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan">
          Sharks Pro Max
        </p>

        <p className="mt-1 text-sm font-semibold text-ink">Admin Control</p>
      </div>

      {/* Navigation */}
      <SidebarNavigation pathname={pathname} isActive={isActive} />

      {/* Logout */}
      <div className="mt-auto p-3">
        <div className="mb-5 border-t border-white/10" />

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="flex h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-bg text-sm font-semibold text-ink-muted transition hover:border-danger/30 hover:bg-danger/5 hover:text-danger focus:outline-none focus:ring-4 focus:ring-danger/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoggingOut ? "Logging out..." : "Logout"}
        </button>
      </div>
    </>
  );
}

function SidebarNavigation({
  pathname,
  isActive,
  onNavigate,
}: {
  pathname: string;
  isActive: (href: string) => boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="px-3" aria-label="Admin navigation">
      <div className="space-y-1">
        {navigationItems.map((item) => {
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex h-11 items-center rounded-xl px-4 text-sm font-semibold transition ${
                active
                  ? "bg-white/[0.04] text-ink"
                  : "text-ink-muted hover:bg-white/[0.02] hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
