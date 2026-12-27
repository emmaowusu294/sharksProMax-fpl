import type { LeaderboardEntry } from "../types";
import {
  bestFirst,
  findEntry,
  listTeams,
  ordinal,
  placeOf,
  played,
  pointsDuel,
  pts,
  isInMonth,
  monthPoints,
  unitOf,
  type Duel,
  type Facts,
  type Moment,
  type SeasonRow,
} from "./week";
import { own, type wordsFor } from "./you";

// How the main story is laid out.
export type Mood = "runaway" | "close" | "shared" | "shock" | "low" | "steady";

export interface Found {
  // How unusual this is, from 0 to 100.
  score: number;
  // The teams the story is about.
  stars: number[];
  // A short number to show beside the story.
  figure?: string;
  // What that number counts, like "points ahead". Never a number alone.
  unit?: string;
  // Only when the story is about two teams.
  duel?: Duel;
  // The words and numbers for the sentences.
  a: string;
  b?: string;
  n?: number;
  m?: number;
}

// gw is the gameweek the story is about. "they", "their" and so on are about
// team a, and turn into "you" and "your" when that is my team.
type Told = Required<Pick<Found, "a" | "b" | "n" | "m">> & { gw: number } & ReturnType<typeof wordsFor>;

export interface Kind {
  type: string;
  // Two stories with the same theme never appear together.
  theme: string;
  when: Moment[];
  // Only stories with a mood can be the main one.
  mood?: Mood;
  // Does not need to know who was in. Without entries we never name a winner,
  // so only these can be told.
  everyone?: boolean;
  // Says more than "I won" at the top of Home, so the winner reads it too.
  tellsMore?: boolean;
  find: (facts: Facts) => Found | null;
  // At least 4 ways to say it: a headline, then the detail.
  // The headline says what happened in plain words. A joke, if there is one,
  // goes in the detail. Someone who is here for the first time must get it.
  // Teams are plural, like in football commentary: "Red City are", "Red City have".
  say: ((told: Told) => [string, string])[];
}

// Small numbers read better as words in a headline.
const word = (count: number) => ["zero", "one", "two", "three", "four", "five"][count] ?? `${count}`;

const pointsOf = (entry: { sharksPoints: number | null }) => entry.sharksPoints ?? 0;
const weekDuel = (...entries: LeaderboardEntry[]) =>
  pointsDuel(entries.map((entry) => [entry.entryId, pointsOf(entry)]));
const seasonDuel = (...rows: SeasonRow[]) =>
  pointsDuel(rows.map((row) => [row.entryId, row.points]), "season ");
const AFTER: Moment[] = ["final"];
const DURING: Moment[] = ["live"];
const BOTH: Moment[] = ["live", "final"];
const AHEAD: Moment[] = ["before"];

// "On record" means: in the gameweeks where we know who was in.
// We need a few of those before we can call anything a record.
const enoughBooks = (facts: Facts) => facts.books.length >= 4;

const oneWinner = (facts: Facts) =>
  facts.week.hasEntries && facts.winners.length === 1 ? facts.winners[0] : null;

// The best score by anyone, when no gameweek before it had a higher one.
function findSeasonHigh(f: Facts) {
  const [first, second] = f.all;
  // A few weeks must have passed, unless the score is huge.
  if (!first || f.earlier.length < (pointsOf(first) >= 100 ? 1 : 3) || pointsOf(first) === pointsOf(second ?? first)) return null;
  const old = Math.max(...f.earlier.flatMap((week) => week.entries.filter(played).map(pointsOf)));
  return pointsOf(first) > old ? { entry: first, old } : null;
}

// The top 10 means little in a small group.
const isBigGroup = (facts: Facts) =>
  facts.week.entries.filter((entry) => !entry.hasLeft).length >= 15;

// How much the gap at the top of the season moved. 30 points or more in one
// week is truly big: that may even repeat a story type from last week.
const rateGapChange = (change: number) => (change >= 30 ? 95 : 42 + Math.min(20, change));

// Everyone who took part, or only the teams that are in once that is known.
const field = (facts: Facts) => (facts.week.hasEntries ? facts.people : facts.all);

// The first kick-off on one of these days, like "2026-12-26T12:30:00Z".
const findKickOff = (facts: Facts, ...endings: string[]) =>
  facts.week.kickOffs.find((time) => endings.some((end) => time.slice(0, 10).endsWith(end)));

// "26 Dec", or "26 December" for a sentence.
const writeDay = (time: string, month: "short" | "long") =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month, timeZone: "UTC" });

// "12:30", on the clock of the person who reads it, like the list of matches.
const writeTime = (time: string) =>
  new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// How many gameweeks in a row this person was in the top 10 of everyone.
function countGoodRun(facts: Facts, entryId: number, withThisWeek: boolean): number {
  const weeks = [...facts.earlier, ...(withThisWeek ? [facts.week] : [])].reverse();
  const end = weeks.findIndex((week) => {
    const entry = findEntry(week, entryId);
    return !entry || placeOf(bestFirst(week.entries), entry) > 10;
  });
  return end === -1 ? weeks.length : end;
}

function findBestRun(facts: Facts, withThisWeek: boolean): Found | null {
  if (!isBigGroup(facts)) return null;

  const best = facts.week.entries
    .filter((entry) => !entry.hasLeft)
    .map((entry) => ({ id: entry.entryId, run: countGoodRun(facts, entry.entryId, withThisWeek) }))
    .sort((x, y) => y.run - x.run)[0];

  return best && best.run >= 3
    ? { score: Math.min(62, 44 + best.run * 3), stars: [best.id], figure: `${best.run}`, unit: "weeks in our top 10", a: facts.name(best.id), n: best.run }
    : null;
}

// ---------------------------------------------------------------- The win

