import "server-only";

import { API_ORIGIN } from "./api-origin";
import type { Gameweek } from "./types";


export async function getCurrentGameweekCached(): Promise<Gameweek> {
  const response = await fetch(`${API_ORIGIN}/api/gameweeks/current`, {
    next: { revalidate: 60 }, // Revalidate every 60 seconds
  });

  if (!response.ok) {
    throw new Error(
      `Failed to load current gameweek. Status: ${response.status}`,
    );
  }

  return response.json();
}
