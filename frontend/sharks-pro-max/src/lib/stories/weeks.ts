import type { Gameweek, GameweekLeaderboard } from "../types";
import type { Moment, StoryWeek } from "./week";

// Turns the answers of our API into the weeks that the story picker reads.

// What the website collects once and keeps for a few minutes for everyone.
// See app/story-weeks/route.ts.
export interface StoryHistory {
  // Finished gameweeks, oldest first.
  weeks: StoryWeek[];
  // The month of each gameweek that has started.
  months: Record<number, string>;
  // Days with matches, only for gameweeks around Christmas and New Year.
  matchDays: Record<number, string[]>;
}

export const NO_HISTORY: StoryHistory = { weeks: [], months: {}, matchDays: {} };

export function getMoment(board: GameweekLeaderboard): Moment {
  if (!board.isProvisional) {
    return "final";
  }

  // Right after the deadline everyone has 0, until the first match starts.
  const hasStarted = board.isSavedCopy || board.entries.some((entry) => entry.fplPoints);
  return hasStarted ? "live" : "before";
}

export function toStoryWeek(board: GameweekLeaderboard, history: StoryHistory): StoryWeek {
  return {
    gameweek: board.gameweekId,
    month: history.months[board.gameweekId] ?? "",
    matchDays: history.matchDays[board.gameweekId] ?? [],
    isFinal: !board.isProvisional,
    hasEntries: board.hasEntries,
    entries: board.entries,
    zeros: history.weeks.find((week) => week.gameweek === board.gameweekId)?.zeros ?? [],
  };
}

// The gameweek on screen always uses the fresh board, so the stories and the
// table never disagree. The history only fills in the weeks before it.
export function joinWeeks(board: GameweekLeaderboard, history: StoryHistory): StoryWeek[] {
  return [
    ...history.weeks.filter((week) => week.gameweek < board.gameweekId),
    toStoryWeek(board, history),
  ];
}

// A gameweek that has not started, so it can have "looking ahead" stories.
export function makeNextWeek(gameweek: number, history: StoryHistory): StoryWeek | null {
  const last = history.weeks[history.weeks.length - 1];

  return last?.gameweek === gameweek - 1
    ? {
        gameweek,
        month: history.months[gameweek] ?? "",
        matchDays: history.matchDays[gameweek] ?? [],
        isFinal: false,
        hasEntries: false,
        entries: last.entries
          .filter((entry) => !entry.hasLeft)
          .map((entry) => ({ ...entry, isIn: false, sharksPoints: null })),
        zeros: [],
      }
    : null;
}

// The first deadline that has not passed. null after the last gameweek, or
// when FPL did not tell us.
export function findNextDeadline(gameweeks: Gameweek[] | null, now: number): Gameweek | null {
  return gameweeks?.find((item) => new Date(item.deadlineTime).getTime() > now) ?? null;
}
