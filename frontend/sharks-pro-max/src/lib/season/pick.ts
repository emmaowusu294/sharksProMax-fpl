import { chooseWords, type LiveStory } from "../live/pick";
import { makeNames } from "../stories/week";
import { isMe, plain, speak, splitTeams, wordsFor } from "../stories/you";
import { isPrivate, type Digest, type Found } from "./digest";
import { alsoLevel, times, timesAhead, weeks, type Family, type Hit, type Kind } from "./kind";

export interface SeasonStory extends LiveStory {
  family: Family;
  // The first day this story shows: 1 is the day after the last match.
  day: number;
  // The teams it is about.
  about: number[];
  // The gameweek of the pitch that belongs to it.
  gameweek: number;
}

// Only something this big may come back within three gameweeks.
export const TRULY_BIG = 95;
export const REST = 3;
const LEAST_SCORE = 45;
// More would use up the types for the next gameweeks. Every type that we tell
// about another team is also one that cannot be about me for three gameweeks.
const MOST_A_DAY = { mine: 4, league: 3 };
const MOST = { mine: 14, league: 14 };
// Without "This is me" there is only the league.
const MOST_FOR_ALL = { mine: 0, league: 24 };
// The same other team, or the same player, not more often than this.
const MOST_PER_TEAM = 3;
const MOST_PER_PLAYER = 2;

// Two types can be the same fact in other words. Then one of them is enough.
const SAME_FACT = [
  ["gap-to-top", "chasing-down"],
  ["same-captain", "one-captain", "if-one-captain"],
  ["long-run-over", "owns", "beaten-by-all"],
  ["above-average-run", "top-half-run"],
  ["month-ago-up", "climbing-run", "from-the-bottom", "slow-start"],
  ["month-ago-down", "falling-run", "from-the-top", "fast-start"],
  ["club-share", "club-loyal"],
  ["club-feast", "one-match-feast"],
  ["twins", "neighbour-twins"],
  ["chips-expire", "chips-waiting"],
  ["sold-scored", "passed-on"],
  ["best-signing", "big-share"],
  ["group-hero", "season-darling", "in-every-team"],
  ["mass-buy", "in-fashion"],
  ["mass-sale", "out-of-fashion", "gone-for-all"],
  ["big-one-on-bench", "one-swap-away", "bench-place"],
  ["scoring-defender", "hat-trick", "season-haul"],
];
const factOf = (type: string) => SAME_FACT.findIndex((types) => types.includes(type));

