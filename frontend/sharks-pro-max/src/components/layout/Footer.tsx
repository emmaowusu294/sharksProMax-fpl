"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  if (usePathname().startsWith("/admin")) return null;

  return (
    // The space at the bottom is for the menu on phones.
    <footer className="border-t border-line pb-[calc(86px+env(safe-area-inset-bottom))] pt-6 min-[900px]:pb-8">
      <div className="container-content text-[15px] text-purple-soft">
        <p className="font-black text-purple">Sharks Pro Max</p>
        <p>Run by the community, for the community.</p>
        <p>Not connected to the Premier League or FPL.</p>
        <p>
          &copy; {new Date().getFullYear()}, developed by{" "}
          <a
            href="https://emmanuelowusu.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link text-purple"
          >
            emmanuelowusu.dev
          </a>
        </p>
      </div>
    </footer>
  );
}
