import { CHIP_NAMES } from "../live/lineup";
import { compareTeams, type CompareRow } from "../pitch/compare";
import {
  countPoints, formatKickOff, getBadge, getLines, getNextMatch, getState, hasStarted, isOnBench, sumPitch, type PlayerState,
} from "../pitch/team";
import { signed } from "../scores";
import { pts, unitOf } from "../stories/week";
import { markTeam, plain } from "../stories/you";
import type { LeaderboardEntry, Team, TeamPlayer, TeamsAnswer } from "../types";
import { findPlace, notFinal, type FlyerAnswer, type StoryFlyer, type Team as Names } from "./facts";

// The words and numbers of a flyer with a pitch, and of the Compare flyer. It
// uses the same players as the pages, so a flyer can never say something else.

export interface PitchPlayer {
  name: string;
  clubCode: string;
  state: PlayerState;
  // The points, a kick-off such as "Sat 15:00", or "No match".
  value: string;
  badge: "C" | "V" | null;
  // Triple Captain: counts twice here.
  isTripled: boolean;
  swap: "in" | "out" | null;
  // Points that do not count, because of Bench Boost.
  isStruck: boolean;
  // The story is about this player.
  isStar: boolean;
}

export interface PitchFlyer {
  kind: "pitch";
  label: string;
  // "Not final, Sun 16:30"
  warning: string | null;
  // Who this team is, as far as the headline does not say it.
  who: string;
  headline: string;
  detail: string;
  // "62 points". null when the headline is that already, or before the start.
  points: string | null;
  // "7th of 10 teams in"
  place: string | null;
  // "4 points off for transfers"
  cost: string | null;
  chip: string | null;
  tone: StoryFlyer["tone"];
  heroes: string[];
  lines: PitchPlayer[][];
  // null: the bench is left out.
  bench: PitchPlayer[] | null;
  benchNote: string | null;
  // Some players stand out, so the others are a little lighter.
  hasStars: boolean;
}

// Which pitch belongs to a story.
export interface PitchWish {
  entryId: number;
  gameweek: number;
  stars: (team: Team) => number[];
}

export interface PitchData {
  answer: TeamsAnswer;
  // The table of that gameweek, for the place.
  entries: LeaderboardEntry[];
  // null: with the bench only when the story is about somebody on it.
  hasBench: boolean | null;
}

const CHIP_NOTES: Record<string, string> = {
  "3xc": "Triple Captain, counts twice",
  bboost: "Bench Boost, bench does not count",
};
const nameChip = (chip: string | null) => (chip ? (CHIP_NOTES[chip] ?? CHIP_NAMES[chip] ?? null) : null);

const NOT_THE_SAME =
  "The points of the players do not match the Sharks points right now, so we do not make this flyer. Please try again in a few minutes.";

// Why we cannot draw the pitch of this team, or null when we can.
export function whyNoPitch(team: Team | undefined, gameweek: number, entry?: LeaderboardEntry): string | null {
  if (!team) return `There is no team to show for gameweek ${gameweek}.`;
  if (team.players.length === 0) {
    return `${team.teamName} had no players in gameweek ${gameweek}.${team.note ? ` ${team.note}` : ""}`;
  }
  if (team.sharksPoints === null) return "FPL has not sent this score yet. Please try again later.";

  // We add it up again, and also look at the table.
  const isSame = team.addsUp && sumPitch(team) - team.transferCost === team.sharksPoints;
  const isInTable = !entry || entry.sharksPoints === team.sharksPoints;
  return isSame && isInTable ? null : NOT_THE_SAME;
}

// story: null is the flyer "My pitch".
export function makePitchFlyer(wish: PitchWish, { answer, entries, hasBench }: PitchData, story: Omit<StoryFlyer, "design"> | null): FlyerAnswer {
  const { entryId, gameweek } = wish;
  const team = answer.teams.find((item) => item.entryId === entryId);
  const entry = entries.find((item) => item.entryId === entryId);
  const why = answer.gameweekId === gameweek ? whyNoPitch(team, gameweek, entry) : whyNoPitch(undefined, gameweek);
  if (why || !team) return { why: why! };

  const isLive = hasStarted(team);
  const isOpen = isLive || answer.isFinal;
  // The number and the word stay on one line.
  const score = `${signed(team.sharksPoints!)}\u00a0${unitOf(team.sharksPoints!)}`;
  const place = isOpen && entry ? findPlace(entries, entry) : null;

  const stars = wish.stars(team);
  const starsOnBench = team.players.filter((player) => isOnBench(player) && stars.includes(player.id));
  const showsBench = hasBench ?? starsOnBench.length > 0;
  const seen = team.players.filter((player) => showsBench || !isOnBench(player));
  const hasStars = seen.some((player) => stars.includes(player.id));
  const describe = (player: TeamPlayer) => describePlayer(player, team, stars);

  const headline = story?.headline ?? `${markTeam(team.teamName)}, ${isOpen ? score : `gameweek ${gameweek}`}`;
  const detail = story?.detail ?? "";
  const isNamed = plain(`${headline} ${detail}`).includes(team.teamName);

  return {
    flyer: {
      kind: "pitch",
      label: `Gameweek ${gameweek}`,
      warning: isLive && !answer.isFinal ? notFinal(answer.updatedAt) : null,
      who: [isNamed ? "" : team.teamName, team.managerName].filter(Boolean).join(", "),
      headline,
      detail,
      points: story && isOpen ? score : null,
      place: place && `${place.text} ${place.of}`,
      cost: team.transferCost > 0 && isOpen ? `${pts(team.transferCost)} off for transfers` : null,
      chip: nameChip(team.chip),
      tone: story?.tone ?? "mine",
      heroes: story?.heroes ?? [team.teamName],
      lines: getLines(team).map((line) => line.map(describe)),
      bench: showsBench ? team.players.filter(isOnBench).map(describe) : null,
      benchNote: team.chip === "bboost" ? "does not count" : null,
      hasStars,
    },
  };
}

