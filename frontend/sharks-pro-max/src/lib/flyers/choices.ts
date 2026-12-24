import { writeMemberStory, findWins } from "../stories/member";
import type { EntryList, Member, PeriodLeaderboard } from "../types";
import {
  makeDeadlineFlyer, makeMonthFlyer, makeWeekFlyer, makeWinnerFlyer,
  type Design, type Flyer, type FlyerAnswer, type StoryFlyer,
} from "./facts";
import { findSeasonChoices, findStoryChoices, type Group, type StoryChoice, type StoryData } from "./stories";

// Everything you can choose on the page "Create a flyer".

// These always have the same look, so they have no designs to choose from.
export const FIXED = ["my-week", "winner", "month", "deadline"] as const;
export type FixedId = (typeof FIXED)[number];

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
}

export const isFixed = (id: string | null): id is FixedId => FIXED.some((item) => item === id);

// wanted: this one is in the list even when there is no flyer, so that the page
// can say why.
export function listChoices(data: FlyerData, isMe: boolean, wanted: string | null, now = Date.now()): Choice[] {
  const { board, member, month, entries, history } = data;
  const teamId = member?.entryId ?? null;
  const gameweek = board.gameweekId;

  const fixed: (FixedChoice | null)[] = [
    member && {
      id: "my-week", group: "mine", designs: [],
      title: isMe ? "My week" : "The whole week",
      detail: "Points, place and captain.",
      answer: makeWeekFlyer({ board, live: data.live, member }, isMe),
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
  // The season of a team is about now, so it does not belong to an old week.
  const season =
    member && gameweek === data.newest
      ? findSeasonChoices(
          writeMemberStory(member, false, findWins(member.entryId, history.weeks)),
          { team: member.teamName, person: member.managerName },
          gameweek,
        )
      : [];

  const shown = fixed.filter(
    (choice): choice is FixedChoice => choice !== null && (choice.answer.flyer !== undefined || choice.id === wanted),
  );

  return (["mine", "week", "league"] as const).flatMap((group) =>
    [...shown, ...stories, ...season].filter((choice) => choice.group === group),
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

// The flyer of a choice, in one design.
export function makeFlyer(choice: Choice, design: Design | null): FlyerAnswer {
  if ("answer" in choice) return choice.answer;

  const flyer: StoryFlyer = {
    ...choice.flyer,
    design: choice.designs.find((item) => item === design) ?? choice.designs[0],
  };
  return { flyer };
}

// "gameweek-16-winner"
export function nameFile(choice: Choice, flyer: Flyer): string {
  const name = "answer" in choice ? choice.id : typeOf(choice.id);
  const end = flyer.kind === "story" ? `${name}-${flyer.design}` : name === "month" ? "manager-of-the-month" : name;
  return `${flyer.label} ${end}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
