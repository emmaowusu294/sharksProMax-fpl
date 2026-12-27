import { pickLive, type LiveFeed, type LiveStory } from "../live/pick";
import { pickSeason } from "../season/pick";
import type { Digest } from "../season/digest";
import type { SeasonAnswer } from "../season/answer";
import { areMatchesOn, fillTabs } from "../season/tabs";
import { pickStories } from "../stories/pick";
import { getMoment, joinWeeks, type StoryHistory } from "../stories/weeks";
import type { GameweekLeaderboard, LiveSnapshot, NextEntries } from "../types";
import { gatherLiveFacts, type LiveFacts } from "../live/facts";
import { findFirst, findRivals, findStanding, type MyNews } from "./mine";
import { ABOUT_ONE_WEEK, ABOUT_THE_LEAD, ABOUT_THE_SEASON, AFTER_THE_LAST_MATCH, BIG_FOR_ALL, LIVE, ONLY_ABOUT_ME } from "./strong";
import { LONGEST_TITLE, QUIET_CAPTAIN, tellForPhone } from "./words";

// Which stories are good enough for a notification. The stories themselves are
// the same ones as on the Stories page, with the same ids, so a tap can open the
// right one. How many a phone gets, and when, is up to the API.

// slot: a quiet time of the day. morning: 10:00 on a day with matches, when the
// gameweek already has scores. live: matches are on. wrap: the last match of the
// day is over.
export type PushMoment = "slot" | "morning" | "live" | "wrap";

export interface PushStory {
  id: string;
  type: string;
  title: string;
  body: string;
  score: number;
  // About the owner of the phone. That may come sooner after another message.
  mine: boolean;
  // The same fact without the title, for when it is the second thing in a message.
  alone?: string;
  // What comes after the names of other rivals.
  end?: string;
  // The other team, when one went past the other.
  rival?: string | null;
  // The page that opens after a tap, when it is not the story itself.
  url?: string;
}

export interface PushFacts {
  live: LiveSnapshot | null;
  board: GameweekLeaderboard;
  history: StoryHistory;
  next: NextEntries | null;
  digest: Digest | null;
}

// Only something this big may ring a phone during a match.
const BIG = 80;
// A story about another team must be bigger than one about you.
const ABOUT_OTHERS = 85;
const ABOUT_ME = 70;
// What is about you comes first.
const ME_FIRST = 10;
const MOST = 12;
// Big, but on its own never the best story of a day.
const MY_NEWS = 88;
// Being first at the end of the day beats everything.
const FIRST = 100;

function findFeed({ live, history, next, digest }: PushFacts, weeks: ReturnType<typeof joinWeeks>, stories: ReturnType<typeof pickStories>, meId: number | null, now: number): LiveFeed | null {
  if (!live) return null;

  try {
    return pickLive(live, weeks, history, stories, meId, now, next, true, digest !== null);
  } catch {
    // As on the page: then there are only the other stories.
    return null;
  }
}

