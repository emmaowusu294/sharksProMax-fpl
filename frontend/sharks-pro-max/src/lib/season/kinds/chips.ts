import { own } from "../../stories/you";
import { listNames } from "../../stories/week";
import { sum, type Facts } from "../facts";
import { cap, CHIP, full, makeFamily, NO_TEAMS, onlyBest, ordinal, pts, weeks } from "../kind";

// The chips of this part of the season that a team has not used. Only what is
// known after this gameweek: we never look at what comes next.
function unused(f: Facts, id: number) {
  const now = f.season.memory.chips.filter((chip) => chip.firstGameweek <= f.g + 1 && chip.lastGameweek > f.g);
  return now.filter((chip) => !f.all(id).some((week) => week.chip === chip.name && week.gw >= chip.firstGameweek));
}
// Everybody who used this chip so far this season.
const uses = (f: Facts, chip: string) => f.ids.flatMap((id) => f.all(id).filter((week) => week.chip === chip));

export const CHIPS = makeFamily("chips", [
  {
    type: "best-triple",
    find: (f) => {
      const all = uses(f, "3xc").filter((week) => week.doubled);
      const best = all.length >= 3 ? onlyBest(all, (week) => week.doubled!.p.points) : null;
      return best ? [{ about: [best.id], score: 74, figure: `${best.doubled!.p.points * 2}`, unit: "points from the captain", players: [best.doubled!.p.id], gameweek: best.gw, d: { p: full(best.doubled!.p), n: best.doubled!.p.points * 2, g: best.gw, k: all.length } }] : [];
    },
    say: (t, d) => [
      [`${d.p} got ${pts(d.n)} for ${t.a} on Triple Captain day, our best.`, `That is with our double, in gameweek ${d.g}. ${d.k} of us have used that chip.`],
      [`${t.a} have the best Triple Captain of our season: ${d.p}, ${d.n}.`, `Gameweek ${d.g}, counted twice here. Nobody timed it better.`],
      [`${pts(d.n)} with the Triple Captain on ${d.p}: the best of ${d.k} is ${own(t.a)}.`, `That was gameweek ${d.g}, and here he counts twice.`],
      [`No Triple Captain got more than ${own(t.a)} ${d.p}: ${d.n}.`, `In gameweek ${d.g}, with our double. ${d.k} of us have used it.`],
      [`${own(t.a)} Triple Captain ${d.p} got ${pts(d.n)} in gameweek ${d.g}.`, `The best of ${d.k} so far. Here a captain counts twice, but nobody can take away the timing.`],
    ],
  },
  {
    type: "flat-triple",
    find: (f) => uses(f, "3xc").filter((week) => week.doubled && week.doubled.p.points <= 3 && week.gw >= f.g - 3).map((week) => ({
      about: [week.id], score: 70 - week.doubled!.p.points * 3, figure: `${week.doubled!.p.points * 2}`, unit: "points from the captain", players: [week.doubled!.p.id], gameweek: week.gw, d: { p: full(week.doubled!.p), n: week.doubled!.p.points * 2, g: week.gw },
    })),
    say: (t, d) => [
      [`${t.a} used the Triple Captain on ${d.p}. He got ${pts(d.n)}.`, `That is with our double, in gameweek ${d.g}. Big plate, small food.`],
      [`${own(t.a)} Triple Captain ${d.p} got only ${pts(d.n)}.`, `Gameweek ${d.g}, counted twice here. Big chip, small result.`],
      [`${pts(d.n)} from ${own(t.a)} Triple Captain, ${d.p}.`, `That was gameweek ${d.g}, with our double. He did not wake up.`],
      [`Only ${pts(d.n)} for ${t.a} with the Triple Captain in gameweek ${d.g}.`, `It was ${d.p}, counted twice here. It was going to be the big one.`],
      [`${t.a} saved the Triple Captain for ${d.p}, and got ${d.n}.`, `Gameweek ${d.g}, with our double. Some rice burns even on a small fire.`],
    ],
  },
  {
    type: "chips-expire",
    find: (f) => f.ids.flatMap((id) => {
      const left = unused(f, id);
      const m = Math.min(...left.map((chip) => chip.lastGameweek));
      const soon = left.filter((chip) => chip.lastGameweek === m);
      return soon.length >= 1 && m - f.g <= 6 && f.isWhole(id) && m > f.g
        ? [{ about: [id], score: 50 + soon.length * 9 + cap(0, (6 - (m - f.g)) * 3, 15), figure: `${soon.length}`, unit: `chip${soon.length === 1 ? "" : "s"} left until gameweek ${m}`, d: { n: soon.length, m, k: m - f.g, list: listNames(soon.map((chip) => CHIP[chip.name] ?? chip.name).sort()), g: f.g } }] : [];
    }),
    say: (t, d) => [
      [`After gameweek ${d.g}, ${t.a} had ${d.n} unused chip${d.n === 1 ? "" : "s"}, and the clock is ticking.`, `${d.list}. After gameweek ${d.m} ${d.n === 1 ? "it is" : "they are"} gone.`],
      [`Use it or lose it: ${t.a} had ${d.n} chip${d.n === 1 ? "" : "s"} left after gameweek ${d.g}.`, `${d.list}, good until gameweek ${d.m}.`],
      [`${t.a} are still saving ${d.n === 1 ? "a chip" : `${d.n} chips`}, as far as we know.`, `Not used until gameweek ${d.g}: ${d.list}. The last day is gameweek ${d.m}.`],
      [`${weeks(d.k)} left to use ${d.n === 1 ? "one chip" : `${d.n} chips`} for ${t.a}.`, `Counted after gameweek ${d.g}: ${d.list}. FPL does not give extra time.`],
      [`${d.list}: not used by ${t.a} up to gameweek ${d.g}.`, `Gameweek ${d.m} is the last chance. Meat in the freezer does not feed anybody.`],
    ],
  },
  {
    type: "chips-gone",
    find: (f) => {
      const set = f.season.memory.chips.filter((chip) => chip.firstGameweek <= f.g && chip.lastGameweek > f.g + 1);
      const gone = set.length < 3 ? [] : f.ids.filter((id) => f.isWhole(id) && set.every((chip) => f.all(id).some((week) => week.chip === chip.name && week.gw >= chip.firstGameweek)));
      return gone.length > 4 ? [] : gone.map((id) => ({ about: [id], score: 72 - gone.length * 3, figure: "0", unit: "chips left", d: { n: set.length, m: Math.min(...set.map((chip) => chip.lastGameweek)), k: gone.length, g: f.g } }));
    },
    say: (t, d) => [
      [`${t.a} have used all ${d.n} chips of this part of the season.`, `New ones only come after gameweek ${d.m}. From here it is bare hands.`],
      [`${t.a} had used all ${d.n} chips by gameweek ${d.g}.`, `${d.k === 1 ? "Nobody else has done that" : `Only ${d.k} of us have done that`}. An empty box.`],
      [`All ${d.n} chips are gone for ${t.a} until gameweek ${d.m} is over.`, `${t.They} did not wait.`],
      [`${t.a} have no chips left: all ${d.n} are used.`, `No Wildcard, no Free Hit. New ones come after gameweek ${d.m}.`],
      [`${d.n} chips used in ${d.g} gameweeks: ${t.a} have none left.`, `Every card in the hand is played.`],
    ],
  },
  {
    type: "chips-waiting",
    find: (f) => {
      const left = f.ids.filter(f.isWhole).map((id) => ({ id, soon: unused(f, id) }));
      const m = Math.min(...f.season.memory.chips.filter((chip) => chip.lastGameweek > f.g).map((chip) => chip.lastGameweek));
      const counts = left.map(({ soon }) => soon.filter((chip) => chip.lastGameweek === m).length);
      const n = sum(counts);
      return n >= f.ids.length && m - f.g <= 6 ? [{ about: NO_TEAMS, score: 74 + cap(0, (6 - (m - f.g)) * 3, 15), figure: `${n}`, unit: "unused chips in our group", d: { n, m, g: f.g, k: counts.filter((count) => count > 0).length, x: m - f.g } }] : [];
    },
    say: (_, d) => [
      [`Our group had ${d.n} unused chips after gameweek ${d.g}.`, `They all end with gameweek ${d.m}. ${weeks(d.x)} to go, so expect fireworks.`],
      [`${d.n} chips were still unused in our group after gameweek ${d.g}.`, `${d.k} teams have at least one. After gameweek ${d.m} they turn into dust.`],
      [`Something has to happen soon: ${d.n} chips, ${weeks(d.x)}.`, `That is what our group had left after gameweek ${d.g}.`],
      [`${d.k} of us still had a chip after gameweek ${d.g}, ${d.n} in all.`, `The last day is gameweek ${d.m}.`],
      [`Only ${weeks(d.x)} left for the ${d.n} unused chips in our group.`, `Counted after gameweek ${d.g}. The big rush is coming.`],
    ],
  },
  {
    type: "same-chip-day",
    find: (f) => {
      const [best] = Object.keys(CHIP).map((chip) => ({ chip, ids: f.ids.filter((id) => f.now(id).chip === chip) })).sort((a, b) => b.ids.length - a.ids.length);
      if (best.ids.length < 3) return [];
      const sorted = [...best.ids].sort((a, b) => f.now(b).score - f.now(a).score);
      return f.now(sorted[0]).score > f.now(sorted[1]).score ? [{ about: [sorted[0]], score: 58 + best.ids.length * 5, figure: `${best.ids.length}\u00d7`, unit: CHIP[best.chip], d: { c: CHIP[best.chip], n: best.ids.length, x: f.now(sorted[0]).score, y: f.now(sorted[sorted.length - 1]).score } }] : [];
    },
    say: (t, d) => [
      [`${d.n} of us used the ${d.c} in the same week.`, `${t.a} got the most out of it: ${d.x}. The lowest of the ${d.n} had ${d.y}.`],
      [`${d.n} teams used the ${d.c}, and scored from ${d.y} to ${d.x}.`, `The best one belongs to ${t.a}.`],
      [`${t.a} got ${pts(d.x)} with the ${d.c}, the most of ${d.n} teams.`, `They all had the same plan this week.`],
      [`${d.n} of us used the ${d.c}, and ${t.a} came out on top with ${d.x}.`, `It was in fashion this week.`],
      [`${t.a} won the ${d.c} race: ${d.x}, the most of ${d.n} teams.`, `The lowest had ${d.y}.`],
    ],
  },
  {
    type: "free-hit-good",
    find: (f) => f.ids.flatMap((id) => {
      const { chip, place, score } = f.now(id);
      return chip === "freehit" && place <= Math.max(3, f.ids.length * 0.2) ? [{ about: [id], score: 84 - place * 2, figure: ordinal(place), unit: "with a Free Hit", d: { n: score, x: place, m: f.ids.length } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} Free Hit worked: ${ordinal(d.x)} this week.`, `${pts(d.n)} with 15 borrowed players.`],
      [`${t.a} got ${pts(d.n)} with a Free Hit, for ${ordinal(d.x)} place.`, `A rented team for one week. Now the old players come back.`],
      [`${ordinal(d.x)} place this week for ${t.a} on a Free Hit.`, `${pts(d.n)}. One week only, and what a week.`],
      [`${own(t.a)} Free Hit gave ${pts(d.n)}.`, `${ordinal(d.x)} of ${d.m} teams this week. Well spent.`],
      [`${pts(d.n)} and ${ordinal(d.x)} place: that was ${own(t.a)} Free Hit.`, `A borrowed suit for the party, and it fitted.`],
    ],
  },
  {
    type: "free-hit-flat",
    find: (f) => f.ids.flatMap((id) => {
      const { chip, place, score } = f.now(id);
      return chip === "freehit" && score < f.average() - 5 ? [{ about: [id], score: 58 + cap(0, f.average() - score, 26), figure: `${score}`, unit: "points with a Free Hit", d: { n: score, x: place, m: Math.round(f.average()) } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} Free Hit got only ${d.n}, and our average was ${d.m}.`, `It did not hit much.`],
      [`${t.a} picked 15 new players for one week, and got ${d.n}.`, `Our average was ${d.m}.`],
      [`${pts(d.n)} with a Free Hit for ${t.a}, below our average of ${d.m}.`, `A free hit, and it went over the bar.`],
      [`${t.a} came ${ordinal(d.x)} with the Free Hit, on ${pts(d.n)}.`, `Our average was ${d.m}. The old team will not say a word.`],
      [`Only ${pts(d.n)} from ${own(t.a)} 15 Free Hit players.`, `One week, one new team, one average of ${d.m} above it.`],
    ],
  },
  {
    type: "wildcard-effect",
    find: (f) => f.ids.flatMap((id) => {
      const card = f.all(id).filter((week) => week.chip === "wildcard").pop();
      if (!card || f.g - card.gw !== 3) return [];
      // Against our average, so an easy week does not count as better play.
      const above = (from: number, to: number) => {
        const list = f.all(id).filter((week) => week.gw >= from && week.gw <= to).map((week) => week.score - f.average(week.gw));
        return list.length === to - from + 1 ? sum(list) / list.length : null;
      };
      const [before, after] = [above(card.gw - 4, card.gw - 1), above(card.gw, f.g)];
      if (before === null || after === null) return [];
      const n = Math.round(after - before);
      return Math.abs(n) >= 6 ? [{ about: [id], score: 56 + cap(0, Math.abs(n) * 2, 36), figure: `${n > 0 ? "+" : "\u2212"}${Math.abs(n)}`, unit: "points a week since the Wildcard", d: { n: Math.abs(n), up: n > 0 ? 1 : 0, g: card.gw } }] : [];
    }),
    say: (t, d) => d.up
      ? [
          [`${own(t.a)} Wildcard gives about ${pts(d.n)} more a week.`, `Since gameweek ${d.g}, against our average and the 4 weeks before it. It works.`],
          [`About ${pts(d.n)} more a week for ${t.a} since the Wildcard.`, `The house was rebuilt in gameweek ${d.g}, and the roof holds. Measured against our average.`],
          [`${t.a} are about ${pts(d.n)} a week better since the Wildcard.`, `Four gameweeks on, measured against our average. Like another team.`],
          [`Since gameweek ${d.g}, ${own(t.a)} Wildcard team gets about ${pts(d.n)} more a week.`, `Compared with our average, that is. Good tools, good work.`],
          [`Plus ${d.n} a week for ${t.a} since the Wildcard in gameweek ${d.g}.`, `Compared with our average. A Wildcard is only good if it helps.`],
        ]
      : [
          [`${own(t.a)} Wildcard gives about ${pts(d.n)} less a week so far.`, `Since gameweek ${d.g}, against our average and the 4 weeks before it. Give it time.`],
          [`About ${pts(d.n)} less a week for ${t.a} since the Wildcard.`, `The house was rebuilt in gameweek ${d.g}. The rain still comes in.`],
          [`${t.a} are about ${pts(d.n)} a week worse since the Wildcard.`, `Four gameweeks on, measured against our average. ${t.They} think of the old team.`],
          [`Since gameweek ${d.g}, ${own(t.a)} Wildcard team gets about ${pts(d.n)} less a week.`, `Compared with our average, that is. New team, new worries.`],
          [`Minus ${d.n} a week for ${t.a} since the Wildcard in gameweek ${d.g}.`, `Compared with our average. It promised a lot.`],
        ],
  },
]);
