import { percent, sum, worth, type Facts, type Player } from "../facts";
import { CAPTAINS, cap, full, makeFamily, NO_TEAMS, onlyBest, pts } from "../kind";

// Who bought and who sold each player before this gameweek.
const market = (f: Facts) => f.once("market", () => {
  const found = new Map<number, { p: Player; ins: number[]; outs: number[]; points: number | null }>();
  const get = (p: Player) => {
    if (!found.has(p.id)) found.set(p.id, { p, ins: [], outs: [], points: f.player(p.id)?.points ?? null });
    return found.get(p.id)!;
  };
  for (const id of f.ids) {
    const moves = f.moves(id);
    moves?.ins.forEach((mate) => get(mate.p).ins.push(id));
    moves?.outs.forEach((out) => get(out.p).outs.push(id));
  }
  return Array.from(found.values());
});
const countMoves = (f: Facts, gw: number) => {
  const all = f.ids.flatMap((id) => {
    const moves = f.moves(id, gw);
    return moves && !moves.isWildcard ? [moves.ins.length] : [];
  });
  return { n: sum(all), teams: all.filter((count) => count > 0).length };
};
const few = (f: Facts, share: number, least: number) => Math.max(least, Math.round(f.ids.length * share));

export const MOOD = makeFamily("mood", [
  {
    type: "mass-buy",
    find: (f) => {
      const best = onlyBest(market(f), (item) => item.ins.length);
      return best && best.ins.length >= few(f, 0.13, 3) && best.points !== null
        ? [{ about: NO_TEAMS, score: 58 + cap(0, best.ins.length * 3, 34), figure: `${best.ins.length}`, unit: "teams bought the same player", d: { p: full(best.p), n: best.ins.length, m: best.points } }] : [];
    },
    say: (_, d) => [
      [`${d.n} of us bought ${d.p} this week.`, `He got ${pts(d.m)}. ${d.m >= 6 ? "Well shopped." : "We all stood in the same queue."}`],
      [`${d.n} teams bought ${d.p}, more than any other player this week.`, `He got ${pts(d.m)}. The most wanted man in town.`],
      [`${d.n} of us put ${d.p} in the bag this week, and he got ${d.m}.`, `One name on many shopping lists.`],
      [`${d.p} moved into ${d.n} of our teams at once, and got ${pts(d.m)}.`, `${d.m >= 6 ? "Welcome home." : "Give him time."}`],
      [`${d.n} teams had the same idea: buy ${d.p}. He got ${pts(d.m)}.`, `We should talk before the deadline.`],
    ],
  },
  {
    type: "mass-sale",
    find: (f) => {
      const best = onlyBest(market(f).filter((item) => item.points !== null), (item) => item.outs.length);
      return best && best.outs.length >= few(f, 0.13, 3) ? [{ about: NO_TEAMS, score: 56 + cap(0, best.outs.length * 3, 26) + (best.points! >= 8 ? 14 : 0), figure: `${best.outs.length}`, unit: "teams sold the same player", d: { p: full(best.p), n: best.outs.length, m: best.points! } }] : [];
    },
    say: (_, d) => [
      [`${d.n} of us sold ${d.p} this week.`, d.m >= 7 ? `Then he got ${pts(d.m)}. Ei, all of us together.` : `He got ${pts(d.m)}, so nobody lost much.`],
      [`${d.p} left ${d.n} of our teams this week, and got ${pts(d.m)}.`, `The door was open.`],
      [`${pts(d.m)} for ${d.p}, just after ${d.n} of us sold him.`, `${d.m >= 7 ? "His goodbye letter was not friendly." : "Not a bad time to say goodbye."}`],
      [`${d.n} teams said goodbye to ${d.p}.`, d.m >= 7 ? `His goodbye letter: ${pts(d.m)}.` : `${pts(d.m)} says it was not a bad time.`],
      [`${d.n} teams sold ${d.p}, more than any other player this week.`, `He got ${pts(d.m)}.`],
    ],
  },
  {
    type: "group-hero",
    find: (f) => {
      const best = onlyBest(f.playersNow().map((p) => ({ p, n: sum(f.ids.map((id) => f.gave(id, p.id, [f.now(id)]))) })), (item) => item.n);
      const all = sum(f.ids.flatMap((id) => f.now(id).squad.map(worth)));
      const share = best ? percent(best.n, all) : 0;
      return best && share >= 8 ? [{ about: NO_TEAMS, score: 58 + cap(0, share, 32), figure: `${best.n}`, unit: "points for all of us together", d: { p: full(best.p), n: best.n, m: f.users(best.p.id).length, k: share } }] : [];
    },
    say: (_, d) => [
      [`${d.p} gave our group ${pts(d.n)} this week, captains counted twice.`, `He was on the pitch in ${d.m} of our teams. Everybody ate.`],
      [`${pts(d.n)} from ${d.p}: nobody gave us more this week.`, `Over ${d.m} teams, with captains counted twice. That is ${d.k}% of everything we got.`],
      [`${d.k}% of all our points this week came from ${d.p}.`, `${d.n} in total, captains counted twice. The big pot was his.`],
      [`${d.p} gave ${d.m} of our teams ${pts(d.n)} together.`, `Captains counted twice. The player of the week for our group.`],
      [`Together we got ${pts(d.n)} from ${d.p}.`, `${d.m} of us had him on the pitch this week.${CAPTAINS}`],
    ],
  },
  {
    type: "long-silence",
    find: (f) => f.g < 6 ? [] : f.playersNow().flatMap((p) => {
      const m = f.owners(p.id).length;
      const last = [0, 1, 2, 3].map((back) => f.player(p.id, f.g - back)?.points);
      const total = last.every((value) => value !== undefined) ? sum(last as number[]) : 99;
      return m >= few(f, 0.25, 4) && total <= 7 ? [{ about: NO_TEAMS, score: 62 + cap(0, m, 26) - total, figure: `${total}`, unit: "points in 4 gameweeks", d: { p: full(p), n: total, m } }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 1),
    say: (_, d) => [
      [`${d.m} of us have ${d.p}, and he got ${pts(d.n)} in 4 gameweeks.`, `And still we wait.`],
      [`${d.p} has only ${pts(d.n)} from the last 4 gameweeks.`, `He is in ${d.m} of our teams. Patience is a virtue, they say.`],
      [`Only ${pts(d.n)} in 4 gameweeks from ${d.p}.`, `A quiet month for ${d.m} of our teams.`],
      [`${d.m} teams wait for ${d.p}: ${pts(d.n)} in 4 gameweeks.`, `The same trotro, and it does not come.`],
      [`${pts(d.n)} in 4 gameweeks, and ${d.m} of us still have ${d.p}.`, `We believe anyway.`],
    ],
  },
  {
    type: "ignored",
    find: (f) => {
      // FPL only told us this for the newest gameweek, so it takes turns.
      const p = f.season.memory.ignored;
      return p && f.g === f.season.last && f.g % 4 === 0 && p.points >= 10
        ? [{ about: NO_TEAMS, score: 84, figure: `${p.points}`, unit: "points that nobody here had", d: { p: full(p), n: p.points, m: f.ids.length } }] : [];
    },
    say: (_, d) => [
      [`${d.p} got ${pts(d.n)}, and not one of us had him.`, `${d.m} teams, 15 players each, and nobody looked that way.`],
      [`${d.p} got ${pts(d.n)}, and he is in none of our ${d.m} teams.`, `The one we all missed.`],
      [`${pts(d.n)} for ${d.p}. Zero for all ${d.m} of us.`, `He is in no team here. We were all looking at the same shop window.`],
      [`Nobody in our group had ${d.p}, and he got ${pts(d.n)}.`, `Now everybody will say they thought about it.`],
      [`${pts(d.n)} for ${d.p}, and none of our ${d.m} teams could use them.`, `He had a party, and we were not invited.`],
    ],
  },
  {
    type: "season-darling",
    find: (f) => {
      if (f.g < 6) return [];
      const counts = new Map<number, number>();
      for (const id of f.ids) for (const week of f.all(id)) for (const { p } of week.squad) counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
      const best = onlyBest(Array.from(counts), ([, count]) => count);
      const p = best && f.player(best[0]);
      const share = best ? percent(best[1], sum(f.ids.map((id) => f.all(id).length))) : 0;
      return p ? [{ about: NO_TEAMS, score: 60, figure: `${share}%`, unit: "of all our teams this season", d: { p: full(p), n: share, m: sum(f.ids.map((id) => f.gave(id, p.id))), g: f.g } }] : [];
    },
    say: (_, d) => [
      [`${d.p} was in ${d.n}% of our teams this season, more than anybody.`, `Over ${d.g} gameweeks he gave us ${pts(d.m)} together.`],
      [`No player was in our teams more often than ${d.p}: ${d.n}%.`, `Counted over ${d.g} gameweeks. If our group had a street, it would have his name.`],
      [`${d.n}% of all our teams this season had ${d.p}.`, `${pts(d.m)} for all of us together. Nobody was picked more often.`],
      [`${d.p} is our favourite of the season, in ${d.n}% of our teams.`, `Counted over ${d.g} gameweeks. We love him the most.`],
      [`${pts(d.m)} from one player for all of us together: ${d.p}.`, `Nobody was picked more often this season.`],
    ],
  },
  {
    type: "gone-for-all",
    find: (f) => f.g < 6 ? [] : Array.from(f.season.players.get(1)!.values()).flatMap((p) => {
      const n = f.owners(p.id, 1).length;
      return n >= few(f, 0.35, 4) && f.owners(p.id).length === 0 ? [{ about: NO_TEAMS, score: 60 + cap(0, n, 30), figure: `${n} \u2192 0`, unit: "teams with the same player", d: { p: full(p), n, g: f.g } }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 1),
    say: (_, d) => [
      [`${d.n} of us started the season with ${d.p}. Now nobody has him.`, `Not one team, after ${d.g} gameweeks.`],
      [`${d.p} was in ${d.n} of our teams in gameweek 1, and today in none.`, `Fame is short.`],
      [`From ${d.n} teams to zero in ${d.g} gameweeks: ${d.p}.`, `That is how fast the group forgets.`],
      [`Nobody in our group has ${d.p} any more. It was ${d.n} in gameweek 1.`, `We could not start without him. We can now.`],
      [`${d.n} teams had ${d.p} in gameweek 1. Now not one of us does.`, `Hot today, forgotten tomorrow.`],
    ],
  },
  {
    type: "in-fashion",
    find: (f) => f.g < 6 ? [] : f.playersNow().flatMap((p) => {
      const [n, m] = [f.owners(p.id).length, f.owners(p.id, f.g - 5).length];
      return n >= few(f, 0.3, 5) && m <= f.ids.length * 0.1 ? [{ about: NO_TEAMS, score: 58 + cap(0, (n - m) * 1.5, 34), figure: `${m} \u2192 ${n}`, unit: "teams in 5 gameweeks", d: { p: full(p), n, m, k: p.points } }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 1),
    say: (_, d) => [
      [`${d.n} of us have ${d.p} now. Five gameweeks ago it was ${d.m === 0 ? "nobody" : d.m === 1 ? "one team" : `${d.m} teams`}.`, `The new fashion in our group.`],
      [`${d.p} went from ${d.m} to ${d.n} of our teams in 5 gameweeks.`, `This week he gave ${pts(d.k)}. Everybody wants him now.`],
      [`${d.p} is in ${d.n - d.m} more of our teams than 5 gameweeks ago.`, `It was ${d.m}, and now it is ${d.n}. Nobody climbs faster on our shopping lists.`],
      [`${d.n} of us have ${d.p}. Five gameweeks ago it was ${d.m}.`, `When the music plays, we all dance.`],
      [`${d.p} is in ${d.n} of our teams now, up from ${d.m} five gameweeks ago.`, `A new favourite. He gave ${pts(d.k)} this week.`],
    ],
  },
  {
    type: "out-of-fashion",
    find: (f) => f.g < 6 ? [] : Array.from(f.season.players.get(f.g - 5)!.values()).flatMap((p) => {
      const [m, n] = [f.owners(p.id).length, f.owners(p.id, f.g - 5).length];
      return n >= few(f, 0.35, 5) && m <= f.ids.length * 0.15 ? [{ about: NO_TEAMS, score: 58 + cap(0, (n - m) * 1.5, 32), figure: `${n} \u2192 ${m}`, unit: "teams in 5 gameweeks", d: { p: full(p), n, m } }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 1),
    say: (_, d) => [
      [`${d.n} of our teams had ${d.p} 5 gameweeks ago. Now it is ${d.m === 0 ? "none" : d.m}.`, `We have moved on.`],
      [`${d.p} went from ${d.n} of our teams to ${d.m} in 5 gameweeks.`, `Yesterday's phone, today's drawer.`],
      [`${d.p} lost ${d.n - d.m} of our teams in 5 gameweeks.`, `From ${d.n} to ${d.m}. The big goodbye of the last weeks.`],
      [`${d.n - d.m} of our teams let ${d.p} go in 5 gameweeks.`, `He is out of fashion. ${d.n} then, ${d.m} now.`],
      [`${d.n} of us had ${d.p} 5 gameweeks ago, and now ${d.m === 0 ? "nobody" : d.m} still ${d.m > 1 ? "do" : "does"}.`, `Out of sight, out of mind.`],
    ],
  },
  {
    type: "in-every-team",
    find: (f) => {
      const all = f.playersNow().filter((p) => f.owners(p.id).length >= Math.ceil(f.ids.length * 0.9));
      const best = [...all].sort((a, b) => f.owners(b.id).length - f.owners(a.id).length || b.points - a.points)[0];
      return best && f.ids.length >= 6 ? [{ about: NO_TEAMS, score: 68, figure: `${f.owners(best.id).length}`, unit: `of ${f.ids.length} teams`, d: { p: full(best), n: f.owners(best.id).length, m: f.ids.length, k: best.points } }] : [];
    },
    say: (_, d) => [
      [`${d.p} is in ${d.n === d.m ? "every single one of" : `${d.n} of`} our ${d.m} teams.`, `He got ${pts(d.k)}, so nobody won much ground with him.`],
      [`${d.n} of ${d.m} teams have ${d.p}.`, `When he scores, the whole street shouts. This week: ${pts(d.k)}.`],
      [`${d.p} got ${pts(d.k)}, and ${d.n} of our ${d.m} teams have him.`, `In our group he is like the national anthem.`],
      [`${d.m === d.n ? `All ${d.m}` : `All but ${d.m - d.n}`} of our ${d.m === d.n ? "" : `${d.m} `}teams have ${d.p}.`, `He got ${pts(d.k)} this week. Hard to find a street without him.`],
      [`${pts(d.k)} from ${d.p} for ${d.n} of our ${d.m} teams.`, `He belongs to almost all of us.`],
    ],
  },
  {
    type: "busy-market",
    find: (f) => {
      const now = countMoves(f, f.g).n;
      const before = Array.from({ length: Math.max(0, f.g - 2) }, (_, i) => countMoves(f, i + 2).n);
      return before.length >= 4 && now > Math.max(...before) ? [{ about: NO_TEAMS, score: 78, figure: `${now}`, unit: "transfers in one week", d: { n: now, m: Math.max(...before), k: countMoves(f, f.g).teams } }] : [];
    },
    say: (_, d) => [
      [`We have never made so many transfers in one gameweek: ${d.n}.`, `Without the Wildcards. The old record was ${d.m}.`],
      [`${d.n} transfers in one week, a record for our group.`, `${d.k} teams were on the market. It was like Makola on a Saturday.`],
      [`Our busiest transfer week of the season: ${d.n} players moved.`, `The most before this was ${d.m}, not counting Wildcards.`],
      [`${d.n} transfers by ${d.k} teams, more than ever this season.`, `Our whole group was shopping. Wildcards are not counted.`],
      [`${d.k} teams made ${d.n} transfers this week, our new record.`, `The old one was ${d.m}. Nobody could sit still.`],
    ],
  },
  {
    type: "bench-together",
    find: (f) => f.playersNow().flatMap((p) => {
      const benches = f.ids.filter((id) => f.now(id).chip !== "bboost" && f.now(id).bench.some((mate) => mate.p.id === p.id)).length;
      return benches >= few(f, 0.13, 3) && p.points >= 7 ? [{ about: NO_TEAMS, score: 54 + cap(0, benches * 2 + p.points, 38), figure: `${benches}`, unit: "benches with the same player", d: { p: full(p), n: benches, m: p.points, k: benches * p.points } }] : [];
    }).sort((a, b) => b.score - a.score).slice(0, 1),
    say: (_, d) => [
      [`${d.p} got ${pts(d.m)}, on the bench of ${d.n} teams.`, `Together that is ${pts(d.k)} that nobody could use.`],
      [`${d.n} of us left ${d.p} and his ${pts(d.m)} on the bench.`, `At least we are not alone.`],
      [`${pts(d.m)} from ${d.p}, on ${d.n} benches this week.`, `None of it counted. A shared pain.`],
      [`${d.n} teams had ${d.p} on the bench, and he got ${pts(d.m)}.`, `We can form a support group.`],
      [`${pts(d.k)} sat on our benches with one name: ${d.p}.`, `${d.n} teams did not start him, and he got ${d.m}.`],
    ],
  },
]);
