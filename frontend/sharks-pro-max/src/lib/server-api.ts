import "server-only";

import type { Gameweek } from "./types";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:5157";

export async function getCurrentGameweekCached(): Promise<Gameweek> {
  const response = await fetch(`${API_URL}/api/gameweeks/current`, {
    next: { revalidate: 60 }, // Revalidate every 60 seconds
  });

  if (!response.ok) {
    throw new Error(
      `Failed to load current gameweek. Status: ${response.status}`,
    );
  }

  return response.json();
}
