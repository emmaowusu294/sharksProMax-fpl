import { useMemo } from "react";
import { useSeason } from "../season/useSeason";
import { pickStories } from "../stories/pick";
import { getMoment } from "../stories/weeks";
import { useMyTeam } from "../useMyTeam";
import { useFeed } from "./useFeed";
import { useHome } from "./useHome";

// This week for this visitor: the table, my own row and the stories. Home and
// the Stories page share it.
export function useWeek() {
  const home = useHome();
  const { myTeam, hasLooked, saveMyTeam } = useMyTeam();

  const { data } = home;
  const moment = data ? getMoment(data.board) : "final";
  const me = data?.board.entries.find((entry) => entry.entryId === myTeam && !entry.hasLeft) ?? null;
  const meId = me?.entryId ?? null;

  const finished = data ? (data.weeks.filter((week) => week.isFinal).pop()?.gameweek ?? 0) : null;
  const { season, isReady } = useSeason(myTeam, hasLooked, finished);

  // Not before everything is here, so that we choose the stories only once.
  const stories = useMemo(
    () => (data && isReady ? pickStories(data.weeks, data.board.gameweekId, getMoment(data.board), meId) : null),
    [data, meId, isReady],
  );
  const feed = useFeed(data, stories, meId, season !== null);

  return { home, moment, myTeam, saveMyTeam, me, meId, stories, feed, season, isReady: data !== null && isReady };
}
