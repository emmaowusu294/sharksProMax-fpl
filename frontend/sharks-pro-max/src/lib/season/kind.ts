import { ordinal, pts, type Duel } from "../stories/week";
import { isMe, ME, wordsFor } from "../stories/you";
import type { Facts, Player } from "./facts";

export type Family =
  | "loyalty" | "transfers" | "regret" | "rivals" | "bold" | "twins" | "what-if" | "mood" | "clubs" | "players"
  | "streaks" | "numbers" | "chips" | "season" | "calendar" | "entries";

// The numbers and names that a story says. A second calculation in the tests
// checks every one of them.
export type Data = Record<string, number | string | number[]>;

export interface Hit {
  // The teams it is about. The first one is "they". Empty: about all of us.
  about: number[];
  // Only the team itself reads this one. See Kind.own.
  own?: boolean;
  // How big it is, from 0 to 100. From 95 it may come back soon.
  score: number;
  d: Data;
  figure?: string;
  // What the number counts, like "gameweeks in a row". Never a number alone.
  unit?: string;
  // These players stand out on a pitch.
  players?: number[];
  // The pitch of this gameweek belongs to it. Without it: the newest one.
  gameweek?: number;
  duel?: Duel;
}

// a and b are the teams. "they" and "their" are about team a, and turn into
// "you" and "your" when that is my team.
export type Words = ReturnType<typeof wordsFor> & { a: string; b: string; name: (id: number) => string };

// Headline and detail. The headline says the fact in plain words, and a joke
// goes in the detail. A player gets the club at the first mention.
export type Say = [string, string];

export interface Kind {
  type: string;
  family: Family;
  // Only the team itself reads this one, for example about a bad run. We tease
  // the situation, and never a person in front of the others.
  own?: boolean;
  find: (facts: Facts) => Hit[];
  // At least 5 ways to say it.
  say: (t: Words, d: Record<string, any>) => Say[];
}

// Keeps the types short in the lists of kinds.
export const makeFamily = (family: Family, kinds: Omit<Kind, "family">[]): Kind[] => kinds.map((kind) => ({ ...kind, family }));

export const NO_TEAMS: number[] = [];

export const full = (player: Player) => (player.club ? `${player.name} (${player.club})` : player.name);
export const times = (count: number) => (count === 1 ? "once" : count === 2 ? "twice" : `${count} times`);
// A captain counts twice, so his number is not the one that FPL shows for him.
// The story says so, because people compare the two.
export const asCaptain = (is: number) => (is ? " as captain" : "");
export const twice = (is: number) => (is ? " The captain counts twice." : "");
export const weeksTwice = (is: number) => (is ? " Captain weeks count twice." : "");
export const CAPTAINS = " Captains count twice.";
export const timesAhead = (count: number) => (count === 1 ? "time ahead" : "times ahead");
// Gameweeks where two teams got the same score: "once they were level".
export const wereLevel = (t: Words, count: number) => `${times(count)} ${isMe(t.a) || isMe(t.b) ? ME : "they"} were level`;
export const alsoLevel = (t: Words, count: number) => {
  const text = wereLevel(t, count);
  return count === 0 ? "" : ` ${text[0].toUpperCase()}${text.slice(1)}.`;
};
export const weeks = (count: number) => `${count} gameweek${count === 1 ? "" : "s"}`;
export const places = (count: number) => `${count} place${count === 1 ? "" : "s"}`;
export const cap = (min: number, value: number, max: number) => Math.max(min, Math.min(max, Math.round(value)));
export const CHIP: Record<string, string> = { "3xc": "Triple Captain", bboost: "Bench Boost", wildcard: "Wildcard", freehit: "Free Hit" };

// The best one of a list. null when two share that, because then "the most" is
// not true for one of them.
export function onlyBest<T>(items: T[], value: (item: T) => number): T | null {
  const sorted = [...items].sort((a, b) => value(b) - value(a));
  return sorted.length > 1 && value(sorted[0]) > value(sorted[1]) ? sorted[0] : null;
}

export { ordinal, pts };