const WINS: Kind[] = [
  {
    type: "runaway", theme: "win", when: AFTER, mood: "runaway",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && f.gap >= 15
        ? { score: 70 + Math.min(25, f.gap), duel: weekDuel(winner, f.second), stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} won gameweek ${t.gw} by ${t.n} points.`, `${t.m} points. ${t.b} were second, and nobody was close.`],
      (t) => [`A big win for ${t.a}: ${t.m} points.`, `${t.They} finished ${t.n} points ahead of ${t.b}, like a taxi passing a trotro.`],
      (t) => [`${t.a} won by a big gap: ${t.n} points.`, `${t.They} scored ${t.m}. ${t.b} came second with ${t.m - t.n}.`],
      (t) => [`${t.a} won with ${t.m} points, far ahead of ${t.b}.`, `The gap was ${t.n} points. Well played.`],
    ],
  },
  {
    type: "one-point", theme: "race", when: AFTER, mood: "close",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && f.gap === 1
        ? { score: 91, duel: weekDuel(winner, f.second), stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: pointsOf(winner), m: pointsOf(f.second) }
        : null;
    },
    say: [
      (t) => [`${t.a} won by one point.`, `${t.n} to ${t.m}, ahead of ${t.b}. As close as it gets.`],
      (t) => [`${t.a} beat ${t.b} by one point.`, `${t.n} to ${t.m}. Somebody bring water, that was close.`],
      (t) => [`One point decided gameweek ${t.gw}.`, `${t.a} won with ${t.n}. ${t.b} had ${t.m}.`],
      (t) => [`${t.a} won with ${t.n} points, one more than ${t.b}.`, `One more point would have meant a shared win.`],
    ],
  },
  {
    type: "narrow", theme: "race", when: AFTER, mood: "close",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && (f.gap === 2 || f.gap === 3)
        ? { score: 62, duel: weekDuel(winner, f.second), stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} won by only ${pts(t.n)}.`, `${t.m} points. ${t.b} were second with ${t.m - t.n}.`],
      (t) => [`${t.a} beat ${t.b} by ${pts(t.n)}.`, `${t.m} to ${t.m - t.n}. The heart cannot take this every week.`],
      (t) => [`A close win for ${t.a}: ${t.m} points.`, `${t.b} were only ${pts(t.n)} behind.`],
      (t) => [`${t.a} won gameweek ${t.gw}, just ahead of ${t.b}.`, `${t.m} to ${t.m - t.n}. That is a small gap for a whole gameweek.`],
    ],
  },
  {
    type: "shared-win", theme: "race", when: AFTER, mood: "shared",
    find: (f) =>
      f.week.hasEntries && f.winners.length > 1
        ? { score: 93, duel: f.winners.length === 2 ? weekDuel(...f.winners) : undefined, stars: f.winners.map((w) => w.entryId), a: listTeams(f.winners.map((w) => f.name(w.entryId))), n: pointsOf(f.winners[0]), m: f.winners.length }
        : null,
    say: [
      (t) => [`${t.a} shared the win.`, `${t.n} points each in gameweek ${t.gw}.`],
      (t) => [`Gameweek ${t.gw} has ${word(t.m)} winners.`, `${t.a} each finished on ${t.n} points.`],
      (t) => [`${t.a} won together.`, `${t.n} points each. One bowl, ${word(t.m)} spoons.`],
      (t) => [`A draw for first place: ${t.a}.`, `Each scored ${t.n} points, so the win is shared.`],
    ],
  },
  {
    type: "shock", theme: "win", when: AFTER, mood: "shock",
    find: (f) => {
      const winner = oneWinner(f);
      const before = f.seasonBefore.find((row) => row.entryId === winner?.entryId);
      const wonBefore = f.books.some((week) => week.winners.includes(winner?.entryId ?? 0));
      return winner && before && f.earlier.length >= 3 && !wonBefore && before.rank > f.seasonBefore.length / 2
        ? { score: 88, stars: [winner.entryId], a: f.name(winner.entryId), n: pointsOf(winner), m: before.rank }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} were ${ordinal(t.m)} in the season, then won the week.`, `${t.n} points. From the lower half to first.`],
      (t) => [`${t.a} came from the lower half to win.`, `${t.They} were ${ordinal(t.m)} in the season, then won the week with ${t.n}.`],
      (t) => [`A surprise winner: ${t.a}.`, `${t.They} were ${ordinal(t.m)} in the season before this week, then won with ${t.n} points.`],
      (t) => [`${t.a} won gameweek ${t.gw} with ${t.n} points.`, `Before that, ${t.they} were ${ordinal(t.m)} in the season. The table did not see this coming.`],
    ],
  },
  {
    type: "back-to-back", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      let run = 1;
      while (winner && f.books.some((week) => week.gameweek === f.week.gameweek - run && week.winners.includes(winner.entryId))) run++;
      return winner && run > 1
        ? { score: Math.min(99, 82 + run * 4), stars: [winner.entryId], a: f.name(winner.entryId), n: run, m: pointsOf(winner) }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won again: ${t.n} in a row.`, `${t.m} points this time. Please, let the rest of us eat too.`],
      (t) => [`${t.n} wins in a row for ${t.a}.`, `${t.m} points won gameweek ${t.gw}.`],
      (t) => [`${t.a} won last week and this week too.`, `${t.m} points make it ${t.n} wins in a row.`],
      (t) => [`Same winner as last week: ${t.a}.`, `${t.m} points, and now ${t.n} wins in a row.`],
    ],
  },
  {
    type: "first-win", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && enoughBooks(f) && !f.books.some((week) => week.winners.includes(winner.entryId))
        ? { score: 66, stars: [winner.entryId], a: f.name(winner.entryId), n: pointsOf(winner), m: f.gap }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`A first win for ${t.a}.`, `${t.n} points. No earlier win on record.`],
      (t) => [`${t.a} won for the first time on record.`, `${t.n} points in gameweek ${t.gw}. Well done.`],
      (t) => [`First win on record: ${t.a}, with ${t.n} points.`, `The first one is always the sweetest.`],
      (t) => [`${t.a} won a gameweek at last.`, `${t.n} points, and a first win on record. Good things take time.`],
    ],
  },
  {
    type: "long-wait", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      const lastWin = f.books.filter((week) => week.winners.includes(winner?.entryId ?? 0)).pop();
      const wait = lastWin ? f.week.gameweek - lastWin.gameweek : 0;
      return winner && wait >= 5
        ? { score: 58 + wait, stars: [winner.entryId], a: f.name(winner.entryId), b: String(lastWin!.gameweek), n: wait, m: pointsOf(winner) }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won again after ${t.n} gameweeks.`, `The last win was in gameweek ${t.b}. This time it took ${t.m} points.`],
      (t) => [`${t.a} won for the first time since gameweek ${t.b}.`, `${t.m} points. That is a wait of ${t.n} gameweeks.`],
      (t) => [`First win since gameweek ${t.b} for ${t.a}.`, `${t.m} points in gameweek ${t.gw}. Good things take time.`],
      (t) => [`${t.a} are back in first place.`, `${t.m} points, ${t.n} gameweeks after the last win.`],
    ],
  },
  {
    // The winner also has the best score of the season. When that score is big,
    // nothing beats it.
    type: "season-high-win", theme: "win", when: AFTER, mood: "runaway",
    find: (f) => {
      const winner = oneWinner(f);
      const high = findSeasonHigh(f);
      return winner && high && high.entry.entryId === winner.entryId
        ? { score: pointsOf(winner) >= 90 ? 96 : 84, stars: [winner.entryId], a: f.name(winner.entryId), n: pointsOf(winner), m: high.old }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won with ${t.n} points, the best score of the season.`, `Nobody has scored more in one gameweek. The old best was ${t.m}.`],
      (t) => [`${t.a} won and set the best score of the season: ${t.n}.`, `The old best was ${t.m}. Respect.`],
      (t) => [`The best score of the season won gameweek ${t.gw}.`, `${t.n} points for ${t.a}. The old best was ${t.m}.`],
      (t) => [`${t.a} won with a new season best: ${t.n} points.`, `The best before was ${t.m}. Now everybody has a new target.`],
    ],
  },
  {
    type: "record-gap", theme: "win", when: AFTER, mood: "runaway",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && enoughBooks(f) && f.gap >= 10 && f.books.every((week) => week.gap < f.gap)
        ? { score: 80 + Math.min(10, f.gap / 5), stars: [winner.entryId], a: f.name(winner.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won by ${t.n} points, our biggest gap so far.`, `${t.m} points in gameweek ${t.gw}. No winner on record has finished so far ahead.`],
      (t) => [`Our biggest win on record: ${t.a}, by ${t.n} points.`, `${t.m} points in all.`],
      (t) => [`${t.a} finished ${t.n} points ahead of second place.`, `That is our biggest winning gap on record. The rest of us only saw dust.`],
      (t) => [`A record win for ${t.a}: ${t.n} points ahead.`, `${t.m} points won gameweek ${t.gw}. No winning gap on record is bigger.`],
    ],
  },
  {
    type: "record-score", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && enoughBooks(f) && f.books.every((week) => week.score < pointsOf(winner))
        ? { score: 80, stars: [winner.entryId], a: f.name(winner.entryId), n: pointsOf(winner), m: Math.max(...f.books.map((week) => week.score)) }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won with ${t.n} points, our highest winning score.`, `No winner on record had more than ${t.m} before.`],
      (t) => [`Our highest winning score: ${t.n} points by ${t.a}.`, `The old record was ${t.m}.`],
      (t) => [`${t.a} set a record and won with ${t.n} points.`, `That is our highest winning score so far. The old one was ${t.m}.`],
      (t) => [`A record score won gameweek ${t.gw}: ${t.n} points.`, `${t.a} did it. The old winning record was ${t.m}. Respect.`],
    ],
  },
  {
    type: "low-win", theme: "win", when: AFTER, mood: "low",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && enoughBooks(f) && f.books.every((week) => week.score > pointsOf(winner))
        ? { score: 72, stars: [winner.entryId], a: f.name(winner.entryId), n: pointsOf(winner), m: f.gap }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} won with only ${t.n} points.`, `That is our lowest winning score on record. A win is a win.`],
      (t) => [`${t.n} points were enough to win gameweek ${t.gw}.`, `${t.a} did it, with our lowest winning score on record.`],
      (t) => [`A low-scoring week, and ${t.a} won it with ${t.n}.`, `No winner on record has needed fewer points.`],
      (t) => [`Our lowest winning score: ${t.n} points by ${t.a}.`, `Points were as dry as harmattan. A win is still a win.`],
    ],
  },
  {
    type: "win", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second
        ? { score: 40, duel: weekDuel(winner, f.second), stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} won gameweek ${t.gw}.`, `${t.m} points, ${t.n} more than ${t.b} in second place.`],
      (t) => [`${t.a} won with ${t.m} points.`, `${t.b} were second, ${pts(t.n)} behind.`],
      (t) => [`First place goes to ${t.a}.`, `${t.m} points in gameweek ${t.gw}. ${t.b} came second with ${t.m - t.n}.`],
      (t) => [`${t.a} finished first with ${t.m} points.`, `${t.b} were ${pts(t.n)} behind in second. Well played.`],
    ],
  },
];

// Only one team is in, so there is nobody to compare with.
const ALONE: Kind = {
  type: "alone", theme: "win", when: BOTH, mood: "steady",
  find: (f) => {
    const only = f.people[0];
    return f.week.hasEntries && f.people.length === 1
      ? { score: 40, stars: [only.entryId], a: f.name(only.entryId), n: pointsOf(only) }
      : null;
  },
  say: [
    (t) => [`Only ${t.a} are in this week.`, `One entry, with ${pts(t.n)}. The road is clear, no traffic.`],
    (t) => [`${t.a} have the only entry this week.`, `${pts(t.n)}, and nobody to race against.`],
    (t) => [`One entry this week: ${t.a}.`, `The score is ${pts(t.n)}.`],
    (t) => [`Nobody else is in this week, only ${t.a}.`, `The score is ${pts(t.n)}.`],
  ],
};

// ------------------------------------------------- While matches are on

