import type {
  Gameweek,
  GameweekLeaderboard,
  FplLeagueManager,
  Fixture,
  AdminLoginPayload,
  AdminAuthResponse,
  AdminMember,
  Correction,
  EntryList,
  LiveSnapshot,
  Member,
  NextEntries,
  Owners,
  PeriodLeaderboard,
  SavedGameweek,
  SeasonBreak,
  TeamsAnswer,
  Winners,
} from "./types";
import { cleanNames } from "./names";
import { seasonAddress, type SeasonAnswer, type SeasonQuestion } from "./season/answer";
import type { StoryHistory } from "./stories/weeks";

// These calls go to our own website, for example /api/gameweeks.
// src/middleware.ts passes them on to the real API.

class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("We couldn't reach the Sharks Pro Max server.");
  }

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";

    try {
      const body = await response.json();

      if (body?.errors) {
        const errors = Object.values(body.errors)
          .flat()
          .filter((error): error is string => typeof error === "string");

        if (errors.length > 0) {
          message = errors.join(" ");
        }
      } else if (typeof body?.message === "string") {
        message = body.message;
      } else if (typeof body?.title === "string") {
        message = body.title;
      }
    } catch {
      // Response had no JSON body.
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  // One place that cleans the names, so every page shows them the same way.
  return JSON.parse(await response.text(), cleanNames) as T;
}

export function getCurrentGameweek(): Promise<Gameweek> {
  return request<Gameweek>("/api/gameweeks/current");
}

export function getGameweeks(): Promise<Gameweek[]> {
  return request<Gameweek[]>("/api/gameweeks");
}

// All finished gameweeks, for the stories. This one is answered by our own
// website, see app/story-weeks/route.ts.
export function getStoryHistory(): Promise<StoryHistory> {
  return request<StoryHistory>("/story-weeks");
}

// The stories about the whole season. null means that they are switched off or
// not possible. Also from our own website, see app/season-stories/route.ts.
export async function getSeasonStories(question: SeasonQuestion): Promise<SeasonAnswer | null> {
  return (await request<SeasonAnswer | undefined>(seasonAddress(question))) ?? null;
}

// What is happening right now. null means that live stories are switched off or
// not possible, and then the page uses its other stories.
export async function getLive(): Promise<LiveSnapshot | null> {
  return (await request<LiveSnapshot | undefined>("/api/gameweeks/live")) ?? null;
}

// Who is in for the next gameweek, so far.
export function getNextEntries(): Promise<NextEntries> {
  return request<NextEntries>("/api/gameweeks/next/entries");
}

// Without a gameweek you get the newest one.
export function getGameweekLeaderboard(
  gameweek?: number,
): Promise<GameweekLeaderboard> {
  return request<GameweekLeaderboard>(
    gameweek
      ? `/api/gameweeks/${gameweek}/leaderboard`
      : "/api/gameweeks/leaderboard",
  );
}

export function getSeasonLeaderboard(): Promise<PeriodLeaderboard> {
  return request<PeriodLeaderboard>("/api/leaderboards/season");
}

export function getMonthLeaderboard(month: string): Promise<PeriodLeaderboard> {
  return request<PeriodLeaderboard>(
    `/api/leaderboards/months/${encodeURIComponent(month)}`,
  );
}

export function getMember(entryId: number): Promise<Member> {
  return request<Member>(`/api/members/${entryId}`);
}

// The players of one or two teams. Without a gameweek you get the newest one.
// null means that it is switched off.
export async function getTeams(entryIds: number[], gameweek?: number | null): Promise<TeamsAnswer | null> {
  const ids = entryIds.map((id) => `entryIds=${id}`).join("&");
  const path = gameweek ? `/api/gameweeks/${gameweek}/teams` : "/api/gameweeks/teams";

  return (await request<TeamsAnswer | undefined>(`${path}?${ids}`)) ?? null;
}

// null when the API cannot tell right now.
export async function getOwners(gameweek: number): Promise<Owners | null> {
  return (await request<Owners | undefined>(`/api/gameweeks/${gameweek}/owners`)) ?? null;
}

// Without a season you get the newest one.
export function getWinners(season?: string | null): Promise<Winners> {
  return request<Winners>(`/api/seasons/winners${season ? `?season=${encodeURIComponent(season)}` : ""}`);
}

// null while a season is being played.
export async function getSeasonBreak(): Promise<SeasonBreak | null> {
  return (await request<SeasonBreak | undefined>("/api/seasons/break")) ?? null;
}

export function askToJoin(entryId: number): Promise<{ message: string }> {
  return request<{ message: string }>("/api/members/join", {
    method: "POST",
    body: JSON.stringify({ entryId }),
  });
}

export function getFplLeagueManagers(): Promise<FplLeagueManager[]> {
  return request<FplLeagueManager[]>("/api/fpl/managers");
}

export function getFixtures(gameweek: number): Promise<Fixture[]> {
  return request<Fixture[]>(`/api/gameweeks/${gameweek}/fixtures`);
}

// Admin login

export function loginAdmin(
  data: AdminLoginPayload,
): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify(data),
    credentials: "same-origin",
  });
}

export function checkAdminAuth(): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/me", {
    credentials: "same-origin",
  });
}

export function logoutAdmin(): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/logout", {
    method: "POST",
    credentials: "same-origin",
  });
}

// Admin pages. The browser sends the login cookie by itself,
// because these calls go to our own website.

export function getAdminMembers(): Promise<AdminMember[]> {
  return request<AdminMember[]>("/api/admin/members");
}

// startFresh is only for someone who was a member before.
export function approveMember(id: string, startFresh = false): Promise<void> {
  return request<void>(
    `/api/admin/members/${id}/approve?startFresh=${startFresh}`,
    { method: "POST" },
  );
}

// Says no to someone who asked to join. They can ask again.
export function refuseMember(id: string): Promise<void> {
  return request<void>(`/api/admin/members/${id}/refuse`, { method: "POST" });
}

export function removeMember(id: string): Promise<void> {
  return request<void>(`/api/admin/members/${id}/remove`, { method: "POST" });
}

export function getEntries(gameweek: number): Promise<EntryList> {
  return request<EntryList>(`/api/admin/entries/${gameweek}`);
}

export function saveEntries(
  gameweek: number,
  memberIds: string[],
  confirmLateChange: boolean,
): Promise<EntryList> {
  return request<EntryList>(`/api/admin/entries/${gameweek}`, {
    method: "PUT",
    body: JSON.stringify({ memberIds, confirmLateChange }),
  });
}

export function getSavedGameweeks(): Promise<SavedGameweek[]> {
  return request<SavedGameweek[]>("/api/admin/results");
}

export function saveGameweek(gameweek: number): Promise<SavedGameweek> {
  return request<SavedGameweek>(`/api/admin/results/${gameweek}`, {
    method: "POST",
  });
}

export function getCorrections(): Promise<Correction[]> {
  return request<Correction[]>("/api/admin/results/corrections");
}

// Replaces the saved scores and pitches with what FPL says now.
export function saveGameweekAgain(gameweek: number): Promise<{ message: string }> {
  return request<{ message: string }>(`/api/admin/results/${gameweek}/again`, { method: "POST" });
}

export { ApiError };
