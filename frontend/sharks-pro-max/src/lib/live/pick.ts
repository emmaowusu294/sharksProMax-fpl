import type { Story, WeekStories } from "../stories/pick";
import { pickStories } from "../stories/pick";
import { getTeamsIn, makeNextWeek, type StoryHistory } from "../stories/weeks";
import type { Duel, StoryWeek } from "../stories/week";
import { forOthers, isMe, plain, speak } from "../stories/you";
import type { LivePhase, LiveSnapshot, NextEntries } from "../types";
import { DRAMA_KINDS } from "./drama";
import { gatherLiveFacts, type LiveFacts } from "./facts";
import { LIVE_KINDS, type Draft, type LiveKind, type Look } from "./kinds";

export interface LiveStory {
  // The same story keeps the same id, so the page knows what is new.
  id: string;
  type: string;
  look: Look;
  label: string | null;
  headline: string;
  detail: string;
  figure: string | null;
  // What the number counts, like "of 20 teams".
  unit: string | null;
  sides: { name: string; person: string | null; value: number; unit: string; isMe: boolean }[] | null;
  star: number | null;
  // The players it is about. They stand out on a pitch.
  players: number[];
  // The two teams, when it is about two.
  duel: Duel | null;
  mine: boolean;
  score: number;
}

// Anything below this is not worth telling. A quiet day shows fewer stories.
const LEAST_SCORE = 45;

const MOST: Record<LivePhase, number> = {
  after: 8, before: 10, locked: 10, live: 15, between: 13, done: 13,
};

// On quiet days these are nearly always true. Each has its own gameweek out of
// four, so nobody reads the same kind again within three gameweeks.
const TAKE_TURNS = ["my-form", "split", "my-season-chase", "most-owned"];

const isResting = (type: string, { phase, gameweekId }: LiveSnapshot) =>
  (phase === "after" || phase === "before" || phase === "locked") &&
  TAKE_TURNS.includes(type) &&
  TAKE_TURNS.indexOf(type) !== gameweekId % TAKE_TURNS.length;

// A story for everyone, and the one that tells me the same about myself.
const SAME_FOR_ME: Record<string, string> = {
  bench: "my-bench",
  "bench-coming": "my-bench-coming",
  "best-day": "my-day",
  mover: "my-day",
  "only-one": "my-only",
  "chaser-needs": "my-chase",
};

// The same story always uses the same words, also after a refresh, and
// everybody reads the same ones.
export function chooseWords(id: string, count: number): number {
  let number = 7;
  for (const letter of id) number = (number * 31 + letter.codePointAt(0)!) % 100_003;
  return number % count;
}

// myName: only when others will read it. My own stories then name my team.
export function tell(kind: LiveKind, draft: Draft, gameweek: number, myName: string | null): LiveStory {
  const id = `${gameweek}:${kind.type}:${draft.key}`;
  const words = draft.say[chooseWords(id, draft.say.length)];
  const [headline, detail] = speak(...(kind.mine && myName ? forOthers(words, myName) : words));

  return {
    id,
    type: kind.type,
    look: draft.look,
    label: draft.label ?? null,
    headline,
    detail,
    figure: draft.figure ?? null,
    unit: (myName ? draft.unit?.replace(/\byour\b/, "their") : draft.unit) ?? null,
    sides:
      draft.sides?.map(({ name, person, value, unit }) => ({
        name: plain(speak(name)[0]),
        // The person stands small below the team. Nobody needs that for "You".
        person: isMe(name) ? null : (person ?? null),
        value,
        unit,
        // My own stories already say "You".
        isMe: isMe(name) || (kind.mine === true && name === "You"),
      })) ?? null,
    star: draft.star ?? null,
    players: draft.players ?? (draft.player ? [draft.player] : []),
    duel: draft.duel ?? null,
    mine: kind.mine ?? false,
    score: draft.score,
  };
}

// A story from the part without live data, such as "Red City are in good form".
export function fromWeek(story: Story, label: string): LiveStory {
  return {
    id: story.id,
    type: story.type,
    look: story.figure ? "number" : "line",
    label,
    headline: story.headline,
    detail: story.detail,
    figure: story.figure,
    unit: story.unit,
    sides: null,
    star: story.stars[0] ?? null,
    players: [],
    duel: story.duel,
    mine: false,
    score: story.score,
  };
}

interface Candidate {
  story: LiveStory;
  theme: string;
  player: number | null;
}

