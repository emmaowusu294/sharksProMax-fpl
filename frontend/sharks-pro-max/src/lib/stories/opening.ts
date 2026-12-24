import type { LeaderboardEntry } from "../types";
import { addUpSeason, bestFirst, listTeams, makeNames, ordinal, placeOf, type Moment, type StoryWeek } from "./week";
import { markTeam, speak } from "./you";

export interface Opening {
  // "Red City, 7th of 10 this week"
  title: string;
  points: number | null;
  // Only when the place needs an explanation.
  note: string | null;
  // "15th in the season"
  season: string | null;
}

// The words at the top of Home, for one team. "weeks" ends with this gameweek.
export function writeOpening(weeks: StoryWeek[], me: LeaderboardEntry, moment: Moment): Opening {
  const place = findSeasonPlace(weeks, me.entryId);
  const { text, note = null, points = me.sharksPoints } = writeWeek(weeks[weeks.length - 1], me, moment);

  return {
    title: speak(`${markTeam(me.teamName)}, ${text}`)[0],
    points,
    note,
    season: place && `${place} in the season`,
  };
}

// null when we do not have every gameweek. A wrong place is worse than none.
function findSeasonPlace(weeks: StoryWeek[], entryId: number): string | null {
  if (weeks.length !== weeks[weeks.length - 1].gameweek) return null;

  const season = addUpSeason(weeks);
  const mine = season.find((row) => row.entryId === entryId);
  if (!mine) return null;

  const isShared = season.filter((row) => row.rank === mine.rank).length > 1;
  return `${isShared ? "joint " : ""}${ordinal(mine.rank)}`;
}

function writeWeek(
  week: StoryWeek,
  me: LeaderboardEntry,
  moment: Moment,
): { text: string; note?: string; points?: null } {
  // The pitch below says why, for example that somebody joined later.
  if (me.note !== null) return { text: "no points this week", points: null };
  // True after the deadline, and also in the first minutes of the first match.
  if (moment === "before") return { text: "your team is set", points: null };
  const isFinal = moment === "final";
  if (me.sharksPoints === null) return { text: isFinal ? "no points this week" : "no points yet" };

  if (!me.isIn) {
    const everyone = bestFirst(week.entries);
    return {
      text: `${sayPlace(everyone, me)} this week`,
      note: !week.hasEntries
        ? "This is your place among everyone."
        : `You ${isFinal ? "were" : "are"} not in. This is your place among everyone.`,
    };
  }

  const people = bestFirst(week.entries.filter((entry) => entry.isIn));
  const isFirst = placeOf(people, me) === 1;

  if (isFirst && isFinal) {
    const level = levelWith(people, me);
    const name = makeNames(week.entries);
    // Three or more teams would make the sentence too long.
    const others = level.length > 2 ? `${level.length} others` : listTeams(level.map((entry) => name(entry.entryId)));

    return { text: level.length > 0 ? `you share the win with ${others}` : "you won this week!" };
  }

  return { text: `${sayPlace(people, me)} this week` };
}

const levelWith = (people: LeaderboardEntry[], me: LeaderboardEntry) =>
  people.filter((entry) => entry.sharksPoints === me.sharksPoints && entry.entryId !== me.entryId);

// "joint 7th of 10"
const sayPlace = (people: LeaderboardEntry[], me: LeaderboardEntry) =>
  `${levelWith(people, me).length > 0 ? "joint " : ""}${ordinal(placeOf(people, me))} of ${people.length}`;
