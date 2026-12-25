import { writeMemberStory, findWins } from "../stories/member";
import type { EntryList, Member, Owners, PeriodLeaderboard, TeamsAnswer } from "../types";
import { MY_PITCH } from "./address";
import {
  makeDeadlineFlyer, makeMonthFlyer, makeWeekFlyer, makeWinnerFlyer,
  type Design, type Flyer, type FlyerAnswer,
} from "./facts";
import { makeCompareFlyer, makePitchFlyer, type PitchData } from "./pitch";
import { findPitchChoices, findSeasonChoices, findSeasonStories, findStoryChoices, type Group, type StoryChoice, type StoryData } from "./stories";

// Everything you can choose on the page "Create a flyer".

// These always have the same look, so they have no designs to choose from.
export type FixedId = "my-week" | "compare" | "winner" | "month" | "deadline";

interface FixedChoice {
  id: FixedId;
  group: Group;
  title: string;
  detail: string;
  designs: [];
  // Or the reason why there is none.
  answer: FlyerAnswer;
}

export type Choice = StoryChoice | FixedChoice;

export interface FlyerData extends StoryData {
  newest: number;
  // The team of "About me", when somebody picked one.
  member: Member | null;
  // Every month that has started, oldest first.
  months: string[];
  month: PeriodLeaderboard | null;
  isAdmin: boolean;
  // For the deadline flyer. Only an admin gets this one.
  entries: EntryList | null;
  // The players of "member" in this gameweek. null when we could not get them.
  team: TeamsAnswer | null;
  owners: Owners | null;
  // The two teams of the Compare flyer, when somebody asked for it.
  compared: TeamsAnswer | null;
}

// wanted: this one is in the list even when there is no flyer, so that the page
// can say why.
export function listChoices(data: FlyerData, isMe: boolean, wanted: string | null, now = Date.now()): Choice[] {
  const { board, member, month, entries, history } = data;
  const teamId = member?.entryId ?? null;
  const gameweek = board.gameweekId;

  const fixed: (FixedChoice | null | false)[] = [
    member && {
      id: "my-week", group: "mine", designs: [],
      title: isMe ? "My week" : "The whole week",
      detail: "Points, place and captain.",
      answer: makeWeekFlyer({ board, live: data.live, member }, isMe),
    },
    (data.compared || wanted === "compare") && {
      id: "compare", group: "mine", designs: [],
      title: "Two teams",
      detail: data.compared ? data.compared.teams.map((team) => team.teamName).join(" and ") : "The biggest differences.",
      answer: data.compared
        ? makeCompareFlyer(data.compared)
        : { why: "We cannot show these two teams right now. Please open Compare and choose them again." },
    },
    {
      id: "winner", group: "week", designs: [],
      title: "Winner",
      detail: `Gameweek ${gameweek}, with the next places.`,
      answer: makeWinnerFlyer(board),
    },
    month && {
      id: "month", group: "league", designs: [],
      title: "Manager of the month",
      detail: month.title,
      answer: makeMonthFlyer(month),
    },
    entries && {
      id: "deadline", group: "league", designs: [],
      title: "Deadline",
      detail: `The deadline of gameweek ${entries.gameweekId}.`,
      answer: makeDeadlineFlyer(entries, now),
    },
  ];

  const stories = findStoryChoices(data, teamId);
  // The stories about the whole season belong to the newest gameweek too.
  if (gameweek === data.newest || gameweek === data.season?.gameweek) {
    try {
      stories.push(...findSeasonStories(data, teamId, now));
    } catch (problem) {
      console.warn("The season stories are not possible now.", problem);
    }
  }

  // The season of a team is about now, so it does not belong to an old week.
  const season =
    member && gameweek === data.newest
      ? findSeasonChoices(
          writeMemberStory(member, false, findWins(member.entryId, history.weeks)),
          { entryId: member.entryId, team: member.teamName, person: member.managerName },
          gameweek,
        )
      : [];

  // The pitch of the whole team, without another story.
  const hasPlayers = data.team?.teams.some((team) => team.players.length > 0);
  const pitches: StoryChoice[] = member && (hasPlayers || wanted === MY_PITCH)
    ? [{
        id: MY_PITCH, group: "mine", designs: ["pitch"],
        title: isMe ? "My pitch" : "The pitch",
        detail: "All 11 players with their points.",
        pitch: { entryId: member.entryId, gameweek, stars: () => [] },
        flyer: null,
      }]
    : [];
  if (member && data.team) pitches.push(...findPitchChoices(data.team, data.owners));

  const shown = fixed.filter(
    (choice): choice is FixedChoice => Boolean(choice && (choice.answer.flyer || choice.id === wanted)),
  );

  return (["mine", "week", "league"] as const).flatMap((group) =>
    [...shown, ...pitches, ...stories, ...season].filter((choice) => choice.group === group),
  );
}

const typeOf = (id: string) => id.split(":")[1];

// Finds the story of a link. Stories come and go, so an old link can ask for
// one that is not there any more. Then we take the same kind of story, or the
// first one of the list, and "isOther" says so.
export function findChoice(choices: Choice[], wanted: string | null): { choice: Choice | null; isOther: boolean } {
  const first = choices.find((choice) => !("answer" in choice) || choice.answer.flyer) ?? null;
  if (!wanted) return { choice: first, isOther: false };

  const same = choices.find((choice) => choice.id === wanted);
  if (same) return { choice: same, isOther: false };

  const type = typeOf(wanted);
  const similar = type ? choices.find((choice) => typeOf(choice.id) === type) : undefined;
  return similar ? { choice: similar, isOther: false } : { choice: first, isOther: true };
}

export const findDesign = (choice: StoryChoice, design: Design | null): Design =>
  choice.designs.find((item) => item === design) ?? choice.designs[0];

// The flyer of a choice, in one design. pitch: only for the design "Pitch". null
// while the players are not here yet.
export function makeFlyer(choice: Choice, design: Design | null, pitch: PitchData | null = null): FlyerAnswer | null {
  if ("answer" in choice) return choice.answer;

  const chosen = findDesign(choice, design);
  if (chosen === "pitch" && choice.pitch) return pitch && makePitchFlyer(choice.pitch, pitch, choice.flyer);
  return choice.flyer && { flyer: { ...choice.flyer, design: chosen } };
}

// "gameweek-16-winner"
export function nameFile(choice: Choice, flyer: Flyer): string {
  const name = "answer" in choice ? choice.id : typeOf(choice.id);
  const end = flyer.kind === "story" ? `${name}-${flyer.design}` : flyer.kind === "pitch" && name !== MY_PITCH ? `${name}-pitch` : name === "month" ? "manager-of-the-month" : name;
  return `${flyer.label} ${end}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
