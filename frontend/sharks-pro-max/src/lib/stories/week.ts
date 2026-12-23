import type { LeaderboardEntry } from "../types";
import { ME } from "./you";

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
  // People who started fresh after this gameweek. Their old score stays in the
  // gameweek table, but it is 0 in the month and season tables.
  zeros: number[];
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
  // Everyone with a score, and only the people who are in. Best first.
  all: LeaderboardEntry[];
  people: LeaderboardEntry[];
  winners: LeaderboardEntry[];
  // The best people behind the winners, and how far behind they are.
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

// "Nii Armah" becomes "Nii". The full name stays when the first word is not a
// clear first name ("P Acheampong", "FPL ETHAN", "You go cry Best"), or when
// two people share it. My own name is only a mark: see you.ts.
export function makeNames(
  entries: LeaderboardEntry[],
  meId: number | null = null,
): (entryId: number) => string {
  const shorten = (full: string) => {
    const words = full.trim().split(/\s+/);
    const clear =
      /^\p{Lu}\p{Ll}{2,}$/u.test(words[0]) && words.every((word) => /^\p{Lu}/u.test(word));
    return clear ? words[0] : full.trim();
  };

  const short = new Map(entries.map((entry) => [entry.entryId, shorten(entry.managerName)]));
  const all = Array.from(short.values());

  return (entryId) => {
    if (entryId === meId) return ME;

    const name = short.get(entryId) ?? "Someone";
    const shared = all.filter((other) => other === name).length > 1;
    return shared
      ? entries.find((entry) => entry.entryId === entryId)!.managerName.trim()
      : name;
  };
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
    name: makeNames([...week.entries, ...earlier.flatMap((item) => item.entries)]
      .filter((entry, index, list) =>
        list.findIndex((other) => other.entryId === entry.entryId) === index), meId),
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

// "Ama", "Ama and Nii", "Ama, Nii and Yaw"
export function listNames(names: string[]): string {
  return names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
