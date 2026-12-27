"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isHomeLoaded, onHomeLoaded } from "@/lib/phone/home";
import { readMemory } from "@/lib/phone/memory";
import { TEAM_CHANGED, readMyTeam } from "@/lib/useMyTeam";

// Everything about cards loads later, so a page is just as fast as without it.
const PhoneCard = dynamic(() => import("./PhoneCard"), { ssr: false });

// Nobody wants a question in the first seconds after the page is there.
const FIRST_SECONDS = 8_000;

// Small on purpose: it is on every page. It decides when to load the rest.
export default function PhoneHelper() {
  const isHome = usePathname() === "/";
  const [isTime, setIsTime] = useState(false);
  const isLoaded = useSyncExternalStore(onHomeLoaded, isHomeLoaded, () => false);

  // The team changed, or a new day started.
  useEffect(() => {
    const keep = () => {
      if (readMemory().push) import("@/lib/phone/push").then(({ keepInStep }) => keepInStep(readMyTeam()));
    };
    const timer = setTimeout(keep, FIRST_SECONDS / 2);
    window.addEventListener(TEAM_CHANGED, keep);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(TEAM_CHANGED, keep);
    };
  }, []);

  useEffect(() => {
    if (!isHome) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const isInstalled =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true;

    // Only after a team is picked. The first open of the installed app is
    // different: there we start with the team.
    const start = () => {
      clearTimeout(timer);
      if (isInstalled && !readMemory().isWelcomed) setIsTime(true);
      else if (isLoaded && readMyTeam()) timer = setTimeout(() => setIsTime(true), FIRST_SECONDS);
    };
    start();
    window.addEventListener(TEAM_CHANGED, start);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(TEAM_CHANGED, start);
    };
  }, [isHome, isLoaded]);

  return isHome && isTime ? <PhoneCard isHomeLoaded={isLoaded} /> : null;
}
