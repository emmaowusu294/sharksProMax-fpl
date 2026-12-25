import { ordinal } from "../../stories/week";
import { own } from "../../stories/you";
import { bestEleven, bestSwap, isDoubled, minutes, shown, sum, worth, type Facts } from "../facts";
import { cap, full, makeFamily, onlyBest, places, pts, twice, weeks } from "../kind";

const placeWith = (f: Facts, id: number, score: number) => 1 + f.ids.filter((other) => other !== id && f.now(other).score > score).length;
const benchSum = (f: Facts, id: number, gw = f.g) => sum(f.at(id, gw)!.bench.map((mate) => mate.p.points));
const placeNow = (f: Facts, id: number) => placeWith(f, id, f.now(id).score);

export const REGRET = makeFamily("regret", [
  {
    type: "bench-place",
    find: (f) => f.ids.flatMap((id) => {
      const week = f.now(id);
      if (week.chip === "bboost") return [];
      const n = bestEleven(week) - week.cost - week.score;
      const [m, k] = [placeNow(f, id), placeWith(f, id, week.score + n)];
      return n > 0 && m - k >= 5 ? [{ about: [id], score: 48 + cap(0, (m - k) * 2.5, 40), figure: `+${m - k}`, unit: "places on the bench", d: { n, m, k } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} came ${ordinal(d.m)} this week. With the best 11 it was ${ordinal(d.k)}.`, `${pts(d.n)} stayed on the bench. The captain stays the same in this sum.`],
      [`${pts(d.n)} on the bench dropped ${t.a} from ${ordinal(d.k)} to ${ordinal(d.m)} this week.`, `With the same captain, the best 11 had them. The food was in the kitchen all along.`],
      [`With the right 11, ${t.a} would have been ${ordinal(d.k)} this week, not ${ordinal(d.m)}.`, `The bench had ${pts(d.n)} too many.`],
      [`${t.a} lost ${places(d.m - d.k)} this week with ${pts(d.n)} on the bench.`, `${ordinal(d.m)} place, where the best 11 was good for ${ordinal(d.k)}.`],
      [`${ordinal(d.k)} place this week was on ${own(t.a)} bench. It became ${ordinal(d.m)}.`, `${pts(d.n)} more were possible with the best 11 and the same captain.`],
    ],
  },
  {
    type: "one-swap-away",
    find: (f) => {
      const board = f.weeks[f.g - 1];
      const field = board.hasEntries ? f.ids.filter((id) => board.entries.find((entry) => entry.entryId === id)?.isIn) : f.ids;
      const top = Math.max(...field.map((id) => f.now(id).score));
      return field.flatMap((id) => {
        const week = f.now(id);
        const swap = week.chip === "bboost" ? null : bestSwap(week);
        const n = top - week.score;
        return swap && n > 0 && swap.gain > n
          ? [{ about: [id], score: 92 - cap(0, n, 20), figure: `${n}`, unit: `point${n === 1 ? "" : "s"} short`, players: [swap.p.id], d: { p: full(swap.p), out: full(swap.out), n, m: top, k: swap.gain, s: week.score } }]
          : [];
      });
    },
    say: (t, d) => [
      [`${d.p} on the bench kept ${t.a} from first place this week.`, `In for ${d.out}, that was ${pts(d.k)} more, and the gap was only ${d.n}.`],
      [`${t.a} missed the best score of the week by ${pts(d.n)}.`, `${d.p} was on the bench, with ${pts(d.k)} more than ${d.out}. Ei, that one hurts.`],
      [`One change was enough for ${t.a} to win the week: ${d.p} for ${d.out}.`, `${d.s} points against ${d.m}. The answer sat on the bench.`],
      [`${t.a} got ${pts(d.s)}, and one change would have made ${t.them} first.`, `${d.p} instead of ${d.out} was worth ${pts(d.k)}. The best score was ${d.m}.`],
      [`${pts(d.n)} short of the best score: ${t.a} left ${d.p} on the bench.`, `He had ${pts(d.k)} more than ${d.out}. So close.`],
    ],
  },
  {
    type: "wrong-captain",
    find: (f) => f.ids.flatMap((id) => {
      const { doubled, pitch } = f.now(id);
      const best = [...pitch].sort((a, b) => b.p.points - a.p.points)[0];
      const n = doubled ? best.p.points - doubled.p.points : 0;
      return doubled && n >= 9 ? [{ about: [id], score: 50 + cap(0, n * 2, 40), figure: `\u2212${n}`, unit: "points on the armband", players: [doubled.p.id, best.p.id], d: { p: full(best.p), q: full(doubled.p), n, i: best.p.points, o: worth(doubled) } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} captain ${d.q} got ${pts(d.o)} with the double. ${d.p} got ${d.i} without it.`, `With the armband on the other arm, the week had ${pts(d.n)} more.`],
      [`${d.p} as captain would have given ${t.a} ${pts(d.n)} more.`, `Captain ${d.q} got ${d.o} with the double. The right man was standing next to him.`],
      [`${t.a} lost ${pts(d.n)} with captain ${d.q} instead of ${d.p}.`, `${d.q} got ${d.o} with the double, and the other one ${d.i} without it. Hindsight is the best coach.`],
      [`${pts(d.n)} lost on ${own(t.a)} captain choice: ${d.q}, not ${d.p}.`, `${d.o} with the double, against ${d.i} without. We move.`],
      [`${pts(d.i)} for ${d.p}, but ${d.q} was ${own(t.a)} captain.`, `He got ${d.o} with the double. The other way around was ${pts(d.n)} more.`],
    ],
  },
  {
    type: "wrong-keeper",
    find: (f) => f.ids.flatMap((id) => {
      const week = f.now(id);
      const [one, two] = [week.pitch.find((mate) => mate.p.role === 1), week.bench.find((mate) => mate.p.role === 1)];
      const n = one && two ? two.p.points - one.p.points : 0;
      // A goalkeeper with the armband counts twice, so that is another story.
      return one && two && one.times === 1 && n >= 5 && week.chip !== "bboost" ? [{ about: [id], score: 54 + cap(0, n * 3, 34), figure: `${two.p.points}`, unit: "points for the benched goalkeeper", players: [one.p.id, two.p.id], d: { p: full(two.p), q: full(one.p), i: two.p.points, o: one.p.points, n } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} goalkeeper on the bench got ${d.i}, the one on the pitch ${d.o}.`, `${d.p} watched, ${d.q} played. Next time, toss a coin.`],
      [`${d.p} got ${pts(d.i)} on ${own(t.a)} bench, and goalkeeper ${d.q} got ${d.o}.`, `A 50-50 choice, and the coin fell the wrong way.`],
      [`${t.a} lost ${pts(d.n)} with the wrong goalkeeper.`, `${d.p} had ${pts(d.i)} on the bench, against ${d.o} for ${d.q}.`],
      [`${d.p} got ${pts(d.i)}, but sat on ${own(t.a)} bench.`, `In goal was ${d.q}, with ${d.o}. Next time, toss a coin.`],
      [`${pts(d.n)} lost in goal for ${t.a} this week.`, `${d.q} started with ${d.o}, and ${d.p} watched with ${d.i}.`],
    ],
  },
  {
    type: "bench-beat-attack",
    find: (f) => f.ids.flatMap((id) => {
      const week = f.now(id);
      const attack = week.pitch.filter((mate) => mate.p.role === 4);
      const [n, m] = [benchSum(f, id), sum(attack.map(shown))];
      return n - m >= 6 && attack.length > 1 && week.chip !== "bboost" ? [{ about: [id], score: 52 + cap(0, (n - m) * 2, 32), figure: `${n}`, unit: "points on the bench", players: week.bench.map((mate) => mate.p.id), d: { n, m, k: attack.length, c: attack.some(isDoubled) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} bench got ${d.n}, and the ${d.k} forwards ${d.m}.`, `The watchmen caught more than the hunters.${twice(d.c)}`],
      [`${own(t.a)} ${d.k} forwards got ${pts(d.m)} together. The bench got ${d.n}.`, `Somebody should swap the seats.${twice(d.c)}`],
      [`${t.a} got ${pts(d.n)} on the bench and only ${d.m} from the forwards.`, `The goals were on holiday.${twice(d.c)}`],
      [`${pts(d.n)} on ${own(t.a)} bench, against ${d.m} from ${d.k} forwards.`, `Up front it was quiet. On the bench there was a party.${twice(d.c)}`],
      [`The four on ${own(t.a)} bench beat the forwards ${d.n} to ${d.m}.`, `A strange week. Somebody should swap the seats.${twice(d.c)}`],
    ],
  },
  {
    type: "cold-armband", own: true,
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => week.captain.p.points <= 2);
      return n >= 3 ? [{ about: [id], score: 60 + cap(0, n * 5, 30), figure: `${n}`, unit: "quiet captains in a row", d: { n, m: sum(f.all(id).slice(-n).map((week) => week.captain.p.points * 2)) } }] : [];
    }),
    say: (t, d) => [
      [`The last ${d.n} captains of ${t.a} got 4 points or less each, doubled.`, `${pts(d.m)} together. The armband needs a small prayer.`],
      [`${d.n} captains in a row gave ${t.a} 4 points or less, doubled.`, `It has to turn.`],
      [`${t.a} got ${pts(d.m)} from the last ${d.n} captains together.`, `That is already with the double. The armband is cold.`],
      [`${t.a} have waited ${weeks(d.n)} for a captain with more than 4 points.`, `The double is counted in there. By grace, the next one.`],
      [`Only ${pts(d.m)} from ${own(t.a)} last ${d.n} captains, double included.`, `No luck so far. We move.`],
    ],
  },
  {
    type: "big-one-on-bench",
    find: (f) => f.ids.flatMap((id) => {
      const week = f.now(id);
      const best = [...week.bench].sort((a, b) => b.p.points - a.p.points)[0];
      return best.p.points >= 11 && week.chip !== "bboost" ? [{ about: [id], score: 55 + cap(0, best.p.points * 2, 38), figure: `${best.p.points}`, unit: "points on the bench", players: [best.p.id], d: { p: full(best.p), n: best.p.points, m: Math.max(...week.pitch.map(shown)) } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} got ${pts(d.n)}, on ${own(t.a)} bench.`, d.m < d.n ? `Nobody on the pitch had more than ${d.m}, and that is with the captain doubled.` : `None of it counted. The best on the pitch had ${d.m}, with the captain doubled.`],
      [`${t.a} left ${pts(d.n)} on the bench with one player.`, `${d.p} had the time of his life, and it did not count.`],
      [`${pts(d.n)} from ${d.p} did not count for ${t.a}: he was on the bench.`, `The best seat in the house, and the wrong one.`],
      [`${pts(d.n)} for ${d.p}, and zero of them for ${t.a}.`, `He was on the bench. The jollof was ready, and nobody opened the pot.`],
      [`${own(t.a)} bench had ${d.p} and his ${pts(d.n)}.`, `Not one of them counted. The team will remember this bench.`],
    ],
  },
  {
    type: "vice-knew",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      const all = f.all(id).flatMap((week) => {
        const vice = week.squad.find((mate) => mate.isVice);
        return vice ? [{ v: vice.p.points, c: week.captain.p.points }] : [];
      });
      const n = all.filter(({ v, c }) => v > c).length;
      return all.length >= 8 && n / all.length >= 0.6 ? [{ about: [id], score: 58 + cap(0, (n / all.length) * 30, 30), figure: `${n}`, unit: `of ${all.length} times the vice did better`, d: { n, m: all.length } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} vice-captain beat the captain in ${d.n} of ${d.m} gameweeks.`, `Before the double, of course. Maybe swap the two.`],
      [`In ${d.n} of ${d.m} gameweeks, ${own(t.a)} vice-captain got more than the captain.`, `We counted both without the double. The assistant knows the work better than the boss.`],
      [`${d.n} times in ${d.m} gameweeks, ${own(t.a)} second choice was the better captain.`, `Both counted once, without the double. Good names, wrong order.`],
      [`${own(t.a)} captain lost to the vice-captain ${d.n} times in ${d.m} gameweeks.`, `That is without the double. Second choice, better choice.`],
      [`${d.n} times this season ${own(t.a)} vice-captain did better than the captain.`, `Out of ${d.m} gameweeks, and without the double. Number two keeps winning.`],
    ],
  },
  {
    type: "one-more-point",
    find: (f) => f.ids.flatMap((id) => {
      const { score } = f.now(id);
      const n = f.ids.filter((other) => f.now(other).score === score + 1).length;
      const m = placeNow(f, id);
      return n >= 3 ? [{ about: [id], score: 52 + n * 6, figure: "+1", unit: `point was worth ${n} places`, d: { n, m, k: m - n, s: score } }] : [];
    }),
    say: (t, d) => [
      [`One more point was worth ${d.n} places for ${t.a}.`, `${d.s} points meant ${ordinal(d.m)} this week. ${d.s + 1} was ${ordinal(d.k)}.`],
      [`${d.n} teams finished exactly one point above ${t.a} this week.`, `${ordinal(d.m)} place instead of ${ordinal(d.k)}. One yellow card can do that.`],
      [`One point kept ${t.a} from ${ordinal(d.k)} place this week.`, `${d.n} teams had ${d.s + 1}, and ${t.they} had ${d.s}.`],
      [`${t.a} came ${ordinal(d.m)} this week. One more point was ${ordinal(d.k)}.`, `${d.n} teams had just that one point more. The smallest gap hurts the most.`],
      [`${ordinal(d.k)} place was one point away for ${t.a}.`, `${d.n} teams were sitting on ${d.s + 1}. ${d.s} gave ${ordinal(d.m)}.`],
    ],
  },
  {
    type: "captain-missing",
    find: (f) => f.ids.flatMap((id) => {
      const { captain, doubled } = f.now(id);
      if (minutes(captain.p) > 0 || captain.p.points !== 0) return [];
      const moved = doubled && doubled !== captain ? doubled : null;
      return [{ about: [id], score: moved ? 60 + cap(0, worth(moved), 30) : 76, figure: `${moved ? worth(moved) : 0}`, unit: "points with the armband", players: moved ? [moved.p.id] : [], d: { p: full(captain.p), q: moved ? full(moved.p) : "", n: moved ? worth(moved) : 0 } }];
    }),
    say: (t, d) => d.q
      ? [
          [`${own(t.a)} captain ${d.p} did not play, so ${d.q} got the double: ${d.n}.`, `The vice-captain did the work. That is why we pick two.`],
          [`${d.p} was ${own(t.a)} captain, but did not play one minute.`, `${d.q} took the armband and got ${pts(d.n)} with the double.`],
          [`${t.a} got ${pts(d.n)} with the double from vice-captain ${d.q}.`, `Captain ${d.p} did not play one minute.`],
          [`Captain ${d.p} never came on for ${t.a}. ${d.q} got ${d.n} with the armband.`, `An empty chair, and somebody sat down.`],
          [`No minutes for ${own(t.a)} captain ${d.p}, and ${pts(d.n)} from ${d.q} instead.`, `The vice-captain counts twice then. Good that he was awake.`],
        ]
      : [
          [`${own(t.a)} captain ${d.p} did not play, and the vice-captain did not either.`, `So nobody got double points.`],
          [`${t.a} had no double points at all this week.`, `Captain ${d.p} did not play, and the vice-captain did not play either.`],
          [`No captain points for ${t.a}: ${d.p} did not play, and the vice neither.`, `Two names on the sheet, and an empty pitch. Ei.`],
          [`${own(t.a)} armband counted for nobody this week: ${d.p} did not play.`, `The vice-captain did not play either. The armband stayed at home.`],
          [`Captain ${d.p} did not play for ${t.a}, and neither did the vice.`, `A week without double points.`],
        ],
  },
  {
    type: "bench-empty",
    find: (f) => f.ids.flatMap((id) => {
      const week = f.now(id);
      const n = benchSum(f, id);
      return week.bench.every((mate) => mate.p.points <= 1) && n <= 2 && week.score >= f.average() && bestEleven(week) - week.cost === week.score
        ? [{ about: [id], score: 66, figure: "0", unit: "points missed", d: { n, m: week.score } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} picked the best possible 11 this week: ${pts(d.m)}.`, `The bench got ${pts(d.n)}, and the captain is counted as he was. Nothing to regret.`],
      [`${t.a} left no points behind: ${d.m} on the pitch, ${d.n} on the bench.`, `No other 11 had more, with the same captain.`],
      [`${pts(d.m)} for ${t.a}, and no other 11 had more.`, `With this captain, that is. The bench had ${pts(d.n)} in all.`],
      [`${t.a} got everything out of the 15 players: ${pts(d.m)}.`, `No other 11 had more, with this captain.`],
      [`${own(t.a)} whole bench got ${pts(d.n)}, and the right 11 played.`, `${pts(d.m)} in the end. Sleep well.`],
    ],
  },
  {
    type: "bench-season",
    find: (f) => {
      if (f.g < 6) return [];
      const teams = f.ids.filter(f.isWhole).map((id) => ({ id, n: sum(f.all(id).filter((week) => week.chip !== "bboost").map((week) => benchSum(f, id, week.gw))) }));
      const best = onlyBest(teams, (team) => team.n);
      return best ? [{ about: [best.id], score: 74, figure: `${best.n}`, unit: "points on the bench this season", d: { n: best.n, m: Math.round(sum(teams.map((team) => team.n)) / teams.length), g: f.g } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have left ${pts(d.n)} on the bench this season.`, `That is the most of all of us. The average is ${d.m}.`],
      [`${pts(d.n)} on the bench this season for ${t.a}, the most of all of us.`, `In ${d.g} gameweeks, and none of them counted. The richest bench in town.`],
      [`${own(t.a)} bench has ${pts(d.n)} this season. Nobody has more.`, `It could play in our league by itself.`],
      [`${pts(d.n)} have stayed on ${own(t.a)} bench so far.`, `No other team left so many. ${d.m} is normal.`],
      [`${pts(d.n)} have been on ${own(t.a)} bench this season, more than anywhere else.`, `The average is ${d.m}. If the bench counted, ${t.they} would love it.`],
    ],
  },
]);
