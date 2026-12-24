import { useMemo } from "react";
import { pickStories } from "../stories/pick";
import { getMoment } from "../stories/weeks";
import { useMyTeam } from "../useMyTeam";
import { useFeed } from "./useFeed";
import { useHome } from "./useHome";

// This week for this visitor: the table, my own row and the stories. Home and
// the Stories page share it. marksNew: put "New" on stories that this phone has
// not shown before. Only the page that shows all of them may do that.
export function useWeek(marksNew: boolean) {
  const home = useHome();
  const { myTeam, saveMyTeam } = useMyTeam();

  const { data } = home;
  const moment = data ? getMoment(data.board) : "final";
  const me = data?.board.entries.find((entry) => entry.entryId === myTeam && !entry.hasLeft) ?? null;
  const meId = me?.entryId ?? null;

  const stories = useMemo(
    () => (data ? pickStories(data.weeks, data.board.gameweekId, getMoment(data.board), meId) : null),
    [data, meId],
  );
  const { feed, unseen } = useFeed(data, stories, meId, marksNew);

  return { home, moment, myTeam, saveMyTeam, me, meId, stories, feed, unseen };
}
