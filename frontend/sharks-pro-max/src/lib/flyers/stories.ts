import { pickLive, type LiveStory } from "../live/pick";
import { signed } from "../scores";
import { findDay, showUntil, staysTrue, type SeasonAnswer } from "../season/answer";
import type { SeasonStory } from "../season/pick";
import type { MemberStory } from "../stories/member";
import { pickStories, type MainStory, type Story } from "../stories/pick";
import { unitOf, type StoryWeek } from "../stories/week";
import { getMoment, type StoryHistory } from "../stories/weeks";
import { plain } from "../stories/you";
import type { GameweekLeaderboard, LiveSnapshot, NextEntries, Owners, TeamsAnswer } from "../types";
import { canBeFlyer } from "./allowed";
import { findPitchStories } from "../pitch/stories";
import { findStars, type PitchWish } from "./pitch";
import { notFinal, type Design, type StoryFlyer, type Team } from "./facts";

// The stories of the app as flyers. It uses the same picker as the pages, so a
// flyer can only tell what the app tells, with the same numbers.

export interface StoryData {
  board: GameweekLeaderboard;
  weeks: StoryWeek[];
  history: StoryHistory;
  // These three only for the newest gameweek.
  live: LiveSnapshot | null;
  next: NextEntries | null;
  loadedAt: number;
  // The stories about the whole season. null when they are off.
  season: SeasonAnswer | null;
}

export type Group = "mine" | "week" | "league";

export interface StoryChoice {
  id: string;
  group: Group;
  // The story in plain words, for the list.
  title: string;
  detail: string;
  // The best one first.
  designs: Design[];
  // The team of the design "Pitch". null: this story has no pitch.
  pitch: PitchWish | null;
  // null: only a pitch, without a story.
  flyer: Omit<StoryFlyer, "design"> | null;
}

// About the season, the month or the next gameweek, and not about this week.
const LEAGUE = new Set([
  "new-season-leader", "new-month-leader", "season-gap-closing", "season-gap-growing", "climber", "good-run", "milestone",
  "halfway", "final-day", "boxing-day", "new-year", "most-owned", "split", "doubt", "next-match",
]);

type AnyStory = Pick<Story, "id" | "type" | "headline" | "detail" | "figure" | "unit" | "duel"> & {
  stars: number[];
  isMine: boolean;
  isWin: boolean;
  players: number[];
  label: string | null;
  look: LiveStory["look"] | null;
};

export const fromLive = (story: LiveStory): AnyStory => ({
  ...story, stars: story.star === null ? [] : [story.star], isMine: story.mine, isWin: false,
});
export const fromWeek = (story: Story | MainStory): AnyStory => ({
  ...story, isMine: false, isWin: "isWin" in story && story.isWin, players: [], label: null, look: null,
});

// Every story of one gameweek. teamId: whose stories come first.
export function findStoryChoices(data: StoryData, teamId: number | null): StoryChoice[] {
  const { board, weeks, history, live, next, loadedAt } = data;
  const moment = getMoment(board);

  // Without "you", because other people read a flyer.
  const { main, shorts } = pickStories(weeks, board.gameweekId, moment);
  const found = [...(main ? [main] : []), ...shorts].map(fromWeek);

  if (live) {
    try {
      const pageStories = pickStories(weeks, board.gameweekId, moment, teamId);
      const feed = pickLive(live, weeks, history, pageStories, teamId, loadedAt, next, false, data.season !== null);
      found.push(...[...feed.mine, ...feed.league].map(fromLive));
    } catch (problem) {
      // The other stories are still there.
      console.warn("Live stories are not possible now.", problem);
    }
  }

  const known = new Set<string>();
  return found
    .filter((story) => canBeFlyer(story) && !known.has(story.id) && known.add(story.id))
    .map((story) => makeChoice(story, data, teamId));
}

export function makeChoice(story: AnyStory, { board, live, weeks }: StoryData, teamId: number | null): StoryChoice {
  const gameweek = Number(story.id.split(":")[0]);
  const isThisWeek = gameweek === board.gameweekId;
  const isMine = story.isMine || (teamId !== null && story.stars.length === 1 && story.stars[0] === teamId);

  const nameOf = (entryId: number): Team => {
    const entry =
      board.entries.find((item) => item.entryId === entryId) ??
      weeks.flatMap((week) => week.entries).find((item) => item.entryId === entryId);
    return { team: entry?.teamName ?? `Team ${entryId}`, person: entry?.managerName ?? "" };
  };

  // A win has its score below the story, and on a flyer that is the number.
  const winner = story.isWin ? board.entries.find((entry) => entry.entryId === story.stars[0]) : undefined;
  const score = winner?.sharksPoints ?? null;
  const figure = story.figure ?? (score === null ? null : signed(score));
  const unit = story.figure !== null || score === null ? story.unit : `${unitOf(score)}${story.stars.length > 1 ? " each" : ""}`;

  const duel = story.duel?.length === 2 ? story.duel : null;
  const most = duel && Math.max(...duel.map((side) => side.value));

  // One team, in this gameweek. A story about the next one has no pitch: a new
  // team stays secret until the deadline.
  const owner = isMine ? teamId : story.stars.length === 1 ? story.stars[0] : null;
  const pitch = owner !== null && isThisWeek
    ? { entryId: owner, gameweek, stars: findStars(story.type, story.players) }
    : null;

  return {
    id: story.id,
    pitch,
    group: isMine ? "mine" : !isThisWeek || LEAGUE.has(story.type) ? "league" : "week",
    title: plain(story.headline),
    detail: plain(story.detail),
    designs: [...findDesigns(story, figure, duel !== null), ...(pitch ? ["pitch" as const] : [])],
    flyer: {
      kind: "story",
      label: `Gameweek ${gameweek}`,
      warning: isThisWeek && board.isProvisional ? notFinal(live?.updatedAt ?? board.lastUpdated) : null,
      tag: makeTag(story, isMine ? nameOf(teamId!) : null),
      headline: story.headline,
      detail: story.detail,
      figure,
      unit,
      sides:
        duel?.map((side) => ({
          ...nameOf(side.entryId),
          value: signed(side.value),
          unit: side.unit,
          step: side.value === most ? 1 : 2,
          isMe: isMine && side.entryId === teamId,
        })) ?? null,
      heroes: isMine ? [nameOf(teamId!).team] : story.isWin ? story.stars.map((id) => nameOf(id).team) : [],
      tone: isMine ? "mine" : story.isWin ? "win" : figure?.startsWith("\u2212") ? "off" : "calm",
    },
  };
}

