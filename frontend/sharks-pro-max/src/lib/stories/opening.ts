import type { LeaderboardEntry } from "../types";
import { bestFirst, listNames, makeNames, ordinal, placeOf, type Moment, type StoryWeek } from "./week";

export interface Opening {
  // The sentence, then the score, which is a button.
  start: string;
  score: string | null;
  note: string | null;
}

// The big sentence at the top of Home, for one person.
export function writeOpening(
  week: StoryWeek,
  me: LeaderboardEntry,
  moment: Moment,
  seasonRank: number | null,
): Opening {
  const name = makeNames(week.entries);
  const say = (start: string, note: string | null = null): Opening => ({
    start: `${name(me.entryId)}, ${start}`,
    score: me.sharksPoints === null ? null : `${me.sharksPoints} point${me.sharksPoints === 1 ? "" : "s"}`,
    note,
  });

  // True after the deadline, and also in the first minutes of the first match.
  if (moment === "before") {
    return {
      start: `${name(me.entryId)}, your gameweek ${week.gameweek} team is set.`,
      score: null,
      note: seasonRank ? `You are ${ordinal(seasonRank)} in the season.` : null,
    };
  }

  if (me.sharksPoints === null) {
    return say("FPL has not sent your score yet.");
  }

  const isFinal = moment === "final";
  const everyone = bestFirst(week.entries);

  if (!week.hasEntries) {
    return say(
      isFinal ? "you scored" : "you have",
      `That is ${ordinal(placeOf(everyone, me))} of ${everyone.length} among everyone. This week's entries are not confirmed yet.`,
    );
  }

  if (!me.isIn) {
    return say(
      isFinal ? "you scored" : "you have",
      `You are not in this week. Among everyone, that is ${ordinal(placeOf(everyone, me))} of ${everyone.length}.`,
    );
  }

  const people = bestFirst(week.entries.filter((entry) => entry.isIn));
  const place = placeOf(people, me);
  const level = people.filter((entry) => entry.sharksPoints === me.sharksPoints && entry !== me);

  if (place === 1 && level.length > 0) {
    // Three or more people would make the sentence too long.
    const others = level.length > 2 ? `${level.length} others` : listNames(level.map((entry) => name(entry.entryId)));
    return say(isFinal ? `you share the win with ${others}, on` : `you share the lead with ${others}, on`);
  }

  if (place === 1) {
    const next = people[1];
    const gap = next ? me.sharksPoints - next.sharksPoints! : 0;
    const by = next ? ` by ${gap}` : "";
    return say(isFinal ? `you won gameweek ${week.gameweek}${by}, with` : `you are in front${by}, with`);
  }

  const shared = level.length > 0 ? "joint " : "";
  const isLast = place + level.length === people.length;
  return say(
    `you ${isFinal ? "finished" : "are"} ${shared}${ordinal(place)} of ${people.length} with`,
    isLast && isFinal ? "Next week starts from zero." : null,
  );
}
