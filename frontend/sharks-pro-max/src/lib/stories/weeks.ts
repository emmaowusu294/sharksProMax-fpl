import type { Gameweek, GameweekLeaderboard, NextEntries, TeamIn } from "../types";
import type { Moment, StoryWeek } from "./week";

// Turns the answers of our API into the weeks that the story picker reads.

// What the website collects once and keeps for a few minutes for everyone.
// See app/story-weeks/route.ts.
export interface StoryHistory {
  // Finished gameweeks, oldest first.
  weeks: StoryWeek[];
  // The month of each gameweek that has started.
  months: Record<number, string>;
  // The first kick-off of each day, only for gameweeks around Christmas and New Year.
  kickOffs: Record<number, string[]>;
}

export const NO_HISTORY: StoryHistory = { weeks: [], months: {}, kickOffs: {} };

export function getMoment(board: GameweekLeaderboard): Moment {
  if (!board.isProvisional) {
    return "final";
  }

  // Right after the deadline everyone has 0, until the first match starts.
  const hasStarted = board.entries.some((entry) => entry.fplPoints);
  return hasStarted ? "live" : "before";
}

export function toStoryWeek(board: GameweekLeaderboard, history: StoryHistory): StoryWeek {
  const known = history.weeks.find((week) => week.gameweek === board.gameweekId);

  return {
    gameweek: board.gameweekId,
    month: history.months[board.gameweekId] ?? "",
    kickOffs: history.kickOffs[board.gameweekId] ?? [],
    isFinal: !board.isProvisional,
    hasEntries: board.hasEntries,
    entries: board.entries,
    zeros: known?.zeros ?? [],
    monthIds: known?.monthIds,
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

const NO_SCORE = {
  rank: null, hasLeft: false, isIn: true, entrantRank: null, chipUsed: null, isProvisional: true, note: null,
  fplPoints: null, transferCost: null, tripleCaptainExtra: null, benchBoostPoints: null, sharksPoints: null,
};

// Who is in for this gameweek, if the list is about this one.
export const getTeamsIn = (next: NextEntries | null, gameweek: number): TeamIn[] =>
  next?.gameweekId === gameweek ? next.teams : [];

// A gameweek that has not started, so it can have "looking ahead" stories.
// "teams" are the ones that are in already.
export function makeNextWeek(
  gameweek: number,
  history: StoryHistory,
  teams: TeamIn[] = [],
): StoryWeek | null {
  const last = history.weeks[history.weeks.length - 1];
  const isIn = (entryId: number) => teams.some((team) => team.entryId === entryId);
  const known = last?.entries.filter((entry) => !entry.hasLeft) ?? [];

  return last?.gameweek === gameweek - 1
    ? {
        gameweek,
        month: history.months[gameweek] ?? "",
        kickOffs: history.kickOffs[gameweek] ?? [],
        isFinal: false,
        hasEntries: teams.length > 0,
        entries: [
          ...known.map((entry) => ({ ...entry, isIn: isIn(entry.entryId), sharksPoints: null, note: null })),
          // Someone who joined after the last gameweek is not in the old table.
          ...teams
            .filter((team) => !known.some((entry) => entry.entryId === team.entryId))
            .map((team) => ({ ...NO_SCORE, ...team })),
        ],
        zeros: [],
      }
    : null;
}

// The first deadline that has not passed. null after the last gameweek, or
// when FPL did not tell us.
export function findNextDeadline(gameweeks: Gameweek[] | null, now: number): Gameweek | null {
  return gameweeks?.find((item) => new Date(item.deadlineTime).getTime() > now) ?? null;
}
