import { own } from "../../stories/you";
import { pointsDuel } from "../../stories/week";
import { sum, worth, type Facts } from "../facts";
import { cap, full, makeFamily, onlyBest, ordinal, pts } from "../kind";

const weekDuel = (f: Facts, a: number, b: number) => pointsDuel([[a, f.now(a).score], [b, f.now(b).score]]);
const seasonDuel = (f: Facts, a: number, b: number) => pointsDuel([[a, f.total(a)], [b, f.total(b)]], "season ");
const averageShared = (f: Facts, id: number) =>
  sum(f.ids.filter((other) => other !== id).map((other) => f.shared(id, other))) / Math.max(1, f.ids.length - 1);

// A Free Hit team is only for one week, so it says nothing about the season.
const isBorrowed = (f: Facts, a: number, b: number) => f.now(a).chip === "freehit" || f.now(b).chip === "freehit";

export const TWINS = makeFamily("twins", [
  {
    type: "twins",
    find: (f) => f.pairs((a, b) => {
      const n = a < b ? f.shared(a, b) : 0;
      return n >= 11 ? { about: [a, b], score: cap(0, 38 + n * 3.5, 94), figure: `${n}`, unit: "of 15 players the same", duel: weekDuel(f, a, b), d: { n, x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} have ${d.n} of the same 15 players.`, `Did somebody copy homework?`],
      [`${d.n} of 15 the same: ${t.a} and ${t.b} are twins.`, `This week it was ${d.x} and ${d.y}.`],
      [`Only ${15 - d.n} of 15 players ${15 - d.n === 1 ? "is" : "are"} different between ${t.a} and ${t.b}.`, `Hard to see who is who.`],
      [`${d.n} of 15 players are in both teams: ${t.a} and ${t.b}.`, `Same taste. The scores were ${d.x} and ${d.y}.`],
      [`${15 - d.n === 1 ? "One player separates" : `Only ${15 - d.n} players separate`} ${t.a} and ${t.b}.`, `The other ${d.n} are exactly the same.`],
    ],
  },
  {
    type: "twins-apart",
    find: (f) => f.pairs((a, b) => {
      const [n, m] = [f.shared(a, b), f.now(a).score - f.now(b).score];
      return n >= 9 && m >= 20 ? { about: [a, b], score: 44 + cap(0, m + (n - 9) * 3, 48), figure: `${m}`, unit: "points apart", duel: weekDuel(f, a, b), d: { n, m, x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${d.n} of 15 players the same, and still ${pts(d.m)} apart: ${t.a} and ${t.b}.`, `${d.x} to ${d.y}. The other ${15 - d.n} told the story.`],
      [`${t.a} beat ${t.b} by ${pts(d.m)}, with ${d.n} of the same players.`, `${d.x} to ${d.y}. The last ${15 - d.n} made the difference.`],
      [`${d.x} to ${d.y} between ${t.a} and ${t.b}, and ${d.n} of 15 players the same.`, `Same ingredients, different soup.`],
      [`${t.a} and ${t.b} share ${d.n} players, but not the points: ${d.x} to ${d.y}.`, `The other ${15 - d.n} told the story.`],
      [`${pts(d.m)} between ${t.a} and ${t.b} this week, with ${d.n} shared players.`, `Twins on paper, strangers in the table.`],
    ],
  },
  {
    type: "most-different",
    find: (f) => {
      const best = f.ids.length < 6 ? null : onlyBest(f.ids.map((id) => ({ id, n: averageShared(f, id) })), ({ n }) => -n);
      return best ? [{ about: [best.id], score: 73, figure: best.n.toFixed(1), unit: "players shared with a normal team", d: { n: best.n.toFixed(1), k: f.now(best.id).squad.filter((mate) => f.owners(mate.p.id).length === 1).length, x: f.now(best.id).place } }] : [];
    },
    say: (t, d) => [
      [`${t.a} share only ${d.n} of 15 players with a normal team of ours.`, `The most different team in the group. Own road, own map.`],
      [`Nobody has less in common with us than ${t.a}: ${d.n} shared players.`, `That is on average. This week it gave ${ordinal(d.x)} place.`],
      [`${d.k} of ${own(t.a)} 15 players are in no other team of ours.`, `No team in the group is less like the others.`],
      [`${t.a} have the least in common with the rest: ${d.n} of 15 players.`, `On average, that is. ${ordinal(d.x)} this week.`],
      [`No team is less like the others than ${t.a}.`, `On average only ${d.n} of 15 players are the same. ${t.They} read another newspaper.`],
    ],
  },
  {
    type: "strangers",
    find: (f) => f.pairs((a, b) => {
      const n = a < b ? f.shared(a, b) : 9;
      return n === 0 ? { about: [a, b], score: 68, figure: "0", unit: "players the same", duel: weekDuel(f, a, b), d: { x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} do not have one single player in common.`, `30 different players. The week ended ${d.x} to ${d.y}.`],
      [`Zero players the same: ${t.a} and ${t.b}.`, `Two ways to play the same game, for ${d.x} and ${d.y}.`],
      [`Not one player is in both teams: ${t.a} and ${t.b}.`, `${d.x} against ${d.y} this week.`],
      [`Not one of 15 players is the same between ${t.a} and ${t.b}.`, `15 here, 15 there. They could not agree on a single name.`],
      [`${t.a} and ${t.b}: 30 players, and not one the same.`, `If one says yes, the other says no. The scores: ${d.x} and ${d.y}.`],
    ],
  },
  {
    type: "armband-decided",
    find: (f) => f.pairs((a, b) => {
      const [one, two] = [f.now(a), f.now(b)];
      const m = one.score - two.score;
      if (!one.doubled || !two.doubled || one.doubled.p.id === two.doubled.p.id || m <= 0) return null;
      const n = f.shared(a, b);
      const gap = worth(one.doubled) - worth(two.doubled);
      return n >= 9 && gap >= m && gap >= 6 ? { about: [a, b], score: 46 + n * 2 + cap(0, gap, 20), figure: `${gap}`, unit: "points between the captains", duel: weekDuel(f, a, b), d: { n, m, k: gap, p: full(one.doubled.p), q: full(two.doubled.p), x: worth(one.doubled), y: worth(two.doubled) } } : null;
    }),
    say: (t, d) => [
      [`${d.p} beat ${d.q} ${d.x} to ${d.y} with the armband, and ${t.a} beat ${t.b}.`, `They share ${d.n} players. The week ended ${pts(d.m)} apart.`],
      [`${t.a} beat ${t.b} by ${pts(d.m)}, because of the captain.`, `${d.p} got ${d.x} with the armband, and ${d.q} got ${d.y}. The rest was almost the same.`],
      [`The captain made the difference: ${t.a} beat ${t.b} by ${pts(d.m)}.`, `${d.x} from ${d.p}, against ${d.y} from ${d.q}.`],
      [`${d.x} from captain ${d.p}, ${d.y} from captain ${d.q}: that put ${t.a} above ${t.b}.`, `${d.n} players were the same.`],
      [`${t.a} beat ${t.b} with one choice: ${d.p} got ${d.x} as captain.`, `${d.q} got ${d.y} on the other side. ${d.n} players were the same.`],
    ],
  },
  {
    type: "grew-apart",
    find: (f) => f.g < 6 ? [] : f.pairs((a, b) => {
      const [n, m] = a < b && !isBorrowed(f, a, b) ? [f.shared(a, b, 1), f.shared(a, b)] : [0, 0];
      return n >= 8 && m <= 3 ? { about: [a, b], score: cap(0, 48 + (n - m) * 4, 92), figure: `${n} \u2192 ${m}`, unit: "players the same", duel: seasonDuel(f, a, b), d: { n, m, x: f.total(a), y: f.total(b) } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} started the season with ${d.n} of the same players.`, `Now it is ${d.m}. Everybody took another road.`],
      [`From ${d.n} players the same to ${d.m}: ${t.a} and ${t.b} grew apart.`, `The season so far: ${d.x} and ${d.y} points.`],
      [`${t.a} and ${t.b} shared ${d.n} players in gameweek 1, and ${d.m} today.`, `Almost twins once. Tastes change.`],
      [`Only ${d.m} of 15 players are the same now for ${t.a} and ${t.b}.`, `It was ${d.n} in gameweek 1. They no longer think alike.`],
      [`${d.n} shared players became ${d.m}: ${t.a} and ${t.b}.`, `Same start, different roads. Season points: ${d.x} and ${d.y}.`],
    ],
  },
  {
    type: "grew-together",
    find: (f) => f.g < 6 ? [] : f.pairs((a, b) => {
      const [n, m] = a < b && f.at(a, 1) && f.at(b, 1) && !isBorrowed(f, a, b) ? [f.shared(a, b, 1), f.shared(a, b)] : [9, 0];
      return n <= 4 && m >= 10 ? { about: [a, b], score: cap(0, 46 + (m - n) * 4, 92), figure: `${n} \u2192 ${m}`, unit: "players the same", duel: seasonDuel(f, a, b), d: { n, m } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} now share ${d.m} of 15 players.`, `It was ${d.n} in gameweek 1. Like an old couple.`],
      [`From ${d.n} to ${d.m}: ${t.a} and ${t.b} now have nearly the same team.`, `Like an old couple.`],
      [`${t.a} and ${t.b} started with ${d.n} shared players. Now it is ${d.m}.`, `Who is watching whom?`],
      [`${d.m} of 15 players are the same now for ${t.a} and ${t.b}.`, `In gameweek 1 it was ${d.n}. They came closer every week.`],
      [`${d.m} of 15 the same now, and only ${d.n} at the start: ${t.a} and ${t.b}.`, `Great minds, or the same podcast.`],
    ],
  },
  {
    type: "most-typical",
    find: (f) => {
      const best = f.ids.length < 6 ? null : onlyBest(f.ids.map((id) => ({ id, n: averageShared(f, id) })), ({ n }) => n);
      return best ? [{ about: [best.id], score: 62, figure: best.n.toFixed(1), unit: "players shared with a normal team", d: { n: best.n.toFixed(1), x: f.now(best.id).place, m: f.now(best.id).score, k: Math.round(f.average()) } }] : [];
    },
    say: (t, d) => [
      [`${t.a} share ${d.n} of 15 players with a normal team of ours.`, `Nobody shares more. The most normal team in the group.`],
      [`No team is more like the rest of us than ${t.a}: ${d.n} shared players.`, `That is on average. A little bit of everybody.`],
      [`${own(t.a)} team looks the most like ours: ${d.n} of 15 players shared.`, `On average, that is. This week it scored ${d.m}, and our average was ${d.k}.`],
      [`Nobody is closer to the average team than ${t.a}: ${d.n} of 15 shared.`, `It gave ${ordinal(d.x)} place this week.`],
      [`${d.n} shared players on average: ${t.a} have the most of all of us.`, `If the group picked one team together, it would be this one.`],
    ],
  },
  {
    type: "neighbour-twins",
    find: (f) => f.g < 4 ? [] : f.pairs((a, b) => {
      const [x, y] = [f.place(a), f.place(b)];
      const n = x && y && y - x === 1 ? f.shared(a, b) : 0;
      return n >= 9 ? { about: [a, b], score: 44 + n * 3, figure: `${n}`, unit: "of 15 players the same", duel: seasonDuel(f, a, b), d: { n, m: f.total(a) - f.total(b), x: x!, y: y! } } : null;
    }),
    say: (t, d) => [
      [`${t.a} are ${ordinal(d.x)} and ${t.b} are ${ordinal(d.y)}, with ${d.n} of the same players.`, `That makes it hard to close a gap of ${pts(d.m)}.`],
      [`${t.b} are ${pts(d.m)} behind ${t.a}, with ${d.n} of the same players.`, `Only the other ${15 - d.n} can change that.`],
      [`${d.n} of 15 players the same, and one place apart: ${t.a} and ${t.b}.`, `The gap in the season is ${pts(d.m)}. Very close neighbours.`],
      [`${t.b} need ${pts(d.m)} to reach ${t.a}, and they share ${d.n} players.`, `It is hard to pass a mirror.`],
      [`${pts(d.m)} between ${t.a} and ${t.b}, and ${d.n} players the same.`, `The other ${15 - d.n} will decide this race.`],
    ],
  },
  {
    type: "leader-copy",
    find: (f) => {
      const leader = f.rows()[0];
      if (f.g < 4 || !leader || f.rows()[1]?.points === leader.points || !f.at(leader.entryId)) return [];
      const best = onlyBest(f.ids.filter((id) => id !== leader.entryId), (id) => f.shared(id, leader.entryId));
      const n = best ? f.shared(best, leader.entryId) : 0;
      return best && n >= 8 ? [{ about: [best, leader.entryId], score: 48 + n * 2.5, figure: `${n}`, unit: "players the same as the leaders", duel: seasonDuel(f, leader.entryId, best), d: { n, x: f.place(best)!, m: leader.points - f.total(best) } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have ${d.n} of the leaders' 15 players, more than anybody.`, `The place is another matter: ${ordinal(d.x)}. ${t.b} lead the season.`],
      [`${t.a} have ${d.n} of the same players as ${t.b}, who lead the season.`, `Still, the gap is ${pts(d.m)}. The secret must be in the other ${15 - d.n}.`],
      [`${d.n} of ${own(t.a)} players are also with the leaders, ${t.b}.`, `Same players, other place: ${ordinal(d.x)}.`],
      [`${t.a} share ${d.n} players with ${t.b}, who are first in the season.`, `${pts(d.m)} lie between them. A near copy, but not of the points.`],
      [`${t.b} are first. ${t.a} have ${d.n} of the same players and are ${ordinal(d.x)}.`, `The recipe was right, the cooking is another thing.`],
    ],
  },
  {
    type: "same-score-other-team",
    find: (f) => f.pairs((a, b) => {
      const n = a < b && f.now(a).score === f.now(b).score ? f.shared(a, b) : 15;
      return n <= 3 ? { about: [a, b], score: 70 - n * 4, figure: `${f.now(a).score}`, unit: "points each", duel: weekDuel(f, a, b), d: { n: f.now(a).score, m: n } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} both got ${d.n}, with ${d.m === 0 ? "no player" : `only ${d.m} player${d.m === 1 ? "" : "s"}`} in common.`, `Two roads, one bus stop.`],
      [`${pts(d.n)} for ${t.a}, and ${d.n} for ${t.b}, with almost no player the same.`, `In common: ${d.m} of 15.`],
      [`Different players, same result: ${t.a} and ${t.b} both got ${d.n}.`, `In common: ${d.m} of 15.`],
      [`${pts(d.n)} each for ${t.a} and ${t.b}, with ${15 - d.m} different players.`, `Many ways lead to the same number.`],
      [`${t.a} and ${t.b} finished level on ${d.n} with different teams.`, `${d.m === 0 ? "Not one shared player" : `Just ${d.m} shared player${d.m === 1 ? "" : "s"}`}. Football can count.`],
    ],
  },
]);