function describePlayer(player: TeamPlayer, team: Team, stars: number[]): PitchPlayer {
  const state = getState(player);
  const points = isOnBench(player) ? player.points : countPoints(player);

  return {
    name: player.name,
    clubCode: player.clubCode,
    state,
    value:
      state === "waiting" ? formatKickOff(getNextMatch(player)?.kickoffTime ?? null)
        : state === "none" ? "No match"
          : signed(points),
    badge: getBadge(player, team),
    isTripled: team.chip === "3xc" && player.times === 2,
    swap: team.subs.some((sub) => sub.inId === player.id) ? "in" : team.subs.some((sub) => sub.outId === player.id) ? "out" : null,
    isStruck: team.chip === "bboost" && isOnBench(player),
    isStar: stars.includes(player.id),
  };
}

// The players a story from the feed of a gameweek is about.
export function findStars(type: string, players: number[], captain?: string): PitchWish["stars"] {
  return (team) => {
    if (type === "bench-boost") return team.players.filter(isOnBench).map((player) => player.id);
    if (type === "triple-captain") return team.players.filter((player) => player.times === 2).map((player) => player.id);
    if (captain) return team.players.filter((player) => player.name === captain).map((player) => player.id);
    return players;
  };
}

// ----------------------------------------------------------------- Compare

export interface CompareSide extends Names {
  points: string;
  unit: string;
  // Higher than the other one.
  isAhead: boolean;
  chip: string | null;
  cost: string | null;
  // At most three: the ones who helped this team most against the other one.
  players: { name: string; clubCode: string; value: string; note: string | null }[];
}

export interface CompareFlyer {
  kind: "compare";
  label: string;
  warning: string | null;
  headline: string;
  sides: [CompareSide, CompareSide];
}

const MOST_PLAYERS = 3;

export function makeCompareFlyer(answer: TeamsAnswer): FlyerAnswer {
  const [a, b] = answer.teams;
  const why = whyNoPitch(a, answer.gameweekId) ?? whyNoPitch(b, answer.gameweekId);
  if (why) return { why };

  const isOpen = answer.isFinal || hasStarted(a) || hasStarted(b);
  if (!isOpen) return { why: "Nobody has points yet. The flyer is ready when the matches have started." };

  const { different, gap, addsUp } = compareTeams(a, b);
  if (!addsUp || gap === null) return { why: NOT_THE_SAME };

  const makeSide = (team: Team, isFirst: boolean): CompareSide => ({
    team: team.teamName,
    person: team.managerName,
    points: signed(team.sharksPoints!),
    unit: unitOf(team.sharksPoints!),
    isAhead: isFirst ? gap > 0 : gap < 0,
    chip: CHIP_NAMES[team.chip ?? ""] ?? null,
    cost: team.transferCost > 0 ? `${pts(team.transferCost)} off for transfers` : null,
    players: findHelpers(different, isFirst),
  });

  const ahead = gap > 0 ? a : b;
  const verb = answer.isFinal ? "finished" : "are";
  return {
    flyer: {
      kind: "compare",
      label: `Gameweek ${answer.gameweekId}`,
      warning: answer.isFinal ? null : notFinal(answer.updatedAt),
      headline: gap === 0 ? "The same score." : `${markTeam(ahead.teamName)} ${verb} ${pts(Math.abs(gap))} ahead.`,
      sides: [makeSide(a, true), makeSide(b, false)],
    },
  };
}

// What a player gave one team more than the other. When both have him, only the
// extra points of the captain are left.
function findHelpers(rows: CompareRow[], isFirst: boolean): CompareSide["players"] {
  return rows
    .map((row) => {
      const [mine, theirs] = isFirst ? [row.a, row.b] : [row.b, row.a];
      const extra = isFirst ? row.pointsA - row.pointsB : row.pointsB - row.pointsA;
      const isCaptain = mine?.times === 2;
      return { player: row.player, extra, note: isCaptain ? (theirs?.times ? "extra as captain" : "captain") : null };
    })
    .filter(({ extra }) => extra > 0)
    .sort((x, y) => y.extra - x.extra || x.player.name.localeCompare(y.player.name))
    .slice(0, MOST_PLAYERS)
    .map(({ player, extra, note }) => ({ name: player.name, clubCode: player.clubCode, value: `+${extra}`, note }));
}