const LIVE: Kind[] = [
  {
    type: "live-runaway", theme: "win", when: DURING, mood: "runaway",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second && f.gap >= 15
        ? { score: 85, duel: weekDuel(leader, f.second), stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(leader) }
        : null;
    },
    say: [
      (t) => [`${t.a} lead by ${t.n} points.`, `${t.m} so far. ${t.b} are second. It is not final yet.`],
      (t) => [`A big lead for ${t.a}: ${t.n} points.`, `${t.b} are second. Scores can still change.`],
      (t) => [`${t.a} are far ahead with ${t.m} points.`, `That is ${t.n} more than ${t.b}. Nothing is final yet.`],
      (t) => [`${t.a} are ${t.n} points ahead of ${t.b}.`, `${t.m} points so far. No dancing yet, scores can still change.`],
    ],
  },
  {
    type: "live-close", theme: "race", when: DURING, mood: "close",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second && f.gap <= 3
        ? { score: 82, duel: weekDuel(leader, f.second), stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(leader) }
        : null;
    },
    say: [
      (t) => [`${t.a} lead by only ${pts(t.n)}.`, `${t.b} are second. It is not final yet.`],
      (t) => [`${t.a} are just ahead of ${t.b}.`, `The gap is ${pts(t.n)}. Scores can still change.`],
      (t) => [`Only ${pts(t.n)} in it: ${t.a} are ahead of ${t.b}.`, `It is not final. Do not put the phone down yet.`],
      (t) => [`First and second are only ${pts(t.n)} apart.`, `${t.a} are ahead of ${t.b} for now. Nothing is final.`],
    ],
  },
  {
    type: "live-shared", theme: "race", when: DURING, mood: "shared",
    find: (f) =>
      f.week.hasEntries && f.winners.length > 1
        ? { score: 84, duel: f.winners.length === 2 ? weekDuel(...f.winners) : undefined, stars: f.winners.map((w) => w.entryId), a: listTeams(f.winners.map((w) => f.name(w.entryId))), n: pointsOf(f.winners[0]), m: f.winners.length }
        : null,
    say: [
      (t) => [`${t.a} share the lead.`, `${t.n} points each so far. It is not final yet.`],
      (t) => [`${word(t.m)} teams share the lead.`.replace(/^./, (letter) => letter.toUpperCase()), `${t.a} have ${t.n} points each, for now.`],
      (t) => [`First place is shared for now.`, `${t.a} have ${t.n} points each. Scores can still change.`],
      (t) => [`A draw at the top so far, with ${t.n} points each.`, `${t.a} are first together. Nothing is final yet.`],
    ],
  },
  {
    type: "live-lead", theme: "win", when: DURING, mood: "steady",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second
        ? { score: 40, duel: weekDuel(leader, f.second), stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(f.second) }
        : null;
    },
    say: [
      (t) => [`${t.a} lead by ${pts(t.n)}.`, `${t.b} are second with ${t.m}. Scores can still change.`],
      (t) => [`${t.a} are first for now.`, `${pts(t.n)} ahead of ${t.b}. Nobody has won yet.`],
      (t) => [`${t.a} are in the lead, ${pts(t.n)} ahead.`, `${t.b} are second with ${t.m}. It is not final yet.`],
      (t) => [`In front so far: ${t.a}.`, `${pts(t.n)} more than ${t.b}. Scores can still change.`],
    ],
  },
];

// -------------------------------------------------- Before the deadline

const BEFORE: Kind[] = [
  {
    type: "defending", theme: "win", when: AHEAD, mood: "steady",
    find: (f) => {
      const book = f.books[f.books.length - 1];
      return book && book.gameweek === f.week.gameweek - 1 && book.winners.length === 1
        ? { score: 58, stars: book.winners, a: f.name(book.winners[0]), n: f.week.gameweek, m: book.score }
        : null;
    },
    say: [
      (t) => [`${t.a} won last week. Who is next?`, `${t.m} points did it. Gameweek ${t.n} starts from zero.`],
      (t) => [`Can ${t.a} win again?`, `${t.They} won last week with ${t.m} points. Gameweek ${t.n} is next.`],
      (t) => [`${t.a} were last week's winners.`, `${t.m} points. In gameweek ${t.n} everybody gets a new chance.`],
      (t) => [`${t.a} won last week with ${t.m} points.`, `Gameweek ${t.n} is next, and everybody starts from zero.`],
    ],
  },
  // ------------------------------------------------------- Who is in already
  // We only say who is in. Never who is missing, and never who was first.
  {
    type: "winner-back", theme: "win", when: AHEAD, mood: "steady",
    find: (f) => {
      const book = f.books[f.books.length - 1];
      return book && book.gameweek === f.week.gameweek - 1 && book.winners.every((id) => isInNow(f, id))
        ? { score: 66, stars: book.winners, a: listTeams(book.winners.map((id) => f.name(id))), n: book.gameweek, m: book.score }
        : null;
    },
    say: [
      (t) => [`${t.a} won last week, and ${t.they} are in again.`, `${t.m} points did it. Gameweek ${t.gw} starts from zero.`],
      (t) => [`${t.a} are back to defend the win.`, `${t.They} won gameweek ${t.n} with ${t.m} points, and ${t.they} are in for gameweek ${t.gw}.`],
      (t) => [`Back for more: ${t.a}.`, `${t.They} won last week with ${t.m} points. Please, leave some for the rest of us.`],
      (t) => [`${t.a} are in for gameweek ${t.gw}.`, `${t.They} won last week with ${t.m} points. Can ${t.they} do it twice?`],
    ],
  },
  {
    type: "top-two-in", theme: "table", when: AHEAD, mood: "close",
    find: (f) => {
      const [first, second, third] = f.seasonBefore;
      const gap = first && second ? first.points - second.points : 0;
      return gap > 0 && second.points > (third?.points ?? -99) && isInNow(f, first.entryId) && isInNow(f, second.entryId)
        ? { score: 76, duel: seasonDuel(first, second), stars: [first.entryId, second.entryId], figure: `${gap}`, unit: `${unitOf(gap)} apart`, a: f.name(first.entryId), b: f.name(second.entryId), n: gap, m: first.points }
        : null;
    },
    say: [
      (t) => [`${t.a} and ${t.b} are both in.`, `First against second in the season, with ${pts(t.n)} between them.`],
      (t) => [`First and second in the season are both in this week.`, `${t.a} are ${pts(t.n)} ahead of ${t.b}. Get the popcorn.`],
      (t) => [`The top two are in: ${t.a} and ${t.b}.`, `${pts(t.n)} between first and second in the season.`],
      (t) => [`${t.a} against ${t.b} in gameweek ${t.gw}.`, `First and second in the season are both in. The gap is ${pts(t.n)}.`],
    ],
  },
  {
    type: "rivals-in", theme: "rivals", when: AHEAD,
    find: (f) => {
      // Neighbours in the season table. The top two have their own story.
      const [pair] = f.seasonBefore
        .slice(1, -1)
        .map((one, index) => ({ one, two: f.seasonBefore[index + 2], place: index }))
        .map((item) => ({ ...item, gap: item.one.points - item.two.points }))
        .filter(({ one, two, gap }) => gap <= 10 && isInNow(f, one.entryId) && isInNow(f, two.entryId))
        .sort((x, y) => x.gap - y.gap || x.place - y.place);
      return pair && f.earlier.length >= 3
        ? { score: 60, duel: seasonDuel(pair.one, pair.two), stars: [pair.one.entryId, pair.two.entryId], figure: `${pair.gap}`, unit: `${unitOf(pair.gap)} apart`, a: listTeams([f.name(pair.one.entryId), f.name(pair.two.entryId)]), n: pair.gap }
        : null;
    },
    say: [
      (t) => [`${t.a} are both in.`, t.n === 0 ? `${t.They} are level on points in the season.` : `Only ${pts(t.n)} between ${t.them} in the season.`],
      (t) => [`Close rivals, both in: ${t.a}.`, t.n === 0 ? `${t.They} have the same points in the season.` : `${t.They} are only ${pts(t.n)} apart in the season.`],
      (t) => [`${t.a} meet again in gameweek ${t.gw}.`, t.n === 0 ? `Both are in, and level on points in the season.` : `Both are in, and only ${pts(t.n)} apart in the season.`],
      (t) => [`${t.a} are in, and neither will want to finish behind.`, t.n === 0 ? `${t.They} are level in the season. One seat, two teams.` : `${t.They} are ${pts(t.n)} apart in the season. One seat, two teams.`],
    ],
  },
  {
    type: "back-again", theme: "return", when: AHEAD,
    find: (f) => {
      const [best] = f.week.entries
        .filter((entry) => isInNow(f, entry.entryId))
        .map((entry) => ({ id: entry.entryId, ...countWeeksOut(f, entry.entryId) }))
        .filter((item) => item.out >= 3)
        .sort((x, y) => y.out - x.out);
      return best
        ? { score: 57, stars: [best.id], figure: `${best.out}`, unit: "gameweeks away", a: f.name(best.id), n: best.out, m: best.lastIn }
        : null;
    },
    say: [
      (t) => [`${t.a} are back.`, `In again for gameweek ${t.gw}, after ${t.n} gameweeks away.`],
      (t) => [`Good to have ${t.a} back.`, `The last entry was in gameweek ${t.m}. Your chair is still warm.`],
      (t) => [`${t.a} are in for the first time since gameweek ${t.m}.`, `That is a break of ${t.n} gameweeks. Pull up a chair.`],
      (t) => [`Look who is in again: ${t.a}.`, `Back after ${t.n} gameweeks away. Akwaaba!`],
    ],
  },
  {
    type: "near-record", theme: "entries", when: AHEAD,
    find: (f) => {
      const record = Math.max(...f.books.map((week) => week.size));
      const now = f.week.entries.filter((entry) => entry.isIn).length;
      // After the deadline nobody can join any more. Then everybody has a score.
      const isOpen = f.week.entries.every((entry) => entry.sharksPoints === null);
      const missing = record + 1 - now;
      return isOpen && f.week.hasEntries && enoughBooks(f) && missing >= 1 && missing <= 4 && now >= 5
        ? { score: 60 - missing, stars: [], figure: `${now}`, unit: "teams in", a: "", n: now, m: record }
        : null;
    },
    say: [
      (t) => [`${t.n} teams are in, and our record is ${t.m}.`, `${t.m + 1 - t.n} more for a new record.`],
      (t) => [`We are ${t.n === t.m ? "level with" : "close to"} our biggest week.`, `${t.n} teams are in so far. The record is ${t.m}.`],
      (t) => [`${t.m + 1 - t.n} more ${t.m === t.n ? "team" : "teams"} for a new record.`, `${t.n} are in so far, and our biggest week had ${t.m}. We can find more chairs.`],
      (t) => [`Gameweek ${t.gw} can be our biggest week.`, `${t.n} teams are in so far. The most on record is ${t.m}.`],
    ],
  },
  {
    type: "top-within-reach", theme: "table", when: AHEAD, mood: "close", everyone: true,
    find: (f) => {
      const [first, second] = f.seasonBefore;
      const gap = first && second ? first.points - second.points : 99;
      return gap > 0 && gap <= 20
        ? { score: 74 - gap, duel: seasonDuel(first, second), stars: [second.entryId, first.entryId], figure: `${gap}`, unit: `${unitOf(gap)} apart`, a: f.name(first.entryId), b: f.name(second.entryId), n: gap, m: first.points }
        : null;
    },
    say: [
      (t) => [`${t.b} can take first place in the season.`, `The gap to ${t.a} is only ${pts(t.n)}.`],
      (t) => [`${t.a} are first in the season, and ${t.b} are ${pts(t.n)} behind.`, `A week with ${pts(t.n + 1)} more would turn it around.`],
      (t) => [`Only ${pts(t.n)} between first and second in the season.`, `${t.a} are first with ${t.m}. ${t.b} are second.`],
      (t) => [`First place in the season can change this week.`, `${t.b} are ${pts(t.n)} behind ${t.a}. One good captain can do it.`],
    ],
  },
  {
    type: "on-a-run", theme: "movement", when: AHEAD, everyone: true,
    find: (f) => findBestRun(f, false),
    say: [
      (t) => [`${t.a} have been in our top 10 for ${t.n} weeks in a row.`, `Gameweek ${t.gw} is the next test.`],
      (t) => [`${t.n} good weeks in a row for ${t.a}.`, `In our top 10 every time.`],
      (t) => [`${t.a} keep finishing in our top 10.`, `${t.n} gameweeks in a row now.`],
      (t) => [`${t.a} are in good form.`, `In our top 10 for ${t.n} gameweeks in a row.`],
    ],
  },
  {
    type: "month-race", theme: "month", when: AHEAD, everyone: true,
    find: (f) => {
      const [first, second] = addMonth(f, false);
      const gap = first && second ? first.points - second.points : 0;
      return gap > 0 && gap <= 25
        ? { score: 50, duel: pointsDuel([[first.entryId, first.points], [second.entryId, second.points]], " this month"), stars: [first.entryId], figure: `+${gap}`, unit: `${unitOf(gap)} ahead`, a: f.name(first.entryId), b: f.name(second.entryId), n: gap, m: 0 }
        : null;
    },
    say: [
      (t) => [`${t.a} are first this month.`, `${t.b} are second, ${pts(t.n)} behind.`],
      (t) => [`${t.a} lead the month by ${pts(t.n)}.`, `${t.b} are second and can still catch up.`],
      (t) => [`${t.b} are ${pts(t.n)} away from first place this month.`, `${t.a} are top of the table this month.`],
      (t) => [`First place this month is still open.`, `${t.a} are ${pts(t.n)} ahead of ${t.b}.`],
    ],
  },
  {
    type: "fresh-start", theme: "win", when: AHEAD, mood: "steady", everyone: true,
    find: (f) => ({ score: 30, stars: [], a: "", n: f.week.gameweek }),
    say: [
      (t) => [`Gameweek ${t.n} is next.`, `No match has started yet. Everybody is on zero.`],
      (t) => [`Gameweek ${t.n} has not started yet.`, `Everybody is on zero, so nobody is behind.`],
      (t) => [`Nobody has points yet in gameweek ${t.n}.`, `It all starts with the first match.`],
      (t) => [`Coming next: gameweek ${t.n}.`, `No matches played yet. For now, we are all equal.`],
    ],
  },
];

