"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./menu.module.css";

const TABS = [
  { href: "/", label: "Home", path: "M4 11.5 12 5l8 6.5M6 10v9h12v-9" },
  { href: "/table", label: "Table", path: "M5 20v-7M12 20V5M19 20v-10" },
  { href: "/gameweeks", label: "Gameweeks", path: "M4 6h16v14H4zM4 10.5h16M8 3.5V7M16 3.5V7" },
  {
    href: "/info",
    label: "Info",
    path: "M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4M12 11v5M12 8v.2",
  },
];

// At the bottom on phones and at the top on big screens.
export default function SiteMenu() {
  const pathname = usePathname();

  // The admin pages have their own menu.
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav className={styles.menu} aria-label="Main menu">
      {TABS.map((tab) => {
        const isHere =
          tab.href === "/"
            ? pathname === "/" || ["/stories", "/flyer"].includes(pathname)
            : pathname.startsWith(tab.href) || (tab.href === "/table" && pathname === "/winners");

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={styles.item}
            aria-current={isHere ? "page" : undefined}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path
                d={tab.path}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
