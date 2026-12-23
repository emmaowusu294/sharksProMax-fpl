import {
  bestFirst,
  findEntry,
  listNames,
  ordinal,
  placeOf,
  played,
  pts,
  seasonPoints,
  type Facts,
  type Moment,
} from "./week";
import { isMe } from "./you";

// How the main story is laid out.
export type Mood = "runaway" | "close" | "shared" | "shock" | "low" | "steady";

export interface Found {
  // How unusual this is, from 0 to 100.
  score: number;
  // The people the story is about.
  stars: number[];
  // A short number to show beside the story.
  figure?: string;
  // The words and numbers for the sentences.
  a: string;
  b?: string;
  n?: number;
  m?: number;
}

type Told = Required<Pick<Found, "a" | "b" | "n" | "m">>;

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
  // What the winner reads about it, under the big sentence at the top.
  mine?: (told: Told) => string;
  find: (facts: Facts) => Found | null;
  // At least 4 ways to say it: a headline, then the detail.
  say: ((told: Told) => [string, string])[];
}

// Small numbers read better as words in a headline.
const word = (count: number) => ["zero", "one", "two", "three", "four", "five"][count] ?? `${count}`;

const pointsOf = (entry: { sharksPoints: number | null }) => entry.sharksPoints ?? 0;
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

// Everyone who took part, or only the people who are in once that is known.
const field = (facts: Facts) => (facts.week.hasEntries ? facts.people : facts.all);

const hasDay = (facts: Facts, ...endings: string[]) =>
  facts.week.matchDays.some((day) => endings.some((end) => day.endsWith(end)));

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
    ? { score: Math.min(62, 44 + best.run * 3), stars: [best.id], figure: `${best.run}\u00d7`, a: facts.name(best.id), n: best.run }
    : null;
}

// ---------------------------------------------------------------- The win

