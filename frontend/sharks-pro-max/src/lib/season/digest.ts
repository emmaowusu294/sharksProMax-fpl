import { Facts, type Season } from "./facts";
import type { Hit, Kind } from "./kind";
import { SEASON_KINDS } from "./kinds/index";

// What a story is about, before anybody has put it into words.
export interface Found {
  kind: Kind;
  hit: Hit;
}

// The whole season in a small package: everything that the pages need to choose
// stories. The server works it out once per gameweek and keeps it.
export interface Digest {
  // The newest finished gameweek.
  gameweek: number;
  teams: { entryId: number; teamName: string; hasLeft: boolean }[];
  // Our points of each team, gameweek by gameweek. null: not there yet.
  scores: Record<number, (number | null)[]>;
  // The last day with a match, as a day number. null when we do not know.
  lastDay: number | null;
  // How many days there were to fill after each gameweek.
  days: number[];
  // What was true after each gameweek. The first one is gameweek 1.
  found: Found[][];
  // The best story about each pair of teams, for Compare.
  pairs: Found[];
}

const DAY = 86_400_000;
export const dayNumber = (time: string | number) => Math.floor(new Date(time).getTime() / DAY);

// Head-to-head stories are about two teams, and Compare shows one.
const FOR_PAIRS = new Set(["rivals", "twins", "entries"]);

export const isPrivate = ({ kind, hit }: Found) => kind.own || hit.own;

// Everything that is true after one gameweek.
export function findFacts(season: Season, gameweek: number, kinds = SEASON_KINDS): Found[] {
  const facts = new Facts(season, gameweek);
  return facts.ids.length < 2 ? [] : kinds.flatMap((kind) => kind.find(facts).map((hit) => ({ kind, hit: { ...hit, score: Math.min(100, hit.score) } })));
}

// One kind can be true for hundreds of pairs. We only keep what somebody could
// get to see: for every team the best one about them, the best one where they
// come first, and the best one about somebody else.
function keepUseful(found: Found[], ids: number[]): Found[] {
  const kinds = new Map<Kind, Found[]>();
  for (const item of found) kinds.set(item.kind, [...(kinds.get(item.kind) ?? []), item]);

  return Array.from(kinds.values()).flatMap((list) => {
    if (list.length < 3) return list;
    const sorted = [...list].sort((a, b) => b.hit.score - a.hit.score);
    const useful = new Set<Found | undefined>();

    for (const id of ids) {
      useful.add(sorted.find(({ hit }) => hit.about.includes(id)));
      useful.add(sorted.find(({ hit }) => hit.about[0] === id));
      useful.add(sorted.find((item) => !isPrivate(item) && !item.hit.about.includes(id)));
    }
    return sorted.filter((item) => useful.has(item));
  });
}

function findPairs(found: Found[]): Found[] {
  const best = new Map<string, Found>();

  for (const item of found) {
    const { kind, hit } = item;
    if (hit.about.length !== 2 || !FOR_PAIRS.has(kind.family) || isPrivate(item)) continue;
    const key = [...hit.about].sort((a, b) => a - b).join("-");
    if (hit.score > (best.get(key)?.hit.score ?? 0)) best.set(key, item);
  }
  return Array.from(best.values());
}

function findLastDay(season: Season, gameweek: number): number | null {
  const times = Array.from(season.players.get(gameweek)?.values() ?? [])
    .flatMap((player) => player.matches.flatMap((match) => match.kickoffTime ?? []));
  return times.length > 0 ? Math.max(...times.map(dayNumber)) : null;
}

export function makeDigest(season: Season, kinds = SEASON_KINDS): Digest {
  const { last } = season;
  const all = Array.from({ length: last }, (_, index) => findFacts(season, index + 1, kinds));
  const lastDays = all.map((_, index) => findLastDay(season, index + 1));

  return {
    gameweek: last,
    teams: (season.weeks[last - 1]?.entries ?? []).map(({ entryId, teamName, hasLeft }) => ({ entryId, teamName, hasLeft })),
    scores: Object.fromEntries((season.weeks[last - 1]?.entries ?? []).map(({ entryId }) => [
      entryId, all.map((_, index) => season.teams.get(index + 1)?.get(entryId)?.score ?? null),
    ])),
    lastDay: lastDays[last - 1] ?? null,
    days: lastDays.map((day, index) => {
      const next = season.extra.deadlines.find((item) => item.id === index + 2);
      return day === null || !next ? 7 : Math.max(1, dayNumber(next.deadlineTime) - day);
    }),
    found: all.map((found, index) => {
      const ids = Array.from(season.teams.get(index + 1)!.keys());
      const useful = keepUseful(found, ids);
      // An old gameweek only tells us which types somebody has seen.
      return index + 1 === last ? useful : useful.map(({ kind, hit }) => ({ kind, hit: { about: hit.about, own: hit.own, score: hit.score, players: hit.players, d: {} } }));
    }),
    pairs: findPairs(all[last - 1] ?? []),
  };
}

// As plain data, so that the server can keep it. A kind becomes its name.
type Packed<T> = T extends Found ? [string, Hit] : T;
export type PackedDigest = Omit<Digest, "found" | "pairs"> & { found: Packed<Found>[][]; pairs: Packed<Found>[] };

const pack = ({ kind, hit }: Found): [string, Hit] => [kind.type, hit];

export const packDigest = (digest: Digest): PackedDigest => ({
  ...digest, found: digest.found.map((list) => list.map(pack)), pairs: digest.pairs.map(pack),
});

export function openDigest(packed: PackedDigest): Digest {
  const kinds = new Map(SEASON_KINDS.map((kind) => [kind.type, kind]));
  // A type that is gone since the last deploy is left out.
  const open = (list: [string, Hit][]) => list.flatMap(([type, hit]) => (kinds.has(type) ? [{ kind: kinds.get(type)!, hit }] : []));
  return { ...packed, found: packed.found.map(open), pairs: open(packed.pairs) };
}
