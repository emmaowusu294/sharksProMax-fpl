import { useCallback, useEffect } from "react";
import { getGameweekLeaderboard, getLive, getStoryHistory } from "../api";
import { NO_HISTORY, joinWeeks, type StoryHistory } from "../stories/weeks";
import type { StoryWeek } from "../stories/week";
import type { GameweekLeaderboard, LiveSnapshot } from "../types";
import { useLoad } from "../useLoad";
import { findKickOff } from "./lineup";
import { useStayPut } from "./useStayPut";

export interface HomeData {
  // null when live stories are switched off or did not work.
  live: LiveSnapshot | null;
  board: GameweekLeaderboard;
  history: StoryHistory;
  weeks: StoryWeek[];
  loadedAt: number;
}

const LONGEST_WAIT = 8_000;

// Live stories are an extra. If they fail or take too long, we go on without.
function tryLive(): Promise<LiveSnapshot | null> {
  return Promise.race([
    getLive().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), LONGEST_WAIT)),
  ]);
}

async function loadHome(): Promise<HomeData> {
  const [live, history] = await Promise.all([
    tryLive(),
    // Without the older gameweeks there are simply fewer stories.
    getStoryHistory().catch(() => NO_HISTORY),
  ]);

  // The live answer has its own board, so the table and the stories always
  // show the same scores.
  const board = live?.board ?? (await getGameweekLeaderboard());

  return { live, board, history, weeks: joinWeeks(board, history), loadedAt: Date.now() };
}

// How long until we ask again. Around a kick-off we do not wait the full time,
// so the first points come in quickly.
function findWait({ refreshSeconds, matches }: LiveSnapshot): number {
  const kickOff = findKickOff(matches.filter((match) => match.state === "waiting"));
  const untilThen = kickOff === null ? Infinity : kickOff + 30_000 - Date.now();

  return Math.min(refreshSeconds * 1000, Math.max(60_000, untilThen));
}

// Loads Home, and refreshes it quietly while live stories are on.
export function useHome() {
  const home = useLoad(loadHome);
  const { data, setData } = home;
  const hold = useStayPut();

  const refresh = useCallback(async () => {
    if (!data) return;

    try {
      const live = await getLive();

      // Switched off, or a new gameweek: then everything is different.
      const next =
        live?.gameweekId === data.board.gameweekId && live.board.isProvisional === data.board.isProvisional
          ? { ...data, live, board: live.board, weeks: joinWeeks(live.board, data.history), loadedAt: Date.now() }
          : await loadHome();

      hold();
      setData(next);
    } catch {
      // Keep what is on the screen. "Updated ... ago" shows how old it is, and
      // a copy of the same data starts the next try.
      setData({ ...data });
    }
  }, [data, hold, setData]);

  useEffect(() => {
    if (!data?.live) return;

    const wait = findWait(data.live);
    const due = Date.now() + wait;
    let timer = setTimeout(tick, wait);

    // Nobody is looking at a hidden page, so it does not ask for anything.
    function tick() {
      if (!document.hidden) refresh();
    }

    function comeBack() {
      if (!document.hidden && Date.now() >= due) {
        clearTimeout(timer);
        timer = setTimeout(tick, 0);
      }
    }

    document.addEventListener("visibilitychange", comeBack);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", comeBack);
    };
  }, [data, refresh]);

  return home;
}
