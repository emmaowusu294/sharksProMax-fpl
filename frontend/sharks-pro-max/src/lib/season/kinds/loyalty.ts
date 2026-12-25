import { own } from "../../stories/you";
import { percent, sum, worth, type Facts, type TeamWeek } from "../facts";
import { cap, full, makeFamily, onlyBest, pts, weeks, weeksTwice } from "../kind";

const has = (week: TeamWeek, player: number) => week.has.has(player);

// The players of the first team who never left.
const keptFromStart = (f: Facts, id: number) =>
  f.real(id)[0].squad.map((mate) => mate.p.id).filter((player) => f.real(id).every((week) => has(week, player)));

export const LOYALTY = makeFamily("loyalty", [
  {
    type: "same-captain",
    find: (f) => f.ids.flatMap((id) => {
      const { p } = f.now(id).captain;
      const n = f.streak(id, (week) => week.captain.p.id === p.id);
      return n >= 4 && n < f.g
        ? [{ about: [id], score: 52 + cap(0, n * 3, 32), figure: `${n}`, unit: "gameweeks in a row", players: [p.id], d: { n, p: full(p), m: f.gave(id, p.id, f.all(id).slice(-n)) } }]
        : [];
    }),
    say: (t, d) => [
      [`${t.a} have had the same captain for ${weeks(d.n)}: ${d.p}.`, `Together that gave ${pts(d.m)}. At this point they are family.`],
      [`${t.a} have made ${d.p} captain ${d.n} times in a row.`, `${t.They} do not even look at the others. ${pts(d.m)} so far from that choice.`],
      [`${d.p} has been ${own(t.a)} captain for ${weeks(d.n)} in a row.`, `${pts(d.m)} in that time.`],
      [`${d.p} has kept ${own(t.a)} armband for ${weeks(d.n)}.`, `He gave ${pts(d.m)} in that time. Nobody else gets near it.`],
      [`Same captain again for ${t.a}: ${d.p}, ${weeks(d.n)} in a row.`, `${pts(d.m)} so far. Some marriages are shorter.`],
    ],
  },
  {
    type: "one-captain",
    find: (f) => f.ids.flatMap((id) => {
      const { p } = f.now(id).captain;
      return f.g >= 6 && f.isWhole(id) && f.streak(id, (week) => week.captain.p.id === p.id) === f.g
        ? [{ about: [id], score: 86, figure: `${f.g}`, unit: "times the same captain", players: [p.id], d: { n: f.g, p: full(p), m: f.gave(id, p.id) } }]
        : [];
    }),
    say: (t, d) => [
      [`${t.a} have had only one captain all season: ${d.p}.`, `Every gameweek since the first, and ${pts(d.m)} from it.`],
      [`${t.a} made ${d.p} captain in all ${d.n} gameweeks.`, `The armband has never been anywhere else.`],
      [`${d.p} has been ${own(t.a)} captain in every gameweek.`, `${pts(d.m)} so far. Till death do them part.`],
      [`Nobody but ${d.p} has worn ${own(t.a)} armband this season.`, `That is ${d.n} gameweeks, for ${pts(d.m)}.`],
      [`${d.p} has ${pts(d.m)} as captain, in all ${d.n} gameweeks for ${t.a}.`, `One choice, and no looking back.`],
    ],
  },
  {
    type: "last-original",
    find: (f) => f.ids.flatMap((id) => {
      if (f.g < 8 || !f.isWhole(id)) return [];
      const kept = keptFromStart(f, id);
      const p = kept.length === 1 ? f.now(id).squad.find((mate) => mate.p.id === kept[0])?.p : null;
      return p
        ? [{ about: [id], score: 74, figure: "1", unit: "of the first 15 still here", players: [p.id], d: { n: f.g, p: full(p), m: f.gave(id, p.id), c: f.led(id, p.id) } }]
        : [];
    }),
    say: (t, d) => [
      [`Only one player has never left ${t.a}: ${d.p}.`, `The other 14 from gameweek 1 were all sold at some point.`],
      [`Only ${d.p} is left from ${own(t.a)} first 15 players.`, `14 others came and went. This one stayed for all ${d.n} gameweeks.`],
      [`14 of ${own(t.a)} first 15 players were sold.`, `Only ${d.p} stayed the whole time, and gave ${pts(d.m)}.${weeksTwice(d.c)}`],
      [`${d.p} is the only one of ${own(t.a)} first 15 who was never sold.`, `${d.n} gameweeks already. The keys of the house are safe there.`],
      [`${d.p} has been with ${t.a} since gameweek 1, for ${pts(d.m)}.`, `The other 14 of that first team were all sold at some point.${weeksTwice(d.c)}`],
    ],
  },
  {
    type: "all-new",
    find: (f) => f.ids.flatMap((id) => {
      if (f.g < 6 || !f.isWhole(id) || f.now(id).chip === "freehit") return [];
      const first = f.all(id)[0];
      return f.now(id).squad.some((mate) => has(first, mate.p.id))
        ? []
        : [{ about: [id], score: 80, figure: "0", unit: "players left from gameweek 1", d: { n: f.g, m: new Set(f.real(id).flatMap((week) => week.squad.map((mate) => mate.p.id))).size } }];
    }),
    say: (t, d) => [
      [`All 15 of ${own(t.a)} players from gameweek 1 are gone.`, `New house, new furniture.`],
      [`${t.a} have changed all 15 players since gameweek 1.`, `${d.m} different players have been through this team.`],
      [`Not one of ${own(t.a)} first 15 players is left after ${d.n} gameweeks.`, `${d.m} players have come through the door so far.`],
      [`15 players started the season with ${t.a}. None of them is there now.`, `The team has seen ${d.m} players so far. Somebody keeps moving house.`],
      [`Zero of the first 15 players are still with ${t.a}.`, `Only the name of the team stayed the same.`],
    ],
  },
  {
    type: "only-faithful",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      if (!f.isWhole(id) || f.now(id).chip === "freehit") return [];
      return keptFromStart(f, id).flatMap((player) => {
        const others = f.ids.filter((other) => other !== id && f.isWhole(other));
        const started = others.filter((other) => has(f.all(other)[0], player));
        if (started.length < 3 || others.some((other) => keptFromStart(f, other).includes(player))) return [];
        const p = f.player(player)!;
        return [{ about: [id], score: 62 + cap(0, started.length * 2, 24), players: [player], d: { p: full(p), short: p.name, n: started.length, m: f.gave(id, player), g: f.g, c: f.led(id, player) } }];
      }).slice(0, 1);
    }),
    say: (t, d) => [
      [`Only ${t.a} have kept ${d.p} since gameweek 1.`, `${d.n} other teams started with the same player, and all of them sold.`],
      [`${d.n} other teams gave up on ${d.p}. ${t.a} never did.`, `Kept since gameweek 1, for ${pts(d.m)}.${weeksTwice(d.c)}`],
      [`${t.a} are the only team that never sold ${d.p}.`, `${d.n + 1} of us started the season with ${d.short}. One stayed loyal.`],
      [`${d.n + 1} of us started with ${d.p}, and only ${t.a} kept him.`, `That is what we call faithful.`],
      [`Everybody else sold ${d.p} at some point, but not ${t.a}.`, `${d.g} gameweeks together, and ${pts(d.m)}.${weeksTwice(d.c)}`],
    ],
  },
  {
    type: "big-share",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const mates = f.all(id).flatMap((week) => week.squad);
      const all = sum(mates.map(worth));
      const [player, m] = Array.from(new Set(mates.map((mate) => mate.p.id)), (key) => [key, f.gave(id, key)]).sort((a, b) => b[1] - a[1])[0];
      const n = percent(m, all);
      const p = f.now(id).squad.find((mate) => mate.p.id === player)?.p;
      return p && n >= 17 ? [{ about: [id], score: 45 + cap(0, n * 1.6, 45), figure: `${n}%`, unit: "of all points", players: [player], d: { p: full(p), short: p.name, n, m, c: f.led(id, player) } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} has given ${t.a} ${d.n}% of all ${t.their} points.`, `${pts(d.m)} from one player. Please, nobody touch those legs.${weeksTwice(d.c)}`],
      [`${pts(d.m)} of ${own(t.a)} season came from one player: ${d.p}.`, `That is ${d.n}% of everything.${weeksTwice(d.c)}`],
      [`Without ${d.p}, ${t.a} would miss ${d.n}% of the points.`, `${d.short} alone gave ${pts(d.m)}.${weeksTwice(d.c)}`],
      [`${d.p} has given ${t.a} ${pts(d.m)} this season.`, `That is ${d.n}% of everything. One man carries the bags.${weeksTwice(d.c)}`],
      [`${d.n}% of ${own(t.a)} points came from ${d.p}.`, `${pts(d.m)}. One man, and the whole trotro is moving.${weeksTwice(d.c)}`],
    ],
  },
  {
    type: "no-armband",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      const all = f.all(id);
      const never = f.now(id).squad.filter(({ p }) => !all.some((week) => week.captain.p.id === p.id || week.doubled?.p.id === p.id))
        .map(({ p }) => ({ p, n: all.filter((week) => week.pitch.some((mate) => mate.p.id === p.id)).length, m: f.gave(id, p.id) }))
        .sort((a, b) => b.m - a.m)[0];
      return never && never.n >= f.g * 0.7 && never.m >= f.g * 4.5
        ? [{ about: [id], score: 50 + cap(0, never.m / 4, 25), figure: "0", unit: "times captain", players: [never.p.id], d: { p: full(never.p), short: never.p.name, n: never.n, m: never.m } }]
        : [];
    }),
    say: (t, d) => [
      [`${d.p} has ${pts(d.m)} for ${t.a}, but was never captain.`, `${d.n} times in the starting team, and not once with the armband.`],
      [`${t.a} have never made ${d.p} captain, and he has ${pts(d.m)}.`, `He eats last, but he cooks every day.`],
      [`${d.p} has given ${t.a} ${pts(d.m)}, and ${t.they} never made him captain.`, `${d.n} times in the starting team. The quiet worker of the house.`],
      [`${pts(d.m)} and zero times captain: ${d.p}.`, `${t.a} have started this player ${d.n} times without giving the armband.`],
      [`${d.p} started ${d.n} times for ${t.a}, and was never captain.`, `${pts(d.m)} all the same. All the work, and no title.`],
    ],
  },
  {
    type: "unchanged",
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => {
        const moves = f.moves(id, week.gw);
        return moves !== null && moves.ins.length === 0;
      });
      return n >= 2 ? [{ about: [id], score: 48 + cap(0, n * 6, 40), figure: `${n}`, unit: "gameweeks without a transfer", d: { n, m: sum(f.all(id).slice(-n).map((week) => week.score)), g: f.g } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have made no transfer for ${weeks(d.n)}.`, `The same 15 players gave ${pts(d.m)} in that time.`],
      [`${weeks(d.n)} in a row without a single transfer for ${t.a}.`, `Patience is also a plan.`],
      [`Same 15 players for ${t.a}, ${weeks(d.n)} long.`, `${pts(d.m)} without touching anything.`],
      [`No player in, no player out: ${t.a} have been quiet for ${weeks(d.n)}.`, `That gave ${pts(d.m)}.`],
      [`${t.a} have not bought anybody for ${weeks(d.n)}.`, `The market is open, but ${t.they} only came to greet.`],
    ],
  },
  {
    type: "kept-most",
    find: (f) => {
      if (f.g < 6) return [];
      const teams = f.ids.filter(f.isWhole).map((id) => ({ id, n: f.now(id).squad.filter((mate) => has(f.all(id)[0], mate.p.id)).length }));
      const best = f.ids.some((id) => f.now(id).chip === "freehit") ? null : onlyBest(teams, (team) => team.n);
      return best && best.n >= 5 ? [{ about: [best.id], score: 60 + best.n, figure: `${best.n}`, unit: "of the first 15 still here", d: { n: best.n, g: f.g } }] : [];
    },
    say: (t, d) => [
      [`${t.a} still have ${d.n} players from gameweek 1, the most of all of us.`, `The other teams have sold more of their first 15.`],
      [`${d.n} players from gameweek 1 are still with ${t.a}.`, `Nobody in our group has kept more.`],
      [`No team kept more of its first 15 players than ${t.a}: ${d.n}.`, `The most loyal house in our group.`],
      [`After ${d.g} gameweeks, ${t.a} still have ${d.n} of the first 15 players.`, `That is the most of all of us. Old friends are the best friends.`],
      [`${d.n} of ${own(t.a)} 15 players have been there since gameweek 1.`, `More than in any other team. Nobody gets thrown out easily here.`],
    ],
  },
  {
    type: "changed-most",
    find: (f) => {
      if (f.g < 6) return [];
      const teams = f.ids.map((id) => ({ id, n: new Set(f.all(id).flatMap((week) => week.squad.map((mate) => mate.p.id))).size }));
      const best = onlyBest(teams, (team) => team.n);
      return best ? [{ about: [best.id], score: 66, figure: `${best.n}`, unit: "different players", d: { n: best.n, m: Math.round(sum(teams.map((team) => team.n)) / teams.length), g: f.g } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have used ${d.n} different players this season.`, `Nobody in our group has used more. The average is ${d.m}.`],
      [`${d.n} players in ${d.g} gameweeks: ${t.a} change the most.`, `The rest of us used ${d.m} on average. That dressing room has a queue.`],
      [`${d.n} players so far: no team has had more than ${t.a}.`, `Even the coach needs name tags.`],
      [`${t.a} have had ${d.n} players since gameweek 1.`, `That is the most in our group, where ${d.m} is normal.`],
      [`${own(t.a)} team has had ${d.n} different players, the most of all of us.`, `The average is ${d.m}. A very busy dressing room.`],
    ],
  },
  {
    type: "many-captains",
    find: (f) => {
      if (f.g < 6) return [];
      const teams = f.ids.map((id) => ({ id, names: Array.from(new Map(f.all(id).map(({ captain }) => [captain.p.id, captain.p.name])).values()) }));
      const best = onlyBest(teams, (team) => team.names.length);
      return best && best.names.length >= 5
        ? [{ about: [best.id], score: 58 + best.names.length, figure: `${best.names.length}`, unit: "different captains", d: { n: best.names.length, g: f.g, k: new Set(teams.flatMap((team) => team.names)).size } }]
        : [];
    },
    say: (t, d) => [
      [`${t.a} have tried ${d.n} different captains in ${d.g} gameweeks.`, `Nobody in our group has tried more.`],
      [`${d.n} captains so far for ${t.a}.`, `In this team, everybody gets a turn. No other team gave the armband to so many.`],
      [`${own(t.a)} armband has been on ${d.n} different arms.`, `That is the most in our group this season.`],
      [`${t.a} have had ${d.n} captains in ${d.g} gameweeks, the most of all of us.`, `Still searching for the right one.`],
      [`${t.a} have given ${d.n} players the armband.`, `The search for the perfect captain goes on.`],
    ],
  },
  {
    type: "bench-regular",
    find: (f) => f.ids.flatMap((id) => {
      const best = f.now(id).bench.filter((mate) => mate.p.role > 1)
        .map(({ p }) => ({ p, n: f.streak(id, (week) => week.bench.some((mate) => mate.p.id === p.id)) }))
        .sort((a, b) => b.n - a.n)[0];
      if (!best || best.n < 5) return [];
      const m = sum(f.all(id).slice(-best.n).flatMap((week) => week.bench.filter((mate) => mate.p.id === best.p.id).map((mate) => mate.p.points)));
      return [{ about: [id], score: 50 + cap(0, best.n * 3, 30), figure: `${best.n}`, unit: "gameweeks on the bench", players: [best.p.id], d: { p: full(best.p), short: best.p.name, n: best.n, m } }];
    }),
    say: (t, d) => [
      [`${d.p} has been on ${own(t.a)} bench for ${weeks(d.n)} in a row.`, d.m > 0 ? `${pts(d.m)} in that time, and none of it counted.` : `He got 0 points in that time, so the seat was right.`],
      [`${d.p} has been on ${own(t.a)} bench ${d.n} gameweeks in a row.`, `By now he knows every plank of that bench.`],
      [`${weeks(d.n)} in a row on ${own(t.a)} bench: ${d.p}.`, `The bench has a regular guest. Bring him some water.`],
      [`${t.a} have kept ${d.p} on the bench for ${weeks(d.n)}.`, `${d.short} got ${pts(d.m)} while sitting there.`],
      [`${d.p} has waited ${weeks(d.n)} on ${own(t.a)} bench.`, `${pts(d.m)} in that time. He is still ready, coach.`],
    ],
  },
]);