const isAbout = (hit: Hit, id: number | null) => id !== null && hit.about.includes(id);
// "-21" gets a real minus sign.
const withMinus = (text: string) => text.replace(/(^|[\s(])-(?=\d)/g, "$1\u2212");

export function tellSeason({ kind, hit }: Found, digest: Digest, day: number, meId: number | null): SeasonStory {
  const name = makeNames(digest.teams, meId);
  const [a, b] = hit.about.map(name);
  const id = `${digest.gameweek}:${kind.type}:${hit.about.join("-") || "all"}~${day}`;
  const ways = kind.say({ ...wordsFor(a ?? ""), a: a ?? "", b: b ?? "", name }, hit.d);
  const [headline, detail] = speak(...ways[chooseWords(id, ways.length)]).map(withMinus);

  // Two teams stand side by side. Without that a big number comes on top, but
  // not when the headline starts with it already.
  const figure = hit.figure ? withMinus(hit.figure) : null;
  const isSaid = figure !== null && splitTeams(headline).some((part) => !part.isTeam && part.text.split(/[^\d\u2212+.]+/).includes(figure.replace(/%$/, "")));
  const duel = hit.duel?.length === 2 ? hit.duel : null;

  return {
    id, type: kind.type, family: kind.family, day,
    look: duel ? "versus" : figure && !isSaid ? "number" : "line",
    label: null, headline, detail, figure,
    unit: hit.unit ?? null,
    sides: duel && duel.map(({ entryId, value, unit }) => ({
      name: isMe(name(entryId)) ? "You" : plain(speak(name(entryId))[0]), person: null, value, unit, isMe: isMe(name(entryId)),
    })),
    star: hit.about[0] ?? null,
    about: hit.about,
    players: hit.players ?? [],
    duel,
    mine: isAbout(hit, meId),
    score: hit.score,
    gameweek: hit.gameweek ?? digest.gameweek,
  };
}

// The best one of each type for this person. One about me wins from one about
// somebody else, and a story that only its own team may read stays with them.
function chooseTypes(found: Found[], meId: number | null, tired: Set<string>): Found[] {
  const best = new Map<string, Found>();

  for (const item of found) {
    const mine = isAbout(item.hit, meId);
    const { type } = item.kind;
    const isTired = tired.has(type) && item.hit.score < TRULY_BIG;
    if (item.hit.score < LEAST_SCORE || isTired || (isPrivate(item) && item.hit.about[0] !== meId)) continue;

    const other = best.get(type);
    const otherIsMine = other !== undefined && isAbout(other.hit, meId);
    if (!other || (mine && !otherIsMine) || (mine === otherIsMine && item.hit.score > other.hit.score)) best.set(type, item);
  }

  return Array.from(best.values()).sort((a, b) => b.hit.score - a.hit.score);
}

// Not five stories about one team or one player, and one fact only once.
function spread(found: Found[], meId: number | null): Found[] {
  const teams = new Map<number, number>();
  const players = new Map<number, number>();
  const add = (map: Map<number, number>, keys: number[], most: number) => {
    if (keys.some((key) => (map.get(key) ?? 0) >= most)) return false;
    keys.forEach((key) => map.set(key, (map.get(key) ?? 0) + 1));
    return true;
  };

  const facts = new Set<number>();

  return found.filter(({ kind, hit }) => {
    const fact = factOf(kind.type);
    if (facts.has(fact)) return false;
    const others = hit.about.filter((id) => id !== meId);
    const stars = hit.players?.length === 1 ? hit.players : [];
    if (!add(teams, others, MOST_PER_TEAM) || !add(players, stars, MOST_PER_PLAYER)) return false;
    if (fact >= 0) facts.add(fact);
    return true;
  });
}

// The stories of the newest gameweek for one person, each with the day it comes
// out. We go through the season from the start, because a type rests for three
// gameweeks after this person has seen it.
export function planFor(digest: Digest, meId: number | null): { found: Found; day: number }[] {
  const seen: Set<string>[] = [];
  let plan: { found: Found; day: number }[] = [];

  digest.found.forEach((found, index) => {
    const tired = new Set(seen.slice(-REST).flatMap((types) => Array.from(types)));
    const days = digest.days[index];
    // Mine come first, so that one of mine never makes room for one of the others.
    const items = spread(chooseTypes(found, meId, tired).sort((x, y) => Number(isAbout(y.hit, meId)) - Number(isAbout(x.hit, meId))), meId);
    const mine = items.filter(({ hit }) => isAbout(hit, meId));
    const league = items.filter(({ hit }) => !isAbout(hit, meId));

    const most = meId === null ? MOST_FOR_ALL : MOST;
    const [a, b] = [Math.min(most.mine, days * MOST_A_DAY.mine), Math.min(most.league, days * (meId === null ? 5 : MOST_A_DAY.league))];
    // Dealt out like cards, so every day has one of the best.
    const deal = (list: Found[], start: number) => list.map((item, i) => ({ found: item, day: 1 + ((i + start) % days) }));
    plan = [...deal(mine.slice(0, a), 0), ...deal(league.slice(0, b), Math.min(a, mine.length))];
    seen.push(new Set(plan.map((item) => item.found.kind.type)));
  });

  return plan;
}

// The newest day on top. saysYou = false: with the name of my team, for a flyer
// that others read.
export function pickSeason(digest: Digest, meId: number | null, saysYou = true): SeasonStory[] {
  return planFor(digest, meId)
    .map(({ found, day }) => ({ ...tellSeason(found, digest, day, saysYou ? meId : null), mine: isAbout(found.hit, meId) }))
    .sort((a, b) => b.day - a.day || b.score - a.score);
}

// The best season stories of one team, for its own page. Each from another
// family. A story about a bad run is only for the team itself.
export function pickAbout(digest: Digest, id: number, meId: number | null, most = 3): SeasonStory[] {
  const families = new Set<string>();
  return (digest.found[digest.gameweek - 1] ?? [])
    .filter((item) => item.hit.about[0] === id && (!isPrivate(item) || id === meId))
    .sort((a, b) => b.hit.score - a.hit.score)
    .filter(({ kind }) => families.size < most && !families.has(kind.family) && families.add(kind.family))
    .map((item) => tellSeason(item, digest, 0, meId));
}

// The one that is always there for Compare: who was ahead more often. It is not
// one of the kinds, because it is not special enough for the Stories page.
export const HEAD_TO_HEAD: Kind = {
  type: "head-to-head", family: "rivals",
  find: () => [],
  say: (t, d) => d.n === d.m
    ? [
        [`${t.a} and ${t.b} have each been ahead ${times(d.n)}.`, `${weeks(d.k)}, and still no answer.${alsoLevel(t, d.x)}`],
        [`Dead even: ${t.a} and ${t.b} are at ${d.n} to ${d.m}.`, `That is how often each was ahead. Nobody is the boss here.${alsoLevel(t, d.x)}`],
        [`Ahead ${times(d.n)} each: ${t.a} and ${t.b}.`, `Not one step between them.${alsoLevel(t, d.x)}`],
        [`Head to head it is ${d.n} to ${d.m} between ${t.a} and ${t.b}.`, `Counted in times ahead. The next one breaks it.${alsoLevel(t, d.x)}`],
        [`${t.a} or ${t.b}? After ${weeks(d.k)}, each was ahead ${times(d.n)}.`, `Ask who is better, and nobody can say.${alsoLevel(t, d.x)}`],
      ]
    : [
        [`${t.a} have been ahead of ${t.b} in ${d.n} of ${weeks(d.k)}.`, `The other way around: ${d.m === 0 ? "never" : times(d.m)}.${alsoLevel(t, d.x)}`],
        [`Head to head it is ${d.n} to ${d.m} for ${t.a} against ${t.b}.`, `That is how often each was ahead.${alsoLevel(t, d.x)}`],
        [`${t.a} have the upper hand over ${t.b}: ${d.n} to ${d.m}.`, `Counted in times ahead.${alsoLevel(t, d.x)}`],
        [`${t.b} have been ahead of ${t.a} ${times(d.m)}, and behind ${times(d.n)}.`, `Some work to do there.${alsoLevel(t, d.x)}`],
        [`After ${weeks(d.k)}, ${t.a} lead ${t.b} ${d.n} to ${d.m} in times ahead.`, `In the group chat they may talk a bit louder.${alsoLevel(t, d.x)}`],
      ],
};

function countHeadToHead({ scores }: Digest, a: number, b: number): Found | null {
  let [n, m, x] = [0, 0, 0];
  (scores[a] ?? []).forEach((mine, index) => {
    const theirs = scores[b]?.[index] ?? null;
    if (mine === null || theirs === null) return;
    if (mine > theirs) n++;
    else if (mine < theirs) m++;
    else x++;
  });
  const k = n + m + x;
  if (k === 0 || a === b) return null;
  const [about, most, least] = m > n ? [[b, a], m, n] : [[a, b], n, m];
  return {
    kind: HEAD_TO_HEAD,
    hit: { about, score: 50, d: { n: most, m: least, k, x }, duel: [{ entryId: about[0], value: most, unit: timesAhead(most) }, { entryId: about[1], value: least, unit: timesAhead(least) }] },
  };
}

const findPair = (digest: Digest, a: number, b: number): Found | null =>
  digest.pairs.find(({ hit }) => hit.about.includes(a) && hit.about.includes(b)) ?? countHeadToHead(digest, a, b);

// The best story about two teams, for Compare.
export function pickPair(digest: Digest, a: number, b: number, meId: number | null): SeasonStory | null {
  const found = findPair(digest, a, b);
  return found && tellSeason(found, digest, 0, meId);
}

// The story of a link to a flyer, with the names of the teams. A story that only
// its own team may read stays secret for everybody else.
export function pickById(digest: Digest, id: string, meId: number | null): SeasonStory | null {
  const [, gameweek, type, teams, day] = /^(\d+):([\w-]+):([\d-]+|all)~(\d+)$/.exec(id) ?? [];
  if (Number(gameweek) !== digest.gameweek) return null;
  const about = teams === "all" ? [] : teams.split("-").map(Number);
  const isIt = ({ kind, hit }: Found) => kind.type === type && hit.about.join("-") === about.join("-");

  const found = type === HEAD_TO_HEAD.type && about.length === 2
    ? countHeadToHead(digest, about[0], about[1])
    : [...(digest.found[digest.gameweek - 1] ?? []), ...digest.pairs].find(isIt);
  if (!found || (isPrivate(found) && found.hit.about[0] !== meId)) return null;
  return { ...tellSeason(found, digest, Number(day), null), mine: isAbout(found.hit, meId) };
}
