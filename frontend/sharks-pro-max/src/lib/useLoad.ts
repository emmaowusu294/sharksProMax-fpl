import { useCallback, useEffect, useRef, useState } from "react";

// Loads something from the API when the page opens, and again when `load`
// changes. Wrap `load` in useCallback so it only changes when it should.
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // If you change the gameweek quickly, an old answer can arrive last.
  // Counting the requests lets us ignore it.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++latest.current;

    setLoading(true);
    setError(null);

    try {
      const answer = await load();

      if (mine === latest.current) {
        setData(answer);
      }
    } catch (problem) {
      if (mine === latest.current) {
        setData(null);
        setError(
          problem instanceof Error ? problem.message : "Something went wrong.",
        );
      }
    } finally {
      if (mine === latest.current) {
        setLoading(false);
      }
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
