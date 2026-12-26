import { useCallback, useEffect, useRef } from "react";
import { getGameweekLeaderboard, getLive, getNextEntries, getStoryHistory } from "../api";
import { NO_HISTORY, joinWeeks, type StoryHistory } from "../stories/weeks";
import type { StoryWeek } from "../stories/week";
import type { GameweekLeaderboard, LiveSnapshot, NextEntries } from "../types";
import { useLoad } from "../useLoad";
import { findKickOff } from "./lineup";
import { useStayPut } from "./useStayPut";

export interface HomeData {
  // null when live stories are switched off or did not work.
  live: LiveSnapshot | null;
  board: GameweekLeaderboard;
  history: StoryHistory;
  weeks: StoryWeek[];
  // Who is in for the next gameweek. null when we could not ask.
  next: NextEntries | null;
  loadedAt: number;
}

const LONGEST_WAIT = 8_000;
// An admin can save the list at any moment, and Home must show it within about
// a minute. The API keeps its answer for 10 seconds.
const ENTRIES_WAIT = 45_000;

// Live stories are an extra. If they fail or take too long, we go on without.
function tryLive(): Promise<LiveSnapshot | null> {
  return Promise.race([
    getLive().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), LONGEST_WAIT)),
  ]);
}

// Without the older gameweeks there are simply fewer stories.
const tryHistory = () => getStoryHistory().catch(() => NO_HISTORY);

// "coming": the history, for a page that has asked for it already.
export async function loadHome(coming: Promise<StoryHistory> = tryHistory()): Promise<HomeData> {
  const [live, history, next] = await Promise.all([
    tryLive(),
    coming,
    getNextEntries().catch(() => null),
  ]);

  // The live answer has its own board, so the table and the stories always
  // show the same scores.
  const board = live?.board ?? (await getGameweekLeaderboard());

  return { live, board, history, weeks: joinWeeks(board, history), next, loadedAt: Date.now() };
}

const listMembers = ({ entries }: GameweekLeaderboard) =>
  entries.map(({ entryId, hasLeft, note }) => `${entryId}/${hasLeft}/${note}`).sort().join();

// How long until we ask again. Around a kick-off we do not wait the full time,
// so the first points come in quickly.
function findWait({ refreshSeconds, matches }: LiveSnapshot): number {
  const kickOff = findKickOff(matches.filter((match) => match.state === "waiting"));
  const untilThen = kickOff === null ? Infinity : kickOff + 30_000 - Date.now();

  return Math.min(refreshSeconds * 1000, Math.max(60_000, untilThen));
}

const loadAll = () => loadHome();

// Loads Home, and refreshes it quietly while live stories are on.
export function useHome() {
  const home = useLoad(loadAll);
  const { data, setData } = home;
  const hold = useStayPut();

  // The newest data, for work that started before it came in.
  const latest = useRef(data);
  latest.current = data;

  const refresh = useCallback(async () => {
    const before = latest.current;
    if (!before) return;

    try {
      const live = await getLive();

      // Switched off, or a new gameweek: then everything is different.
      // Also when an admin removed or added somebody, or the old gameweeks that
      // we have would not fit the new table.
      const isSame =
        live?.gameweekId === before.board.gameweekId && live.board.isProvisional === before.board.isProvisional &&
        listMembers(live.board) === listMembers(before.board);
      const all = isSame ? null : await loadHome();

      hold();
      setData((now) =>
        all || !now || !live
          ? all
          : { ...now, live, board: live.board, weeks: joinWeeks(live.board, now.history), loadedAt: Date.now() },
      );
    } catch {
      // Keep what is on the screen. "Updated ... ago" shows how old it is, and
      // a copy of the same data starts the next try.
      setData((now) => now && { ...now, live: now.live && { ...now.live } });
    }
  }, [hold, setData]);

  const live = data?.live ?? null;

  useEffect(() => {
    if (!live) return;

    const wait = findWait(live);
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
  }, [live, refresh]);

  const hasData = data !== null;

  // Who is in for the next gameweek. This also works while live stories are off.
  useEffect(() => {
    if (!hasData) return;
    let asked = Date.now();

    async function ask() {
      if (document.hidden || Date.now() - asked < ENTRIES_WAIT - 1000) return;
      asked = Date.now();

      const next = await getNextEntries().catch(() => null);
      const before = latest.current?.next;
      if (!next || JSON.stringify(next) === JSON.stringify(before)) return;

      // Saved, but this list is the same: then the admin changed the entries of
      // the gameweek in the table.
      const isOther = before && JSON.stringify(next.teams) === JSON.stringify(before.teams);
      if (isOther && next.changedAt !== before.changedAt) refresh();

      hold();
      setData((now) => now && { ...now, next });
    }

    const timer = setInterval(ask, ENTRIES_WAIT);
    document.addEventListener("visibilitychange", ask);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [hasData, hold, refresh, setData]);

  return { ...home, refresh };
}
