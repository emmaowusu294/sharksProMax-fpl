import type { LeaderboardEntry } from "../types";
import { isMe, markTeam, ME } from "./you";

// Everything the story picker knows about one gameweek. It is only data:
// nothing in this folder calls the web or a database.
export interface StoryWeek {
  gameweek: number;
  month: string;
  // The first kick-off of each day, like "2026-12-26T12:30:00Z". Only filled
  // in around Christmas and New Year.
  kickOffs: string[];
  isFinal: boolean;
  hasEntries: boolean;
  entries: LeaderboardEntry[];
  // Teams that started fresh after this gameweek. Their old score stays in the
  // gameweek table, but it is 0 in the month and season tables.
  zeros: number[];
  // Only when the month of this gameweek is finished: the teams whose score
  // counted in its table. That table never changes, whoever is a member now.
  monthIds?: number[];
}

export type Moment = "before" | "live" | "final";

export interface SeasonRow {
  entryId: number;
  points: number;
  rank: number;
}

// The facts that the story finders use, worked out once.
export interface Facts {
  week: StoryWeek;
  // Finished gameweeks before this one, oldest first.
  earlier: StoryWeek[];
  last: StoryWeek | undefined;
  // Everyone with a score, and only the teams that are in. Best first.
  all: LeaderboardEntry[];
  people: LeaderboardEntry[];
  winners: LeaderboardEntry[];
  // The best team behind the winners, and how far behind they are.
  second: LeaderboardEntry | undefined;
  gap: number;
  // Season tables with and without this gameweek.
  seasonNow: SeasonRow[];
  seasonBefore: SeasonRow[];
  // Earlier gameweeks where we know who was in, with their winners.
  books: { gameweek: number; winners: number[]; score: number; gap: number; size: number }[];
  name: (entryId: number) => string;
}

// false for someone who had not joined yet, or has no score from FPL.
export const played = (entry: LeaderboardEntry) =>
  entry.sharksPoints !== null && entry.note === null;

const points = (entry: LeaderboardEntry) => entry.sharksPoints ?? 0;

// What this gameweek adds to someone's month and season.
export const seasonPoints = (week: StoryWeek, entry: LeaderboardEntry) =>
  week.zeros.includes(entry.entryId) ? 0 : points(entry);

// Does this score count in the month, and is this team in that table?
export const isInMonth = (week: StoryWeek, entry: LeaderboardEntry) =>
  week.monthIds ? week.monthIds.includes(entry.entryId) : !entry.hasLeft;

export const monthPoints = (week: StoryWeek, entry: LeaderboardEntry) =>
  week.monthIds ? points(entry) : seasonPoints(week, entry);

export const bestFirst = (entries: LeaderboardEntry[]) =>
  entries.filter(played).sort((a, b) => points(b) - points(a));

export function placeOf(entries: LeaderboardEntry[], entry: LeaderboardEntry): number {
  return 1 + entries.filter((other) => points(other) > points(entry)).length;
}

export function findEntry(week: StoryWeek | undefined, entryId: number) {
  return week?.entries.find((entry) => entry.entryId === entryId && played(entry));
}

export function addUpSeason(weeks: StoryWeek[]): SeasonRow[] {
  const totals = new Map<number, number>();

  for (const week of weeks) {
    for (const entry of week.entries) {
      if (!entry.hasLeft) {
        totals.set(entry.entryId, (totals.get(entry.entryId) ?? 0) + seasonPoints(week, entry));
      }
    }
  }

  const rows = Array.from(totals, ([entryId, total]) => ({ entryId, points: total }));

  return rows
    .map((row) => ({
      ...row,
      rank: 1 + rows.filter((other) => other.points > row.points).length,
    }))
    .sort((a, b) => b.points - a.points);
}

function readResult(week: StoryWeek) {
  const people = bestFirst(week.entries.filter((entry) => entry.isIn));
  const winners = people.filter((entry) => points(entry) === points(people[0]));
  const second = people[winners.length];

  return { people, winners, second, gap: second ? points(people[0]) - points(second) : 0 };
}

// The FPL name of every team, marked for the page. My own team is only a mark
// that turns into "you", and two teams with the same name can be told apart.
// See you.ts.
export function makeNames(
  entries: Pick<LeaderboardEntry, "entryId" | "teamName">[],
  meId: number | null = null,
): (entryId: number) => string {
  const names = new Map<number, string>();
  const used = new Map<string, number>();

  // The order of the IDs never changes, so every week tells them apart in the
  // same way.
  for (const { entryId, teamName } of [...entries].sort((a, b) => a.entryId - b.entryId)) {
    if (names.has(entryId)) continue;
    const twin = used.get(teamName) ?? 0;
    used.set(teamName, twin + 1);
    names.set(entryId, markTeam(teamName, twin));
  }

  return (entryId) => (entryId === meId ? ME : (names.get(entryId) ?? markTeam(`Team ${entryId}`)));
}

export function gatherFacts(weeks: StoryWeek[], gameweek: number, meId: number | null = null): Facts {
  const week = weeks.find((item) => item.gameweek === gameweek)!;
  const earlier = weeks
    .filter((item) => item.gameweek < gameweek && item.isFinal)
    .sort((a, b) => a.gameweek - b.gameweek);
  const result = readResult(week);

  return {
    week,
    earlier,
    last: earlier.find((item) => item.gameweek === gameweek - 1),
    all: bestFirst(week.entries),
    ...result,
    seasonBefore: addUpSeason(earlier),
    seasonNow: addUpSeason([...earlier, week]),
    books: earlier
      .filter((item) => item.hasEntries)
      .map((item) => {
        const { people, winners, gap } = readResult(item);
        return {
          gameweek: item.gameweek,
          winners: winners.map((entry) => entry.entryId),
          score: people.length ? points(people[0]) : 0,
          gap,
          size: people.length,
        };
      })
      .filter((item) => item.winners.length > 0),
    name: makeNames([...week.entries, ...earlier.flatMap((item) => item.entries)], meId),
  };
}

// 1st, 2nd, 3rd, 4th, 11th, 21st
export function ordinal(place: number): string {
  const teen = place % 100 >= 11 && place % 100 <= 13;
  return `${place}${teen ? "th" : (["th", "st", "nd", "rd"][place % 10] ?? "th")}`;
}

// "1 point" but "2 points"
export const pts = (count: number) => `${count} point${count === 1 ? "" : "s"}`;

// Under a big number: "point" or "points".
export const unitOf = (count: number) => (count === 1 ? "point" : "points");

// The two teams of a story and their numbers. Only the flyers use it.
export type Duel = { entryId: number; value: number; unit: string }[];

// kind: "season " or " this month", when the points are not of one gameweek.
export const pointsDuel = (rows: [entryId: number, points: number][], kind = ""): Duel =>
  rows.map(([entryId, value]) => ({
    entryId,
    value,
    unit: kind.startsWith(" ") ? `${unitOf(value)}${kind}` : `${kind}${unitOf(value)}`,
  }));

// "Salah", "Salah and Saka", "Salah, Saka and Palmer"
export function listNames(names: string[]): string {
  return names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The same for teams, with my own team first: "You and Rovers".
export const listTeams = (names: string[]) =>
  listNames([...names].sort((a, b) => Number(isMe(b)) - Number(isMe(a))));