// What fits on a pitch best: a player who stayed, sat on the bench, or came from
// a favourite club.
const PITCH_FIRST = new Set(["loyalty", "regret", "bold", "clubs"]);

// The stories about the whole season that are out already, and the one of the
// link, which can come from the page of a team or from Compare.
export function findSeasonStories(data: StoryData, teamId: number | null, now: number): StoryChoice[] {
  const { season, board } = data;
  if (!season) return [];

  const out = showUntil(season.stories, Math.max(1, findDay(season, now)));
  const shown = board.gameweekId === season.gameweek ? out : out.filter(staysTrue);
  const { wanted } = season;
  const stories = wanted && !shown.some((story) => story.id === wanted.id) ? [wanted, ...shown] : shown;
  return stories.map((story) => makeSeasonChoice(story, data, teamId));
}

function makeSeasonChoice(story: SeasonStory, data: StoryData, teamId: number | null): StoryChoice {
  const choice = makeChoice(fromLive(story), data, teamId);
  // Two teams stand side by side. One team can show its whole pitch, always of a
  // finished gameweek.
  const pitch = story.about.length === 1
    ? { entryId: story.about[0], gameweek: story.gameweek, stars: () => story.players }
    : null;
  const others = choice.designs.filter((design) => design !== "pitch");
  const isBest = pitch && story.players.length > 0 && PITCH_FIRST.has(story.family);

  return {
    ...choice,
    group: story.mine ? "mine" : "league",
    pitch,
    designs: isBest ? ["pitch", ...others] : pitch ? [...others, "pitch"] : others,
  };
}

// Whose story it is, when the words do not say it. For the others: the match or
// the subject, as on the page.
function makeTag(story: AnyStory, owner: Team | null): string | null {
  if (!owner) return story.label;
  const isNamed = plain(`${story.headline} ${story.detail}`).includes(owner.team);
  return isNamed ? owner.person || null : [owner.team, owner.person].filter(Boolean).join(", ");
}

// The best one first. Two teams side by side is the best picture, unless the
// number is what the story is about.
function findDesigns(story: AnyStory, figure: string | null, hasTwoTeams: boolean): Design[] {
  const versus: Design[] = hasTwoTeams ? ["versus"] : [];
  const number: Design[] = figure ? ["number"] : [];

  return [...(story.look === "number" ? [...number, ...versus] : [...versus, ...number]), "headline"];
}

// The lines about the season on the page of a team. They do not say whose
// season it is, so the flyer does.
export function findSeasonChoices(story: MemberStory, owner: Team & { entryId: number }, gameweek: number): StoryChoice[] {
  return story.lines.map((line) => ({
    id: `${gameweek}:season-${line.type}:member`,
    group: "mine",
    title: line.headline,
    detail: line.detail,
    designs: ["number", "headline", "pitch"],
    // "The best week was gameweek 7" shows the pitch of gameweek 7.
    pitch: { entryId: owner.entryId, gameweek: line.gameweek ?? gameweek, stars: findStars(line.type, [], line.captain) },
    flyer: {
      kind: "story",
      label: `Gameweek ${gameweek}`,
      warning: null,
      tag: [owner.team, owner.person].filter(Boolean).join(", "),
      headline: line.headline,
      detail: line.detail,
      figure: line.figure,
      unit: line.unit,
      sides: null,
      heroes: [],
      tone: "mine",
    },
  }));
}

// What the players of one team did, as stories. Here the pitch comes first.
export function findPitchChoices({ gameweekId, isFinal, updatedAt, teams }: TeamsAnswer, owners: Owners | null): StoryChoice[] {
  return teams.slice(0, 1).flatMap((team) =>
    findPitchStories(team, gameweekId, isFinal, owners).map((story) => ({
      id: story.id,
      group: "mine" as const,
      title: plain(story.headline),
      detail: plain(story.detail),
      designs: ["pitch" as const, "number" as const, "headline" as const],
      pitch: { entryId: team.entryId, gameweek: gameweekId, stars: () => story.players },
      flyer: {
        kind: "story" as const,
        label: `Gameweek ${gameweekId}`,
        warning: isFinal ? null : notFinal(updatedAt),
        tag: team.managerName || null,
        headline: story.headline,
        detail: story.detail,
        figure: story.figure,
        unit: story.unit,
        sides: null,
        heroes: [team.teamName],
        tone: "mine" as const,
      },
    })),
  );
}
