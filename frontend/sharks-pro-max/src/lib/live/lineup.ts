import type { GameweekLeaderboard, LeaderboardEntry, LiveSnapshot } from "../types";

// Between the deadline and the first kick-off everybody has 0 points. A table
// says nothing then, so we show who is in, their captain and their chip.

export interface LineupRow {
  entry: LeaderboardEntry;
  // null when we do not know it, for example when live stories are off.
  captain: string | null;
  chip: string | null;
}

export const CHIP_NAMES: Record<string, string> = {
  "3xc": "Triple Captain",
  bboost: "Bench Boost",
  wildcard: "Wildcard",
  freehit: "Free Hit",
};

// true while nobody has a point. Then we still have to look at the clock.
export const hasNoPoints = (board: GameweekLeaderboard) =>
  board.isProvisional && !board.entries.some((entry) => entry.fplPoints);

// The first kick-off of a list of matches, as a number, or null.
export function findKickOff(matches: { kickoffTime: string | null }[]): number | null {
  const times = matches.flatMap((match) => (match.kickoffTime ? [Date.parse(match.kickoffTime)] : []));
  return times.length > 0 ? Math.min(...times) : null;
}

// Me first, then by name.
export function makeLineup(
  board: GameweekLeaderboard,
  live: LiveSnapshot | null,
  meId: number | null,
): LineupRow[] {
  const isFirst = (entry: LeaderboardEntry) => Number(entry.entryId === meId);

  return board.entries
    .filter((entry) => !entry.hasLeft && entry.note === null)
    .sort((a, b) => isFirst(b) - isFirst(a) || a.managerName.localeCompare(b.managerName))
    .map((entry) => {
      const team = live?.teams.find((item) => item.entryId === entry.entryId);
      const captain = team?.picks.find((pick) => pick.isCaptain);

      return {
        entry,
        captain: live?.players.find((player) => player.id === captain?.playerId)?.name ?? null,
        chip: CHIP_NAMES[team?.chip ?? entry.chipUsed ?? ""] ?? null,
      };
    });
}
