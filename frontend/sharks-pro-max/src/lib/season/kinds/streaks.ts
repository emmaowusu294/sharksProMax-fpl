import { own } from "../../stories/you";
import { listNames } from "../../stories/week";
import { sum, worth, type Facts } from "../facts";
import { cap, makeFamily, onlyBest, ordinal, places, pts, weeks } from "../kind";

// The season place counts from gameweek 3. Before that it still jumps around.
function placeRun(f: Facts, id: number, isOk: (now: number, before: number) => boolean): number {
  let count = 0;
  for (let gw = f.g; gw > 3; gw--) {
    const [now, before] = [f.place(id, gw), f.place(id, gw - 1)];
    if (now === null || before === null || !isOk(now, before)) break;
    count++;
  }
  return count;
}

export const STREAKS = makeFamily("streaks", [
  {
    type: "above-average-run",
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => week.score > f.average(week.gw));
      return n >= 4 ? [{ about: [id], score: 48 + cap(0, n * 5, 44), figure: `${n}`, unit: "good gameweeks in a row", d: { n, s: f.now(id).score, m: Math.round(f.average()) } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have been above our average ${d.n} gameweeks in a row.`, `This time ${d.s}, where the group got ${d.m}.`],
      [`${d.n} gameweeks in a row, ${t.a} scored more than our average.`, `The light has not gone off once.`],
      [`${t.a} keep beating the average: ${d.n} in a row.`, `${d.s} this week, against ${d.m}.`],
      [`${t.a} got ${d.s}, above our average for the ${ordinal(d.n)} week in a row.`, `The group got ${d.m}.`],
      [`Nothing but green lights for ${t.a}: ${weeks(d.n)} above our average.`, `The latest was ${d.s} against ${d.m}.`],
    ],
  },
  {
    type: "below-average-run", own: true,
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => week.score < f.average(week.gw));
      return n >= 3 ? [{ about: [id], score: 50 + cap(0, n * 5, 36), figure: `${n}`, unit: "gameweeks below our average", d: { n, s: f.now(id).score, m: Math.round(f.average()) } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have been below our average ${d.n} gameweeks in a row.`, `${d.s} this time, and the group got ${d.m}. It will turn.`],
      [`${weeks(d.n)} in a row below the average for ${t.a}.`, `Even harmattan ends one day.`],
      [`${d.n} weeks in a row, ${t.a} scored less than our average.`, `One good week is all it takes.`],
      [`${t.a} got ${d.s}, and our average was ${d.m}: ${d.n} weeks below it now.`, `A long road at the moment.`],
      [`${d.n} gameweeks below our average in a row for ${t.a}.`, `The next one can end it. We move.`],
    ],
  },
  {
    type: "climbing-run",
    find: (f) => f.ids.flatMap((id) => {
      const n = placeRun(f, id, (now, before) => now < before);
      return n >= 3 ? [{ about: [id], score: 54 + cap(0, n * 6, 40), figure: `${n}`, unit: "climbs in a row", d: { n, x: f.place(id, f.g - n)!, y: f.place(id)! } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have climbed in the season ${d.n} gameweeks in a row.`, `From ${ordinal(d.x)} to ${ordinal(d.y)}, step by step.`],
      [`From ${ordinal(d.x)} to ${ordinal(d.y)}: ${t.a} climbed ${d.n} times in a row.`, `Up, up, up.`],
      [`${d.n} gameweeks, ${d.n} climbs for ${t.a}.`, `Now ${ordinal(d.y)} in the season. Small small, the tree gets climbed.`],
      [`${t.a} went up ${d.n} gameweeks in a row, and are ${ordinal(d.y)} now.`, `It was ${ordinal(d.x)}. Only one direction on this road.`],
      [`${t.a} have not dropped for ${weeks(d.n)}, only climbed.`, `${ordinal(d.y)} in the season, and it was ${ordinal(d.x)}.`],
    ],
  },
  {
    type: "falling-run", own: true,
    find: (f) => f.ids.flatMap((id) => {
      const n = placeRun(f, id, (now, before) => now > before);
      return n >= 3 ? [{ about: [id], score: 54 + cap(0, n * 6, 32), figure: `${n}`, unit: "drops in a row", d: { n, x: f.place(id, f.g - n)!, y: f.place(id)! } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have dropped in the season ${d.n} gameweeks in a row.`, `From ${ordinal(d.x)} to ${ordinal(d.y)}. Time to pull the handbrake.`],
      [`${ordinal(d.x)} became ${ordinal(d.y)} in ${weeks(d.n)} for ${t.a}.`, `A place lost every single time.`],
      [`${t.a} are ${ordinal(d.y)} now, after ${d.n} drops in a row.`, `It was ${ordinal(d.x)}. The next step can only be better.`],
      [`${t.a} went from ${ordinal(d.x)} to ${ordinal(d.y)}, down ${d.n} weeks in a row.`, `The lift is going down.`],
      [`${t.a} were ${ordinal(d.x)} ${weeks(d.n)} ago, and ${ordinal(d.y)} now.`, `A place lost every single time. Please stop the lift.`],
    ],
  },
  {
    type: "first-over",
    find: (f) => f.g < 4 ? [] : f.ids.flatMap((id) => {
      const { score } = f.now(id);
      const m = [120, 110, 100, 90, 80].find((mark) => score >= mark);
      const old = Math.max(...f.all(id).slice(0, -1).map((week) => week.score));
      return m && old < m ? [{ about: [id], score: cap(0, 48 + (m - 60) * 0.9, 98), figure: `${score}`, unit: "points, a first", d: { n: score, m, k: old } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} went above ${d.m} for the first time this season.`, `${pts(d.n)}. Until now the best was ${d.k}.`],
      [`${t.a} got ${d.n}, above ${d.m - 1} for the first time this season.`, `New level unlocked.`],
      [`${pts(d.n)} for ${t.a}, ${t.their} first score of ${d.m} or more.`, `Until now the best was ${d.k}. A dream until this week.`],
      [`${t.a} finally reached ${d.m}: ${d.n} this week.`, `${d.k} was the old best. The wall is broken.`],
      [`${d.m} or more for the first time: ${t.a} got ${d.n}.`, `Screenshot it.`],
    ],
  },
  {
    type: "first-under", own: true,
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const { score } = f.now(id);
      const m = [20, 30, 40, 50].find((mark) => score < mark);
      const old = Math.min(...f.all(id).slice(0, -1).map((week) => week.score));
      return m && old >= m ? [{ about: [id], score: 68, figure: `${score}`.replace("-", "\u2212"), unit: "points, a first", d: { n: score, m, k: old } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} went below ${d.m} for the first time this season.`, `${pts(d.n)}. The lowest before was ${d.k}.`],
      [`${own(t.a)} first score under ${d.m} this season: ${d.n}.`, `Everybody gets one.`],
      [`${t.a} got ${d.n}, ${t.their} lowest score of the season.`, `Never below ${d.m} until now. The lowest was ${d.k}.`],
      [`${t.a} stayed above ${d.m - 1} all season, and now got ${d.n}.`, `A clean shirt never stays clean.`],
      [`${pts(d.n)} for ${t.a}, and never under ${d.m} before this.`, `${d.k} was the lowest until now. We move.`],
    ],
  },
  {
    type: "best-then-worst",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const all = f.all(id);
      const [now, last] = [all[all.length - 1], all[all.length - 2]];
      if (!last || last.gw !== f.g - 1) return [];
      const others = all.slice(0, -2).map((week) => week.score);
      const [hi, lo] = now.score > last.score ? [now, last] : [last, now];
      return Math.max(...others) < hi.score && Math.min(...others) > lo.score ? [{ about: [id], score: 86, figure: `${last.score} \u2192 ${now.score}`, unit: "points in two gameweeks", d: { x: last.score, y: now.score, up: now.score > last.score ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} ${d.up ? "worst" : "best"} score was ${d.x}, and one week later came the ${d.up ? "best" : "worst"}: ${d.y}.`, `Hold on to something.`],
      [`${t.a} went from ${d.x} to ${d.y} in one week.`, `Those are the ${d.up ? "lowest and the highest" : "highest and the lowest"} score of the season, back to back.`],
      [`${d.x}, then ${d.y}: ${own(t.a)} ${d.up ? "lowest and highest" : "highest and lowest"} score, back to back.`, `Two weeks, two extremes.`],
      [`${own(t.a)} last two scores are the season's ${d.up ? "worst and best" : "best and worst"}: ${d.x} and ${d.y}.`, `${d.up ? "Rain, then sunshine" : "Sunshine, then rain"}.`],
      [`${t.a} got ${t.their} ${d.up ? "worst and best" : "best and worst"} score in two gameweeks: ${d.x} and ${d.y}.`, `They live next door to each other now.`],
    ],
  },
  {
    type: "top-half-run",
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => week.place <= f.season.teams.get(week.gw)!.size / 2);
      return n >= 5 ? [{ about: [id], score: 50 + cap(0, n * 4, 42), figure: `${n}`, unit: "times in the top half", d: { n, x: f.now(id).place, m: f.ids.length } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have finished in the top half ${d.n} gameweeks in a row.`, `${ordinal(d.x)} of ${d.m} this week. Steady hands.`],
      [`${d.n} times in a row in the better half: ${t.a}.`, `This week ${ordinal(d.x)}.`],
      [`${t.a} came ${ordinal(d.x)} of ${d.m}, and ${d.n} times in a row in the top half.`, `Like the rooster in the morning, never late.`],
      [`${weeks(d.n)} in a row in the top half for ${t.a}.`, `${t.They} do not know bad weeks any more.`],
      [`${t.a} have not been below the middle for ${weeks(d.n)}.`, `${ordinal(d.x)} this week. Always there.`],
    ],
  },
  {
    type: "yo-yo",
    find: (f) => f.g < 9 ? [] : f.ids.flatMap((id) => {
      const steps: number[] = [];
      for (let gw = f.g; gw > 3; gw--) steps.push(Math.sign((f.place(id, gw - 1) ?? 0) - (f.place(id, gw) ?? 0)));
      let n = steps[0] === 0 ? 0 : 1;
      while (n > 0 && n < steps.length && steps[n] !== 0 && steps[n] === -steps[n - 1]) n++;
      return n >= 5 ? [{ about: [id], score: 52 + cap(0, n * 5, 38), figure: `${n}`, unit: "turns in a row", d: { n, x: f.place(id)! } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} went up and down in the season ${d.n} gameweeks in a row.`, `Now ${ordinal(d.x)}. The place cannot decide.`],
      [`${d.n} gameweeks, ${d.n} changes of direction for ${t.a}.`, `One week up, the next week down. The yo-yo of our season table.`],
      [`${own(t.a)} place went up and down in turns for ${weeks(d.n)}.`, `${ordinal(d.x)} for now. Nobody gets dizzy like this.`],
      [`A climb, a drop, a climb, a drop: ${t.a}, for ${weeks(d.n)}.`, `${ordinal(d.x)} at the moment. Please hold the handrail.`],
      [`${t.a} are ${ordinal(d.x)}, after ${d.n} weeks of up and down in turns.`, `${t.They} take the stairs in both directions.`],
    ],
  },
  {
    type: "better-each-week",
    find: (f) => f.ids.flatMap((id) => {
      let n = 0;
      while (f.at(id, f.g - n - 1) && f.at(id, f.g - n)!.score > f.at(id, f.g - n - 1)!.score) n++;
      return n >= 3 ? [{ about: [id], score: 58 + cap(0, n * 7, 36), figure: `${n}`, unit: "times better in a row", d: { n, list: listNames(f.all(id).slice(-n - 1).map((week) => `${week.score}`)) } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} scored more than the week before ${d.n} times in a row.`, `The last scores: ${d.list}.`],
      [`${t.a} scored ${d.list}, higher every time.`, `Do not stop now.`],
      [`${d.n} times in a row ${t.a} beat ${t.their} own last score.`, `It went ${d.list}.`],
      [`${own(t.a)} last scores went ${d.list}.`, `Like a pot that slowly boils.`],
      [`${t.a} have climbed ${d.n} scores in a row: ${d.list}.`, `Where does this end?`],
    ],
  },
  {
    type: "steady-hand",
    find: (f) => {
      if (f.g < 6) return [];
      const range = (id: number) => { const all = f.all(id).map((week) => week.score); return { id, lo: Math.min(...all), hi: Math.max(...all) }; };
      const best = onlyBest(f.ids.filter(f.isWhole).map(range), ({ lo, hi }) => lo - hi);
      return best ? [{ about: [best.id], score: 68, figure: `${best.lo}\u2013${best.hi}`, unit: "points, every week", d: { n: best.lo, m: best.hi, k: best.hi - best.lo } }] : [];
    },
    say: (t, d) => [
      [`All of ${own(t.a)} scores this season were between ${d.n} and ${d.m}.`, `Nobody is as steady.`],
      [`${t.a} never got below ${d.n} and never above ${d.m} this season.`, `The smallest swing in our group. No drama.`],
      [`Only ${pts(d.k)} between ${own(t.a)} best and worst week.`, `Lowest ${d.n}, highest ${d.m}. Always about the same.`],
      [`${t.a} have the smallest swing of all of us: ${pts(d.k)}.`, `All scores between ${d.n} and ${d.m}. The doctor would be pleased.`],
      [`${pts(d.k)} between the best and the worst week: ${t.a}.`, `From ${d.n} to ${d.m}. No other team is so even.`],
    ],
  },
  {
    type: "big-jump",
    find: (f) => f.ids.flatMap((id) => {
      const last = f.at(id, f.g - 1);
      const n = last ? f.now(id).score - last.score : 0;
      return last && n >= 40 ? [{ about: [id], score: 46 + cap(0, n * 0.8, 46), figure: `+${n}`, unit: "points on last week", d: { n, x: last.score, y: f.now(id).score, k: last.place - f.now(id).place } }] : [];
    }),
    say: (t, d) => [
      [`What a turn: ${t.a} went from ${d.x} to ${d.y} points in one week.`, `That is ${d.n} more than last time.`],
      [`${t.a} scored ${d.n} more than the week before.`, `${d.x} then, ${d.y} now. What did ${t.they} eat?`],
      [`Last week ${d.x}, this week ${d.y}: ${t.a} woke up.`, `A jump of ${pts(d.n)}.`],
      [`${pts(d.n)} better than last week: ${t.a}.`, d.k > 0 ? `That is ${places(d.k)} higher in the week, too.` : `From ${d.x} to ${d.y}.`],
      [`${d.x} became ${d.y} for ${t.a}, ${pts(d.n)} more in one week.`, `The lights are back on.`],
    ],
  },
  {
    type: "hot-armband",
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => (week.doubled?.p.points ?? 0) >= 6);
      return n >= 3 ? [{ about: [id], score: 54 + cap(0, n * 7, 40), figure: `${n}`, unit: "strong captains in a row", players: [f.now(id).doubled!.p.id], d: { n, m: sum(f.all(id).slice(-n).map((week) => worth(week.doubled!))) } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} last ${d.n} captains gave 12 or more each.`, `${pts(d.m)} together, with the double.`],
      [`${t.a} got 12 or more from the captain ${d.n} weeks in a row.`, `${pts(d.m)} in that time, with the double. The armband is hot.`],
      [`${pts(d.m)} from ${own(t.a)} last ${d.n} captains.`, `Each of them gave at least 12, with the double. Ask here before the next deadline.`],
      [`${d.n} captains in a row with 12 or more for ${t.a}.`, `Everything ${t.they} touch works right now. The double is in it.`],
      [`${t.a} have ${pts(d.m)} from ${d.n} captains in a row.`, `The captain button has been found. The double is in it.`],
    ],
  },
]);