export function pickForPhone(facts: PushFacts, meId: number | null, moment: PushMoment, now: number): PushStory[] {
  const { live, board, history, digest } = facts;
  const weeks = joinWeeks(board, history);
  const known = board.entries.some((entry) => entry.entryId === meId && !entry.hasLeft) ? meId : null;
  const stories = pickStories(weeks, board.gameweekId, getMoment(board), known);
  const feed = findFeed(facts, weeks, stories, known, now);
  const phase = live?.phase ?? null;

  let liveFacts: LiveFacts | null = null;
  try {
    liveFacts = live && gatherLiveFacts(live, weeks, known, now);
  } catch {
    // Then only the stories that do not need them.
  }

  // A player with many goals is my news when he is on my pitch.
  const isMyPlayer = (story: LiveStory) => story.type === "goals" &&
    liveFacts?.me?.squad.some((item) => item.plays && item.player.id === story.players[0]) === true;
  const isMine = (story: LiveStory) => story.mine || (known !== null && story.star === known) || isMyPlayer(story);
  const strength = (story: LiveStory) => story.score + (isMine(story) ? ME_FIRST : 0);

  // First me, then my rival, then who leads, then all the rest.
  const groupOf = (story: LiveStory) => (isMine(story) ? 0 : ABOUT_THE_LEAD.has(story.type) ? 2 : 3);
  const isOn = live !== null && !live.isOld && areMatchesOn(phase);
  const tellMine = (news: MyNews[]): PushStory[] => news.map((item) => ({ ...item, score: MY_NEWS, mine: true }));

  if (moment === "morning") return isOn && liveFacts ? tellMine(findStanding(liveFacts, "my-morning")) : [];

  let found: LiveStory[];

  if (moment === "slot") {
    const finished = weeks.filter((week) => week.isFinal).pop()?.gameweek;
    const season: SeasonAnswer | null = digest && digest.gameweek === finished
      ? {
          gameweek: digest.gameweek, lastDay: digest.lastDay, days: digest.days[digest.days.length - 1] ?? 7,
          stories: pickSeason(digest, known), about: [], pair: null, wanted: null,
        }
      : null;
    const tabs = fillTabs(feed, season, phase, now, stories.main);
    found = [...tabs.mine, ...tabs.league].filter((story) =>
      (story.type === "my-doubts" || ABOUT_ONE_WEEK.has(story.type) || ABOUT_THE_SEASON.has(story.type)) &&
      (BIG_FOR_ALL.has(story.type) || story.score >= (isMine(story) ? ABOUT_ME : ABOUT_OTHERS)) &&
      (isMine(story) || !ONLY_ABOUT_ME.has(story.type)));
  } else {
    // An old answer of FPL, or a gameweek that is over, has no live news.
    if (!feed || !isOn) return [];
    const isLast = moment === "wrap";
    found = [...feed.mine, ...feed.league].filter((story) =>
      (LIVE.has(story.type) && story.score >= BIG) || (isLast && AFTER_THE_LAST_MATCH.has(story.type)));
  }

  const isAbout = (group: number) => (story: LiveStory) => groupOf(story) === group;
  const good = found
    // The strongest first.
    .sort((a, b) => strength(b) - strength(a))
    .filter((story) =>
      // The winner, and "You're first!", are messages of their own.
      !(stories.main?.isWin && story.id === stories.main.id) &&
      !(story.type === "lead-change" && story.star === known) &&
      // I am first, so the fall of the old leader is the same news.
      !(story.type === "fallen-leader" && liveFacts?.race[0]?.entry.entryId === known));
  const tell = (group: number) => good.filter(isAbout(group)).flatMap((story): PushStory[] => {
    const words = tellForPhone(story, liveFacts);
    return words && words.title.length <= LONGEST_TITLE
      ? [{ id: story.id, type: story.type, ...words, score: strength(story), mine: isMine(story) }]
      : [];
  });
  const rivals = moment !== "slot" && liveFacts ? tellMine(findRivals(liveFacts)) : [];

  const mine = tell(0);

  // The last message of the day: first place, then my best news, then my place, and
  // only then a captain who did nothing.
  if (moment === "wrap" && liveFacts) {
    const isQuiet = (story: PushStory) => story.title === QUIET_CAPTAIN;
    const quiet = mine.filter(isQuiet).map((story) => ({ ...story, score: MY_NEWS }));
    const place = quiet.length > 0 ? tellMine(findStanding(liveFacts, "my-place")) : [];
    const first = tellMine(findFirst(liveFacts)).map((story) => ({ ...story, score: FIRST }));
    return [...first, ...mine.filter((story) => !isQuiet(story)), ...rivals, ...place, ...quiet, ...tell(2), ...tell(3)];
  }

  return [...mine, ...rivals, ...tell(2), ...tell(3)].slice(0, MOST + rivals.length);
}
