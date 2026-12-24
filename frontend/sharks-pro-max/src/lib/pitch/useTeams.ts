import { useCallback, useEffect, useRef, useState } from "react";
import { getTeams } from "../api";
import type { TeamsAnswer } from "../types";

// Finished gameweeks we already looked at on this visit, so going back is
// instant and asks for nothing.
const seen = new Map<string, TeamsAnswer>();

export type TeamsProblem = { kind: "off" } | { kind: "error"; message: string };

// The players of one or two teams. gameweek = null means the newest one. While
// matches are on it asks again quietly, with the wait the API gives us.
export function useTeams(entryIds: number[], gameweek: number | null) {
  const key = entryIds.join(",");
  const [data, setData] = useState<TeamsAnswer | null>(null);
  const [problem, setProblem] = useState<TeamsProblem | null>(null);
  const [loading, setLoading] = useState(entryIds.length > 0);

  // An old answer can arrive after a newer question. Counting ignores it.
  const latest = useRef(0);

  const load = useCallback(
    async (isQuiet: boolean) => {
      const mine = ++latest.current;
      if (!key) {
        setData(null);
        setProblem(null);
        setLoading(false);
        return;
      }

      const old = seen.get(`${key}/${gameweek}`);
      setLoading(!isQuiet && !old);
      if (!isQuiet) setProblem(null);

      try {
        const answer = old ?? (await getTeams(key.split(",").map(Number), gameweek));
        if (mine !== latest.current) return;

        if (answer?.isFinal) seen.set(`${key}/${answer.gameweekId}`, answer);
        setData(answer);
        setProblem(answer ? null : { kind: "off" });
      } catch (error) {
        if (mine !== latest.current) return;

        // A quiet refresh that fails keeps what is on the screen. A copy of the
        // same data starts the next try.
        if (isQuiet) setData((now) => now && { ...now });
        else {
          setData(null);
          setProblem({ kind: "error", message: error instanceof Error ? error.message : "Something went wrong." });
        }
      } finally {
        if (mine === latest.current) setLoading(false);
      }
    },
    [key, gameweek],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (!data?.refreshSeconds) return;

    const wait = data.refreshSeconds * 1000;
    const due = Date.now() + wait;

    // Nobody is looking at a hidden page, so it does not ask for anything.
    const ask = () => {
      if (!document.hidden && Date.now() >= due - 500) load(true);
    };
    const timer = setTimeout(ask, wait);
    document.addEventListener("visibilitychange", ask);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [data, load]);

  const reload = useCallback(() => load(false), [load]);
  // Quiet: what is on the screen stays until the new answer is here.
  const refresh = useCallback(() => load(true), [load]);

  return { data, problem, loading, reload, refresh };
}
