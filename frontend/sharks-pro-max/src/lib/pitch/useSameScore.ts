import { useEffect, useRef } from "react";

// The table and the pitch come in separate answers. When one has a newer score
// than the other, both are asked again, once for each difference. So one page
// never keeps two different scores.
export function useSameScore(
  table: { gameweek: number; score: number | null } | null,
  pitch: { gameweek: number; score: number | null } | null,
  refresh: () => void,
) {
  const asked = useRef("");
  const key = (side: typeof table) => side && `${side.gameweek}/${side.score}`;
  const [one, two] = [key(table), key(pitch)];

  useEffect(() => {
    if (!one || !two || one === two || asked.current === `${one}-${two}`) return;

    asked.current = `${one}-${two}`;
    refresh();
  }, [one, two, refresh]);
}
