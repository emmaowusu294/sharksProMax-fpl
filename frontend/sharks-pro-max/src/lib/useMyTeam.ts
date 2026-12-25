import { useCallback, useEffect, useState } from "react";

const KEY = "sharks-my-team";

// The team on this phone. null when nobody picked one.
export function readMyTeam(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || null;
  } catch {
    // Some private browsing modes block this. The site works without it.
    return null;
  }
}

// Remembers "This is me" on this phone only. Nothing is sent to our server.
export function useMyTeam() {
  const [myTeam, setMyTeam] = useState<number | null>(null);
  // false until we have looked, for a page that wants to load only once.
  const [hasLooked, setHasLooked] = useState(false);

  useEffect(() => {
    setMyTeam(readMyTeam());
    setHasLooked(true);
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
  }, []);

  return { myTeam, hasLooked, saveMyTeam };
}
