import type { SeasonStory } from "./pick";

// What our website answers on /season-stories.
export interface SeasonAnswer {
  // The newest finished gameweek. The stories are about the season up to there.
  gameweek: number;
  // The last day with a match, as a day number, and how many days there are
  // until the next deadline.
  lastDay: number | null;
  days: number;
  // The newest day on top.
  stories: SeasonStory[];
  // The three best ones about one team, for its own page.
  about: SeasonStory[];
  // About two teams, for Compare.
  pair: SeasonStory | null;
  // The one of the link to a flyer.
  wanted: SeasonStory | null;
}

export interface SeasonQuestion {
  // Whoever picked "This is me".
  me?: number | null;
  about?: number | null;
  pair?: [number, number] | null;
  wanted?: string | null;
  // With the name of my team, for a flyer that others read.
  named?: boolean;
}

export function seasonAddress({ me, about, pair, wanted, named }: SeasonQuestion): string {
  const params = new URLSearchParams();
  if (me) params.set("me", `${me}`);
  if (about) params.set("about", `${about}`);
  if (pair) params.set("pair", pair.join("-"));
  if (wanted) params.set("wanted", wanted);
  if (named) params.set("named", "1");
  const query = params.toString();
  return query ? `/season-stories?${query}` : "/season-stories";
}

const DAY = 86_400_000;

// Which day it is between two gameweeks: 1 is the day after the last match. The
// phone counts, so the stories change at midnight without a new answer.
export const findDay = ({ lastDay }: Pick<SeasonAnswer, "lastDay">, now: number) =>
  lastDay === null ? 1 : Math.max(1, Math.floor(now / DAY) - lastDay);

// The stories that are out already.
export const showUntil = (stories: SeasonStory[], day: number) => stories.filter((story) => story.day <= day);

// After the next deadline "this week" is another week. Then these stay away.
const OF_THE_MOMENT = new Set(["calendar", "chips"]);
export const staysTrue = (story: SeasonStory) =>
  !OF_THE_MOMENT.has(story.family) &&
  !/\b(this|last|next) (week|gameweek|time)|\bdeadline|\bright now\b|\btoday\b|\btomorrow\b/i.test(`${story.headline} ${story.detail} ${story.unit}`);
