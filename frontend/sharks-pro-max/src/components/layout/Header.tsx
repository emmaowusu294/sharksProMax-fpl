"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/ui/Logo";
import { cn } from "@/lib/utils";
import { useGameweek } from "@/context/GameweekContext";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/table", label: "Table" },
  { href: "/gameweeks", label: "Gameweeks" },
  { href: "/info", label: "Info" },
];

export default function Header() {
  const pathname = usePathname();
  const { currentGameweek } = useGameweek();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="container-content flex h-16 items-center justify-between">
        <Link href="/" aria-label="Sharks Pro Max home">
          <Logo />
        </Link>

        <nav
          className="hidden items-center gap-1 md:flex"
          aria-label="Primary navigation"
        >
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  active ? "text-cyan" : "text-ink-muted hover:text-ink"
                )}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div
          className="rounded-full border border-line bg-bg-raised px-3.5 py-1.5 font-mono text-xs font-semibold text-cyan"
          aria-label={
            currentGameweek ? `Current gameweek: ${currentGameweek.name}` : "Gameweek unavailable"
          }
        >
          {currentGameweek ? `GW ${currentGameweek.id}` : "—"}
        </div>
      </div>
    </header>
  );
}
