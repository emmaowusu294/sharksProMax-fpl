import { useEffect, useMemo, useState } from "react";
import { getFixtures, getLive } from "../api";
import type { GameweekLeaderboard, LiveSnapshot } from "../types";
import { findKickOff, hasNoPoints, makeLineup, type LineupRow } from "./lineup";

interface Found {
  gameweek: number;
  live: LiveSnapshot | null;
  // null when nobody could tell us.
  kickOff: number | null;
}

async function find(gameweek: number, given: LiveSnapshot | null | undefined): Promise<Found> {
  const answer = given === undefined ? await getLive().catch(() => null) : given;
  const live = answer?.gameweekId === gameweek ? answer : null;
  // Without live data we still get the first kick-off from the matches.
  const matches = live?.matches ?? (await getFixtures(gameweek).catch(() => []));

  return { gameweek, live, kickOff: findKickOff(matches) };
}

// What to show for a gameweek: the normal table, or who is in until the first
// kick-off. It changes to the table by itself at that moment.
//
// Home already has the live data and passes it on. Other pages leave it out.
export function useLineup(
  board: GameweekLeaderboard,
  meId: number | null,
  given?: LiveSnapshot | null,
): { show: "table" | "loading" | "lineup"; rows: LineupRow[] } {
  const mustLook = hasNoPoints(board);
  const [found, setFound] = useState<Found | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!mustLook) return;
    let cancelled = false;

    find(board.gameweekId, given).then((answer) => {
      if (!cancelled) {
        setNow(Date.now());
        setFound(answer);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mustLook, board.gameweekId, given]);

  const current = found?.gameweek === board.gameweekId ? found : null;
  const kickOff = current?.kickOff ?? null;

  useEffect(() => {
    const wait = kickOff === null ? 0 : kickOff - Date.now();
    if (wait <= 0) return;

    const timer = setTimeout(() => setNow(Date.now()), wait);
    // A phone that was asleep can miss the moment, so look again on return.
    const look = () => setNow(Date.now());
    document.addEventListener("visibilitychange", look);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [kickOff]);

  const rows = useMemo(() => makeLineup(board, current?.live ?? null, meId), [board, current, meId]);

  if (!mustLook) return { show: "table", rows: [] };
  if (!current) return { show: "loading", rows: [] };
  return { show: kickOff !== null && now >= kickOff ? "table" : "lineup", rows };
}