const WINS: Kind[] = [
  {
    type: "runaway", theme: "win", when: AFTER, mood: "runaway",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && f.gap >= 15
        ? { score: 70 + Math.min(25, f.gap), stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} wins it by ${t.n}.`, `${t.m} points, and nobody close. ${t.b} was second.`],
      (t) => [`Nobody near ${t.a}.`, `${t.m} points, which is ${t.n} more than ${t.b} in second.`],
      (t) => [`${t.a} took the express.`, `The rest of us were waiting for the trotro. ${t.m} points, ${t.n} clear of ${t.b}.`],
      (t) => [`${t.a}, by a distance.`, `${t.a} finished on ${t.m}. ${t.b} was second, ${pts(t.n)} behind.`],
      (t) => [`${t.n} points clear. Well played${isMe(t.a) ? "" : `, ${t.a}`}.`, `${isMe(t.a) ? `${t.a} won it. ` : ""}${t.m} was too many for the rest of us. ${t.b} came closest.`],
    ],
  },
  {
    type: "one-point", theme: "race", when: AFTER, mood: "close",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && f.gap === 1
        ? { score: 91, stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: pointsOf(winner), m: pointsOf(f.second) }
        : null;
    },
    say: [
      (t) => [`${t.a} wins it by one.`, `${t.n} to ${t.m}. One more point and ${t.b} would have shared it.`],
      (t) => [`One point. That was all.`, `${t.a} finished on ${t.n} and ${t.b} on ${t.m}. No room for even a trotro ticket in between.`],
      (t) => [`${t.a}, by the smallest margin.`, `${t.b} was a single point away: ${t.n} to ${t.m}.`],
      (t) => [`${t.n} beats ${t.m}. Just.`, `${t.a} takes the week, one point ahead of ${t.b}.`],
    ],
  },
  {
    type: "narrow", theme: "race", when: AFTER, mood: "close",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second && (f.gap === 2 || f.gap === 3)
        ? { score: 62, stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} stays ahead of ${t.b}.`, `Only ${pts(t.n)} in it. ${t.a} finished on ${t.m}.`],
      (t) => [`A tight one goes to ${t.a}.`, `${t.m} points, with ${t.b} just ${t.n} behind.`],
      (t) => [`${t.a} gets there first.`, `${t.b} was only ${pts(t.n)} away after a whole gameweek.`],
      (t) => [`${t.a} wins, with ${t.b} close by.`, `${t.m} to ${t.m - t.n} in the end.`],
    ],
  },
  {
    type: "shared-win", theme: "race", when: AFTER, mood: "shared",
    find: (f) =>
      f.week.hasEntries && f.winners.length > 1
        ? { score: 93, stars: f.winners.map((w) => w.entryId), a: listNames(f.winners.map((w) => f.name(w.entryId))), n: pointsOf(f.winners[0]), m: f.winners.length }
        : null,
    say: [
      (t) => [`${t.a} share it.`, `${t.n} points each, so the win is shared.`],
      (t) => [`One gameweek, ${word(t.m)} winners.`, `${t.a} each finished on ${t.n}.`],
      (t) => [`Level at the top.`, `${t.a} finished on ${t.n}. Same bowl, ${word(t.m)} spoons.`],
      (t) => [`Level on ${t.n}.`, `${t.a} finish side by side in first place.`],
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
    mine: (t) => `You were ${ordinal(t.m)} in the season before this week.`,
    say: [
      (t) => [`Who saw ${t.a} coming?`, `${t.a} was ${ordinal(t.m)} in the season, then won the week with ${t.n} points.`],
      (t) => [`From the lower half to first.`, `${t.a} was ${ordinal(t.m)} in the season, then won the week with ${t.n}.`],
      (t) => [`From ${ordinal(t.m)} in the season to first this week.`, `${t.a} won it with ${t.n} points.`],
      (t) => [`${t.a} wins from the lower half.`, `${ordinal(t.m)} in the season before this week, and now first for the week with ${t.n} points.`],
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
    mine: (t) => `That is ${t.n} wins in a row.`,
    say: [
      (t) => [`${t.a} does it again.`, `${t.n} wins in a row, this time with ${t.m} points.`],
      (t) => [`That is ${t.n} in a row for ${t.a}.`, `${t.m} points keeps the run going.`],
      (t) => [`${t.a} is not giving it back.`, `First last week, and first again. ${t.m} points makes it ${t.n} in a row.`],
      (t) => [`New week. Same winner.`, `${t.a} scored ${t.m} and now has ${t.n} wins in a row.`],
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
    mine: () => "Your first win on record.",
    say: [
      (t) => [`${t.a} is on the list.`, `A first win on record, with ${t.n} points.`],
      (t) => [`A new name on the list: ${t.a}.`, `${t.n} points for a first win on record.`],
      (t) => [`${t.a} has a win.`, `It is the first on record, with ${t.n} points.`],
      (t) => [`A first win for ${t.a}.`, `${t.n} points, and a place in our list of winners.`],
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
    mine: (t) => `Your first win since gameweek ${t.b}.`,
    say: [
      (t) => [`${t.a} is back on top.`, `The last win was in gameweek ${t.b}. ${t.n} gameweeks later, ${t.m} points did it.`],
      (t) => [`The wait is over for ${t.a}.`, `${t.n} gameweeks between wins, and ${t.m} points to end it.`],
      (t) => [`${t.a} returns to first place.`, `${t.m} points, for a first win since gameweek ${t.b}.`],
      (t) => [`Gameweek ${t.b}, and now gameweek ${Number(t.b) + t.n}.`, `${t.a} won both, this time with ${t.m} points.`],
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
    mine: () => "That is the best score by anyone this season.",
    say: [
      (t) => [`${t.n}! ${t.a} wins with a season high.`, `Nobody has scored more in one gameweek. The old best was ${t.m}.`],
      (t) => [`${t.a} wins, and nobody has scored more this season.`, `${t.n} points. The best before was ${t.m}.`],
      (t) => [`First place and a season high for ${t.a}.`, `${t.n} points, past the old best of ${t.m}.`],
      (t) => [`${t.a} takes the week with the best score of the season.`, `${t.n} is the number to beat now. It used to be ${t.m}.`],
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
    mine: () => "That is our biggest winning gap on record.",
    say: [
      (t) => [`The biggest gap yet: ${t.a} by ${t.n}.`, `No winner on record has finished so far ahead. ${t.m} points did it.`],
      (t) => [`${t.a} by ${t.n}. That is a record.`, `Our widest winning gap so far, from a score of ${t.m}.`],
      (t) => [`${t.a} set a new mark.`, `${pts(t.n)} clear, the most on record.`],
      (t) => [`${t.n} clear. Nobody has done that before.`, `${t.a} scored ${t.m} for the biggest winning gap on record.`],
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
    mine: () => "That is our highest winning score on record.",
    say: [
      (t) => [`${t.n}! ${t.a} raises the bar.`, `The highest winning score on record. The old mark was ${t.m}.`],
      (t) => [`Our highest winning score: ${t.a}.`, `${t.n} points. The best before was ${t.m}.`],
      (t) => [`A record win for ${t.a}.`, `No winner on record had more than ${t.m}. Now it is ${t.n}.`],
      (t) => [`${t.n} is the number to beat now.`, `${t.a} set it this week. It used to be ${t.m}.`],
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
    mine: () => "The lowest winning score on record. A win is a win.",
    say: [
      (t) => [`${t.n} was enough.`, `The lowest winning score on record, and ${t.a} is not giving it back.`],
      (t) => [`Points were scarce. ${t.a} found ${t.n}.`, `No winner on record has needed fewer.`],
      (t) => [`A dry week, and ${t.a} had the water.`, `${t.n} points won it, our lowest winning score so far.`],
      (t) => [`${t.a} wins the low-scoring one.`, `${t.n} points. A win is a win.`],
    ],
  },
  {
    type: "win", theme: "win", when: AFTER, mood: "steady",
    find: (f) => {
      const winner = oneWinner(f);
      return winner && f.second
        ? { score: 40, stars: [winner.entryId], a: f.name(winner.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`${t.a} wins the week.`, `${t.m} points, ${t.n} ahead of ${t.b}.`],
      (t) => [`This one belongs to ${t.a}.`, `${t.m} points. ${t.b} was second, ${pts(t.n)} behind.`],
      (t) => [`${t.a} takes it with ${t.m}.`, `${t.b} finished ${pts(t.n)} behind.`],
      (t) => [`First place: ${t.a}.`, `${t.m} points, ${t.n} more than ${t.b}.`],
    ],
  },
];

// Only one person is in, so there is nobody to compare with.
const ALONE: Kind = {
  type: "alone", theme: "win", when: BOTH, mood: "steady",
  find: (f) => {
    const only = f.people[0];
    return f.week.hasEntries && f.people.length === 1
      ? { score: 40, stars: [only.entryId], a: f.name(only.entryId), n: pointsOf(only) }
      : null;
  },
  say: [
    (t) => [`Just ${t.a} this week.`, `One entry, and ${pts(t.n)}.`],
    (t) => [`${t.a} has the week alone.`, `The only entry, with ${pts(t.n)}.`],
    (t) => [`One chair, and ${t.a} has it.`, `The only entry has ${pts(t.n)}.`],
    (t) => [`A quiet table for ${t.a}.`, `Nobody else is in this week. The score is ${t.n}.`],
  ],
};

// ------------------------------------------------- While matches are on

const LIVE: Kind[] = [
  {
    type: "live-runaway", theme: "win", when: DURING, mood: "runaway",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second && f.gap >= 15
        ? { score: 85, stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(leader) }
        : null;
    },
    say: [
      (t) => [`${t.a} is ${t.n} clear.`, `${t.m} so far, with ${t.b} next. It is not final yet.`],
      (t) => [`${t.a} is the one to catch.`, `${pts(t.n)} ahead for now. Scores can still change.`],
      (t) => [`${t.a} is out in front.`, `${t.n} ahead of ${t.b} at the moment. Nothing is final.`],
      (t) => [`A big lead for ${t.a}, so far.`, `${t.m} points, ${t.n} more than ${t.b}. Scores can still change.`],
    ],
  },
  {
    type: "live-close", theme: "race", when: DURING, mood: "close",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second && f.gap <= 3
        ? { score: 82, stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(leader) }
        : null;
    },
    say: [
      (t) => [`${t.a} leads by ${t.n}. For now.`, `${t.b} is right there, and it is not final yet.`],
      (t) => [`Just ${pts(t.n)} in it.`, `${t.a} is ahead of ${t.b}, and scores can still change.`],
      (t) => [`Do not put the phone down yet.`, `${t.a} leads ${t.b} by ${t.n}. Nothing is final.`],
      (t) => [`${t.a} and ${t.b}, neck and neck.`, `${pts(t.n)} in it so far, with ${t.a} ahead.`],
    ],
  },
  {
    type: "live-shared", theme: "race", when: DURING, mood: "shared",
    find: (f) =>
      f.week.hasEntries && f.winners.length > 1
        ? { score: 84, stars: f.winners.map((w) => w.entryId), a: listNames(f.winners.map((w) => f.name(w.entryId))), n: pointsOf(f.winners[0]), m: f.winners.length }
        : null,
    say: [
      (t) => [`${t.a} are level.`, `${t.n} each so far. It is not final yet.`],
      (t) => [`${word(t.m)} names at the top.`.replace(/^./, (letter) => letter.toUpperCase()), `${t.a} share the lead on ${t.n}, for now.`],
      (t) => [`All square in front.`, `${t.a} have ${t.n} points each. Scores can still change.`],
      (t) => [`The lead is shared.`, `${t.a} on ${t.n}, with the week still open.`],
    ],
  },
  {
    type: "live-lead", theme: "win", when: DURING, mood: "steady",
    find: (f) => {
      const leader = oneWinner(f);
      return leader && f.second
        ? { score: 40, stars: [leader.entryId], a: f.name(leader.entryId), b: f.name(f.second.entryId), n: f.gap, m: pointsOf(f.second) }
        : null;
    },
    say: [
      (t) => [`${t.a} leads by ${t.n}.`, `${t.b} is next on ${t.m}. Scores can still change.`],
      (t) => [`${t.a} is in front by ${t.n}.`, `${t.b} is closest with ${t.m}. Scores can still change, so nobody has won yet.`],
      (t) => [`${t.a} has the lead.`, `${t.n} ahead of ${t.b} for now. It is not final yet.`],
      (t) => [`Top for now: ${t.a}.`, `${pts(t.n)} more than ${t.b}, and the week is still open.`],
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
      (t) => [`Can ${t.a} do it again?`, `Last week's winner had ${t.m} points. Gameweek ${t.n} is a new start.`],
      (t) => [`${t.a} won the last one.`, `${t.m} points was the answer then. Gameweek ${t.n} asks again.`],
      (t) => [`Everyone is chasing ${t.a}.`, `Last week's winner, with ${t.m}. The next chance is gameweek ${t.n}.`],
      (t) => [`Another one for ${t.a}?`, `${t.m} won it last week. Gameweek ${t.n} is next.`],
    ],
  },
  {
    type: "top-within-reach", theme: "table", when: AHEAD, mood: "close", everyone: true,
    find: (f) => {
      const [first, second] = f.seasonBefore;
      const gap = first && second ? first.points - second.points : 99;
      return gap > 0 && gap <= 20
        ? { score: 74 - gap, stars: [second.entryId, first.entryId], figure: `${gap}`, a: f.name(first.entryId), b: f.name(second.entryId), n: gap, m: first.points }
        : null;
    },
    say: [
      (t) => [`${t.b} can take the lead.`, `Only ${pts(t.n)} behind ${t.a} in the season.`],
      (t) => [`The top spot is in reach.`, `${t.a} has ${t.m} points. ${t.b} needs ${t.n + 1} more than ${t.a} this week to pass.`],
      (t) => [`${t.a} leads. ${t.b} is close.`, `The gap at the top of the season table is ${pts(t.n)}.`],
      (t) => [`One good week could change the top.`, `${t.b} is ${pts(t.n)} behind ${t.a}.`],
    ],
  },
  {
    type: "on-a-run", theme: "movement", when: AHEAD, everyone: true,
    find: (f) => findBestRun(f, false),
    say: [
      (t) => [`${t.a} is on a run.`, `${t.n} gameweeks in a row in our top 10.`],
      (t) => [isMe(t.a) ? "Look at you go." : `Keep an eye on ${t.a}.`, `In our top 10 for ${t.n} gameweeks running.`],
      (t) => [`${t.a} keeps turning up.`, `That is ${t.n} straight weeks in the top 10.`],
      (t) => [`Who can stop ${t.a}?`, `In our top 10 for each of the last ${t.n} gameweeks.`],
    ],
  },
  {
    type: "month-race", theme: "month", when: AHEAD, everyone: true,
    find: (f) => {
      const [first, second] = addMonth(f, false);
      const gap = first && second ? first.points - second.points : 0;
      return gap > 0 && gap <= 25
        ? { score: 50, stars: [first.entryId], figure: `+${gap}`, a: f.name(first.entryId), b: f.name(second.entryId), n: gap, m: 0 }
        : null;
    },
    say: [
      (t) => [`${t.a} leads the month.`, `${t.b} is ${pts(t.n)} behind.`],
      (t) => [`The month is still open.`, `${t.a} is ahead of ${t.b} by ${t.n}.`],
      (t) => [`${pts(t.n)} at the top of the month.`, `${t.a} first, ${t.b} second.`],
      (t) => [`${t.b} is after ${t.a}.`, `The gap is ${pts(t.n)} this month.`],
    ],
  },
  {
    type: "fresh-start", theme: "win", when: AHEAD, mood: "steady", everyone: true,
    find: (f) => ({ score: 30, stars: [], a: "", n: f.week.gameweek }),
    say: [
      (t) => [`Gameweek ${t.n} is coming.`, `No match has kicked off yet.`],
      (t) => [`A clean page for gameweek ${t.n}.`, `Nobody has scored yet.`],
      (t) => [`Next up: gameweek ${t.n}.`, `No matches played, and no leader yet.`],
      (t) => [`Gameweek ${t.n} is wide open.`, `It all starts with the first match.`],
    ],
  },
];

function addMonth(f: Facts, withThisWeek: boolean) {
  const totals = new Map<number, number>();
  const weeks = [...f.earlier, ...(withThisWeek ? [f.week] : [])];

  for (const week of weeks.filter((item) => item.month === f.week.month)) {
    for (const entry of week.entries.filter((item) => !item.hasLeft)) {
      totals.set(entry.entryId, (totals.get(entry.entryId) ?? 0) + seasonPoints(week, entry));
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
        ? { score: 64 - spread, stars: [top[2].entryId, top[1].entryId], figure: `${spread}`, a: f.name(top[1].entryId), b: f.name(top[2].entryId), n: spread }
        : null;
    },
    say: [
      (t) => [`Three people, ${pts(t.n)}.`, `${t.a} and ${t.b} were right behind the winner.`],
      (t) => [`A crowded top three.`, `Only ${pts(t.n)} from first to third, with ${t.a} and ${t.b} chasing.`],
      (t) => [`${t.a} and ${t.b} were close.`, `Only ${pts(t.n)} between first and third.`],
      (t) => [`Third was only ${pts(t.n)} behind first.`, `${t.a} and ${t.b} made a race of it.`],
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
        ? { score: 48, stars: group.map((entry) => entry.entryId), figure: `${pointsOf(first)}`, a: f.name(group[0].entryId), b: f.name(group[1].entryId), n: pointsOf(first), m: placeOf(list, first) }
        : null;
    },
    say: [
      (t) => [`Nothing between ${t.a} and ${t.b}.`, `${t.n} each, so ${ordinal(t.m)} place is shared.`],
      (t) => [`${t.a} and ${t.b} on the same step.`, `Both have ${t.n}, joint ${ordinal(t.m)}.`],
      (t) => [`Same score for ${t.a} and ${t.b}.`, `Two teams, both on ${t.n}.`],
      (t) => [`${t.a} and ${t.b} are side by side.`, `Joint ${ordinal(t.m)}, on ${t.n} each.`],
    ],
  },
  {
    type: "new-season-leader", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const old = f.seasonBefore[0];
      return first && old && f.earlier.length >= 2 && first.entryId !== old.entryId &&
        first.points > (second?.points ?? 0) && f.seasonBefore[1]?.points !== old.points
        ? { score: 80, stars: [first.entryId], figure: "1st", a: f.name(first.entryId), b: f.name(old.entryId), n: first.points, m: first.points - second.points }
        : null;
    },
    say: [
      (t) => [`A new leader in the season.`, `${t.a} passes ${t.b} with ${t.n} points.`],
      (t) => [`${t.a} takes over the season table.`, `${t.b} was there last week. The lead is ${pts(t.m)}.`],
      (t) => [`${t.a} moves into first.`, `${t.n} points for the season, ahead of ${t.b}.`],
      (t) => [`Change at the top.`, `${t.a} leads the season now. ${t.b} was first before.`],
    ],
  },
  {
    type: "new-month-leader", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const now = addMonth(f, true);
      const before = addMonth(f, false);
      return before.length > 1 && now[0].entryId !== before[0].entryId &&
        now[0].points > now[1].points && before[0].points > before[1].points
        ? { score: 50, stars: [now[0].entryId], figure: `${now[0].points}`, a: f.name(now[0].entryId), b: f.week.month, n: now[0].points, m: now[0].points - now[1].points }
        : null;
    },
    say: [
      (t) => [`${t.a} leads ${t.b}.`, `${t.n} points this month, ${t.m} ahead.`],
      (t) => [`${t.b} has a new leader.`, `${t.a} moves up with ${t.n} points this month.`],
      (t) => [`${t.a} is top for ${t.b}.`, `That is ${t.n} points so far this month.`],
      (t) => [`Look who leads ${t.b} now.`, `${t.a}, with ${t.n} points.`],
    ],
  },
  {
    type: "season-gap-closing", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const before = f.seasonBefore[0] && f.seasonBefore[1] ? f.seasonBefore[0].points - f.seasonBefore[1].points : 0;
      const now = first && second ? first.points - second.points : 0;
      return first?.entryId === f.seasonBefore[0]?.entryId && before - now >= 10 && now > 0
        ? { score: rateGapChange(before - now) + (before - now < 30 ? 3 : 0), stars: [second.entryId], figure: `${now}`, a: f.name(second.entryId), b: f.name(first.entryId), n: now, m: before }
        : null;
    },
    say: [
      (t) => [`The gap at the top is shrinking.`, `It was ${t.m}. Now ${t.a} is ${pts(t.n)} behind ${t.b}.`],
      (t) => [`${t.a} is closing in on ${t.b}.`, `From ${t.m} points down to ${t.n} at the top of the season.`],
      (t) => [`${t.b} can hear footsteps.`, `${t.a} is now ${pts(t.n)} away. The gap was ${t.m} last week.`],
      (t) => [`The season just got closer.`, `${t.n} between ${t.b} and ${t.a}, down from ${t.m}.`],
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
        ? { score: (best.rank <= 10 ? 34 : 20) + best.up * 5, stars: [best.entryId], figure: `+${best.up}`, a: f.name(best.entryId), n: best.up, m: best.rank }
        : null;
    },
    say: [
      (t) => [`${t.a} is climbing.`, `Up ${t.n} places in the season, to ${ordinal(t.m)}.`],
      (t) => [`Going up: ${t.a}.`, `${t.n} places in one week. Now ${ordinal(t.m)}.`],
      (t) => [`${t.a} took the stairs two at a time.`, `${t.n} places up the season table, into ${ordinal(t.m)}.`],
      (t) => [`The biggest jump belongs to ${t.a}.`, `Now ${ordinal(t.m)} in the season, ${t.n} places higher.`],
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
        ? { score: 48 + Math.min(20, (pointsOf(best.entry) - pointsOf(best.old!) - 35) / 2), stars: [best.entry.entryId], figure: `+${pointsOf(best.entry) - pointsOf(best.old!)}`, a: f.name(best.entry.entryId), n: pointsOf(best.old!), m: pointsOf(best.entry) }
        : null;
    },
    say: [
      (t) => [`What a difference a week makes.`, `${t.a} went from ${t.n} to ${t.m}.`],
      (t) => [`${t.a} answers back.`, `${t.n} last week, ${t.m} this week.`],
      (t) => [`${t.a} turned it around.`, `From ${t.n} points to ${t.m} from one gameweek to the next.`],
      (t) => [`A much better week for ${t.a}.`, `${t.m} points, after ${t.n} last week.`],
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
        ? { score: pointsOf(best.entry) >= 100 ? 70 : 52, stars: [best.entry.entryId], figure: `${pointsOf(best.entry)}`, a: f.name(best.entry.entryId), n: pointsOf(best.entry), m: best.old }
        : null;
    },
    say: [
      (t) => [`${t.a} has a new best.`, `${t.n} points, past the old season best of ${t.m}.`],
      (t) => [`Best week yet for ${t.a}.`, `${t.n} this time. The best before was ${t.m}.`],
      (t) => [isMe(t.a) ? "You beat your own best." : `${t.a} beats ${t.a}.`, `The old season best was ${t.m}. The new one is ${t.n}.`],
      (t) => [`Frame this one.`, `${t.n} points is a new season best for ${t.a}. The old one was ${t.m}.`],
    ],
  },
  {
    type: "good-run", theme: "movement", when: AFTER, everyone: true,
    find: (f) => findBestRun(f, true),
    say: [
      (t) => [`${t.a} keeps it going.`, `${t.n} gameweeks in a row in our top 10.`],
      (t) => [`Steady work from ${t.a}.`, `The top 10 again. That makes ${t.n} straight.`],
      (t) => [`${t.a} has a regular seat.`, `${t.n} weeks running in the top 10.`],
      (t) => [`Still there: ${t.a}.`, `Top 10 for the ${ordinal(t.n)} week in a row.`],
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
        ? { score: 78, stars: [other.entryId], figure: `\u2212${removed(other)}`, a: f.name(other.entryId), b: f.name(winner.entryId), n: removed(other), m: pointsOf(other) }
        : null;
    },
    say: [
      (t) => [`Our rules changed the order.`, `With the ${t.n} chip points, ${t.a} would be ahead of ${t.b}. We take those off.`],
      (t) => [`${t.a} would be ahead by FPL rules.`, `Not here. ${t.n} chip points came off, which leaves ${t.m}.`],
      (t) => [`${t.n} points came off, and it mattered.`, `${t.a}'s chip counts in FPL. With us, ${t.b} stays ahead.`],
      (t) => [`Same week, different order.`, `FPL has ${t.a} above ${t.b}. We take off ${t.n} chip points.`],
    ],
  },
  {
    type: "chip-still-paid-off", theme: "chips", when: BOTH,
    find: (f) => {
      const entry = f.people.slice(0, 3).find((item) => (item.tripleCaptainExtra ?? 0) > 0 || (item.benchBoostPoints ?? 0) > 0);
      const isTriple = (entry?.tripleCaptainExtra ?? 0) > 0;
      return f.week.hasEntries && entry
        ? { score: 58, stars: [entry.entryId], figure: ordinal(placeOf(f.people, entry)), a: f.name(entry.entryId), b: isTriple ? "Triple Captain" : "Bench Boost", n: (isTriple ? entry.tripleCaptainExtra : entry.benchBoostPoints) ?? 0, m: placeOf(f.people, entry) }
        : null;
    },
    say: [
      (t) => [`${t.a} did not need the chip.`, `We took off ${t.n} ${t.b} points, and ${t.a} is still ${ordinal(t.m)}.`],
      (t) => [`Minus ${t.n}, and still up there.`, `${t.a} is ${ordinal(t.m)} even without the ${t.b} points.`],
      (t) => [`${t.a} is good with or without the chip.`, `${ordinal(t.m)} place after ${t.n} ${t.b} points came off.`],
      (t) => [`The ${t.b} came off. ${t.a} stayed up.`, `${t.n} fewer points, and ${ordinal(t.m)} place all the same.`],
    ],
  },
  {
    type: "bench-boost", theme: "chips", when: BOTH, everyone: true,
    find: (f) => findRemoved(f, "benchBoostPoints", 6),
    say: [
      (t) => [`${t.a} played the Bench Boost.`, `Those ${pts(t.m)} count in FPL, but not with us.`],
      (t) => [`Sorry, bench. Not in this league.`, `${t.a}'s Bench Boost brought ${t.m} in FPL. Our score is ${t.n}.`],
      (t) => [`${t.m} bench points stay on the bench.`, `${t.a}'s Bench Boost counts in FPL only.`],
      (t) => [`The bench did its part for ${t.a}.`, `${t.m} extra in FPL. We leave the bench out, so the score is ${t.n}.`],
    ],
  },
  {
    type: "triple-captain", theme: "chips", when: BOTH, everyone: true,
    find: (f) => findRemoved(f, "tripleCaptainExtra", 6),
    say: [
      (t) => [`${t.a} went triple.`, `We count a captain twice, not three times. ${t.m} came off, which leaves ${t.n}.`],
      (t) => [`Three times captain? Twice, with us.`, `The extra ${t.m} came off, so ${t.a} has ${t.n}.`],
      (t) => [`${t.a}'s captain did well.`, `The Triple Captain added ${t.m} in FPL. That extra part does not count here.`],
      (t) => [`${t.m} extra, then ${t.m} off.`, `${t.a}'s Triple Captain week ends on ${t.n} by our rules.`],
    ],
  },
  {
    type: "wildcard", theme: "chips", when: BOTH,
    find: (f) => {
      const entry = f.people.slice(0, 3).find((item) => item.chipUsed === "wildcard" || item.chipUsed === "freehit");
      return f.week.hasEntries && entry
        ? { score: 49, stars: [entry.entryId], figure: ordinal(placeOf(f.people, entry)), a: f.name(entry.entryId), b: entry.chipUsed === "wildcard" ? "Wildcard" : "Free Hit", n: pointsOf(entry), m: placeOf(f.people, entry) }
        : null;
    },
    say: [
      (t) => [`${t.a}'s ${t.b} landed.`, `${ordinal(t.m)} place with ${t.n} points. Those all count.`],
      (t) => [`New team, good week.`, `${t.a} used the ${t.b} and has ${t.n} points.`],
      (t) => [`The ${t.b} worked for ${t.a}.`, `${t.n} points and ${ordinal(t.m)} place.`],
      (t) => [`${t.a} changed the whole team.`, `A ${t.b}, ${t.n} points and ${ordinal(t.m)} place.`],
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
        ? { score: best.without === 1 ? 76 : 47, stars: [best.entry.entryId], figure: `\u2212${best.cost}`, a: f.name(best.entry.entryId), n: best.cost, m: best.without, b: ordinal(placeOf(f.people, best.entry)) }
        : null;
    },
    say: [
      (t) => [`Extra transfers moved ${t.a} down.`, `${ordinal(t.m)} without the ${t.n} point cost, ${t.b} with it.`],
      (t) => [`${t.n} points made the difference.`, `${t.a} is ${t.b} after the transfer cost, and would have been ${ordinal(t.m)}.`],
      (t) => [`The transfer cost moved the table.`, `${t.n} points came off ${t.a}: ${ordinal(t.m)} without them, ${t.b} with them.`],
      (t) => [`${ordinal(t.m)} on the pitch, ${t.b} in the table.`, `${t.a}'s extra transfers cost ${t.n} points.`],
    ],
  },
  {
    type: "transfers-paid-off", theme: "transfers", when: AFTER,
    find: (f) => {
      const winner = oneWinner(f);
      return winner && (winner.transferCost ?? 0) > 0
        ? { score: 60, stars: [], figure: `\u2212${winner.transferCost}`, a: f.name(winner.entryId), n: winner.transferCost ?? 0, m: pointsOf(winner) }
        : null;
    },
    say: [
      (t) => [`The risk worked.`, `${t.a} gave up ${t.n} points for extra transfers and still won.`],
      (t) => [`${t.a} started ${t.n} down.`, `The transfer cost came off, and ${t.m} was still the best score.`],
      (t) => [`Minus ${t.n} did not matter.`, `${t.a} won it even after the transfer cost.`],
      (t) => [`Extra transfers, and a win.`, `${t.n} points came off, and ${t.a} finished first anyway.`],
    ],
  },
  {
    type: "patience", theme: "transfers", when: AFTER,
    find: (f) => {
      const paid = f.people.filter((entry) => (entry.transferCost ?? 0) > 0).length;
      return f.week.hasEntries && f.people.length >= 8 && paid >= 3 && f.people.slice(0, 5).every((entry) => !entry.transferCost)
        ? { score: 46, stars: [], figure: "0", a: "", n: paid, m: 5 }
        : null;
    },
    say: [
      (t) => [`Patience won the day.`, `Nobody in the top ${t.m} took a transfer cost. ${t.n} others did.`],
      (t) => [`Sometimes less is more.`, `The top ${t.m} took no transfer cost this week.`],
      (t) => [`No extra transfers, no problem.`, `That was true for all of the top ${t.m}.`],
      (t) => [`Slow and steady.`, `${t.n} people took a transfer cost this week. The top ${t.m} did not.`],
    ],
  },
];

function findRemoved(f: Facts, part: "benchBoostPoints" | "tripleCaptainExtra", least: number): Found | null {
  const entry = [...field(f)].sort((x, y) => (y[part] ?? 0) - (x[part] ?? 0))[0];
  const removed = entry?.[part] ?? 0;
  // Points that do not count are never the biggest news, so 52 is the most.
  return entry && removed >= least
    ? { score: Math.min(52, 36 + removed), stars: [entry.entryId], figure: `\u2212${removed}`, a: f.name(entry.entryId), n: pointsOf(entry), m: removed }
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
        ? { score: 50 + Math.min(20, pointsOf(first) - pointsOf(second)) + (pointsOf(first) >= 90 ? 15 : 0), stars: [first.entryId], figure: `${pointsOf(first)}`, a: f.name(first.entryId), b: f.name(second.entryId), n: pointsOf(first), m: pointsOf(second) }
        : null;
    },
    say: [
      (t) => [`${t.a} had the highest score.`, `${t.n} points. ${t.b} was next with ${t.m}.`],
      (t) => [`${t.n} points for ${t.a}.`, `The most of anyone, ahead of ${t.b} on ${t.m}.`],
      (t) => [`Nobody scored more than ${t.a}.`, `${t.n} points, with ${t.b} closest on ${t.m}.`],
      (t) => [`${t.a} cooked this week.`, `${t.n} points, the best score in the group. ${t.b} had ${t.m}.`],
      (t) => [`The best score came from ${t.a}.`, `${t.n} points, ${t.n - t.m} more than ${t.b}.`],
    ],
  },
  {
    // The best score by anyone, in any gameweek so far. This is big news, also
    // when that person is not in.
    type: "season-high", theme: "scores", when: AFTER, everyone: true,
    find: (f) => {
      const high = findSeasonHigh(f);
      return high
        ? { score: 92, stars: [high.entry.entryId], figure: `${pointsOf(high.entry)}`, a: f.name(high.entry.entryId), n: pointsOf(high.entry), m: high.old }
        : null;
    },
    mine: () => "That is the best score by anyone this season.",
    say: [
      (t) => [`${t.n}! Nobody has scored more this season.`, `${t.a} did it. The old season high was ${t.m}.`],
      (t) => [`${t.a} has the best score of the season.`, `${t.n} points. The best before was ${t.m}.`],
      (t) => [`${t.a} set a new season high.`, `${t.n} points, past the old best of ${t.m}.`],
      (t) => [`The number to beat is now ${t.n}.`, `${t.a} has the best score of the season. It used to be ${t.m}.`],
    ],
  },
  {
    type: "tight-pack", theme: "scores", when: AFTER, everyone: true,
    find: (f) => {
      const spread = isBigGroup(f) && f.all.length >= 10 ? pointsOf(f.all[0]) - pointsOf(f.all[9]) : 99;
      return spread <= 12
        ? { score: 66 - spread, stars: [], figure: `${spread}`, a: "", n: spread }
        : null;
    },
    say: [
      (t) => [`Ten people, ${pts(t.n)}.`, `That is all there was between the best score and the 10th best.`],
      (t) => [`It was crowded at the top.`, `The ten best scores were within ${pts(t.n)}.`],
      (t) => [`Like a trotro at rush hour.`, `Our ten best scores fit into ${pts(t.n)}.`],
      (t) => [`Every point counted.`, `Only ${pts(t.n)} from the best score to the 10th best.`],
    ],
  },
  {
    type: "season-gap-growing", theme: "table", when: AFTER, everyone: true,
    find: (f) => {
      const [first, second] = f.seasonNow;
      const before = f.seasonBefore[0] && f.seasonBefore[1] ? f.seasonBefore[0].points - f.seasonBefore[1].points : 0;
      const now = first && second ? first.points - second.points : 0;
      return f.earlier.length >= 2 && first?.entryId === f.seasonBefore[0]?.entryId && now - before >= 10
        ? { score: rateGapChange(now - before), stars: [first.entryId], figure: `+${now}`, a: f.name(first.entryId), b: f.name(second.entryId), n: now, m: before }
        : null;
    },
    say: [
      (t) => [`${t.a} pulls away in the season.`, `${pts(t.n)} clear now. It was ${t.m} last week.`],
      (t) => [`More room at the top for ${t.a}.`, `${pts(t.n)} clear of ${t.b}, up from ${t.m}.`],
      (t) => [`${t.a} stretches the lead.`, `From ${t.m} to ${pts(t.n)} in one gameweek.`],
      (t) => [`The season leader is not slowing down.`, `${t.a} is ${pts(t.n)} ahead of ${t.b}. The gap was ${t.m}.`],
    ],
  },
  {
    type: "chip-week", theme: "chips", when: BOTH, everyone: true,
    find: (f) => {
      const count = field(f).filter((entry) => entry.chipUsed && entry.chipUsed !== "manager").length;
      return count >= 5 ? { score: 44 + Math.min(20, count * 2), stars: [], figure: `${count}`, a: "", n: count } : null;
    },
    say: [
      (t) => [`Everybody brought a chip.`, `Well, ${t.n} people did. That is a lot for one gameweek.`],
      (t) => [`${t.n} chips in one week, all of us together.`, `Somebody must have been selling plantain.`],
      (t) => [`Chips were on the menu.`, `${t.n} people played one this gameweek.`],
      (t) => [`A big week for chips.`, `Together we played ${t.n} of them.`],
    ],
  },
  {
    type: "transfer-total", theme: "transfers", when: AFTER, everyone: true,
    find: (f) => {
      const costs = field(f).map((entry) => entry.transferCost ?? 0).filter((cost) => cost > 0);
      const total = costs.reduce((sum, cost) => sum + cost, 0);
      // With one or two people it would point at them, so we leave it.
      return total >= 24 && costs.length >= 4
        ? { score: 30 + Math.min(30, total / 4), stars: [], figure: `\u2212${total}`, a: "", n: total, m: costs.length }
        : null;
    },
    say: [
      // The number is always for the group, so the headline says "together".
      (t) => [`Together we lost ${t.n} points to transfers.`, `${t.m} of us made extra ones.`],
      (t) => [`Together, extra transfers cost us ${t.n} points.`, `That is ${t.m} people added up, not one person.`],
      (t) => [`${t.n} points gone on transfers, all of us together.`, `${t.m} people made extra ones.`],
      (t) => [`As a group we gave up ${t.n} points for transfers.`, `${t.m} of us made more than the free ones.`],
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
        ? { score: 54, stars: [best.entryId], figure: `${pointsOf(best)}`, a: f.name(best.entryId), n: pointsOf(best), m: pointsOf(best) - pointsOf(f.winners[0]) }
        : null;
    },
    say: [
      (t) => [`The top score came from outside.`, `${t.a} has ${t.n}, but is not in this week's entries.`],
      (t) => [`${t.a} has the best score of all.`, `${t.n} points, from outside the entries.`],
      (t) => [`${t.n} for ${t.a}, just for fun.`, `The most of anyone, without being in this week.`],
      (t) => [`${t.a} would be ${t.m} ahead.`, `${t.n} is the best score, but ${t.a} is not in this week.`],
    ],
  },
  {
    type: "first-time-in", theme: "entries", when: BOTH,
    find: (f) => {
      if (f.books.length < 3) return null;
      const known = f.earlier.filter((week) => week.hasEntries);
      const fresh = f.people.filter((entry) => !known.some((week) => week.entries.some((old) => old.entryId === entry.entryId && old.isIn)));
      return fresh.length > 0 && fresh.length <= 3
        ? { score: 46, stars: fresh.map((entry) => entry.entryId), figure: fresh.length > 1 ? `${fresh.length}` : "New", a: listNames(fresh.map((entry) => f.name(entry.entryId))), n: fresh.length }
        : null;
    },
    say: [
      (t) => [isMe(t.a) ? "Welcome in!" : `Welcome in, ${t.a}.`, isMe(t.a) ? "This is your first time in the entries, on record." : `A first time in this week's entries, on record.`],
      (t) => [isMe(t.a) ? "Akwaaba!" : `Akwaaba, ${t.a}!`, isMe(t.a) ? "Your first week in the entries, on record." : `The first week in the entries, on record.`],
      (t) => [`New in the entries: ${t.a}.`, `The first time in, on record. Good to have you.`],
      (t) => [isMe(t.a) ? "Pull up a chair." : `Pull up a chair for ${t.a}.`, `In for the first time on record.`],
    ],
  },
  {
    type: "everyone-in", theme: "entries", when: BOTH,
    find: (f) =>
      f.week.hasEntries && f.people.length >= 10 && f.week.entries.every((entry) => entry.isIn || entry.hasLeft)
        ? { score: 75, stars: [], figure: `${f.people.length}`, a: "", n: f.people.length }
        : null,
    say: [
      (t) => [`Full house.`, `All ${t.n} of us are in this week.`],
      (t) => [`Nobody stayed home.`, `${t.n} members, ${t.n} entries.`],
      (t) => [`Everyone is in.`, `That is all ${t.n} members in one gameweek.`],
      (t) => [`All ${t.n}. Every single one.`, `The whole group is in this week.`],
    ],
  },
  {
    type: "most-in", theme: "entries", when: BOTH,
    find: (f) =>
      f.week.hasEntries && enoughBooks(f) && f.books.every((week) => week.size < f.people.length)
        ? { score: 55, stars: [], figure: `${f.people.length}`, a: "", n: f.people.length, m: Math.max(...f.books.map((week) => week.size)) }
        : null,
    say: [
      (t) => [`We needed more chairs.`, `${t.n} people in, the most on record.`],
      (t) => [`Our biggest week yet.`, `${t.n} are in. The most before was ${t.m}.`],
      (t) => [`${t.n} in this week.`, `That beats the old high of ${t.m}.`],
      (t) => [`The group is out in force.`, `${t.n} entries is a new high.`],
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
            return { score: 57, stars: [one.entryId, two.entryId], figure: `\u00b1${Math.abs(pointsOf(one) - pointsOf(two))}`, a: f.name(one.entryId), b: f.name(two.entryId), n: near(one.entryId, two.entryId), m: Math.abs(pointsOf(one) - pointsOf(two)) };
          }
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.a} and ${t.b}, again.`, `Within 3 points of each other in each of the last ${t.n} gameweeks.`],
      (t) => [`${t.a} and ${t.b} cannot be separated.`, `The gap was ${pts(t.m)} this week. It keeps happening.`],
      (t) => [`Somebody book a shared taxi.`, `${t.a} and ${t.b} finished ${pts(t.m)} apart, and have been close for ${t.n} gameweeks running.`],
      (t) => [`This is becoming a series.`, `${t.a} and ${t.b}, close in each of the last ${t.n} gameweeks.`],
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
          return { score: 56, stars: [below.entryId, above.entryId], figure: `+${pointsOf(below) - pointsOf(above)}`, a: f.name(below.entryId), b: f.name(above.entryId), n: 4, m: pointsOf(below) - pointsOf(above) };
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.a} gets the better of ${t.b}.`, `${t.b} had the higher score ${t.n} weeks in a row. ${t.a} has it this time, by ${t.m}.`],
      (t) => [`The tables turn.`, `${t.a} beat ${t.b} by ${t.m}, after ${t.n} weeks the other way.`],
      (t) => [`${t.a} gets one back on ${t.b}.`, `${pts(t.m)} better this week, after ${t.n} weeks behind.`],
      (t) => [`${t.a} above ${t.b}, for a change.`, `${t.b} had the higher score for ${t.n} weeks in a row. The gap this time: ${pts(t.m)}.`],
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
          return { score: mark === 1000 || mark === 2000 ? 77 : 60, stars: [top[0].entryId], figure: `${mark}`, a: crossed.length > 2 ? `${f.name(top[0].entryId)} and ${crossed.length - 1} others` : listNames(top.map((row) => f.name(row.entryId))), n: mark };
        }
      }
      return null;
    },
    say: [
      (t) => [`${t.n} points up.`, `${t.a} got there first this season.`],
      (t) => [`First to ${t.n}: ${t.a}.`, `Nobody had reached it before this week.`],
      (t) => [`A round number: ${t.n}.`, `${t.a} reached it before anyone else this season.`],
      (t) => [`${t.a} reached ${t.n} for the season.`, `Nobody got there sooner.`],
    ],
  },
  {
    type: "high-week", theme: "scores", when: AFTER, everyone: true,
    find: (f) => findAverage(f, 1),
    say: [
      (t) => [`Everybody ate this week.`, `Our average was ${t.n}, the best of the season.`],
      (t) => [`Points for everyone.`, `Our average was ${t.n}, higher than any other gameweek.`],
      (t) => [`Our best week as a group.`, `${t.n} points on average. The old high was ${t.m}.`],
      (t) => [`A generous gameweek.`, `Our average score was ${t.n}, a season high.`],
    ],
  },
  {
    type: "low-week", theme: "scores", when: AFTER, everyone: true,
    find: (f) => findAverage(f, -1),
    say: [
      (t) => [`Harmattan came for the points.`, `Our average was ${t.n}, the driest of the season.`],
      (t) => [`It was hard for everyone.`, `Our average was ${t.n}, the lowest so far.`],
      (t) => [`We do not talk about this one.`, `We got ${t.n} points each on average, a season low.`],
      (t) => [`FPL was not sharing this week.`, `Our average was ${t.n}. The old low was ${t.m}.`],
    ],
  },
  {
    type: "halfway", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => f.week.gameweek === 19 ? { score: 64, stars: [], figure: "19", a: "", n: 19 } : null,
    say: [
      () => [`Halfway there.`, `This is gameweek 19 of 38.`],
      () => [`This is the middle.`, `Gameweek 19 of 38. From here we count down.`],
      () => [`Half-time in the season.`, `Gameweek 19 is the halfway point.`],
      () => [`19 with this one, 19 to go.`, `Plenty of time to move.`],
    ],
  },
  {
    type: "final-day", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => f.week.gameweek === 38 ? { score: 90, stars: [], figure: "38", a: "", n: 38 } : null,
    say: [
      () => [`The last one.`, `Gameweek 38 closes the season.`],
      () => [`Final day.`, `38 gameweeks, and this is where it stops.`],
      () => [`No next week after this.`, `Gameweek 38 is the end of the season.`],
      () => [`One last gameweek.`, `Number 38 of 38.`],
    ],
  },
  {
    type: "boxing-day", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => hasDay(f, "-12-26") ? { score: 53, stars: [], figure: "26/12", a: "", n: 26 } : null,
    say: [
      () => [`Boxing Day football.`, `Matches on 26 December, with jollof on the side.`],
      () => [`Football with the leftovers.`, `This gameweek includes Boxing Day.`],
      () => [`The Boxing Day gameweek.`, `Matches on the 26th. The plates can wait.`],
      () => [`Christmas is over. Football is not.`, `This gameweek has Boxing Day matches.`],
    ],
  },
  {
    type: "new-year", theme: "calendar", when: ["before", "live", "final"], everyone: true,
    find: (f) => hasDay(f, "-12-31", "-01-01", "-01-02") ? { score: 53, stars: [], figure: "1/1", a: "", n: 1 } : null,
    say: [
      () => [`Afehyia pa!`, `This gameweek brings in the New Year.`],
      () => [`New year, same league.`, `This gameweek is played around 1 January.`],
      () => [`The New Year gameweek.`, `Matches either side of the fireworks.`],
      () => [`A gameweek across two years.`, `Happy New Year to the whole group.`],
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
    ? { score: 59, stars: [], figure: `${now}`, a: "", n: now, m: mark }
    : null;
}

export const KINDS: Kind[] = [
  ...WINS, ALONE, ...LIVE, ...BEFORE, ...RACE, ...MOVEMENT, ...CHIPS, ...GROUP, ...PEOPLE, ...CALENDAR,
];