// The best ones, but never more than two on one theme, one per player and two
// per team.
function choose(candidates: Candidate[], most: number): Candidate[] {
  const themes = new Map<string, number>();
  const stars = new Map<number, number>();
  const players = new Set<number>();
  const chosen: Candidate[] = [];

  for (const item of [...candidates].sort((a, b) => b.story.score - a.story.score)) {
    const { story, theme, player } = item;
    if (
      chosen.length === most ||
      story.score < LEAST_SCORE ||
      (themes.get(theme) ?? 0) >= (theme === "goals" ? 4 : 2) ||
      (player !== null && players.has(player)) ||
      (!story.mine && story.star !== null && (stars.get(story.star) ?? 0) >= 2)
    ) {
      continue;
    }

    themes.set(theme, (themes.get(theme) ?? 0) + 1);
    if (player !== null) players.add(player);
    if (story.star !== null) stars.set(story.star, (stars.get(story.star) ?? 0) + 1);
    chosen.push(item);
  }

  return chosen;
}

// Biggest first, but two stories that look or sound the same do not touch.
function mix(chosen: Candidate[]): LiveStory[] {
  const left = [...chosen];
  const order: Candidate[] = [];

  while (left.length > 0) {
    const last = order[order.length - 1];
    const next =
      left.find((item) => item.story.look !== last?.story.look && item.theme !== last?.theme) ??
      left.find((item) => item.theme !== last?.theme) ??
      left[0];
    left.splice(left.indexOf(next), 1);
    order.push(next);
  }

  return order.map((item) => item.story);
}

export interface LiveFeed {
  // About me first, then the league. Both are already mixed.
  mine: LiveStory[];
  league: LiveStory[];
}

function findAll(facts: LiveFacts, kinds: LiveKind[], mine: boolean, saysYou: boolean): Candidate[] {
  const myName = !saysYou && facts.me ? facts.me.name : null;

  return kinds.filter(
    (kind) => kind.when.includes(facts.live.phase) && (kind.mine ?? false) === mine && !isResting(kind.type, facts.live),
  ).flatMap((kind) =>
    kind.find(facts).map((draft) => ({
      story: tell(kind, draft, facts.live.gameweekId, myName),
      theme: kind.theme,
      player: draft.player ?? null,
    })),
  );
}

// An extra. When it goes wrong, all the other live stories are still there.
function findDrama(facts: LiveFacts, mine: boolean, saysYou: boolean): Candidate[] {
  try {
    return findAll(facts, DRAMA_KINDS, mine, saysYou);
  } catch (problem) {
    console.warn("The live drama is not possible now.", problem);
    return [];
  }
}

// weekStories: the stories of this gameweek from the part without live data.
export function pickLive(
  live: LiveSnapshot,
  weeks: StoryWeek[],
  history: StoryHistory,
  weekStories: WeekStories,
  meId: number | null,
  now: number,
  // Who is in for the next gameweek, if we know.
  entries: NextEntries | null = null,
  // false: the same stories, with the name of my team where it says "you".
  saysYou = true,
  // The drama belongs to the new stories, and those can be switched off.
  hasDrama = false,
): LiveFeed {
  const facts = gatherLiveFacts(live, weeks, meId, now, saysYou);

  // Most teams must agree with the table. If not, something is wrong with the
  // live data, and the page goes back to its other stories.
  if (live.teams.length > 0 && facts.everyone.length < live.teams.length / 2) {
    throw new Error("The live teams do not match the table");
  }

  const find = (isMine: boolean) => [
    ...findAll(facts, LIVE_KINDS, isMine, saysYou),
    ...(hasDrama ? findDrama(facts, isMine, saysYou) : []),
  ];
  const mine = mix(choose(find(true), 6));

  // "Your bench" and "The strongest bench is yours" are one story, not two.
  const isTold = ({ story }: Candidate) =>
    story.star === meId && mine.some((other) => other.type === SAME_FOR_ME[story.type]);
  const league = find(false).filter((item) => !isTold(item));

  if (live.phase === "after" || live.phase === "before") {
    const result = weekStories.main
      ? [{ ...weekStories.main, score: 88 }, ...weekStories.shorts]
      : weekStories.shorts;
    league.push(...result.map((story) => ({
      // Close to the deadline, last week is older news.
      story: { ...fromWeek(story, `Gameweek ${live.gameweekId}`), score: story.score - (live.phase === "before" ? 12 : 0) },
      theme: `week-${story.type}`,
      player: null,
    })));

    const next = live.nextGameweekId ? makeNextWeek(live.nextGameweekId, history, getTeamsIn(entries, live.nextGameweekId)) : null;
    if (next) {
      const ahead = pickStories([...weeks, next], next.gameweek, "before", saysYou ? meId : null);
      league.push(...[ahead.main, ...ahead.shorts]
        .filter((story): story is Story => story !== null && story.type !== "fresh-start")
        .map((story) => ({ story: fromWeek(story, `Before gameweek ${next.gameweek}`), theme: `next-${story.type}`, player: null })));
    }
  }

  return { mine, league: mix(choose(league, MOST[live.phase] - Math.min(4, mine.length))) };
}
