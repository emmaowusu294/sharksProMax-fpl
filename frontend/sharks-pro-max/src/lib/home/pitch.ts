import { addUpSeason, bestFirst, type Moment, type StoryWeek } from "../stories/week";
import type { GameweekLeaderboard, LeaderboardEntry } from "../types";

export interface Shown {
  entry: LeaderboardEntry;
  // Why this team is on Home.
  reason: string;
}

// Whose pitch a visitor sees who has not picked a team yet.
export function findShown(board: GameweekLeaderboard, weeks: StoryWeek[], moment: Moment): Shown | null {
  const find = (entryId: number | undefined) => board.entries.find((entry) => entry.entryId === entryId && !entry.hasLeft);

  // Nobody has points yet, so there is no leader this week.
  if (moment === "before") {
    const first = weeks.length === weeks[weeks.length - 1].gameweek ? addUpSeason(weeks).find((row) => row.rank === 1) : undefined;
    const entry = find(first?.entryId);
    return entry ? { entry, reason: "First in the season" } : null;
  }

  const leader = find(board.winners[0]);
  if (leader) {
    const isShared = board.winners.length > 1;
    const reason = board.winnerIsFinal
      ? isShared ? "Shares the win" : "Winner of the week"
      : isShared ? "Shares the lead" : "In front this week";
    return { entry: leader, reason };
  }

  const best = bestFirst(board.entries.filter((entry) => !entry.hasLeft))[0];
  return best ? { entry: best, reason: "Top scorer this week" } : null;
}
