import { getEntrants } from "../scores";
import type { GameweekLeaderboard, LeaderboardEntry } from "../types";

const TOP = 3;

// The first three of this week's entries, and my own row when I am lower.
export function getRace(board: GameweekLeaderboard, meId: number | null) {
  const people = getEntrants(board).filter((entry) => entry.sharksPoints !== null);
  const top: LeaderboardEntry[] = people.slice(0, TOP);
  const mine = people.find((entry) => entry.entryId === meId && !top.includes(entry)) ?? null;

  return { top, mine };
}
