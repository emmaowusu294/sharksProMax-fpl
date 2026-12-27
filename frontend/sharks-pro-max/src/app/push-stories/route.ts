import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { API_ORIGIN } from "@/lib/api-origin";
import { cleanNames } from "@/lib/names";
import { pickForPhone, type PushMoment, type PushStory } from "@/lib/push/pick";
import { getDigest } from "@/lib/season/server";
import { NO_HISTORY } from "@/lib/stories/weeks";
import { getHistory } from "@/lib/story-history";
import type { GameweekLeaderboard, LiveSnapshot, NextEntries } from "@/lib/types";

// Our API asks this address which stories it may send to phones. All the story
// rules stay here in the website, so there is only one copy of them.
//
// Only the API gets an answer. It proves itself with the key that the website
// also uses for its own calls to the API.

const MOMENTS: PushMoment[] = ["slot", "morning", "live", "wrap"];
const MOST_TEAMS = 200;

function isOurApi(request: NextRequest): boolean {
  const secret = Buffer.from(process.env.SHARKS_PROXY_SECRET ?? "");
  const sent = Buffer.from(request.headers.get("x-sharks-proxy-key") ?? "");

  // Without a secret nobody gets in.
  return secret.length > 0 && sent.length === secret.length && timingSafeEqual(sent, secret);
}

// Straight from the API and never kept, because the news must be true now.
async function ask<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_ORIGIN}${path}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.status === 204 ? null : (JSON.parse(await response.text(), cleanNames) as T);
}

export async function POST(request: NextRequest) {
  const answer = (body: object, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  if (!isOurApi(request)) return answer({ message: "Not found." }, 404);

  const body = await request.json().catch(() => null);
  const moment = MOMENTS.find((item) => item === body?.moment);
  const now = Date.parse(body?.now);
  const teams: number[] = Array.isArray(body?.teams) ? body.teams.filter(Number.isInteger).slice(0, MOST_TEAMS) : [];
  if (!moment || Number.isNaN(now)) return answer({ message: "Wrong question." }, 400);

  try {
    const [live, history, next, digest] = await Promise.all([
      ask<LiveSnapshot>("/api/gameweeks/live").catch(() => null),
      getHistory().catch(() => NO_HISTORY),
      ask<NextEntries>("/api/gameweeks/next/entries").catch(() => null),
      getDigest().catch(() => null),
    ]);
    const board = live?.board ?? (await ask<GameweekLeaderboard>("/api/gameweeks/leaderboard"));
    if (!board) return answer({ teams: {} });

    const found: Record<number, PushStory[]> = {};
    // Team 0 is a phone where nobody picked a team.
    for (const team of teams) found[team] = pickForPhone({ live, board, history, next, digest }, team || null, moment, now);
    return answer({ teams: found });
  } catch (problem) {
    console.warn("No stories for notifications now.", problem);
    return answer({ message: "No stories now." }, 503);
  }
}
