import "server-only";

import type { Gameweek } from "./types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "https://localhost:7037";

export async function getCurrentGameweekCached(): Promise<Gameweek> {
  const response = await fetch(`${API_URL}/api/gameweeks/current`, {
    next: {
      revalidate: 60,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to load current gameweek.");
  }

  return response.json();
}
