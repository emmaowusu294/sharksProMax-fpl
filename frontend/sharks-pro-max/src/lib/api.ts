import type {
  Gameweek,
  GameweekLeaderboard,
  FplLeagueManager,
  Fixture,
  AdminLoginPayload,
  AdminAuthResponse,
} from "./types";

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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

  return (await response.json()) as T;
}

export function getCurrentGameweek(): Promise<Gameweek> {
  return request<Gameweek>("/api/gameweeks/current");
}

export function getGameweeks(): Promise<Gameweek[]> {
  return request<Gameweek[]>("/api/gameweeks");
}

export function getCurrentGameweekLeaderboard(): Promise<GameweekLeaderboard> {
  return request<GameweekLeaderboard>("/api/gameweeks/leaderboard");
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

export { ApiError };
