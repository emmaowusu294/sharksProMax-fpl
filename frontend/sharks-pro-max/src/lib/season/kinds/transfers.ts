import { own } from "../../stories/you";
import { isDoubled, shown, sum, worth, type Facts, type Moves } from "../facts";
import { asCaptain, cap, full, makeFamily, onlyBest, pts, twice, weeks, weeksTwice } from "../kind";

// Every team that changed something before this gameweek.
const movers = (f: Facts) =>
  f.ids.flatMap((id) => {
    const moves = f.moves(id);
    return moves && moves.ins.length > 0 ? [{ id, moves }] : [];
  });

// Points in minus points out minus the cost. null when a number is missing.
function balance(moves: Moves, cost: number) {
  if (moves.isWildcard || moves.outs.some((out) => out.points === null)) return null;
  const i = sum(moves.ins.map((mate) => mate.p.points));
  const o = sum(moves.outs.map((out) => out.points!));
  return { i, o, n: i - o - cost };
}

const costs = (cost: number) => (cost > 0 ? ` The extra transfers took ${pts(cost)}.` : "");
// Old and new players side by side: each one counts once, also the captain.
const armband = (isIn: number) => (isIn ? " Captains count once here." : "");
const hasArmband = (f: Facts, id: number, moves: Moves) => {
  const doubled = [f.now(id).doubled?.p.id, f.real(id).filter((week) => week.gw < f.g).pop()?.doubled?.p.id];
  return [...moves.ins, ...moves.outs].some(({ p }) => doubled.includes(p.id)) ? 1 : 0;
};