const isInNow = (f: Facts, entryId: number) =>
  f.week.entries.some((entry) => entry.entryId === entryId && entry.isIn);

// How many gameweeks in a row this team was not in, just before this one. 0 when
// we do not know who was in for one of them.
function countWeeksOut(f: Facts, entryId: number): { out: number; lastIn: number } {
  let out = 0;

  for (const week of [...f.earlier].reverse()) {
    const entry = findEntry(week, entryId);
    if (!week.hasEntries || !entry || week.gameweek !== f.week.gameweek - 1 - out) break;
    if (entry.isIn) return { out, lastIn: week.gameweek };
    out++;
  }

  return { out: 0, lastIn: 0 };
}

function addMonth(f: Facts, withThisWeek: boolean) {
  const totals = new Map<number, number>();
  const weeks = [...f.earlier, ...(withThisWeek ? [f.week] : [])];

  for (const week of weeks.filter((item) => item.month === f.week.month)) {
    for (const entry of week.entries.filter((item) => isInMonth(week, item))) {
      totals.set(entry.entryId, (totals.get(entry.entryId) ?? 0) + monthPoints(week, entry));
    }
  }

  return Array.from(totals, ([entryId, points]) => ({ entryId, points })).sort(
    (x, y) => y.points - x.points,
  );
}

// ------------------------------------------------- The race and the table

const RACE: Kind[] = [
  {
    type: "close-top-three", theme: "race", when: AFTER,
    find: (f) => {
      const top = f.people.slice(0, 3);
      const spread = top.length === 3 ? pointsOf(top[0]) - pointsOf(top[2]) : 99;
      return oneWinner(f) && spread <= 4 && placeOf(f.people, top[2]) === 3
        ? { score: 64 - spread, stars: [top[2].entryId, top[1].entryId], figure: `${spread}`, unit: `${unitOf(spread)}, 1st to 3rd`, a: f.name(top[1].entryId), b: f.name(top[2].entryId), n: spread }
        : null;
    },
    say: [
      (t) => [`The top three finished ${pts(t.n)} apart.`, `${t.a} and ${t.b} were right behind first place.`],
      (t) => [`Only ${pts(t.n)} from first place to third.`, `${t.a} were second, and ${t.b} were third.`],
      (t) => [`${t.a} and ${t.b} almost won.`, `Second and third place, both within ${pts(t.n)} of first.`],
      (t) => [`Third place was only ${pts(t.n)} behind first.`, `${t.a} and ${t.b} came close. Small gap, big pain.`],
    ],
  },
  {
    type: "tie", theme: "race", when: BOTH, everyone: true,
    find: (f) => {
      const list = field(f);
      const first = list.find((entry, index) =>
        placeOf(list, entry) > 1 && placeOf(list, entry) <= 5 &&
        list[index + 1] && pointsOf(list[index + 1]) === pointsOf(entry));
      const group = list.filter((entry) => first && pointsOf(entry) === pointsOf(first));
      return first && group.length === 2
        ? { score: 48, duel: weekDuel(...group), stars: group.map((entry) => entry.entryId), figure: `${pointsOf(first)}`, unit: `${unitOf(pointsOf(first))} each`, a: f.name(group[0].entryId), b: f.name(group[1].entryId), n: pointsOf(first), m: placeOf(list, first) }
        : null;
    },
    say: [
      (t) => [`${t.a} and ${t.b} have the same score.`, `${pts(t.n)} each, joint ${ordinal(t.m)}.`],
      (t) => [`${t.a} and ${t.b} share ${ordinal(t.m)} place.`, `Both have ${pts(t.n)}. Like twins.`],
      (t) => [`Same score for ${t.a} and ${t.b}: ${pts(t.n)}.`, `So ${ordinal(t.m)} place is shared.`],
      (t) => [`${t.a} and ${t.b} both have ${pts(t.n)}.`, `Joint ${ordinal(t.m)} place.`],
    ],
  },
  {
    type: "new-season-leader", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const old = f.seasonBefore[0];
      return first && old && f.earlier.length >= 2 && first.entryId !== old.entryId &&
        first.points > (second?.points ?? 0) && f.seasonBefore[1]?.points !== old.points
        ? { score: 80, duel: seasonDuel(first, f.seasonNow.find((row) => row.entryId === old.entryId)!), stars: [first.entryId], figure: "1st", unit: "in the season", a: f.name(first.entryId), b: f.name(old.entryId), n: first.points, m: first.points - second.points }
        : null;
    },
    say: [
      (t) => [`${t.a} have gone top of the season table.`, `${t.n} points in all. ${t.b} were first last week.`],
      (t) => [`${t.a} are now first in the season.`, `${t.b} were first before. The lead is ${pts(t.m)}.`],
      (t) => [`${t.a} took first place in the season from ${t.b}.`, `${t.n} points so far, ${t.m} more than second place.`],
      (t) => [`First place in the season has changed.`, `${t.a} are first now. ${t.b} were first last week. No seat is reserved.`],
    ],
  },
  {
    type: "new-month-leader", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const now = addMonth(f, true);
      const before = addMonth(f, false);
      return before.length > 1 && now[0].entryId !== before[0].entryId &&
        now[0].points > now[1].points && before[0].points > before[1].points
        ? { score: 50, stars: [now[0].entryId], figure: `${now[0].points}`, unit: "points this month", a: f.name(now[0].entryId), b: f.week.month, n: now[0].points, m: now[0].points - now[1].points }
        : null;
    },
    say: [
      (t) => [`${t.a} have gone top of the ${t.b} table.`, `${t.n} points this month, ${t.m} ahead of second place.`],
      (t) => [`${t.a} are now first in ${t.b}.`, `${t.n} points so far this month.`],
      (t) => [`${t.b} has a new leader: ${t.a}.`, `${t.n} points this month. The lead is ${pts(t.m)}.`],
      (t) => [`${t.a} moved up to first place for ${t.b}.`, `${t.n} points this month.`],
    ],
  },
  {
    type: "season-gap-closing", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const before = f.seasonBefore[0] && f.seasonBefore[1] ? f.seasonBefore[0].points - f.seasonBefore[1].points : 0;
      const now = first && second ? first.points - second.points : 0;
      return first?.entryId === f.seasonBefore[0]?.entryId && before - now >= 10 && now > 0
        ? { score: rateGapChange(before - now) + (before - now < 30 ? 3 : 0), duel: seasonDuel(second, first), stars: [second.entryId], figure: `${now}`, unit: `${unitOf(now)} apart`, a: f.name(second.entryId), b: f.name(first.entryId), n: now, m: before }
        : null;
    },
    say: [
      (t) => [`${t.a} are getting closer to ${t.b} in the season.`, `The gap was ${t.m} points. Now it is ${t.n}.`],
      (t) => [`The gap at the top of the season is down to ${pts(t.n)}.`, `${t.b} are first and ${t.a} are second. Last week the gap was ${t.m}.`],
      (t) => [`${t.a} are now ${pts(t.n)} behind ${t.b} in the season.`, `Last week the gap at the top was ${t.m}. ${t.b} should lock the door.`],
      (t) => [`The race for first place in the season is closer.`, `${t.b} are ${pts(t.n)} ahead of ${t.a}. The gap was ${t.m}.`],
    ],
  },
];

