import "server-only";

import { API_ORIGIN } from "./api-origin";
import { cleanNames } from "./names";
import type { StoryHistory } from "./stories/weeks";
import type { Fixture, Gameweek, GameweekLeaderboard, Member, PeriodLeaderboard } from "./types";

// Collects every finished gameweek for the stories, in one answer.
//
// Next.js keeps each answer from the API for a few minutes and shares it, so
// 50 visitors do not cause 50 times the work.

const FIVE_MINUTES = 300;
const ONE_HOUR = 3600;

//
// "version" changes when an admin changes the members, the entries or the saved
// scores. It is part of the address, so from then on nothing old is used.
export async function read<T>(path: string, seconds: number, version: string): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}?v=${version}`, { next: { revalidate: seconds } });

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }

  // The same cleaning as in api.ts, for the stories that our server writes.
  return JSON.parse(await response.text(), cleanNames) as T;
}

// Asked on every visit, and never kept.
export async function readVersion(): Promise<string> {
  const response = await fetch(`${API_ORIGIN}/api/seasons/facts-version`, { cache: "no-store" });

  // An older API does not have it. Then the answers live for 5 minutes.
  return response.ok ? (await response.json()).version : "";
}

// Runs the work 4 at a time, so we never flood the API.
async function inTurns<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];

  for (let i = 0; i < items.length; i += 4) {
    results.push(...(await Promise.all(items.slice(i, i + 4).map(work))));
  }

  return results;
}

async function getKickOffs(version: string): Promise<StoryHistory["kickOffs"]> {
  // Only the gameweeks around Christmas and New Year have stories about dates.
  const gameweeks = await read<Gameweek[]>("/api/gameweeks", FIVE_MINUTES, version);
  const festive = gameweeks.filter(({ deadlineTime }) => {
    const day = deadlineTime.slice(5, 10);
    return day >= "12-19" || day <= "01-02";
  });

  const days = await inTurns(festive, async ({ id }) => {
    const fixtures = await read<Fixture[]>(`/api/gameweeks/${id}/fixtures`, ONE_HOUR, version);
    const times = fixtures.flatMap((fixture) => fixture.kickoffTime ?? []).sort();
    // Only the first match of each day.
    const first = times.filter((time, index) => time.slice(0, 10) !== times[index - 1]?.slice(0, 10));
    return [id, first] as const;
  });

  return Object.fromEntries(days);
}

async function collect(version: string): Promise<StoryHistory> {
  const newest = await read<GameweekLeaderboard>("/api/gameweeks/leaderboard", 60, version);
  const ids = Array.from({ length: newest.gameweekId }, (_, index) => index + 1);

  const boards = (
    await inTurns(ids, (id) => read<GameweekLeaderboard>(`/api/gameweeks/${id}/leaderboard`, FIVE_MINUTES, version))
  ).filter((board) => board.gameweekId < newest.gameweekId || !board.isProvisional);

  // One missing score would make the season totals wrong, so then we tell no
  // stories about the past at all.
  if (boards.some((board) => board.isProvisional)) {
    throw new Error("An old gameweek is not complete");
  }

  const season = await read<PeriodLeaderboard>("/api/leaderboards/season", FIVE_MINUTES, version);

  const months: StoryHistory["months"] = {};
  const monthIds: Record<number, number[]> = {};
  for (const board of await inTurns(season.months, (name) =>
    read<PeriodLeaderboard>(`/api/leaderboards/months/${encodeURIComponent(name)}`, FIVE_MINUTES, version),
  )) {
    for (let id = board.firstGameweek; id <= board.lastGameweek; id++) {
      months[id] = board.title;
      // Only a finished month says which gameweeks counted.
      if (board.entries.some((entry) => entry.zeroGameweeks)) {
        monthIds[id] = board.entries.filter((entry) => !entry.zeroGameweeks?.includes(id)).map((entry) => entry.entryId);
      }
    }
  }

  // Someone who started fresh has 0 for old weeks in the season table, even if
  // the gameweek table still shows the old score.
  const lateMembers = await inTurns(
    season.entries.filter((entry) => entry.note !== null),
    (entry) => read<Member>(`/api/members/${entry.entryId}`, FIVE_MINUTES, version),
  );

  return {
    months,
    // Without the dates we only miss the Christmas stories.
    kickOffs: await getKickOffs(version).catch(() => ({})),
    weeks: boards.map((board) => ({
      gameweek: board.gameweekId,
      month: months[board.gameweekId] ?? "",
      kickOffs: [],
      isFinal: true,
      hasEntries: board.hasEntries,
      entries: board.entries,
      zeros: lateMembers
        .filter((member) => member.weeks.some((week) => week.gameweekId === board.gameweekId && week.note !== null))
        .map((member) => member.entryId),
      monthIds: monthIds[board.gameweekId],
    })),
  };
}

export async function getHistory(): Promise<StoryHistory> {
  let version = await readVersion();
  let history = await collect(version);

  // Something changed while we were collecting, so a part can be from before.
  const now = await readVersion();
  if (now !== version) {
    version = now;
    history = await collect(version);
  }

  history.weeks.forEach((week) => (week.kickOffs = history.kickOffs[week.gameweek] ?? []));
  return history;
}
