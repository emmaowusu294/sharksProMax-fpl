import { gatherLiveFacts } from "../live/facts";
import type { CompareFlyer, PitchFlyer } from "./pitch";
import { hasNoPoints } from "../live/lineup";
import { formatDeadline, getEntrants, getWinners, signed } from "../scores";
import { ordinal, pts, unitOf } from "../stories/week";
import type {
  EntryList,
  GameweekLeaderboard,
  LeaderboardEntry,
  LiveSnapshot,
  Member,
  PeriodLeaderboard,
} from "../types";

// Decides every word and number on a flyer. It reads the same data as the
// tables, so a flyer can never say something else. How a flyer looks is in
// draw.ts.

export interface Team {
  team: string;
  person: string;
}

export interface FlyerRow extends Team {
  // "2nd"
  place: string;
  points: string;
}

// The winner of a gameweek, or the manager of the month.
export interface ResultFlyer {
  kind: "result";
  // "Gameweek 16" or "December"
  label: string;
  title: string;
  winners: Team[];
  // Only when far too many teams share first place.
  moreWinners: string | null;
  points: string;
  unit: string;
  // "Won by 16 points"
  line: string;
  rows: FlyerRow[];
  // "19 teams played"
  foot: string;
}

export interface DeadlineFlyer {
  kind: "deadline";
  label: string;
  title: string;
  when: string;
  ask: string;
  // null while nobody is in. A zero would only look empty.
  count: { figure: string; text: string } | null;
}

export interface WeekFlyer extends Team {
  kind: "week";
  label: string;
  // Shown big while the scores can still change.
  warning: string | null;
  points: string;
  unit: string;
  place: string;
  placeOf: string;
  captain: { label: string; name: string; sum: string | null } | null;
  // One good thing about this week.
  fact: string;
}

export type Design = "number" | "headline" | "versus" | "pitch";

export interface StorySide extends Team {
  value: string;
  unit: string;
  // Where it stands: 1 is higher than 2. Both 1 when they are level.
  step: 1 | 2;
  isMe: boolean;
}

// Any story of the app. The words can still have the marks around team names,
// see stories/you.ts.
export interface StoryFlyer {
  kind: "story";
  design: Design;
  label: string;
  // "Not final, Sun 16:30"
  warning: string | null;
  // The small line above the story: a person, a match or a day.
  tag: string | null;
  headline: string;
  detail: string;
  figure: string | null;
  unit: string | null;
  sides: StorySide[] | null;
  // Green for a win, cyan for one team's own story, pink for points taken off.
  tone: "win" | "mine" | "off" | "calm";
  // The teams that get the bright colour in the headline: the winners, or the
  // team that shares it.
  heroes: string[];
}

export type Flyer = ResultFlyer | DeadlineFlyer | WeekFlyer | StoryFlyer | PitchFlyer | CompareFlyer;

// Either a flyer, or the reason why we cannot make one.
export type FlyerAnswer = { flyer: Flyer; why?: undefined } | { flyer?: undefined; why: string };