export const TRANSFERS = makeFamily("transfers", [
  {
    type: "sold-scored",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const out = moves.outs.filter((item) => item.points !== null).sort((a, b) => b.points! - a.points!)[0];
      if (!out || out.points! < 9) return [];
      const best = Math.max(...moves.ins.map(shown));
      return [{ about: [id], score: 58 + cap(0, out.points! * 2, 36), figure: `${out.points}`, unit: "points right after the sale", d: { p: full(out.p), short: out.p.name, n: out.points!, m: best, c: moves.ins.some((mate) => isDoubled(mate) && shown(mate) === best) ? 1 : 0 } }];
    }),
    say: (t, d) => [
      [`${t.a} sold ${d.p}, and he got ${pts(d.n)} right away.`, `The best new player got ${d.m}${asCaptain(d.c)}. Ei, football can be wicked.`],
      [`${d.p} got ${pts(d.n)} in the first gameweek after ${t.a} sold him.`, `FPL has no undo button.`],
      [`${t.a} sold ${d.p} just before he got ${pts(d.n)}.`, `Bad timing. The best of the new players got ${d.m}${asCaptain(d.c)}.`],
      [`${pts(d.n)} for ${d.p}, right after ${t.a} let him go.`, `One week too early. He did not even say goodbye.`],
      [`${pts(d.n)} for ${d.p}, one gameweek after ${t.a} sold him.`, `This is how a transfer keeps somebody awake at night.`],
    ],
  },
  {
    type: "signing-hit",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const best = moves.ins.filter((mate) => mate.times > 0).sort((a, b) => worth(b) - worth(a))[0];
      return best && best.p.points >= 10
        ? [{ about: [id], score: 54 + cap(0, best.p.points * 2, 36), figure: `${worth(best)}`, unit: isDoubled(best) ? "points as captain" : "points at once", players: [best.p.id], d: { p: full(best.p), short: best.p.name, n: worth(best), c: isDoubled(best) ? 1 : 0 } }]
        : [];
    }),
    say: (t, d) => [
      [`${t.a} bought ${d.p}, and he got ${pts(d.n)}${asCaptain(d.c)} right away.`, `That is how to say good morning to a new team.`],
      [`${d.p} got ${pts(d.n)}${asCaptain(d.c)} in his first gameweek for ${t.a}.`, `No warming up needed.`],
      [`First week with ${t.a}, and ${d.p} already has ${pts(d.n)}${asCaptain(d.c)}.`, `He came to work, not to greet.`],
      [`${pts(d.n)}${asCaptain(d.c)} from a new player: ${d.p} for ${t.a}.`, `A perfect first week.`],
      [`New in ${own(t.a)} team, and ${pts(d.n)}${asCaptain(d.c)} at once: ${d.p}.`, `Some transfers need time. This one needed one gameweek.`],
    ],
  },
  {
    type: "signing-blank",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const cost = f.now(id).cost;
      const used = moves.ins.filter((mate) => mate.times > 0).sort((a, b) => worth(b) - worth(a));
      return cost > 0 && !moves.isWildcard && used.length > 0 && worth(used[0]) <= 2
        ? [{ about: [id], score: 56 + cap(0, cost * 2, 30), figure: `\u2212${cost}`, unit: "points for transfers", players: used.map((mate) => mate.p.id), d: { p: full(used[0].p), n: worth(used[0]), m: cost, k: used.length, c: isDoubled(used[0]) ? 1 : 0 } }]
        : [];
    }),
    say: (t, d) => [
      [`${t.a} gave up ${pts(d.m)} for transfers, and the best new player got ${d.n}${asCaptain(d.c)}.`, `That was ${d.p}. The food looked better on the menu.`],
      [`${pts(d.m)} off for transfers, and only ${pts(d.n)} from ${own(t.a)} best new player${d.c ? ", the captain" : ""}.`, `That was ${d.p}. Small small, it will come.`],
      [`${d.p} was the best of ${own(t.a)} new players, with only ${pts(d.n)}${asCaptain(d.c)}.`, `The extra transfers took ${pts(d.m)}. It has to get better from here.`],
      [`${d.p} came to ${t.a} and got ${pts(d.n)}${asCaptain(d.c)}.`, `None of the new players on the pitch had more. The transfers took ${pts(d.m)} off the score.`],
      [`Extra transfers took ${pts(d.m)} from ${t.a}, and no new player got more than ${d.n}.`, `The bag was heavy, and the shop was empty.${twice(d.c)}`],
    ],
  },
  {
    type: "best-signing",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const real = f.real(id);
      const found = f.now(id).chip === "freehit" ? [] : f.now(id).squad.flatMap(({ p }) => {
        // The newest time he came in.
        let first = real.length - 1;
        while (first > 0 && real[first - 1].has.has(p.id)) first--;
        const from = real[first].gw;
        return first > 0 && from <= f.g - 3 ? [{ p, from, n: f.gave(id, p.id, f.all(id).filter((week) => week.gw >= from)), c: f.led(id, p.id, f.all(id).filter((week) => week.gw >= from)) }] : [];
      });
      const best = found.sort((a, b) => b.n - a.n)[0];
      return best && best.n >= 40 ? [{ about: [id], score: 46 + cap(0, best.n / 3, 36), figure: `${best.n}`, unit: "points since the transfer", players: [best.p.id], d: { p: full(best.p), short: best.p.name, n: best.n, m: best.from, c: best.c } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} has ${pts(d.n)} since ${t.a} bought him, ${t.their} best buy so far.`, `He came in gameweek ${d.m}.${weeksTwice(d.c)}`],
      [`${d.p} has given ${t.a} ${pts(d.n)} since gameweek ${d.m}.`, `No other player in this team has given more after a transfer.${weeksTwice(d.c)}`],
      [`${d.p} is ${own(t.a)} best buy: ${pts(d.n)} since gameweek ${d.m}.`, `Put that one on the wall.${weeksTwice(d.c)}`],
      [`${pts(d.n)} from one transfer: ${d.p}, for ${t.a} since gameweek ${d.m}.`, `The gift that keeps giving.${weeksTwice(d.c)}`],
      [`Since gameweek ${d.m}, ${d.p} got ${pts(d.n)} for ${t.a}.`, `Of all the players bought and still there, that is the best one.${weeksTwice(d.c)}`],
    ],
  },
  {
    type: "got-away",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const real = f.real(id);
      const best = real.slice(0, -1).flatMap((week, index) =>
        week.squad.flatMap(({ p }) => {
          const later = f.all(id).filter((item) => item.gw > week.gw);
          // Sold for good, and we know every gameweek since.
          if (later.some((item) => item.has.has(p.id))) return [];
          const from = real[index + 1].gw;
          const known = Array.from({ length: f.g - from + 1 }, (_, i) => f.player(p.id, from + i)?.points);
          return known.length >= 3 && known.every((value) => value !== undefined)
            ? [{ p: f.player(p.id) ?? p, m: from, k: known.length, n: sum(known as number[]) }] : [];
        })).sort((a, b) => b.n / b.k - a.n / a.k).find((item) => item.n >= 25 && item.n / item.k >= 5.5);
      return best ? [{ about: [id], score: 52 + cap(0, best.n / 2.5, 34), figure: `${best.n}`, unit: "points since the sale", d: { p: full(best.p), short: best.p.name, n: best.n, m: best.m, k: best.k } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} has ${pts(d.n)} since ${t.a} sold him.`, `That was before gameweek ${d.m}. This one hurts a little.`],
      [`${t.a} sold ${d.p}, and he has ${pts(d.n)} since then.`, `That was before gameweek ${d.m}. The one that got away.`],
      [`${t.a} sold ${d.p} before gameweek ${d.m}, and missed ${pts(d.n)}.`, `He got them in ${weeks(d.k)}, for other teams.`],
      [`${pts(d.n)} in ${weeks(d.k)} for ${d.p}, after ${t.a} sold him.`, `The ex always looks better after the break-up.`],
      [`Since leaving ${t.a}, ${d.p} has ${pts(d.n)}.`, `Sold before gameweek ${d.m}. Do not check his profile.`],
    ],
  },
  {
    type: "bought-back",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const real = f.real(id);
      const old = moves.ins.flatMap((mate) => {
        const { p } = mate;
        const last = real.filter((week) => week.gw < f.g && week.has.has(p.id)).pop();
        const away = last ? real.filter((week) => week.gw > last.gw && week.gw < f.g).length : 0;
        return away >= 2 ? [{ p, n: away, m: shown(mate), k: last!.gw, c: isDoubled(mate) ? 1 : 0 }] : [];
      }).sort((a, b) => b.n - a.n)[0];
      return old ? [{ about: [id], score: 60 + cap(0, old.n * 2, 24), players: [old.p.id], d: { p: full(old.p), short: old.p.name, n: old.n, m: old.m, k: old.k, c: old.c } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} bought ${d.p} back, and he got ${pts(d.m)}${asCaptain(d.c)} this week.`, `He was sold after gameweek ${d.k}. Welcome home.`],
      [`${t.a} sold ${d.p}, bought him again, and he got ${pts(d.m)}${asCaptain(d.c)}.`, `Some exes never really leave.`],
      [`${d.p} is back with ${t.a} after ${weeks(d.n)} away, with ${pts(d.m)}${asCaptain(d.c)}.`, `An old love returns.`],
      [`After ${weeks(d.n)} away, ${d.p} plays for ${t.a} again.`, `He got ${pts(d.m)}${asCaptain(d.c)} this week.`],
      [`${t.a} missed ${d.p} for ${weeks(d.n)}, and bought him again.`, `This week he got ${pts(d.m)}${asCaptain(d.c)}. Some doors never close.`],
    ],
  },
  {
    type: "transfers-lost",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const cost = f.now(id).cost;
      const sums = balance(moves, cost);
      return sums && sums.n <= -9 ? [{ about: [id], score: 50 + cap(0, -sums.n * 1.5, 38), figure: `\u2212${-sums.n}`, unit: "points on transfers", d: { n: -sums.n, i: sums.i, o: sums.o, m: cost, c: hasArmband(f, id, moves) } }] : [];
    }),
    say: (t, d) => [
      [`This week's transfers left ${t.a} ${pts(d.n)} worse off.`, `The new players got ${d.i}, and the ones who left got ${d.o}.${costs(d.m)}${armband(d.c)}`],
      [`${t.a} would have ${pts(d.n)} more without this week's transfers.`, `Sold: ${pts(d.o)}. Bought: ${pts(d.i)}.${costs(d.m)}${armband(d.c)} Sometimes sitting still is a skill.`],
      [`The players ${t.a} sold got ${pts(d.o)}. The new ones got ${d.i}.`, `All together the changes gave minus ${d.n}${d.m > 0 ? `, with the ${pts(d.m)} for extra transfers` : ""}.${armband(d.c)}`],
      [`Transfers took ${pts(d.n)} from ${t.a} this week.`, `${pts(d.i)} came in, and ${d.o} went out.${costs(d.m)}${armband(d.c)} The market was not kind.`],
      [`Minus ${d.n} from transfers for ${t.a} this week.`, `The players who left got ${d.o}, and the new ones ${d.i}.${costs(d.m)}${armband(d.c)}`],
    ],
  },
  {
    type: "transfers-won",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const cost = f.now(id).cost;
      const sums = balance(moves, cost);
      return sums && sums.n >= 9 ? [{ about: [id], score: 50 + cap(0, sums.n * 1.5, 38), figure: `+${sums.n}`, unit: "points on transfers", players: moves.ins.map((mate) => mate.p.id), d: { n: sums.n, i: sums.i, o: sums.o, m: cost, c: hasArmband(f, id, moves) } }] : [];
    }),
    say: (t, d) => [
      [`This week's transfers made ${t.a} ${pts(d.n)} better.`, `The new players got ${d.i}, and the ones who left got ${d.o}.${costs(d.m)}${armband(d.c)}`],
      [`${t.a} got ${pts(d.n)} more out of this week's transfers.`, `Bought: ${pts(d.i)}. Sold: ${pts(d.o)}.${costs(d.m)}${armband(d.c)} A good day on the market.`],
      [`${own(t.a)} new players got ${pts(d.i)}. The old ones got ${d.o}.`, `That is how to go shopping.${costs(d.m)}${armband(d.c)}`],
      [`Plus ${d.n} from transfers for ${t.a} this week.`, `${pts(d.i)} came in, and ${d.o} went out.${costs(d.m)}${armband(d.c)}`],
      [`${t.a} would have ${pts(d.n)} less without this week's transfers.`, `${d.i} came in against ${d.o}.${costs(d.m)}${armband(d.c)} Somebody read the market well.`],
    ],
  },
  {
    type: "short-stay",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const real = f.real(id);
      const short = moves.isWildcard || real.length < 3 ? [] : moves.outs.flatMap(({ p }) => {
        const had = real.filter((week) => week.has.has(p.id));
        return had.length === 1 && had[0] === real[real.length - 2] ? [{ p, m: shown(had[0].squad.find((mate) => mate.p.id === p.id)!), k: had[0].gw, c: f.led(id, p.id, had) }] : [];
      });
      const best = short.sort((a, b) => a.m - b.m)[0];
      return best ? [{ about: [id], score: 58 + cap(0, (6 - best.m) * 3, 20), figure: "1", unit: "gameweek in the team", d: { p: full(best.p), short: best.p.name, m: best.m, k: best.k, c: best.c } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} lasted only one gameweek with ${t.a}.`, `Bought for gameweek ${d.k}, ${pts(d.m)}${asCaptain(d.c)}, and sold again.`],
      [`${d.p} got ${pts(d.m)}${asCaptain(d.c)} in one gameweek with ${t.a}, and had to go.`, `That was gameweek ${d.k}. He did not even unpack.`],
      [`${t.a} had ${d.p} for one gameweek only: ${pts(d.m)}${asCaptain(d.c)}.`, `In for gameweek ${d.k}, out right after it.`],
      [`${t.a} bought ${d.p}, and sold him one gameweek later.`, `He got ${pts(d.m)}${asCaptain(d.c)} in that one week.`],
      [`Hello and goodbye: ${d.p} played one gameweek for ${t.a}.`, `Gameweek ${d.k}, with ${pts(d.m)}${asCaptain(d.c)}. No send-off party.`],
    ],
  },
  {
    type: "signing-benched",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const best = moves.ins.filter((mate) => mate.position > 11).sort((a, b) => b.p.points - a.p.points)[0];
      return best && best.p.points >= 7 && !moves.isWildcard && f.now(id).chip !== "bboost"
        ? [{ about: [id], score: 64 + cap(0, best.p.points * 2, 28), figure: `${best.p.points}`, unit: "points on the bench", players: [best.p.id], d: { p: full(best.p), short: best.p.name, n: best.p.points } }]
        : [];
    }),
    say: (t, d) => [
      [`${t.a} bought ${d.p}, put him on the bench, and he got ${pts(d.n)}.`, `Bought the generator, and then left it off during dumsor.`],
      [`New player ${d.p} got ${pts(d.n)} on ${own(t.a)} bench.`, `The transfer was right. The place in the team was not.`],
      [`${pts(d.n)} for ${own(t.a)} new player ${d.p}, but on the bench.`, `The right idea, one step too early.`],
      [`${t.a} bought ${d.p} this week, and left his ${pts(d.n)} on the bench.`, `Ei. The new shoes stayed in the box.`],
      [`${own(t.a)} new player ${d.p} got ${pts(d.n)} that did not count.`, `He was on the bench. The door was open, and nobody called him in.`],
    ],
  },
  {
    type: "signing-captain",
    find: (f) => movers(f).flatMap(({ id, moves }) => {
      const mate = moves.ins.find((item) => item.isCaptain && item.times === 2);
      return mate ? [{ about: [id], score: mate.p.points >= 8 ? 82 : mate.p.points <= 2 ? 72 : 60, figure: `${worth(mate)}`, unit: "points as captain", players: [mate.p.id], d: { p: full(mate.p), short: mate.p.name, n: worth(mate) } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} was ${own(t.a)} captain in his first week, and got ${pts(d.n)}.`, `No probation in this company.`],
      [`${t.a} bought ${d.p}, made him captain at once, and got ${pts(d.n)}.`, `Brave from the first day.`],
      [`New player, new captain for ${t.a}: ${d.p}, with ${pts(d.n)}.`, `He did not even know where the toilets are.`],
      [`${pts(d.n)} from a brand new captain: ${d.p}, for ${t.a}.`, `Bought and promoted in the same week.`],
      [`${t.a} gave the armband to new player ${d.p}: ${pts(d.n)}.`, `Trust on day one.`],
    ],
  },
  {
    type: "passed-on",
    find: (f) => {
      const all = movers(f);
      return all.flatMap((buyer) => all.flatMap((seller) => {
        if (buyer.id === seller.id || buyer.moves.isWildcard || seller.moves.isWildcard) return [];
        const mate = buyer.moves.ins.filter((item) => item.times > 0 && item.p.points >= 8 && seller.moves.outs.some((out) => out.p.id === item.p.id))
          .sort((a, b) => b.p.points - a.p.points)[0];
        return mate ? [{ about: [buyer.id, seller.id], score: 60 + cap(0, mate.p.points * 2, 32), figure: `${worth(mate)}`, unit: isDoubled(mate) ? "points as captain" : "points for the buyer", d: { p: full(mate.p), short: mate.p.name, n: worth(mate), c: isDoubled(mate) ? 1 : 0 } }] : [];
      })).sort((a, b) => b.score - a.score).slice(0, 12);
    },
    say: (t, d) => [
      [`${t.b} sold ${d.p}, and ${t.a} bought him the same week.`, `He got ${pts(d.n)}${asCaptain(d.c)}. One team's goodbye was the other team's hello.`],
      [`${d.p} moved from ${t.b} to ${t.a}, and got ${pts(d.n)}${asCaptain(d.c)} at once.`, `That one will be discussed.`],
      [`${t.a} bought ${d.p} in the week that ${t.b} sold him. He got ${pts(d.n)}${asCaptain(d.c)}.`, `Ei, the timing.`],
      [`${pts(d.n)} for ${t.a} from ${d.p}${asCaptain(d.c)}, just when ${t.b} let him go.`, `One bus left, and the other one was waiting.`],
      [`${t.b} sold ${d.p}, and he got ${pts(d.n)}${asCaptain(d.c)} for ${t.a} this week.`, `What one throws out, the other picks up.`],
    ],
  },
  {
    type: "no-extra-transfers",
    find: (f) => {
      if (f.g < 6) return [];
      const clean = f.ids.filter((id) => f.isWhole(id) && f.all(id).every((week) => week.cost === 0));
      return clean.length > 0 && clean.length <= 4
        ? clean.map((id) => ({ about: [id], score: 78 - clean.length * 5, figure: "0", unit: "points lost on transfers", d: { n: clean.length, m: f.g, k: f.ids.length } }))
        : [];
    },
    say: (t, d) => [
      [`${t.a} have not lost a single point on transfers this season.`, `${d.n === 1 ? "No other team" : `Only ${d.n} of us`} can say that after ${d.m} gameweeks.`],
      [`${d.m} gameweeks, and zero points off for transfers: ${t.a}.`, `Only ${d.n} of ${d.k} teams managed that.`],
      [`${t.a} have lost zero points on transfers in ${d.m} gameweeks.`, `A careful cook wastes no salt.`],
      [`${d.m} gameweeks without one extra transfer for ${t.a}.`, `That is ${d.n === 1 ? "the only team like that" : `one of ${d.n} teams like that`} in our group.`],
      [`No extra transfers for ${t.a} all season.`, `Only ${d.n} of ${d.k} teams can say so after gameweek ${d.m}.`],
    ],
  },
  {
    type: "most-moves",
    find: (f) => {
      const best = onlyBest(movers(f).filter(({ moves }) => !moves.isWildcard), ({ moves }) => moves.ins.length);
      return best && best.moves.ins.length >= 4
        ? [{ about: [best.id], score: 60 + cap(0, best.moves.ins.length * 3, 34), figure: `${best.moves.ins.length}`, unit: "new players", players: best.moves.ins.map((mate) => mate.p.id), d: { n: best.moves.ins.length, m: f.now(best.id).cost, s: f.now(best.id).score } }]
        : [];
    },
    say: (t, d) => [
      [`${t.a} brought in ${d.n} new players in one week, without a Wildcard.`, `The score was ${d.s}${d.m > 0 ? `, after ${pts(d.m)} off for transfers` : ""}.`],
      [`${t.a} made ${d.n} transfers in one week and scored ${d.s}.`, `Nobody changed more without a Wildcard.`],
      [`${d.n} new players in one week for ${t.a}, and ${pts(d.s)}.`, `A big shopping day.`],
      [`${t.a} changed ${d.n} players at once and got ${pts(d.s)}.`, `The dressing room needed introductions.`],
      [`No team changed more this week than ${t.a}: ${d.n} players.`, `The week ended on ${pts(d.s)}. Somebody was busy.`],
    ],
  },
]);
