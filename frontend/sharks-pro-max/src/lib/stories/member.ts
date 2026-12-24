import type { Member, MemberWeek } from "../types";
import { gatherFacts, ordinal, pts, unitOf, type StoryWeek } from "./week";
import { markTeam, ME, speak } from "./you";

export interface MemberLine {
  type: string;
  figure: string;
  // What the number counts.
  unit: string;
  headline: string;
  detail: string;
  // When it is about one older gameweek.
  gameweek?: number;
  // The captain it names.
  captain?: string;
}

export interface MemberStory {
  opening: string;
  lines: MemberLine[];
}

const MOST_LINES = 4;

// The season of a team as a short story. isMe: I read about my own team.
// wins: the gameweeks this team won, as far as we know who was in.
export function writeMemberStory(member: Member, isMe: boolean, wins: number[]): MemberStory {
  const name = isMe ? ME : markTeam(member.teamName);
  const weeks = member.weeks.filter((week) => week.note === null && week.sharksPoints !== null);

  if (weeks.length === 0) {
    return { opening: speak(`${name} are just getting started.`)[0], lines: [] };
  }

  return {
    opening: speak(writeOpening(member, name))[0],
    lines: [
      tellWins(wins),
      tellClimb(weeks),
      tellBestWeek(weeks),
      tellHighestPlace(weeks),
      tellCaptain(weeks),
      tellChips(weeks),
    ]
      .filter((line): line is MemberLine => line !== null)
      .slice(0, MOST_LINES),
  };
}

// The gameweeks a team won, as far as we know who was in.
export const findWins = (entryId: number, weeks: StoryWeek[]): number[] =>
  weeks
    .filter((week) => gatherFacts([week], week.gameweek).winners.some((entry) => entry.entryId === entryId))
    .map((week) => week.gameweek);

function writeOpening(member: Member, name: string): string {
  const points = pts(member.seasonPoints ?? 0);
  const rank = member.seasonRank;

  // Nobody needs a big headline about the bottom of the table.
  if (rank === null || rank > member.memberCount - 3) {
    return `${name} have ${points} so far.`;
  }

  return `${name} are ${ordinal(rank)} of ${member.memberCount} with ${points}.`;
}

function tellWins(wins: number[]): MemberLine | null {
  if (wins.length === 0) return null;

  return {
    type: "wins",
    figure: `${wins.length}`,
    unit: wins.length === 1 ? "win" : "wins",
    headline: wins.length === 1 ? "One gameweek win on record." : `${wins.length} gameweek wins on record.`,
    detail:
      wins.length === 1
        ? `First place in gameweek ${wins[0]}.`
        : `The latest was gameweek ${wins[wins.length - 1]}.`,
    gameweek: wins[wins.length - 1],
  };
}

// The season place now, against 4 gameweeks ago.
function tellClimb(weeks: MemberWeek[]): MemberLine | null {
  const before = weeks[weeks.length - 5]?.seasonRank;
  const now = weeks[weeks.length - 1].seasonRank;

  return before && now && before - now >= 3
    ? {
        type: "climb",
        figure: `+${before - now}`,
        unit: "places up",
        headline: `Up ${before - now} places in the season.`,
        detail: `From ${ordinal(before)} to ${ordinal(now)} in the last 4 gameweeks.`,
      }
    : null;
}

function tellBestWeek(weeks: MemberWeek[]): MemberLine | null {
  if (weeks.length < 2) return null;

  const best = Math.max(...weeks.map((week) => week.sharksPoints!));
  // The newest one, when the same score came up twice.
  const week = weeks.filter((item) => item.sharksPoints === best).pop()!;

  return {
    type: "best-week",
    figure: `${best}`,
    unit: unitOf(best),
    headline: `The best week was gameweek ${week.gameweekId}.`,
    detail: week.captainName
      ? `${pts(best)}, with ${week.captainName} as captain.`
      : `${pts(best)}, the highest score of the season so far.`,
    gameweek: week.gameweekId,
    captain: week.captainName ?? undefined,
  };
}

function tellHighestPlace(weeks: MemberWeek[]): MemberLine | null {
  // After one or two gameweeks the places still jump around.
  const settled = weeks.filter((week) => week.gameweekId >= 3 && week.seasonRank !== null);
  if (settled.length < 3) return null;

  const highest = Math.min(...settled.map((week) => week.seasonRank!));
  const last = settled.filter((week) => week.seasonRank === highest).pop()!;
  const isNow = last === settled[settled.length - 1];

  return {
    type: "best-place",
    figure: ordinal(highest),
    unit: "in the season",
    headline: isNow ? `${ordinal(highest)} is the best place so far.` : `The best place so far was ${ordinal(highest)}.`,
    detail: isNow
      ? "No place in the season was better since gameweek 3."
      : `That was in the season, after gameweek ${last.gameweekId}.`,
    gameweek: last.gameweekId,
  };
}

function tellCaptain(weeks: MemberWeek[]): MemberLine | null {
  const counts = new Map<string, number>();
  for (const { captainName } of weeks) {
    if (captainName) counts.set(captainName, (counts.get(captainName) ?? 0) + 1);
  }

  const [first, second] = Array.from(counts).sort((a, b) => b[1] - a[1]);

  return first && first[1] >= 3 && first[1] > (second?.[1] ?? 0)
    ? {
        type: "captain",
        figure: `${first[1]}`,
        unit: "times captain",
        headline: `${first[0]} is the favourite captain.`,
        detail: `Captain in ${first[1]} of ${weeks.length} gameweeks, more than any other player.`,
        captain: first[0],
      }
    : null;
}

function tellChips(weeks: MemberWeek[]): MemberLine | null {
  const total = weeks.reduce(
    (sum, week) => sum + (week.tripleCaptainExtra ?? 0) + (week.benchBoostPoints ?? 0),
    0,
  );

  return total > 0
    ? {
        type: "chips",
        figure: `\u2212${total}`,
        unit: `chip ${unitOf(total)}`,
        headline: `We took off ${pts(total)} from chips.`,
        detail: "Extra points from Triple Captain and Bench Boost do not count here.",
      }
    : null;
}