// "Not final, Sun 16:30". The time tells how old the numbers are, long after the
// flyer was shared.
export function notFinal(time: string | null): string {
  if (!time) return "Not final";
  const date = new Date(time);
  const day = date.toLocaleDateString("en-GB", { weekday: "short" });
  return `Not final, ${day} ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

const teams = (count: number) => `${count} team${count === 1 ? "" : "s"}`;
const nameOf = ({ teamName, managerName }: { teamName: string; managerName: string }): Team => ({
  team: teamName,
  person: managerName,
});

// ---------------------------------------------------------------- The winner

export function whyNoWinnerFlyer(board: GameweekLeaderboard): string | null {
  if (!board.hasEntries) {
    return `The entries for gameweek ${board.gameweekId} are not saved yet, so there is no winner.`;
  }

  // An unknown score is never final, so nobody can be missing after this.
  return board.winnerIsFinal && getWinners(board).length > 0
    ? null
    : `Gameweek ${board.gameweekId} is not final yet. The flyer is ready when FPL has confirmed the scores.`;
}

export function makeWinnerFlyer(board: GameweekLeaderboard): FlyerAnswer {
  const why = whyNoWinnerFlyer(board);
  if (why) return { why };

  const entrants = getEntrants(board).map((entry) => ({ ...entry, rank: entry.entrantRank }));

  return {
    flyer: {
      kind: "result",
      label: `Gameweek ${board.gameweekId}`,
      ...makeResult(entrants, "Winner", "Joint winners"),
      foot: `${teams(entrants.length)} played`,
    },
  };
}

// ------------------------------------------------------ Manager of the month

export function whyNoMonthFlyer(board: PeriodLeaderboard): string | null {
  if (board.isSavedCopy) {
    return "FPL is not answering, so we cannot check that this month is complete. Please try again later.";
  }
  if (!board.isMonthFinal) {
    return `${board.title} is not finished yet. The flyer is ready when its last gameweek is final.`;
  }
  return board.entries.length === 0 || board.entries.some((entry) => entry.sharksPoints === null)
    ? `Some scores of ${board.title} are missing, so we cannot name a winner.`
    : null;
}

export function makeMonthFlyer(board: PeriodLeaderboard): FlyerAnswer {
  const why = whyNoMonthFlyer(board);
  if (why) return { why };

  const { firstGameweek: first, lastGameweek: last } = board;

  return {
    flyer: {
      kind: "result",
      label: board.title,
      ...makeResult(board.entries, "Manager of the month", "Managers of the month"),
      foot: `${first === last ? `Gameweek ${first}` : `Gameweeks ${first} to ${last}`}, ${teams(board.entries.length)}`,
    },
  };
}

interface Ranked {
  teamName: string;
  managerName: string;
  rank: number | null;
  sharksPoints: number | null;
}

const LAST_PLACE = 5;
const MOST_ROWS = 6;
const MOST_WINNERS = 8;

// "ranked" is a table, best first.
function makeResult(ranked: Ranked[], one: string, many: string) {
  const winners = ranked.filter((row) => row.rank === 1);
  const next = ranked[winners.length];
  const best = winners[0].sharksPoints!;
  const hidden = winners.length > MOST_WINNERS ? winners.length - (MOST_WINNERS - 1) : 0;

  return {
    title: winners.length === 1 ? one : many,
    winners: winners.slice(0, winners.length - hidden).map(nameOf),
    moreWinners: hidden > 0 ? `and ${hidden} more teams` : null,
    points: signed(best),
    unit: unitOf(best),
    line:
      winners.length > 1
        ? `${teams(winners.length)} level`
        : next
          ? `Won by ${pts(best - next.sharksPoints!)}`
          : "The only team in",
    rows: makeRows(ranked),
  };
}

// Places 2 to 5. Everybody on the same place is shown. If that is too long for
// a picture, the last group becomes one row, so nobody is left out in silence.
function makeRows(ranked: Ranked[]): FlyerRow[] {
  const rows: FlyerRow[] = [];

  for (let place = 2; place <= LAST_PLACE; place++) {
    const group = ranked.filter((row) => row.rank === place);
    if (group.length === 0) continue;

    const about = { place: ordinal(place), points: signed(group[0].sharksPoints!) };

    if (rows.length + group.length > MOST_ROWS) {
      rows.push({ ...about, team: teams(group.length), person: "All on the same points" });
    } else {
      rows.push(...group.map((row) => ({ ...about, ...nameOf(row) })));
    }
  }

  return rows;
}

// -------------------------------------------------------------- The deadline

export function whyNoDeadlineFlyer(list: EntryList, now = Date.now()): string | null {
  return list.isAfterDeadline || Date.parse(list.deadline) <= now
    ? `The deadline for gameweek ${list.gameweekId} has passed.`
    : null;
}

export function makeDeadlineFlyer(list: EntryList, now = Date.now()): FlyerAnswer {
  const why = whyNoDeadlineFlyer(list, now);
  if (why) return { why };

  const count = list.people.filter((person) => person.isIn).length;

  return {
    flyer: {
      kind: "deadline",
      label: `Gameweek ${list.gameweekId}`,
      title: `Gameweek ${list.gameweekId} closes`,
      when: `${formatDeadline(list.deadline, now)}.`,
      ask: "Are you in?",
      count: count === 0 ? null : { figure: `${count}`, text: `${count === 1 ? "team is" : "teams are"} in so far` },
    },
  };
}

// ------------------------------------------------------------------- My week

export interface WeekData {
  board: GameweekLeaderboard;
  // For the points of the captain. The card also works without it.
  live: LiveSnapshot | null;
  member: Member;
}

// The place in one gameweek: among the entries, or among everyone for a team
// that is not in.
export function findPlace(entries: LeaderboardEntry[], entry: LeaderboardEntry) {
  const { isIn } = entry;
  const group = entries.filter((row) => (isIn ? row.isIn : !row.hasLeft));
  const placeOf = (row: LeaderboardEntry) => (isIn ? row.entrantRank : row.rank);
  const place = placeOf(entry);
  if (place === null) return null;

  const isShared = group.filter((row) => placeOf(row) === place).length > 1;
  return {
    group, place, isShared,
    text: `${isShared ? "Joint " : ""}${ordinal(place)}`,
    of: isIn ? `of ${teams(group.length)} in` : `of all ${teams(group.length)}`,
  };
}

export function makeWeekFlyer({ board, live, member }: WeekData, isMe: boolean): FlyerAnswer {
  const gameweek = board.gameweekId;
  const entry = board.entries.find((row) => row.entryId === member.entryId && !row.hasLeft);

  if (!entry || entry.note !== null) return { why: `This team has no score for gameweek ${gameweek}.` };
  if (entry.sharksPoints === null) return { why: "FPL has not sent this score yet. Please try again later." };
  if (hasNoPoints(board)) {
    return { why: `Nobody has points in gameweek ${gameweek} yet. The card is ready when the matches have started.` };
  }

  const { isIn } = entry;
  const { group, place, isShared, text, of } = findPlace(board.entries, entry)!;
  const isFinal = isIn ? board.winnerIsFinal : !board.isProvisional;
  const captain = findCaptain(entry, live, board, member);

  return {
    flyer: {
      kind: "week",
      ...nameOf(entry),
      label: `Gameweek ${gameweek}`,
      warning: isFinal ? null : notFinal(live?.updatedAt ?? board.lastUpdated),
      points: signed(entry.sharksPoints),
      unit: unitOf(entry.sharksPoints),
      place: text,
      placeOf: of,
      captain: captain && { label: captain.label, name: captain.name, sum: captain.sum },
      fact: findGoodFact({
        entry, member, gameweek, isFinal, isMe, isIn, isShared, place, group,
        captainPoints: captain?.points ?? null,
      }),
    },
  };
}

function findCaptain(entry: LeaderboardEntry, live: LiveSnapshot | null, board: GameweekLeaderboard, member: Member) {
  if (live?.gameweekId === board.gameweekId) {
    // This only knows a team when its players add up to the score in the table.
    const facts = gatherLiveFacts({ ...live, board }, [], null, Date.now());
    const captain = facts.side(entry.entryId)?.captain;

    if (captain) {
      const { player, times, pick } = captain;
      const waits = facts.hasToPlay(player) && player.points === 0;

      return {
        label: pick.isCaptain ? "Captain" : "Vice-captain",
        name: player.name,
        // We count a captain twice, also with a Triple Captain.
        sum: waits
          ? "still to play"
          : times === 2
            ? `${signed(player.points)} \u00d7 2 = ${pts(player.points * 2).replace("-", "\u2212")}`
            : null,
        points: waits || times !== 2 ? null : player.points * 2,
      };
    }
  }

  const name = member.weeks.find((week) => week.gameweekId === board.gameweekId)?.captainName;
  return name ? { label: "Captain", name, sum: null, points: null } : null;
}

interface FactData {
  entry: LeaderboardEntry;
  member: Member;
  gameweek: number;
  isFinal: boolean;
  isMe: boolean;
  isIn: boolean;
  isShared: boolean;
  place: number;
  group: LeaderboardEntry[];
  captainPoints: number | null;
}

// The best thing we can truthfully say. The biggest news comes first, and the
// last ones are true for every team, also for the one at the bottom.
function findGoodFact(data: FactData): string {
  const { entry, member, gameweek, isFinal, isMe, isIn, isShared, place, group, captainPoints } = data;
  const points = entry.sharksPoints!;
  const my = isMe ? "your" : "their";
  const My = isMe ? "Your" : "Their";
  const soFar = isFinal ? "" : " so far";

  const before = member.weeks.filter(
    (week) => week.gameweekId < gameweek && week.note === null && week.sharksPoints !== null,
  );
  const scores = before.map((week) => week.sharksPoints!);
  const beaten = group.filter((row) => row.sharksPoints !== null && row.sharksPoints < points).length;

  // Only when both answers are from the same moment.
  const week = member.weeks.find((item) => item.gameweekId === gameweek);
  const isSame = week?.sharksPoints === points;
  const up = isSame ? (week?.rankChange ?? 0) : 0;
  const climb = `Up ${up} place${up === 1 ? "" : "s"} in the season${soFar}`;

  // 1. First place.
  if (place === 1 && group.length > 1) {
    if (isShared) return isFinal ? "Joint first place" : "Joint first place so far";
    if (!isIn) return `The best score of all ${group.length} teams${soFar}`;
    const second = Math.max(...group.flatMap((row) => (row === entry ? [] : (row.sharksPoints ?? []))));
    return isFinal ? `Won the gameweek by ${pts(points - second)}` : `In front by ${pts(points - second)}`;
  }

  // 2. Better than ever, or a big climb.
  if (scores.length >= 3 && points > Math.max(...scores)) return `${My} best score of the season`;
  if (up >= 3) return climb;

  // 3. A good week for this team, or a great captain.
  const average = scores.length >= 3 ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  const extra = average === null ? 0 : points - average;
  // In a high week nearly everybody beats their average, so that must be a lot
  // before it is bigger news than a great captain.
  if (extra >= 25) return `${pts(extra)} above ${my} average`;
  if (captainPoints !== null && captainPoints >= 16) return `${My} captain scored ${captainPoints}`;
  if (extra >= 5) return `${pts(extra)} above ${my} average`;
  if (up > 0) return climb;
  if (beaten > 0) return `Ahead of ${teams(beaten)}${soFar}`;

  // 4. Nobody is behind this team, so look at the team itself.
  const last = before[before.length - 1];
  if (last?.gameweekId === gameweek - 1 && points > last.sharksPoints!) {
    return `${pts(points - last.sharksPoints!)} more than last week`;
  }
  if (captainPoints !== null && captainPoints >= 8) return `${My} captain scored ${captainPoints}`;
  if (isSame && (member.seasonPoints ?? 0) > 0) {
    // A flyer of an old gameweek does not count the weeks after it.
    const isNewest = member.weeks.every((item) => item.gameweekId <= gameweek);
    const total = isNewest ? member.seasonPoints! : scores.reduce((sum, score) => sum + score, points);
    return isNewest ? `${pts(total)} this season` : `${pts(total)} after gameweek ${gameweek}`;
  }

  return "Every gameweek starts from zero";
}