// ------------------------------------------------------------- Movement

const MOVEMENT: Kind[] = [
  {
    type: "climber", theme: "movement", when: AFTER, everyone: true,
    find: (f) => {
      if (f.earlier.length < 3) return null;
      const best = f.seasonNow
        .map((row) => ({ ...row, up: (f.seasonBefore.find((old) => old.entryId === row.entryId)?.rank ?? row.rank) - row.rank }))
        .sort((x, y) => y.up - x.up)[0];
      return best && best.up >= 4
        ? { score: (best.rank <= 10 ? 34 : 20) + best.up * 5, stars: [best.entryId], figure: `+${best.up}`, unit: "places up", a: f.name(best.entryId), n: best.up, m: best.rank }
        : null;
    },
    say: [
      (t) => [`${t.a} went up ${t.n} places in the season.`, `From ${ordinal(t.m + t.n)} to ${ordinal(t.m)} in one week.`],
      (t) => [`${t.a} climbed to ${ordinal(t.m)} in the season.`, `That is ${t.n} places higher than last week.`],
      (t) => [`The biggest climb this week: ${t.a}.`, `Up ${t.n} places in the season, to ${ordinal(t.m)}. Somebody took the lift.`],
      (t) => [`Up ${t.n} places: ${t.a} are now ${ordinal(t.m)} in the season.`, `Nobody climbed more this week.`],
    ],
  },
  {
    type: "comeback", theme: "movement", when: AFTER, everyone: true,
    find: (f) => {
      const best = f.all
        .map((entry) => ({ entry, old: findEntry(f.last, entry.entryId) }))
        .filter(({ entry, old }) => old && placeOf(f.all, entry) <= 5 && pointsOf(old) <= pointsOf(entry) - 35)
        .sort((x, y) => pointsOf(y.entry) - pointsOf(y.old!) - (pointsOf(x.entry) - pointsOf(x.old!)))[0];
      return best
        ? { score: 48 + Math.min(20, (pointsOf(best.entry) - pointsOf(best.old!) - 35) / 2), stars: [best.entry.entryId], figure: `+${pointsOf(best.entry) - pointsOf(best.old!)}`, unit: "points more than last week", a: f.name(best.entry.entryId), n: pointsOf(best.old!), m: pointsOf(best.entry) }
        : null;
    },
    say: [
      (t) => [`${t.a} went from ${pts(t.n)} to ${t.m} in one week.`, `What a difference.`],
      (t) => [`${t.a} scored ${t.m} points, after only ${t.n} last week.`, `A much better weekend for the heart.`],
      (t) => [`A big improvement for ${t.a}.`, `${pts(t.n)} last week, ${t.m} this week.`],
      (t) => [`${t.a} had a much better week.`, `From ${pts(t.n)} to ${t.m}.`],
    ],
  },
  {
    type: "personal-best", theme: "movement", when: AFTER, everyone: true,
    find: (f) => {
      if (f.earlier.length < 5) return null;
      const best = f.all
        .slice(0, 8)
        .map((entry) => ({ entry, old: Math.max(...f.earlier.map((week) => findEntry(week, entry.entryId)?.sharksPoints ?? -99)) }))
        .filter(({ entry, old }) => old > -99 && pointsOf(entry) > old)
        .sort((x, y) => pointsOf(y.entry) - y.old - (pointsOf(x.entry) - x.old))[0];
      return best
        ? { score: pointsOf(best.entry) >= 100 ? 70 : 52, stars: [best.entry.entryId], figure: `${pointsOf(best.entry)}`, unit: "points", a: f.name(best.entry.entryId), n: pointsOf(best.entry), m: best.old }
        : null;
    },
    say: [
      (t) => [`${t.a} have ${t.their} best score yet: ${t.n} points.`, `The old best this season was ${t.m}.`],
      (t) => [`Best week of the season for ${t.a}.`, `${t.n} points. The best before was ${t.m}.`],
      (t) => [`${t.a} have never scored more this season: ${t.n} points.`, `The old best was ${t.m}. Frame this one.`],
      (t) => [`A new high for ${t.a}: ${t.n} points.`, `The old one this season was ${t.m}. Take a screenshot.`],
    ],
  },
  {
    type: "good-run", theme: "movement", when: AFTER, everyone: true,
    find: (f) => findBestRun(f, true),
    say: [
      (t) => [`${t.a} are in our top 10 again.`, `That is ${t.n} weeks in a row.`],
      (t) => [`${t.n} weeks in a row in our top 10 for ${t.a}.`, `Steady work.`],
      (t) => [`${t.a} made our top 10 for the ${ordinal(t.n)} week in a row.`, `That chair has a name on it now.`],
      (t) => [`Another top 10 week for ${t.a}.`, `${t.n} gameweeks in a row now.`],
    ],
  },
];

// -------------------------------------------------- Chips and transfers

