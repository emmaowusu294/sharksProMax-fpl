import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { API_ORIGIN } from "../api-origin";
import { getHistory, read } from "../story-history";
import type { StoryHistory } from "../stories/weeks";
import type { Gameweek, SeasonMemory, SeasonMemoryVersion } from "../types";
import type { SeasonAnswer } from "./answer";
import { makeDigest, openDigest, packDigest, type Digest } from "./digest";
import { Season } from "./facts";

// The facts of the whole season are worked out once per gameweek, and then kept
// for everybody. A visitor only gets a choice from them, which takes a moment.
//
// It is kept in two places: in the memory of this server, and in the store of
// Next.js, so that a server that just started does not have to do it again.

const ONE_MINUTE = 60_000;
const FIVE_MINUTES = 5 * ONE_MINUTE;
const ONE_WEEK = 7 * 24 * 3600;

let kept: { key: string; digest: Digest } | null = null;
let checkedAt = 0;
// The answers that we gave already, for as long as the facts stay the same.
const answers = new Map<string, SeasonAnswer>();
const MOST_ANSWERS = 500;
let working: Promise<Digest | null> | null = null;

// null: switched off on the API, or there is nothing to tell.
export function getDigest(): Promise<Digest | null> {
  const age = Date.now() - checkedAt;
  if (kept && age < ONE_MINUTE) return Promise.resolve(kept.digest);
  // Many visitors at the same moment wait for the same work.
  working ??= findDigest().finally(() => (working = null));
  // What we have is a few minutes old at most. Then nobody waits for the check,
  // and the next visitor gets the new one.
  if (kept && age < FIVE_MINUTES) {
    working.catch(() => null);
    return Promise.resolve(kept.digest);
  }
  return working;
}

async function findDigest(): Promise<Digest | null> {
  const version = await readVersion();
  if (!version) {
    kept = null;
    return null;
  }

  const [history, gameweeks] = await Promise.all([getHistory(), read<Gameweek[]>("/api/gameweeks", 300)]);
  const newest = history.weeks[history.weeks.length - 1]?.gameweek;
  // Not every team of the newest gameweek is saved yet. Old news would be wrong.
  if (newest !== version.gameweekId) return null;

  const deadlines = gameweeks.map(({ id, deadlineTime }) => ({ id, deadlineTime }));
  // An admin can change the entries of an old gameweek, and then it is different.
  const key = createHash("sha256").update(JSON.stringify([version, history.weeks, history.months, deadlines])).digest("hex");

  if (kept?.key !== key) {
    const packed = await unstable_cache(() => work(version, history, deadlines), ["season-stories", key], { revalidate: ONE_WEEK })();
    kept = { key, digest: openDigest(packed) };
    answers.clear();
  }
  checkedAt = Date.now();
  return kept.digest;
}

// Works an answer out once, and gives the same one to the next visit.
export function remember(question: string, work: () => SeasonAnswer): SeasonAnswer {
  const known = answers.get(question);
  if (known) return known;
  if (answers.size >= MOST_ANSWERS) answers.clear();
  const answer = work();
  answers.set(question, answer);
  return answer;
}

async function readVersion(): Promise<SeasonMemoryVersion | null> {
  const response = await fetch(`${API_ORIGIN}/api/seasons/memory/version`, { next: { revalidate: 60 } });
  if (response.status === 204) return null;
  if (!response.ok) throw new Error(`The season memory answered ${response.status}`);
  return response.json();
}

async function work({ version }: SeasonMemoryVersion, { weeks, months }: StoryHistory, deadlines: { id: number; deadlineTime: string }[]) {
  const response = await fetch(`${API_ORIGIN}/api/seasons/memory?version=${encodeURIComponent(version)}`, { cache: "no-store" });
  if (response.status !== 200) throw new Error(`The season memory answered ${response.status}`);
  const memory: SeasonMemory = await response.json();
  return packDigest(makeDigest(new Season(memory, weeks, { deadlines, months })));
}
