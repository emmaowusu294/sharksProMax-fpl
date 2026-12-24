import type { LeaderboardEntry } from "../types";
import { addUpSeason, bestFirst, listTeams, makeNames, ordinal, placeOf, type Moment, type StoryWeek } from "./week";
import { markTeam, speak } from "./you";

export interface Opening {
  // "Red City, you are 15th in the season."
  title: string;
  // How this gameweek goes, then the score, which is a button.
  start: string;
  score: string | null;
  note: string | null;
}

// The words at the top of Home, for one team. "weeks" ends with this gameweek.
export function writeOpening(weeks: StoryWeek[], me: LeaderboardEntry, moment: Moment): Opening {
  const week = weeks[weeks.length - 1];
  const name = markTeam(me.teamName);
  const place = findSeasonPlace(weeks, me.entryId);
  const { start, score, note } = writeWeek(week, me, moment);

  return {
    title: place ? `${name}, you are ${place} in the season.` : `Hello, ${name}.`,
    start: speak(start)[0],
    score: score ? `${me.sharksPoints} point${me.sharksPoints === 1 ? "" : "s"}` : null,
    note,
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

function writeWeek(week: StoryWeek, me: LeaderboardEntry, moment: Moment) {
  const name = makeNames(week.entries);
  const say = (start: string, note: string | null = null) => ({ start, score: true, note });
  const only = (start: string) => ({ start, score: false, note: null });

  // True after the deadline, and also in the first minutes of the first match.
  if (moment === "before") return only(`Your gameweek ${week.gameweek} team is set.`);
  if (me.sharksPoints === null) return only("FPL has not sent your score yet.");

  const isFinal = moment === "final";
  const everyone = bestFirst(week.entries);
  const place = `${ordinal(placeOf(everyone, me))} of ${everyone.length}`;

  if (!week.hasEntries) {
    return say(
      isFinal ? "You scored" : "You have",
      `That is ${place} among everyone. This week's entries are not confirmed yet.`,
    );
  }

  if (!me.isIn) {
    return say(
      isFinal ? "You scored" : "You have",
      `${isFinal ? `You were not in for gameweek ${week.gameweek}` : "You are not in this week"}. Among everyone, that is ${place}.`,
    );
  }

  const people = bestFirst(week.entries.filter((entry) => entry.isIn));
  const rank = placeOf(people, me);
  const level = people.filter((entry) => entry.sharksPoints === me.sharksPoints && entry.entryId !== me.entryId);

  if (rank === 1 && level.length > 0) {
    // Three or more teams would make the sentence too long.
    const others = level.length > 2 ? `${level.length} others` : listTeams(level.map((entry) => name(entry.entryId)));
    return say(isFinal ? `You share the gameweek ${week.gameweek} win with ${others}, on` : `You share the lead with ${others}, on`);
  }

  if (rank === 1) {
    const next = people[1];
    const by = next ? ` by ${me.sharksPoints - next.sharksPoints!}` : "";
    return say(isFinal ? `You won gameweek ${week.gameweek}${by}, with` : `You are in front${by}, with`);
  }

  const isLast = rank + level.length === people.length;
  return say(
    `You ${isFinal ? "finished" : "are"} ${level.length > 0 ? "joint " : ""}${ordinal(rank)} of ${people.length}${isFinal ? ` in gameweek ${week.gameweek}` : ""} with`,
    isLast && isFinal ? "Next week starts from zero." : null,
  );
}
