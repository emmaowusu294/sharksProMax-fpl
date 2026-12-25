import { ordinal, pointsDuel } from "../../stories/week";
import type { Facts } from "../facts";
import { alsoLevel, cap, makeFamily, places, pts, times, timesAhead, weeks } from "../kind";

// How often team a was ahead of team b (n), behind it (k) and level with it.
function record(f: Facts, a: number, b: number) {
  const all = f.meetings(a, b);
  const n = all.filter((week) => week.a > week.b).length;
  const k = all.filter((week) => week.a < week.b).length;
  return { n, k, draws: all.length - n - k, m: all.length };
}

const isNear = (f: Facts, a: number, b: number, most: number) => Math.abs((f.place(a) ?? 99) - (f.place(b) ?? -99)) <= most;

// How many gameweeks in a row a scored more than b, until gameweek "to".
function winsInRow(f: Facts, a: number, b: number, to = f.g): number {
  let count = 0;
  for (const week of f.meetings(a, b).filter((item) => item.gw <= to).reverse()) {
    if (week.gw !== to - count || week.a <= week.b) break;
    count++;
  }
  return count;
}

const seasonDuel = (f: Facts, a: number, b: number) => pointsDuel([[a, f.total(a)], [b, f.total(b)]], "season ");
const weekDuel = (f: Facts, a: number, b: number) => pointsDuel([[a, f.now(a).score], [b, f.now(b).score]]);
// "Won" means first place of the whole group here. So two teams are "ahead" of
// each other, and never win a gameweek.
const aheadDuel = (a: number, n: number, b: number, k: number) => [
  { entryId: a, value: n, unit: timesAhead(n) }, { entryId: b, value: k, unit: timesAhead(k) },
];

const level = (gap: number) => (gap === 0 ? "The season total is the same too." : `The season gap is only ${pts(gap)}.`);

