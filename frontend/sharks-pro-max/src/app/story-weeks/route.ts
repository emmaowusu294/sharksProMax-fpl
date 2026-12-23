import { NextResponse, type NextRequest } from "next/server";
import { API_ORIGIN } from "@/lib/api-origin";
import type { StoryHistory } from "@/lib/stories/weeks";
import type { Gameweek, GameweekLeaderboard, Fixture, Member, PeriodLeaderboard } from "@/lib/types";

// Collects every finished gameweek for the stories, in one answer.
//
// Next.js keeps each answer from the API for a few minutes and shares it, so
// 50 visitors do not cause 50 times the work. When an admin ticks the entries
// of an old gameweek, its stories change by themselves within 5 minutes.

const FIVE_MINUTES = 300;
const ONE_HOUR = 3600;

async function read<T>(path: string, seconds: number): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`, { next: { revalidate: seconds } });

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }

  return response.json();
}

// Runs the work 4 at a time, so we never flood the API.
async function inTurns<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];

  for (let i = 0; i < items.length; i += 4) {
    results.push(...(await Promise.all(items.slice(i, i + 4).map(work))));
  }

  return results;
}

async function getKickOffs(): Promise<StoryHistory["kickOffs"]> {
  // Only the gameweeks around Christmas and New Year have stories about dates.
  const gameweeks = await read<Gameweek[]>("/api/gameweeks", FIVE_MINUTES);
  const festive = gameweeks.filter(({ deadlineTime }) => {
    const day = deadlineTime.slice(5, 10);
    return day >= "12-19" || day <= "01-02";
  });

  const days = await inTurns(festive, async ({ id }) => {
    const fixtures = await read<Fixture[]>(`/api/gameweeks/${id}/fixtures`, ONE_HOUR);
    const times = fixtures.flatMap((fixture) => fixture.kickoffTime ?? []).sort();
    // Only the first match of each day.
    const first = times.filter((time, index) => time.slice(0, 10) !== times[index - 1]?.slice(0, 10));
    return [id, first] as const;
  });

  return Object.fromEntries(days);
}

async function getHistory(): Promise<StoryHistory> {
  const newest = await read<GameweekLeaderboard>("/api/gameweeks/leaderboard", 60);
  const ids = Array.from({ length: newest.gameweekId }, (_, index) => index + 1);

  const boards = (
    await inTurns(ids, (id) => read<GameweekLeaderboard>(`/api/gameweeks/${id}/leaderboard`, FIVE_MINUTES))
  ).filter((board) => board.gameweekId < newest.gameweekId || !board.isProvisional);

  // One missing score would make the season totals wrong, so then we tell no
  // stories about the past at all.
  if (boards.some((board) => board.isProvisional)) {
    throw new Error("An old gameweek is not complete");
  }

  const season = await read<PeriodLeaderboard>("/api/leaderboards/season", FIVE_MINUTES);

  const months: StoryHistory["months"] = {};
  for (const board of await inTurns(season.months, (name) =>
    read<PeriodLeaderboard>(`/api/leaderboards/months/${encodeURIComponent(name)}`, FIVE_MINUTES),
  )) {
    for (let id = board.firstGameweek; id <= board.lastGameweek; id++) {
      months[id] = board.title;
    }
  }

  // Someone who started fresh has 0 for old weeks in the season table, even if
  // the gameweek table still shows the old score.
  const lateMembers = await inTurns(
    season.entries.filter((entry) => entry.note !== null),
    (entry) => read<Member>(`/api/members/${entry.entryId}`, FIVE_MINUTES),
  );

  return {
    months,
    // Without the dates we only miss the Christmas stories.
    kickOffs: await getKickOffs().catch(() => ({})),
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
    })),
  };
}

export async function GET(request: NextRequest) {
  // Looking at the request tells Next.js to run this for every visit, and not
  // once while the website is being built.
  request.headers.get("accept");

  try {
    const history = await getHistory();
    history.weeks.forEach((week) => (week.kickOffs = history.kickOffs[week.gameweek] ?? []));

    return NextResponse.json(history, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // The pages still work without the past, with fewer stories.
    return NextResponse.json({ message: "The older gameweeks are not available." }, { status: 503 });
  }
}