const CHIPS: Kind[] = [
  {
    type: "order-changed", theme: "chips", when: BOTH,
    find: (f) => {
      const removed = (entry: (typeof f.people)[number]) => (entry.tripleCaptainExtra ?? 0) + (entry.benchBoostPoints ?? 0);
      const winner = f.winners[0];
      const other = winner && f.people.find((entry) =>
        pointsOf(entry) < pointsOf(winner) && removed(entry) > 0 && pointsOf(entry) + removed(entry) > pointsOf(winner) + removed(winner));
      return f.week.hasEntries && other
        ? { score: 78, duel: weekDuel(other, winner), stars: [other.entryId], figure: `\u2212${removed(other)}`, unit: `chip ${unitOf(removed(other))}`, a: f.name(other.entryId), b: f.name(winner.entryId), n: removed(other), m: pointsOf(other) }
        : null;
    },
    say: [
      (t) => [`Our rules put ${t.b} ahead of ${t.a}.`, `In FPL it is the other way round, thanks to a chip. We took off ${pts(t.n)}.`],
      (t) => [`${t.a} are higher in FPL, but not here.`, `A chip gave ${pts(t.n)}, and we do not count chip points. That puts ${t.b} ahead.`],
      (t) => [`A chip helps ${t.a} in FPL, but not here.`, `We take off ${pts(t.n)}, so ${t.b} are ahead.`],
      (t) => [`${t.b} are ahead of ${t.a} because we do not count chip points.`, `The chip gave ${pts(t.n)} in FPL. Without them, the score is ${t.m}.`],
    ],
  },
  {
    type: "chip-still-paid-off", theme: "chips", when: BOTH,
    find: (f) => {
      const entry = f.people.slice(0, 3).find((item) => (item.tripleCaptainExtra ?? 0) > 0 || (item.benchBoostPoints ?? 0) > 0);
      const isTriple = (entry?.tripleCaptainExtra ?? 0) > 0;
      return f.week.hasEntries && entry
        ? { score: 58, stars: [entry.entryId], figure: ordinal(placeOf(f.people, entry)), unit: "place", a: f.name(entry.entryId), b: isTriple ? "Triple Captain" : "Bench Boost", n: (isTriple ? entry.tripleCaptainExtra : entry.benchBoostPoints) ?? 0, m: placeOf(f.people, entry) }
        : null;
    },
    say: [
      (t) => [`${t.a} are ${ordinal(t.m)}, even without chip points.`, `We took off ${pts(t.n)} from the ${t.b}.`],
      (t) => [`${t.a} are still ${ordinal(t.m)} after we took off ${pts(t.n)}.`, `Extra points from the ${t.b} do not count here.`],
      (t) => [`${ordinal(t.m)} place for ${t.a}, with no help from a chip.`, `The ${t.b} gave ${pts(t.n)} extra in FPL. We do not count those.`],
      (t) => [`We took off ${pts(t.n)}, and ${t.a} are still ${ordinal(t.m)}.`, `The extra points of the ${t.b} count in FPL, but not here.`],
    ],
  },
  {
    type: "bench-boost", theme: "chips", when: BOTH, everyone: true,
    find: (f) => findRemoved(f, "benchBoostPoints", 6),
    say: [
      (t) => [`${t.a} used the Bench Boost.`, `The bench gave ${t.m} points in FPL. We do not count those, so the score is ${t.n}.`],
      (t) => [`We took ${t.m} bench points off ${t.a}.`, `The Bench Boost counts in FPL, but not here. The score is ${t.n}.`],
      (t) => [`${own(t.a)} Bench Boost does not count here.`, `The ${t.m} bench points stay in FPL. Here the score is ${t.n}.`],
      (t) => [`${t.a} got ${t.m} points from the bench, but only in FPL.`, `We count the first eleven. Sorry, bench.`],
    ],
  },
  {
    type: "triple-captain", theme: "chips", when: BOTH, everyone: true,
    find: (f) => findRemoved(f, "tripleCaptainExtra", 6),
    say: [
      (t) => [`${t.a} used the Triple Captain.`, `We count a captain twice, not three times. So ${t.m} points came off, which leaves ${t.n}.`],
      (t) => [`We took ${t.m} Triple Captain points off ${t.a}.`, `Here a captain counts twice, never three times. The score is ${t.n}.`],
      (t) => [`${own(t.a)} Triple Captain gave ${t.m} extra points in FPL.`, `We do not count those. The score here is ${t.n}.`],
      (t) => [`${own(t.a)} captain counts twice here, not three times.`, `The Triple Captain added ${t.m} points in FPL only. FPL is generous, we are not.`],
    ],
  },
  {
    type: "wildcard", theme: "chips", when: BOTH,
    find: (f) => {
      const entry = f.people.slice(0, 3).find((item) => item.chipUsed === "wildcard" || item.chipUsed === "freehit");
      return f.week.hasEntries && entry
        ? { score: 49, stars: [entry.entryId], figure: ordinal(placeOf(f.people, entry)), unit: "place", a: f.name(entry.entryId), b: entry.chipUsed === "wildcard" ? "Wildcard" : "Free Hit", n: pointsOf(entry), m: placeOf(f.people, entry) }
        : null;
    },
    say: [
      (t) => [`${t.a} used the ${t.b} and are ${ordinal(t.m)}.`, `${t.n} points. Those all count here.`],
      (t) => [`The ${t.b} worked for ${t.a}.`, `${t.n} points and ${ordinal(t.m)} place.`],
      (t) => [`${t.a} are ${ordinal(t.m)} after using the ${t.b}.`, `${t.n} points. New team, no problem.`],
      (t) => [`A good ${t.b} for ${t.a}: ${t.n} points.`, `That is ${ordinal(t.m)} place.`],
    ],
  },
  {
    type: "transfer-cost-place", theme: "transfers", when: AFTER,
    find: (f) => {
      const best = f.people
        .map((entry) => {
          const cost = entry.transferCost ?? 0;
          const without = 1 + f.people.filter((other) => pointsOf(other) > pointsOf(entry) + cost).length;
          return { entry, cost, lost: placeOf(f.people, entry) - without, without };
        })
        .filter((item) => item.cost > 0 && item.lost > 0 && item.without <= 5)
        .sort((x, y) => x.without - y.without)[0];
      return f.week.hasEntries && best
        ? { score: best.without === 1 ? 76 : 47, stars: [best.entry.entryId], figure: `\u2212${best.cost}`, unit: "points for transfers", a: f.name(best.entry.entryId), n: best.cost, m: best.without, b: ordinal(placeOf(f.people, best.entry)) }
        : null;
    },
    say: [
      (t) => [`Extra transfers cost ${t.a} ${t.n} points.`, `Without them ${t.they} would be ${ordinal(t.m)}. With them: ${t.b}.`],
      (t) => [`${t.a} would be ${ordinal(t.m)} without extra transfers.`, `Those cost ${t.n} points. The real place is ${t.b}.`],
      (t) => [`${t.n} points for extra transfers moved ${t.a} down.`, `From ${ordinal(t.m)} place to ${t.b}.`],
      (t) => [`${t.a} lost places because of extra transfers.`, `They cost ${t.n} points: ${ordinal(t.m)} without them, ${t.b} with them. FPL gives no dash.`],
    ],
  },
  {
    type: "transfers-paid-off", theme: "transfers", when: AFTER,
    find: (f) => {
      const winner = oneWinner(f);
      return winner && (winner.transferCost ?? 0) > 0
        ? { score: 60, stars: [], figure: `\u2212${winner.transferCost}`, unit: "points for transfers", a: f.name(winner.entryId), n: winner.transferCost ?? 0, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} lost ${t.n} points on transfers and still won.`, `The final score was ${t.m}. The risk worked.`],
      (t) => [`${t.a} won, even after extra transfers.`, `They cost ${t.n} points, and ${t.m} was still the best score of the entries.`],
      (t) => [`Extra transfers cost ${t.a} ${t.n} points, but not the win.`, `${t.They} won gameweek ${t.gw} with ${t.m}.`],
      (t) => [`A win for ${t.a}, with ${t.n} points off for transfers.`, `${t.m} points in the end. The risk worked.`],
    ],
  },
  {
    type: "patience", theme: "transfers", when: AFTER,
    find: (f) => {
      const paid = f.people.filter((entry) => (entry.transferCost ?? 0) > 0).length;
      return f.week.hasEntries && f.people.length >= 8 && paid >= 3 && f.people.slice(0, 5).every((entry) => !entry.transferCost)
        ? { score: 46, stars: [], figure: "0", unit: "extra transfers in the top 5", a: "", n: paid, m: 5 }
        : null;
    },
    say: [
      (t) => [`Nobody in the top ${t.m} made extra transfers.`, `${t.n} other teams did, and lost points. Patience won this week.`],
      (t) => [`The top ${t.m} lost no points on transfers.`, `${t.n} teams below them did.`],
      (t) => [`No extra transfers for any of the top ${t.m}.`, `Sometimes the best transfer is no transfer.`],
      (t) => [`${t.n} teams made extra transfers. None of them are in the top ${t.m}.`, `Patience won this week.`],
    ],
  },
];

function findRemoved(f: Facts, part: "benchBoostPoints" | "tripleCaptainExtra", least: number): Found | null {
  const entry = [...field(f)].sort((x, y) => (y[part] ?? 0) - (x[part] ?? 0))[0];
  const removed = entry?.[part] ?? 0;
  // Points that do not count are never the biggest news, so 52 is the most.
  return entry && removed >= least
    ? { score: Math.min(52, 36 + removed), stars: [entry.entryId], figure: `\u2212${removed}`, unit: part === "benchBoostPoints" ? "bench points" : "captain points", a: f.name(entry.entryId), n: pointsOf(entry), m: removed }
    : null;
}

// ------------------------------------------------- The whole group together

const GROUP: Kind[] = [
  {
    // The highest score is not a win: without entries there is no winner.
    type: "top-score", theme: "scores", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.all;
      return !f.week.hasEntries && first && second && pointsOf(first) > pointsOf(second)
        ? { score: 50 + Math.min(20, pointsOf(first) - pointsOf(second)) + (pointsOf(first) >= 90 ? 15 : 0), stars: [first.entryId], figure: `${pointsOf(first)}`, unit: "points", a: f.name(first.entryId), b: f.name(second.entryId), n: pointsOf(first), m: pointsOf(second) }
        : null;
    },
    say: [
      (t) => [`${t.a} had the highest score of gameweek ${t.gw}.`, `${t.n} points. ${t.b} were next with ${t.m}.`],
      (t) => [`${t.a} scored ${t.n} points, the most of all of us.`, `${t.b} were next with ${t.m}.`],
      (t) => [`Nobody scored more than ${t.a} this week.`, `${t.n} points. ${t.b} came closest with ${t.m}.`],
      (t) => [`The best score this week: ${t.n} points by ${t.a}.`, `That is ${t.n - t.m} more than ${t.b}.`],
      (t) => [`${t.a} got the most points: ${t.n}.`, `${t.They} cooked this week. ${t.b} were next with ${t.m}.`],
    ],
  },
  {
    // The best score by anyone, in any gameweek so far. This is big news, also
    // when that person is not in.
    type: "season-high", theme: "scores", when: AFTER, everyone: true,
    find: (f) => {
      const high = findSeasonHigh(f);
      return high
        ? { score: 92, stars: [high.entry.entryId], figure: `${pointsOf(high.entry)}`, unit: "points", a: f.name(high.entry.entryId), n: pointsOf(high.entry), m: high.old }
        : null;
    },
    tellsMore: true,
    say: [
      (t) => [`${t.a} have the best score of the season: ${t.n} points.`, `The old best was ${t.m}.`],
      (t) => [`${t.n} points for ${t.a}, the most in one gameweek this season.`, `The best before was ${t.m}. Respect.`],
      (t) => [`Nobody has scored more in one gameweek than ${t.a}.`, `${t.n} points in gameweek ${t.gw}. The old best this season was ${t.m}.`],
      (t) => [`A new best score of the season: ${t.n} points.`, `${t.a} did it. The old best was ${t.m}.`],
    ],
  },
  {
    type: "tight-pack", theme: "scores", when: AFTER, everyone: true,
    find: (f) => {
      const spread = isBigGroup(f) && f.all.length >= 10 ? pointsOf(f.all[0]) - pointsOf(f.all[9]) : 99;
      return spread <= 12
        ? { score: 66 - spread, stars: [], figure: `${spread}`, unit: `${unitOf(spread)}, 1st to 10th`, a: "", n: spread }
        : null;
    },
    say: [
      (t) => [`Our ten best scores were only ${pts(t.n)} apart.`, `Packed like a trotro at rush hour.`],
      (t) => [`Only ${pts(t.n)} between the best score and the 10th best.`, `Every point counted this week.`],
      (t) => [`Ten teams finished within ${pts(t.n)} of each other.`, `Those are the ten best scores of gameweek ${t.gw}.`],
      (t) => [`A very close week: ten teams within ${pts(t.n)}.`, `One captain could change everything.`],
    ],
  },
  {
    type: "season-gap-growing", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const before = f.seasonBefore[0] && f.seasonBefore[1] ? f.seasonBefore[0].points - f.seasonBefore[1].points : 0;
      const now = first && second ? first.points - second.points : 0;
      return f.earlier.length >= 2 && first?.entryId === f.seasonBefore[0]?.entryId && now - before >= 10
        ? { score: rateGapChange(now - before), duel: seasonDuel(first, second), stars: [first.entryId], figure: `+${now}`, unit: `${unitOf(now)} ahead`, a: f.name(first.entryId), b: f.name(second.entryId), n: now, m: before }
        : null;
    },
    say: [
      (t) => [`${t.a} lead the season by ${pts(t.n)}.`, `Last week the lead was ${t.m}.`],
      (t) => [`${t.a} are now ${pts(t.n)} ahead in the season.`, `${t.b} are second. Last week the lead was ${t.m}.`],
      (t) => [`A bigger season lead for ${t.a}: ${pts(t.n)}.`, `Last week the lead was ${t.m}.`],
      (t) => [`${t.a} are moving further ahead of ${t.b} in the season.`, `The lead went from ${t.m} to ${pts(t.n)}.`],
    ],
  },
  {
    type: "chip-week", theme: "chips", when: BOTH, everyone: true,
    find: (f) => {
      const count = field(f).filter((entry) => entry.chipUsed && entry.chipUsed !== "manager").length;
      return count >= 5 ? { score: 44 + Math.min(20, count * 2), stars: [], figure: `${count}`, unit: "chips played", a: "", n: count } : null;
    },
    say: [
      (t) => [`${t.n} of us played a chip in gameweek ${t.gw}.`, `That is a lot for one week.`],
      (t) => [`${t.n} chips played in one week, all of us together.`, `Somebody must be selling plantain.`],
      (t) => [`Together we played ${t.n} chips this week.`, `Those are Wildcards, Free Hits, Bench Boosts and Triple Captains.`],
      (t) => [`A big week for FPL chips: ${t.n} of us used one.`, `Plantain chips not included.`],
    ],
  },
  {
    type: "transfer-total", theme: "transfers", when: AFTER, everyone: true,
    find: (f) => {
      const costs = field(f).map((entry) => entry.transferCost ?? 0).filter((cost) => cost > 0);
      const total = costs.reduce((sum, cost) => sum + cost, 0);
      // With one or two people it would point at them, so we leave it.
      return total >= 24 && costs.length >= 4
        ? { score: 30 + Math.min(30, total / 4), stars: [], figure: `\u2212${total}`, unit: "points, all of us", a: "", n: total, m: costs.length }
        : null;
    },
    say: [
      (t) => [`Together we lost ${t.n} points on extra transfers.`, `That is ${t.m} teams added up.`],
      (t) => [`Extra transfers cost us ${t.n} points together.`, `${t.m} of us made them.`],
      (t) => [`${t.m} of us made extra transfers this week.`, `Together that cost ${t.n} points. FPL gives no dash.`],
      (t) => [`We gave up ${t.n} points for extra transfers, all of us together.`, `${t.m} teams did it. FPL says thank you.`],
    ],
  },
];

// ------------------------------------------------- Entries and rivalries

const PEOPLE: Kind[] = [
  {
    type: "best-outside", theme: "entries", when: BOTH,
    find: (f) => {
      const best = f.all[0];
      return f.week.hasEntries && best && !best.isIn && f.winners[0] && pointsOf(best) > pointsOf(f.winners[0])
        ? { score: 54, stars: [best.entryId], figure: `${pointsOf(best)}`, unit: "points", a: f.name(best.entryId), n: pointsOf(best), m: pointsOf(best) - pointsOf(f.winners[0]) }
        : null;
    },
    say: [
      (t) => [`${t.a} have the most points, but are not in this week's entries.`, `${t.n} points, more than anyone who is in.`],
      (t) => [`The highest score is not in this week's entries.`, `${t.a} have ${t.n} points, ${t.m} more than first place.`],
      (t) => [`${t.a} have ${t.n} points, but no entry this week.`, `That is more than anyone who is in.`],
      (t) => [`${t.a} would be first, but have no entry this week.`, `${t.n} points, ${t.m} more than first place. Next time, chale.`],
    ],
  },
  {
    type: "first-time-in", theme: "entries", when: BOTH,
    find: (f) => {
      if (f.books.length < 3) return null;
      const known = f.earlier.filter((week) => week.hasEntries);
      const fresh = f.people.filter((entry) => !known.some((week) => week.entries.some((old) => old.entryId === entry.entryId && old.isIn)));
      return fresh.length > 0 && fresh.length <= 3
        ? { score: 46, stars: fresh.map((entry) => entry.entryId), figure: `${fresh.length}`, unit: fresh.length > 1 ? "new teams" : "new team", a: listTeams(fresh.map((entry) => f.name(entry.entryId))), n: fresh.length }
        : null;
    },
    say: [
      (t) => [`A first entry for ${t.a}.`, `Akwaaba! No earlier entry on record.`],
      (t) => [`New in the entries: ${t.a}.`, `In for the first time on record. Good to have you.`],
      (t) => [`First time in: ${t.a}.`, `Akwaaba! That is a first entry on record.`],
      (t) => [`${t.a} joined the entries for the first time.`, `The first time on record. Pull up a chair.`],
    ],
  },
  {
    type: "everyone-in", theme: "entries", when: BOTH,
    // A note means: not a member yet in that week.
    find: (f) =>
      f.week.hasEntries && f.people.length >= 10 && f.week.entries.every((entry) => entry.isIn || entry.hasLeft || entry.note !== null)
        ? { score: 75, stars: [], figure: `${f.people.length}`, unit: "teams in", a: "", n: f.people.length }
        : null,
    say: [
      (t) => [`All ${t.n} of us are in this week.`, `Full house. Nobody stayed home.`],
      (t) => [`Everyone is in for gameweek ${t.gw}.`, `That is all ${t.n} teams.`],
      (t) => [`${t.n} teams, and all ${t.n} are in.`, `The trotro is full.`],
      (t) => [`The whole group is in this week.`, `That is ${t.n} teams.`],
    ],
  },
  {
    type: "most-in", theme: "entries", when: BOTH,
    find: (f) =>
      f.week.hasEntries && enoughBooks(f) && f.books.every((week) => week.size < f.people.length)
        ? { score: 55, stars: [], figure: `${f.people.length}`, unit: "teams in", a: "", n: f.people.length, m: Math.max(...f.books.map((week) => week.size)) }
        : null,
    say: [
      (t) => [`${t.n} teams are in, the most on record.`, `The old record was ${t.m}. We need more chairs.`],
      (t) => [`Our biggest week so far: ${t.n} teams in.`, `The most before was ${t.m}.`],
      (t) => [`More teams are in than ever before: ${t.n}.`, `The old record was ${t.m}.`],
      (t) => [`A record number of entries: ${t.n}.`, `No week on record had more than ${t.m} before.`],
    ],
  },
  {
    type: "close-rivals", theme: "rivals", when: AFTER,
    find: (f) => {
      const recent = [f.week, ...f.earlier.slice(-3)];
      if (!f.week.hasEntries || recent.length < 4) return null;
      const near = (x: number, y: number) =>
        recent.filter((week) => {
          const a = findEntry(week, x);
          const b = findEntry(week, y);
          return a && b && Math.abs(pointsOf(a) - pointsOf(b)) <= 3;
        }).length;
      const top = f.people.slice(0, 12);
      for (const one of top) {
        for (const two of top) {
          if (one.entryId < two.entryId && Math.abs(pointsOf(one) - pointsOf(two)) <= 3 && near(one.entryId, two.entryId) === 4) {
            return { score: 57, duel: weekDuel(one, two), stars: [one.entryId, two.entryId], figure: `${Math.abs(pointsOf(one) - pointsOf(two))}`, unit: `${unitOf(Math.abs(pointsOf(one) - pointsOf(two)))} apart`, a: f.name(one.entryId), b: f.name(two.entryId), n: near(one.entryId, two.entryId), m: Math.abs(pointsOf(one) - pointsOf(two)) };
          }
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.a} and ${t.b} finished ${t.m === 0 ? "level" : `only ${pts(t.m)} apart`}.`, `Never more than 3 points apart, ${t.n} weeks in a row.`],
      (t) => [`${t.a} and ${t.b} are always close.`, `Never more than 3 points apart in the last ${t.n} gameweeks.`],
      (t) => [`Close again: ${t.a} and ${t.b}.`, `${t.m === 0 ? "The same score" : `${pts(t.m)} apart`} this week, and close ${t.n} weeks in a row. Somebody book one taxi for two.`],
      (t) => [`${t.n} close weeks in a row for ${t.a} and ${t.b}.`, `This week: ${t.m === 0 ? "the same score" : `${pts(t.m)} apart`}.`],
    ],
  },
  {
    type: "beat-rival", theme: "rivals", when: AFTER,
    find: (f) => {
      if (!f.week.hasEntries || f.earlier.length < 4) return null;
      const recent = f.earlier.slice(-4);
      for (let i = 1; i < f.seasonBefore.length; i++) {
        const above = f.people.find((entry) => entry.entryId === f.seasonBefore[i - 1].entryId);
        const below = f.people.find((entry) => entry.entryId === f.seasonBefore[i].entryId);
        if (!above || !below || pointsOf(below) <= pointsOf(above)) continue;
        const lostAll = recent.every((week) => {
          const a = findEntry(week, above.entryId);
          const b = findEntry(week, below.entryId);
          return a && b && pointsOf(a) > pointsOf(b);
        });
        if (lostAll) {
          return { score: 56, duel: weekDuel(below, above), stars: [below.entryId, above.entryId], figure: `+${pointsOf(below) - pointsOf(above)}`, unit: `${unitOf(pointsOf(below) - pointsOf(above))} more`, a: f.name(below.entryId), b: f.name(above.entryId), n: 4, m: pointsOf(below) - pointsOf(above) };
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.a} finally beat ${t.b}.`, `Before this, it went the other way ${t.n} weeks in a row. This time the gap was ${pts(t.m)}.`],
      (t) => [`${t.a} beat ${t.b} by ${pts(t.m)}.`, `Before this, it went the other way ${t.n} weeks in a row.`],
      (t) => [`This time ${t.a} scored more than ${t.b}.`, `${pts(t.m)} more, after ${t.n} weeks behind.`],
      (t) => [`${t.a} scored ${pts(t.m)} more than ${t.b}.`, `Before this, ${t.they} were behind for ${t.n} weeks in a row. Sweet.`],
    ],
  },
];