export const RIVALS = makeFamily("rivals", [
  {
    type: "owns",
    find: (f) => f.pairs((a, b) => {
      const { n, k, m } = record(f, a, b);
      return m >= 8 && n / m >= 0.75
        ? { about: [a, b], score: 40 + cap(0, (n / m) * 45, 45) + (isNear(f, a, b, 4) ? 8 : 0), figure: `${n}\u2013${k}`, unit: "times ahead", duel: aheadDuel(a, n, b, k), d: { n, k, m } }
        : null;
    }),
    say: (t, d) => [
      [`${t.a} have been ahead of ${t.b} in ${d.n} of ${d.m} gameweeks.`, `${d.k === 0 ? "The other way around has never happened" : `The other way around: ${times(d.k)}`}.${alsoLevel(t, d.m - d.n - d.k)} That is not a rivalry, that is a lesson.`],
      [`${t.b} have been behind ${t.a} in ${d.n} of ${d.m} gameweeks.`, `${d.k === 0 ? "Never ahead" : `Ahead ${times(d.k)}`}.${alsoLevel(t, d.m - d.n - d.k)} Somebody bring them a map.`],
      [`${d.n} to ${d.k}: that is how often ${t.a} and ${t.b} were ahead of each other.`, `One of these two sleeps very well.${alsoLevel(t, d.m - d.n - d.k)}`],
      [`${d.n} times ahead in ${d.m} gameweeks: ${t.a} against ${t.b}.`, `Almost always the same story.${alsoLevel(t, d.m - d.n - d.k)}`],
      [`In ${d.n} of ${d.m} gameweeks, ${t.a} scored more than ${t.b}.`, `Landlord and tenant.${alsoLevel(t, d.m - d.n - d.k)}`],
    ],
  },
  {
    type: "long-run-over",
    find: (f) => f.pairs((a, b) => {
      const n = winsInRow(f, a, b);
      return n >= 6 ? { about: [a, b], score: 42 + cap(0, n * 4, 44) + (isNear(f, a, b, 4) ? 8 : 0), figure: `${n}`, unit: "gameweeks in a row", duel: weekDuel(f, a, b), d: { n, x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${t.a} have been ahead of ${t.b} ${d.n} gameweeks in a row.`, `This week it was ${d.x} to ${d.y}.`],
      [`${d.n} in a row: ${t.a} keep beating ${t.b}.`, `The latest was ${d.x} to ${d.y}. Somebody call for help.`],
      [`${t.b} have waited ${weeks(d.n)} to be ahead of ${t.a}.`, `Not this week: ${d.y} against ${d.x}.`],
      [`${t.a} scored more than ${t.b} again, ${d.x} to ${d.y}: ${d.n} in a row now.`, `Another gameweek, the same story.`],
      [`${d.n} gameweeks in a row, ${t.a} scored more than ${t.b}.`, `${d.x} to ${d.y} this time. Rain or harmattan, same result.`],
    ],
  },
  {
    type: "run-ended",
    find: (f) => f.pairs((a, b) => {
      const n = f.now(a).score > f.now(b).score ? winsInRow(f, b, a, f.g - 1) : 0;
      return n >= 5 ? { about: [a, b], score: 56 + cap(0, n * 4, 38), figure: `${n}`, unit: "gameweeks of waiting", duel: weekDuel(f, a, b), d: { n, x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${t.a} beat ${t.b} at last, ${d.x} to ${d.y}, after ${weeks(d.n)} behind.`, `Every long night has a morning.`],
      [`${t.b} were ahead of ${t.a} ${d.n} gameweeks in a row. That is over now.`, `${d.x} to ${d.y}. The phone may ring again.`],
      [`${t.a} ended a run of ${weeks(d.n)} behind ${t.b}: ${d.x} to ${d.y}.`, `Good things come slowly.`],
      [`${t.a} beat ${t.b} for the first time in ${weeks(d.n + 1)}.`, `${d.x} to ${d.y}. Finally got one back.`],
      [`${t.b} were ahead ${d.n} times in a row, and now ${t.a} are, ${d.x} to ${d.y}.`, `Chale, breathe.`],
    ],
  },
  {
    type: "swap-places",
    find: (f) => f.g < 6 ? [] : f.pairs((a, b) => {
      if ((f.place(a) ?? 99) >= (f.place(b) ?? -1) || !isNear(f, a, b, 3)) return null;
      const order = Array.from({ length: f.g - 2 }, (_, i) => Math.sign(f.total(a, i + 3) - f.total(b, i + 3))).filter((sign) => sign !== 0);
      const n = order.filter((sign, i) => i > 0 && sign !== order[i - 1]).length;
      return n >= 4 ? { about: [a, b], score: 50 + cap(0, n * 5, 40), figure: `${n}`, unit: "times they swapped places", duel: seasonDuel(f, a, b), d: { n, m: f.total(a) - f.total(b), x: f.place(a)!, y: f.place(b)! } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} have swapped places ${d.n} times this season.`, `Right now it is ${ordinal(d.x)} and ${ordinal(d.y)}, with ${pts(d.m)} between them.`],
      [`${d.n} times they changed places: ${t.a} and ${t.b}.`, `The gap is ${pts(d.m)} now. Like two goats at a narrow door.`],
      [`${t.a} are ${pts(d.m)} in front of ${t.b}, after ${d.n} changes of place.`, `Counted since gameweek 3. Do not look away.`],
      [`${t.a} and ${t.b} have passed each other ${d.n} times since gameweek 3.`, `The gap is ${pts(d.m)} now. The seesaw of our season.`],
      [`${d.n} times the order changed between ${t.a} and ${t.b}.`, `${ordinal(d.x)} and ${ordinal(d.y)} for now. They cannot get away from each other.`],
    ],
  },
  {
    type: "dead-level",
    find: (f) => f.g < 8 ? [] : f.pairs((a, b) => {
      const { n, k, m } = record(f, a, b);
      const gap = Math.abs(f.total(a) - f.total(b));
      return a < b && n === k && m >= 8 && gap <= 12 ? { about: [a, b], score: 82 - gap, figure: `${n}\u2013${k}`, unit: "times ahead", duel: aheadDuel(a, n, b, k), d: { n, k: m - n * 2, m: gap } } : null;
    }),
    say: (t, d) => [
      [`${t.a} and ${t.b} have each been ahead ${d.n} times.`, `${d.m === 0 ? "The same season total too" : `Only ${pts(d.m)} apart in the season`}.${alsoLevel(t, d.k)} Nothing separates these two.`],
      [`${t.a} and ${t.b} have beaten each other ${d.n} times each.`, `${level(d.m)}${alsoLevel(t, d.k)} Somebody has to blink.`],
      [`${d.n} times ahead each: ${t.a} and ${t.b}.`, `${level(d.m)}${alsoLevel(t, d.k)} A completely even fight.`],
      [`Who is better, ${t.a} or ${t.b}? Each was ahead ${d.n} times.`, `${level(d.m)}${alsoLevel(t, d.k)}`],
      [`${t.a} were ahead ${d.n} times, and ${t.b} ${d.n} times too.`, `${level(d.m)}${alsoLevel(t, d.k)} Even in every way.`],
    ],
  },
  {
    type: "passed-at-last",
    find: (f) => f.pairs((a, b) => {
      if (f.total(a) <= f.total(b)) return null;
      let n = 0;
      while (f.g - n > 1 && f.total(a, f.g - n - 1) < f.total(b, f.g - n - 1)) n++;
      return n >= 5 && isNear(f, a, b, 4) ? { about: [a, b], score: 54 + cap(0, n * 3, 38), figure: `${n}`, unit: "gameweeks behind", duel: seasonDuel(f, a, b), d: { n, m: f.total(a) - f.total(b), x: f.place(a)! } } : null;
    }),
    say: (t, d) => [
      [`After ${weeks(d.n)} behind, ${t.a} have passed ${t.b} in the season.`, `The gap is ${pts(d.m)} now, the other way around.`],
      [`${t.a} are ${pts(d.m)} above ${t.b} in the season, after ${weeks(d.n)} behind.`, `${ordinal(d.x)} place feels different from up here.`],
      [`${t.b} were ahead of ${t.a} for ${weeks(d.n)}. Not any more.`, `The table turned, by ${pts(d.m)}.`],
      [`${t.a} are above ${t.b} for the first time in ${weeks(d.n)}.`, `The lead is ${pts(d.m)}. Patience wins.`],
      [`${t.a} overtook ${t.b} in the season after ${weeks(d.n)}.`, `${pts(d.m)} ahead now. Horn, indicator, gone.`],
    ],
  },
  {
    type: "chasing-down",
    find: (f) => f.g < 6 ? [] : f.pairs((a, b) => {
      const [m, n] = [f.total(b) - f.total(a), f.total(b, f.g - 4) - f.total(a, f.g - 4)];
      return m > 0 && m <= 15 && n - m >= 30 ? { about: [a, b], score: 52 + cap(0, (n - m) / 1.5, 38), figure: `${m}`, unit: m === 1 ? "point to go" : "points to go", duel: seasonDuel(f, a, b), d: { n, m, k: n - m } } : null;
    }),
    say: (t, d) => [
      [`${t.a} were ${pts(d.n)} behind ${t.b} four gameweeks ago. Now it is ${d.m}.`, `They are coming.`],
      [`${t.b} should look behind: ${t.a} are only ${pts(d.m)} away.`, `Four gameweeks ago it was ${d.n}.`],
      [`${t.a} took ${pts(d.k)} back from ${t.b} in four gameweeks.`, `Only ${pts(d.m)} left. Objects in the mirror are closer than they look.`],
      [`From ${d.n} points behind to ${d.m}: ${t.a} are chasing ${t.b}.`, `All of that in four gameweeks.`],
      [`The gap from ${t.a} to ${t.b} went from ${d.n} to ${pts(d.m)} in four gameweeks.`, `It melts like ice cream in Kaneshie traffic.`],
    ],
  },
  {
    type: "big-week-over-neighbour",
    find: (f) => f.g < 4 ? [] : f.pairs((a, b) => {
      const n = f.now(a).score - f.now(b).score;
      const [x, y] = [f.place(a, f.g - 1), f.place(b, f.g - 1)];
      return x && y && Math.abs(x - y) === 1 && n >= 30 ? { about: [a, b], score: 48 + cap(0, n / 1.3, 42), figure: `${n}`, unit: "points in one week", duel: weekDuel(f, a, b), d: { n, x: f.now(a).score, y: f.now(b).score } } : null;
    }),
    say: (t, d) => [
      [`${t.a} beat ${t.b} ${d.x} to ${d.y}, and they were neighbours in the season.`, `The neighbour moved out.`],
      [`${t.a} scored ${pts(d.n)} more than ${t.b} this week.`, `Before that, these two were right next to each other in the season.`],
      [`${pts(d.n)} between ${t.a} and ${t.b} this week, neighbours in the season until now.`, `${d.x} against ${d.y}. One week, and the street is empty.`],
      [`${t.b} stood next to ${t.a} in the season. This week it was ${d.y} to ${d.x}.`, `No knocking, no goodbye.`],
      [`${t.a} beat ${t.their} season neighbours ${t.b} by ${pts(d.n)} this week.`, `${d.x} to ${d.y}. No contest.`],
    ],
  },
  {
    type: "one-left-to-beat",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((a) => {
      const never = f.ids.filter((b) => b !== a && record(f, a, b).n === 0);
      const m = never.length === 1 ? record(f, a, never[0]).m : 0;
      return m >= 8 ? [{ about: [a, never[0]], score: 84, figure: "1", unit: "team left to pass", d: { n: f.ids.length - 2, m } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have been ahead of everybody at least once, except ${t.b}.`, `${d.m} gameweeks, and still waiting for that one.`],
      [`${t.b} are the only team that ${t.a} never finished above in a gameweek.`, `With the other ${d.n} it worked at least once.`],
      [`${t.a} have been ahead of ${d.n} teams this season. Only ${t.b} are missing.`, `One name left on the list.`],
      [`${t.a} have not been ahead of ${t.b} once in ${d.m} gameweeks.`, `All the other teams fell at least once. This is the last wall.`],
      [`${d.m} gameweeks, and ${t.a} never scored more than ${t.b}.`, `Against everybody else it worked at least once.`],
    ],
  },
  {
    type: "beaten-by-all", own: true,
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((a) => {
      const all = f.ids.filter((b) => b !== a);
      return f.isWhole(a) && all.every((b) => record(f, a, b).n > 0)
        ? [{ about: [a], score: 57, figure: `${all.length}`, unit: "teams behind at least once", d: { n: all.length, m: f.g } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have scored more than all ${d.n} other teams, each at least once.`, `It took ${d.m} gameweeks. Nobody here is safe.`],
      [`There is no team that ${t.a} have not been ahead of in a gameweek.`, `${d.n} out of ${d.n}. Tick, tick, tick.`],
      [`${d.n} teams, and ${t.a} have scored more than each of them at some point.`, `On a good day, anybody can fall.`],
      [`The list is complete: ${t.a} have been ahead of all ${d.n} other teams.`, `Each one in at least one of ${d.m} gameweeks.`],
      [`Every team in our group has been behind ${t.a} in a gameweek.`, `All ${d.n}. Remember that on a bad day.`],
    ],
  },
  {
    type: "bogey-team", own: true,
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((a) => {
      // A team that is lower in the season, and still wins against us.
      const best = f.ids.filter((b) => b !== a && (f.place(b) ?? 0) >= (f.place(a) ?? 99) + 3)
        .map((b) => ({ b, ...record(f, b, a) })).filter(({ n, k, m }) => m >= 8 && n > k + 1).sort((x, y) => y.n - y.k - (x.n - x.k))[0];
      return best ? [{ about: [a, best.b], score: 66 + cap(0, (best.n - best.k) * 3, 22), figure: `${best.n}\u2013${best.k}`, unit: "against a lower team", duel: aheadDuel(best.b, best.n, a, best.k), d: { n: best.n, k: best.k, x: f.place(a)!, y: f.place(best.b)!, z: best.draws } }] : [];
    }),
    say: (t, d) => [
      [`${t.b} were ahead of ${t.a} ${times(d.n)}, but are lower in the season.`, `Behind ${times(d.k)}.${alsoLevel(t, d.z)} Every team has one like this.`],
      [`Week by week, ${t.b} lead ${t.a} ${d.n} to ${d.k}.`, `That is how often each was ahead.${alsoLevel(t, d.z)} In the season it is ${ordinal(d.y)} against ${ordinal(d.x)}.`],
      [`${t.a} were ahead of ${t.b} ${times(d.k)}, and behind ${times(d.n)}.`, `On paper the stronger team, ${ordinal(d.x)} against ${ordinal(d.y)}.${alsoLevel(t, d.z)} Paper gets wet.`],
      [`${t.b} have finished above ${t.a} ${times(d.n)}, and below ${times(d.k)}.`, `The season table says the opposite: ${ordinal(d.y)} and ${ordinal(d.x)}.${alsoLevel(t, d.z)}`],
      [`${t.a} are ${places(d.y - d.x)} above ${t.b}, but were behind in ${d.n} gameweeks.`, `Ahead ${times(d.k)}.${alsoLevel(t, d.z)} The table does not help here.`],
    ],
  },
]);
