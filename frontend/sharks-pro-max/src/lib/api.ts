import type {
  GameweekSummary,
  Gameweek,
  GameweekEntryStatus,
  GameweekLeaderboard,
  FplLeagueManager,
  InitializePaymentPayload,
  InitializePaymentResponse,
  Payment,
  Fixture,
  AdminLoginPayload,
  AdminAuthResponse,
  AdminPaymentOverview,
  AdminParticipantDetails,
} from "./types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "https://localhost:7037";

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
    response = await fetch(`${API_URL}${path}`, {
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

export function getPayments(gameweek?: number): Promise<Payment[]> {
  const query = typeof gameweek === "number" ? `?gameweek=${gameweek}` : "";

  return request<Payment[]>(`/api/payments${query}`);
}

export function getPaymentByReference(reference: string): Promise<Payment> {
  return request<Payment>(`/api/payments/${encodeURIComponent(reference)}`);
}

export function initializePayment(
  data: InitializePaymentPayload,
): Promise<InitializePaymentResponse> {
  return request<InitializePaymentResponse>("/api/payments", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getGameweekSummary(): Promise<GameweekSummary[]> {
  return request<GameweekSummary[]>("/api/gameweeks/summary");
}

export function getGameweekEntryStatus(): Promise<GameweekEntryStatus> {
  return request<GameweekEntryStatus>("/api/gameweeks/entry-status");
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

//admin ish

export function loginAdmin(
  data: AdminLoginPayload,
): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify(data),
    credentials: "include",
  });
}

export function checkAdminAuth(): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/me", {
    credentials: "include",
  });
}

export function logoutAdmin(): Promise<AdminAuthResponse> {
  return request<AdminAuthResponse>("/api/admin/logout", {
    method: "POST",
    credentials: "include",
  });
}

export function getAdminPaymentOverview(
  gameweekId: number,
): Promise<AdminPaymentOverview> {
  return request<{
    success: boolean;
    message: string;
    data: AdminPaymentOverview;
  }>(`/api/admin/payment-overview?gameweekId=${gameweekId}`, {
    credentials: "include",
  }).then((response) => response.data);
}

export function getAdminParticipantDetails(
  fplEntryId: number,
): Promise<AdminParticipantDetails> {
  return request<{
    success: boolean;
    message: string;
    data: AdminParticipantDetails;
  }>(`/api/admin/participants/${fplEntryId}`, {
    credentials: "include",
  }).then((response) => response.data);
}

export { ApiError };
