import { KINDS, type Found, type Kind, type Mood } from "./kinds";
import { gatherFacts, type Duel, type Moment, type StoryWeek } from "./week";
import { speak, wordsFor } from "./you";

export interface Story {
  // The same story keeps the same id, so a flyer can find it again.
  id: string;
  type: string;
  headline: string;
  detail: string;
  // A short number to show beside it, like "+6" or "3rd".
  figure: string | null;
  // What the number counts, like "points ahead".
  unit: string | null;
  stars: number[];
  // The two teams, when it is about two.
  duel: Duel | null;
  score: number;
  // It says more than who won, such as a record.
  tellsMore: boolean;
}

export interface MainStory extends Story {
  mood: Mood;
  // true when it is about who won or who leads.
  isWin: boolean;
}

export interface WeekStories {
  main: MainStory | null;
  // Best first, at most 5.
  shorts: Story[];
}

const MOST_SHORTS = 5;
// Anything below this is not worth telling. A quiet week shows fewer stories.
const LEAST_SCORE = 45;
// Only something this big may repeat a story type within three gameweeks.
const TRULY_BIG = 95;
const REST = 3;

const makeStoryId = (gameweek: number, type: string) => `${gameweek}:${type}:week`;

export function tell(kind: Kind, found: Found, gameweek: number): Story {
  // The gameweek number chooses the words, so everyone sees the same ones and
  // a refresh changes nothing. The extra step stops a story that comes back
  // every second or fourth week from using the same words each time.
  const count = kind.say.length;
  const words = kind.say[(gameweek + Math.floor(gameweek / count)) % count];
  const told = { a: found.a, b: found.b ?? "", n: found.n ?? 0, m: found.m ?? 0, gw: gameweek, ...wordsFor(found.a) };
  const [headline, detail] = speak(...words(told));

  return {
    id: makeStoryId(gameweek, kind.type),
    type: kind.type,
    headline,
    detail,
    figure: found.figure ?? null,
    unit: found.unit ?? null,
    stars: found.stars,
    duel: found.duel ?? null,
    score: found.score,
    tellsMore: kind.tellsMore ?? false,
  };
}

function pickOne(
  weeks: StoryWeek[],
  gameweek: number,
  moment: Moment,
  // The types of the last gameweeks, the newest one last.
  seen: Set<string>[],
  meId: number | null,
): WeekStories {
  const facts = gatherFacts(weeks, gameweek, meId);

  // 1. Find every story that is true.
  const found = KINDS.filter(
    (kind) =>
      kind.when.includes(moment) && (kind.everyone || facts.week.hasEntries || moment === "before"),
  )
    .map((kind) => ({ kind, found: kind.find(facts) }))
    .filter((item): item is { kind: Kind; found: Found } => item.found !== null)
    // 2. The most unusual first.
    .sort((a, b) => b.found.score - a.found.score);

  const isFresh = (item: { kind: Kind; found: Found }, weeksAgo = REST) =>
    !seen.slice(-weeksAgo).some((types) => types.has(item.kind.type)) || item.found.score >= TRULY_BIG;

  // 3. The main story is about the win. If every type is still resting, we
  // take one from longer ago, because the winner must always be named.
  // Without entries there is no winner, so the best other story leads.
  const wins = found.filter((item) => item.kind.mood);
  const mains = wins.length > 0 ? wins : found.filter((item) => item.found.score >= LEAST_SCORE);
  const main = [3, 2, 1].flatMap((weeksAgo) => mains.find((item) => isFresh(item, weeksAgo)) ?? [])[0] ?? mains[0];

  // 4. The short ones: new for three gameweeks, never two on one theme, and no
  // team is the star of two stories.
  const themes = new Set(main ? [main.kind.theme] : []);
  const stars = new Set(main?.found.stars ?? []);
  const shorts: Story[] = [];

  for (const item of found) {
    if (
      item === main ||
      shorts.length === MOST_SHORTS ||
      item.found.score < LEAST_SCORE ||
      themes.has(item.kind.theme) ||
      // A second way to say who won is not a new story.
      (main && moment !== "before" && item.kind.mood && item.kind.theme === "win") ||
      item.found.stars.some((star) => stars.has(star)) ||
      !isFresh(item)
    ) {
      continue;
    }

    themes.add(item.kind.theme);
    item.found.stars.forEach((star) => stars.add(star));
    shorts.push(tell(item.kind, item.found, gameweek));
  }

  return {
    main: main
      ? {
          ...tell(main.kind, main.found, gameweek),
          mood: main.kind.mood ?? "steady",
          isWin: main.kind.mood !== undefined && moment !== "before",
        }
      : null,
    shorts,
  };
}

// The stories of every finished gameweek. We go in order, because each week
// avoids the story types of the three weeks before it. Everybody gets the same stories.
// With meId, the ones about me say "you".
export function pickAll(weeks: StoryWeek[], meId: number | null = null): Map<number, WeekStories> {
  const all = new Map<number, WeekStories>();
  const seen: Set<string>[] = [];

  for (const week of [...weeks].sort((a, b) => a.gameweek - b.gameweek)) {
    if (week.isFinal) {
      const stories = pickOne(weeks, week.gameweek, "final", seen, meId);
      all.set(week.gameweek, stories);
      seen.push(getTypes(stories));
    }
  }

  return all;
}

const getTypes = ({ main, shorts }: WeekStories) =>
  new Set([main, ...shorts].flatMap((story) => (story ? [story.type] : [])));

// The stories of one gameweek. "weeks" holds that gameweek and all the earlier
// ones. A later gameweek never changes an old one.
export function pickStories(
  weeks: StoryWeek[],
  gameweek: number,
  moment: Moment,
  meId: number | null = null,
): WeekStories {
  const before = Array.from(pickAll(weeks.filter((week) => week.gameweek < gameweek)).values());

  return pickOne(weeks, gameweek, moment, before.map(getTypes), meId);
}
