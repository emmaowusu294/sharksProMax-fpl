import { useCallback, useEffect, useState } from "react";

const KEY = "sharks-my-team";

// Remembers "This is me" on this phone only. Nothing is sent to our server.
export function useMyTeam() {
  const [myTeam, setMyTeam] = useState<number | null>(null);

  useEffect(() => {
    try {
      setMyTeam(Number(localStorage.getItem(KEY)) || null);
    } catch {
      // Some private browsing modes block this. The site works without it.
    }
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

  return { myTeam, saveMyTeam };
}
