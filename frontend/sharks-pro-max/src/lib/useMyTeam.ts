import { useCallback, useEffect, useState } from "react";

const KEY = "sharks-my-team";
// Tells the rest of the page, and the notifications, that the team changed.
export const TEAM_CHANGED = "sharks-team";

// The team on this phone. null when nobody picked one.
export function readMyTeam(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || null;
  } catch {
    // Some private browsing modes block this. The site works without it.
    return null;
  }
}

// Remembers "This is me" on this phone. Our server only knows it when
// notifications are on.
export function useMyTeam() {
  const [myTeam, setMyTeam] = useState<number | null>(null);
  // false until we have looked, for a page that wants to load only once.
  const [hasLooked, setHasLooked] = useState(false);

  useEffect(() => {
    setMyTeam(readMyTeam());
    setHasLooked(true);

    // Another part of the page picked a team.
    const change = (event: Event) => setMyTeam((event as CustomEvent<number | null>).detail);
    window.addEventListener(TEAM_CHANGED, change);
    return () => window.removeEventListener(TEAM_CHANGED, change);
  }, []);

  const saveMyTeam = useCallback((entryId: number | null) => {
    setMyTeam(entryId);

    try {
      if (entryId) {
        localStorage.setItem(KEY, String(entryId));
      } else {
        localStorage.removeItem(KEY);
      }
    } catch {
      // It is remembered until the page closes.
    }

    window.dispatchEvent(new CustomEvent(TEAM_CHANGED, { detail: entryId }));
  }, []);

  return { myTeam, hasLooked, saveMyTeam };
}
