import type { LiveFeed, LiveStory } from "../live/pick";
import type { MainStory, Story, WeekStories } from "../stories/pick";
import { splitTeams } from "../stories/you";
import type { SeasonStory } from "../season/pick";
import type { LivePhase } from "../types";

// Home never says the same thing twice. These stories tell something that is
// already in My week, on the pitch, in the race or in the deadline row. They
// are all on the Stories page.
const ALREADY_ON_HOME = new Set([
  // My place, my points and my players.
  "my-captain", "my-best", "my-rival", "my-form", "my-season-chase",
  // The top 3.
  "close-top-three", "chaser-needs",
  // The deadline, and "not final yet".
  "deadline", "waiting",
]);

const MOST_LIVE = 3;

export interface HomeStories {
  // One big story, or up to three live ones. Never both.
  main: MainStory | null;
  // The small line above the main story. null means the normal one.
  label: string | null;
  live: LiveStory[];
}

interface Situation {
  phase: LivePhase | null;
  // Me, or the team on the pitch when nobody picked "This is me".
  shownId: number | null;
  // The season story of today, on a day without a result.
  today?: SeasonStory | null;
}

export function pickForHome(stories: WeekStories, feed: LiveFeed | null, { phase, shownId, today = null }: Situation): HomeStories {
  const { main, shorts } = stories;

  const isNew = (story: Story | LiveStory) => {
    if (ALREADY_ON_HOME.has(story.type)) return false;
    // The race already says who leads or has won. A record is more than that.
    if (main?.isWin && story.type === main.type) return main.tellsMore;
    // The points of this team are already on the screen.
    return !(story.type === "top-score" && ("stars" in story ? story.stars : [story.star]).includes(shownId));
  };

  const live = feed ? [...feed.mine, ...feed.league].filter(isNew) : [];

  if (phase === "live" || phase === "between") {
    if (live.length > 0) return { main: null, label: null, live: live.slice(0, MOST_LIVE) };
  }

  // Between two gameweeks there is something new every day. Only real news, such
  // as an injury close to the deadline, is bigger.
  const news = live.find((story) => story.type === "my-doubts" && phase === "before");
  if (today && !news) return { main: sayOnce(makeMain(today)), label: `The season after gameweek ${today.id.split(":")[0]}`, live: [] };

  if (main && isNew(main) && phase !== "before") return { main: sayOnce(main), label: null, live: [] };

  // The big panel shows a figure and words, so two scores side by side stay in
  // the feed.
  const lead = live.filter((story) => story.look !== "versus").sort((a, b) => b.score - a.score)[0];
  if (lead) return { main: sayOnce(makeMain(lead)), label: lead.label, live: [] };

  const short = [main, ...shorts].find((story): story is Story => story !== null && isNew(story));
  return { main: short ? sayOnce({ ...short, mood: "steady", isWin: false }) : null, label: null, live: [] };
}

// A number in a team name does not count.
const says = (text: string, figure: string | null) =>
  figure !== null && splitTeams(text).some((part) => !part.isTeam && part.text.includes(figure));

// Home has no big number when the words below it say the same.
const sayOnce = (story: MainStory): MainStory =>
  says(story.headline, story.figure) || says(story.detail, story.figure) ? { ...story, figure: null } : story;

// A live story in the big panel.
export const makeMain = (story: LiveStory): MainStory => ({
  ...story,
  // The headline is big enough to say the number once.
  figure: says(story.headline, story.figure) ? null : story.figure,
  mood: "steady",
  isWin: false,
  tellsMore: false,
  stars: story.star === null ? [] : [story.star],
});
