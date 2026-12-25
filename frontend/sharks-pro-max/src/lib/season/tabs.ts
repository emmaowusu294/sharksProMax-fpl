import type { LiveFeed, LiveStory } from "../live/pick";
import type { MainStory } from "../stories/pick";
import type { LivePhase } from "../types";
import { findDay, showUntil, staysTrue, type SeasonAnswer } from "./answer";
import { mixFamilies } from "./mix";
import type { SeasonStory } from "./pick";

// What stands under each tab of the Stories page.

export type StoryTab = "mine" | "league" | "live";

export interface StoryTabs {
  mine: LiveStory[];
  league: LiveStory[];
  // null when no matches are on.
  live: LiveFeed | null;
}

export const areMatchesOn = (phase: LivePhase | null) => phase !== null && phase !== "after" && phase !== "before";

const isSeason = (story: LiveStory): story is SeasonStory => "family" in story;
// The other stories have no family. Their type does the same work.
export const familyOf = (story: LiveStory): string => (isSeason(story) ? story.family : story.type);

// The stories of today first, and what happens now next to them. A season story
// gets one step lower with every day.
const DAY_STEP = 12;
// What a member must know before the deadline is bigger than any old story.
const NEWS = new Set(["deadline", "doubt", "my-doubts"]);

function order(stories: LiveStory[], day: number): LiveStory[] {
  const size = (story: LiveStory) => story.score - (isSeason(story) ? (day - story.day) * DAY_STEP : NEWS.has(story.type) ? -DAY_STEP : DAY_STEP / 2);
  const sorted = [...stories].sort((a, b) => size(b) - size(a));

  // The best twelve are mixed on their own, so that the mix cannot push one of
  // them below "Show more".
  const first = mixFamilies(sorted.slice(0, FIRST), familyOf);
  return [...first, ...mixFamilies(sorted.slice(FIRST), familyOf, first[FIRST - 1] && familyOf(first[FIRST - 1]))];
}

export const FIRST = 12;

const numbersIn = (text: string): string[] => text.match(/\d+/g) ?? [];

export function fillTabs(feed: LiveFeed | null, season: SeasonAnswer | null, phase: LivePhase | null, now: number, main: MainStory | null = null): StoryTabs {
  try {
    return fill(feed, season, phase, now, main);
  } catch (problem) {
    // The season stories are an extra. The others are always there.
    console.warn("The season stories are not possible now.", problem);
    return fill(feed, null, phase, now, main);
  }
}

function fill(feed: LiveFeed | null, season: SeasonAnswer | null, phase: LivePhase | null, now: number, main: MainStory | null): StoryTabs {
  const isOn = areMatchesOn(phase);
  // After a long break the last day stays.
  const day = season ? Math.min(findDay(season, now), Math.max(1, season.days)) : 1;
  const out = season ? showUntil(season.stories, day) : [];
  const other = isOn || !feed ? { mine: [], league: [] } : feed;
  // Another story has said this one already: the same team with the same number.
  const others = [
    ...(main ? [{ stars: main.stars, headline: main.headline }] : []),
    ...[...other.mine, ...other.league].map(({ star, headline }) => ({ stars: star === null ? [] : [star], headline })),
  ];
  const isTold = (story: SeasonStory) =>
    others.some(({ stars, headline }) => story.about.some((id) => stars.includes(id)) &&
      numbersIn(headline).some((number) => Number(number) > 20 && (number === story.figure || numbersIn(story.headline).includes(number))));
  // During the next gameweek a story says that it is about the time before it.
  // Two teams side by side need the line too: the share button stands on it.
  const told = (isOn ? out.filter(staysTrue) : out)
    .filter((story) => !isTold(story))
    .map((story) => ({ ...story, label: isOn || story.look === "versus" ? `Season, after gameweek ${season!.gameweek}` : null }));

  return {
    mine: order([...other.mine, ...told.filter((story) => story.mine)], day),
    league: order([...other.league, ...told.filter((story) => !story.mine)], day),
    live: isOn ? feed : null,
  };
}

// The season story for Home. Only on a day without a result: the first day
// belongs to the winner. Short words only, so Home stays as short as it is.
const LONGEST = { headline: 66, detail: 84 };
// The big number takes a line of its own, so it only comes with a short headline.
const LONGEST_WITH_NUMBER = 32;

export function pickForToday(season: SeasonAnswer | null, phase: LivePhase | null, now: number): SeasonStory | null {
  try {
    return findToday(season, phase, now);
  } catch (problem) {
    console.warn("The season stories are not possible now.", problem);
    return null;
  }
}

function findToday(season: SeasonAnswer | null, phase: LivePhase | null, now: number): SeasonStory | null {
  if (!season || areMatchesOn(phase)) return null;
  const day = findDay(season, now);
  const length = (text: string) => text.replace(/[\u0002\u0003]/g, "").length;
  const left = season.stories
    .filter((story) => length(story.headline) <= LONGEST.headline && length(story.detail) <= LONGEST.detail)
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.score - a.score);

  // We count from the second day, so that no day shows what another one had. A
  // day without a short new one takes one that did not get its turn.
  let today: SeasonStory | null = null;
  for (let now = 2; now <= day; now++) {
    today = left.find((story) => story.day === now) ?? left.find((story) => story.day < now) ?? null;
    if (today) left.splice(left.indexOf(today), 1);
  }
  return today && length(today.headline) > LONGEST_WITH_NUMBER ? { ...today, figure: null, unit: null } : today;
}