// ------------------------------------------- Milestones and special weeks

const CALENDAR: Kind[] = [
  {
    type: "milestone", theme: "milestone", when: AFTER, everyone: true,
    find: (f) => {
      for (const mark of [2000, 1500, 1000, 500]) {
        const crossed = f.seasonNow.filter((row) => row.points >= mark && (f.seasonBefore.find((old) => old.entryId === row.entryId)?.points ?? mark) < mark);
        const someoneBefore = f.seasonBefore.some((row) => row.points >= mark);
        if (crossed.length > 0 && !someoneBefore) {
          const top = crossed.slice(0, 2);
          return { score: mark === 1000 || mark === 2000 ? 77 : 60, stars: [top[0].entryId], figure: `${mark}`, unit: "season points", a: crossed.length > 2 ? `${f.name(top[0].entryId)} and ${crossed.length - 1} other teams` : listTeams(top.map((row) => f.name(row.entryId))), n: mark };
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.a} reached ${t.n} points for the season.`, `Nobody got there sooner.`],
      (t) => [`First to ${t.n} points this season: ${t.a}.`, `Nobody had that many before this week.`],
      (t) => [`${t.n} season points for ${t.a}.`, `First to get there. Somebody ring the bell.`],
      (t) => [`${t.a} got to ${t.n} season points first.`, `Nobody had that many before gameweek ${t.gw}.`],
    ],
  },
  {
    type: "high-week", theme: "scores", when: AFTER, everyone: true,
    find: (f) => findAverage(f, 1),
    say: [
      (t) => [`Our best week so far: ${t.n} points on average.`, `The old high was ${t.m}. Everybody ate.`],
      (t) => [`We scored ${t.n} points each on average, a season high.`, `The best before was ${t.m}.`],
      (t) => [`Our average was ${t.n} points, the highest this season.`, `Everybody ate this week.`],
      (t) => [`A high-scoring week for all of us.`, `${t.n} points on average. The old high was ${t.m}.`],
    ],
  },
  {
    type: "low-week", theme: "scores", when: AFTER, everyone: true,
    find: (f) => findAverage(f, -1),
    say: [
      (t) => [`Our lowest week so far: ${t.n} points on average.`, `The old low was ${t.m}. Harmattan came for the points.`],
      (t) => [`We scored only ${t.n} points each on average.`, `That is a season low. We move.`],
      (t) => [`Our average was ${t.n} points, the lowest this season.`, `FPL did not share this week.`],
      (t) => [`A hard week for all of us.`, `${t.n} points on average. The old low was ${t.m}. Next week, please.`],
    ],
  },
  {
    type: "halfway", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => f.week.gameweek === 19 ? { score: 64, stars: [], figure: "19", unit: "of 38 gameweeks", a: "", n: 19 } : null,
    say: [
      () => [`We are halfway through the season.`, `This is gameweek 19 of 38.`],
      () => [`Gameweek 19 of 38: the middle of the season.`, `Drink water. There is a second half.`],
      () => [`Half of the season is gone after this week.`, `This is gameweek 19 of 38.`],
      () => [`19 gameweeks with this one, 19 to go.`, `There is plenty of time to move up.`],
    ],
  },
  {
    type: "final-day", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => f.week.gameweek === 38 ? { score: 90, stars: [], figure: "38", unit: "of 38 gameweeks", a: "", n: 38 } : null,
    say: [
      () => [`This is the last gameweek of the season.`, `Gameweek 38 of 38.`],
      () => [`Gameweek 38 is the last one.`, `After this, we get our weekends back.`],
      () => [`The season ends with gameweek 38.`, `There is no next week after this one.`],
      () => [`The last gameweek: number 38 of 38.`, `One last time, all of us together.`],
    ],
  },
  {
    type: "boxing-day", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => {
      const first = findKickOff(f, "-12-26");
      // 1 when nobody has points yet, so the match is still to come.
      const isAhead = Number(!f.week.entries.some((entry) => pointsOf(entry) > 0));
      return first
        ? { score: 53, stars: [], figure: writeDay(first, "short"), unit: "Boxing Day", a: "", b: writeTime(first), n: isAhead }
        : null;
    },
    say: [
      (t) => [`Gameweek ${t.gw} has Boxing Day matches.`, t.n ? `The first one starts at ${t.b}. Eat early.` : `First kick-off that day: ${t.b}.`],
      (t) => [`Matches on Boxing Day.`, t.n ? `Save some jollof for the ${t.b} kick-off.` : `First kick-off that day: ${t.b}. Football first, then jollof.`],
      (t) => [`Football on 26 December, Boxing Day.`, `First kick-off: ${t.b}. ${t.n ? "Keep a plate for half-time." : "Jollof and football on one table."}`],
      (t) => [`Boxing Day football in gameweek ${t.gw}.`, `First kick-off: ${t.b}. Jollof in one hand, phone in the other.`],
    ],
  },
  {
    type: "new-year", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => {
      const first = findKickOff(f, "-12-31", "-01-01", "-01-02");
      return first
        ? { score: 53, stars: [], figure: writeDay(first, "short"), unit: "New Year", a: "", b: writeDay(first, "long") }
        : null;
    },
    say: [
      (t) => [`Football on ${t.b}.`, `Gameweek ${t.gw} is our New Year gameweek. Afehyia pa!`],
      (t) => [`Gameweek ${t.gw} has New Year matches.`, `There is football on ${t.b}. Happy New Year to all of us.`],
      (t) => [`New Year football on ${t.b}.`, `New year, same league.`],
      (t) => [`New Year matches in gameweek ${t.gw}.`, `There is football on ${t.b}. Afehyia pa to all of us!`],
    ],
  },
];

function findAverage(f: Facts, direction: 1 | -1): Found | null {
  if (f.earlier.length < 5) return null;
  const average = (entries: Facts["all"]) => {
    const scores = entries.filter(played).map(pointsOf);
    return Math.round(scores.reduce((sum, score) => sum + score, 0) / Math.max(1, scores.length));
  };
  const now = average(f.week.entries);
  const others = f.earlier.map((week) => average(week.entries));
  const mark = direction === 1 ? Math.max(...others) : Math.min(...others);
  return (now - mark) * direction > 0
    ? { score: 59, stars: [], figure: `${now}`, unit: "points on average", a: "", n: now, m: mark }
    : null;
}

export const KINDS: Kind[] = [
  ...WINS, ALONE, ...LIVE, ...BEFORE, ...RACE, ...MOVEMENT, ...CHIPS, ...GROUP, ...PEOPLE, ...CALENDAR,
];
