import { mayBeAdmin, rememberAdmin } from "../adminHint";
import { ApiError, checkAdminAuth, getEntries, getGameweekLeaderboard, getMember, getMonthLeaderboard, getOwners, getSeasonStories, getStoryHistory, getTeams } from "../api";
import { loadHome } from "../live/useHome";
import { NO_HISTORY, joinWeeks, type StoryHistory } from "../stories/weeks";
import type { PeriodLeaderboard } from "../types";
import type { FlyerData } from "./choices";

interface Wish {
  // null is the newest one.
  gameweek: number | null;
  teamId: number | null;
  // The second team of the Compare flyer.
  other: number | null;
  // null is the newest month that is finished.
  month: string | null;
  // The gameweek of the deadline. null is the next one.
  deadline: number | null;
  wantsDeadline: boolean;
  // The id of the story in the link.
  story: string | null;
}

// Everything for the page "Create a flyer", from the same answers of the API as
// the other pages. Only the table must be there. Without another part there are
// simply fewer flyers to choose from.
export async function loadFlyers({ gameweek, teamId, other, month, deadline, wantsDeadline, story }: Wish): Promise<FlyerData> {
  const history = getStoryHistory().catch(() => NO_HISTORY);

  const coming = loadGameweek(gameweek, history);

  const [first, isAdmin, member, monthBoard, firstTeam, compared, owners, season] = await Promise.all([
    coming,
    wantsDeadline || mayBeAdmin() ? askAdmin() : false,
    teamId ? getMember(teamId).catch(() => null) : null,
    history.then((known) => findMonth(known, gameweek, month)).catch(() => null),
    teamId ? getTeams([teamId], gameweek).catch(() => null) : null,
    teamId && other ? getTeams([teamId, other], gameweek).catch(() => null) : null,
    teamId ? coming.then(({ board }) => getOwners(board.gameweekId)).catch(() => null) : null,
    getSeasonStories({ me: teamId, wanted: story, named: true }).catch(() => null),
  ]);

  // The two answers can be from just before and just after a goal. Then we ask
  // for both again.
  const isApart = firstTeam?.gameweekId === first.board.gameweekId &&
    first.board.entries.find((entry) => entry.entryId === teamId)?.sharksPoints !== firstTeam.teams[0]?.sharksPoints;
  const [week, team] = isApart
    ? await Promise.all([loadGameweek(gameweek, history), getTeams([teamId!], gameweek).catch(() => null)])
    : [first, firstTeam];

  const { board, next } = week;
  const closing = deadline ?? next?.gameweekId ?? Math.min(week.newest + 1, 38);
  const entries = isAdmin ? await getEntries(closing).catch(() => null) : null;

  return { ...week, board, isAdmin, member, month: monthBoard, months: listMonths(week.history), entries, team, compared, owners, season };
}

async function askAdmin(): Promise<boolean> {
  try {
    await checkAdminAuth();
    return true;
  } catch (problem) {
    if (problem instanceof ApiError && problem.status === 401) rememberAdmin(false);
    return false;
  }
}

async function loadGameweek(gameweek: number | null, coming: Promise<StoryHistory>) {
  if (gameweek !== null) {
    const [board, history] = await Promise.all([getGameweekLeaderboard(gameweek), coming]);
    const newest = Math.max(gameweek, ...Object.keys(history.months).map(Number));

    // Only the newest gameweek has live stories.
    if (gameweek < newest) {
      return { board, history, weeks: joinWeeks(board, history), live: null, next: null, loadedAt: Date.now(), newest };
    }
  }

  const home = await loadHome(coming);
  const newest = home.board.gameweekId;
  if (gameweek === null || gameweek === newest) return { ...home, newest };

  const board = await getGameweekLeaderboard(gameweek);
  return { ...home, board, weeks: joinWeeks(board, home.history), live: null, next: null, newest };
}

// The order of the gameweeks is also the order of the months.
const listMonths = ({ months }: StoryHistory) => Array.from(new Set(Object.values(months)));

// The month of this gameweek. While that one is not finished, the one before it.
async function findMonth(history: StoryHistory, gameweek: number | null, wanted: string | null): Promise<PeriodLeaderboard | null> {
  if (wanted) return getMonthLeaderboard(wanted);

  const months = listMonths(history);
  const here = gameweek === null ? months.length - 1 : months.indexOf(history.months[gameweek]);
  if (here < 0) return null;

  const board = await getMonthLeaderboard(months[here]);
  return board.isMonthFinal || here === 0 ? board : getMonthLeaderboard(months[here - 1]);
}
