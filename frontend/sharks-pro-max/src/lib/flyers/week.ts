import { getGameweekLeaderboard, getLive, getMember } from "../api";
import type { GameweekLeaderboard, LiveSnapshot } from "../types";
import type { WeekData } from "./facts";

const LONGEST_WAIT = 2_000;

// Only needed for the points of the captain, so the card does not wait long.
const tryLive = () =>
  Promise.race([
    getLive().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), LONGEST_WAIT)),
  ]);

// Everything for the card of one team. A page that shows a table passes it on,
// so the card and the table have the same numbers.
export async function loadWeek(
  entryId: number,
  page?: { board: GameweekLeaderboard; live: LiveSnapshot | null },
): Promise<WeekData> {
  const [live, member] = await Promise.all([page?.live ?? tryLive(), getMember(entryId)]);
  const board = page?.board ?? live?.board ?? (await getGameweekLeaderboard());

  return { board, live, member };
}
