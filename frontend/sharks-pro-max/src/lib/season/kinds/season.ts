import { own } from "../../stories/you";
import { listTeams, pointsDuel } from "../../stories/week";
import type { Facts } from "../facts";
import { cap, makeFamily, NO_TEAMS, onlyBest, ordinal, places, pts, weeks } from "../kind";

// The leader after each gameweek from the third on. null for a shared lead.
const leaders = (f: Facts) => f.once("leaders", () => Array.from({ length: Math.max(0, f.g - 2) }, (_, i) => {
  const [first, second] = f.rows(i + 3);
  return first && first.points > (second?.points ?? -1) ? first.entryId : null;
}));

const monthAgo = (f: Facts, id: number) => {
  const [x, y] = [f.g >= 7 ? f.place(id, f.g - 4) : null, f.place(id)];
  return x && y ? { x, y } : null;
};
const averagePlace = (f: Facts, id: number, from: number, to: number) => {
  const list = f.all(id).filter((week) => week.gw >= from && week.gw <= to).map((week) => week.place);
  return list.length === to - from + 1 ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null;
};

export const SEASON = makeFamily("season", [
  {
    type: "month-ago-up",
    find: (f) => f.ids.flatMap((id) => {
      const was = monthAgo(f, id);
      return was && was.x - was.y >= 5 ? [{ about: [id], score: 50 + cap(0, (was.x - was.y) * 3, 42), figure: `+${was.x - was.y}`, unit: "places in 4 gameweeks", d: { ...was, n: was.x - was.y, g: f.g - 4 } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} were ${ordinal(d.x)} four gameweeks ago, and are ${ordinal(d.y)} now.`, `${places(d.n)} higher. Look now.`],
      [`${t.a} have jumped ${places(d.n)} in 4 gameweeks.`, `From ${ordinal(d.x)} to ${ordinal(d.y)}. Mind the dust.`],
      [`${t.a} went from ${ordinal(d.x)} to ${ordinal(d.y)} since gameweek ${d.g}.`, `A lot can happen in 4 gameweeks.`],
      [`${ordinal(d.x)} then, ${ordinal(d.y)} now: ${t.a} are on the move.`, `All of it in the last 4 gameweeks.`],
      [`${ordinal(d.x)} in gameweek ${d.g}, ${ordinal(d.y)} today: ${t.a}.`, `It was quiet around ${t.them} then.`],
    ],
  },
  {
    type: "month-ago-down", own: true,
    find: (f) => f.ids.flatMap((id) => {
      const was = monthAgo(f, id);
      return was && was.y - was.x >= 5 ? [{ about: [id], score: 48 + cap(0, (was.y - was.x) * 3, 34), figure: `\u2212${was.y - was.x}`, unit: "places in 4 gameweeks", d: { ...was, n: was.y - was.x, g: f.g - 4 } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} were ${ordinal(d.x)} four gameweeks ago, and are ${ordinal(d.y)} now.`, `What went up can go up again.`],
      [`${t.a} lost ${d.n} places in 4 gameweeks.`, `From ${ordinal(d.x)} to ${ordinal(d.y)}. The table has no mercy.`],
      [`${ordinal(d.x)} in gameweek ${d.g}, ${ordinal(d.y)} today: ${t.a}.`, `4 gameweeks can also bring it back.`],
      [`${t.a} went from ${ordinal(d.x)} to ${ordinal(d.y)} since gameweek ${d.g}.`, `That was a nicer time.`],
      [`${places(d.n)} down in 4 gameweeks for ${t.a}.`, `It was ${ordinal(d.x)}, and now it is ${ordinal(d.y)}. Deep breath.`],
    ],
  },
  {
    type: "leaders-so-far",
    find: (f) => {
      const list = leaders(f).filter((id): id is number => id !== null);
      const all = Array.from(new Set(list));
      const changes = list.filter((id, i) => i > 0 && id !== list[i - 1]).length;
      return f.g >= 6 && all.length >= 3 ? [{ about: NO_TEAMS, score: 58 + cap(0, all.length * 5, 34), figure: `${all.length}`, unit: "different leaders this season", d: { n: all.length, k: changes, ids: all.slice(-4), more: Math.max(0, all.length - 4) } }] : [];
    },
    say: (t, d) => {
      const names = listTeams(d.ids.map(t.name));
      return [
        [`${d.n} different teams have led our season so far.`, `${d.more ? "The latest: " : ""}${names}. The chair is still warm.`],
        [`First place has had ${d.n} owners since gameweek 3.`, `${names}${d.more ? `, and ${d.more} before that` : ""}.`],
        [`First place in our season changed hands ${d.k} times.`, `${d.n} teams have been there: ${names}${d.more ? `, and ${d.more} more` : ""}.`],
        [`${d.n} leaders and ${d.k} changes at the top this season.`, `Nobody keeps the chair for long.`],
        [`${d.n} teams have been first in our season.`, `${names}${d.more ? `, and ${d.more} more` : ""}. Who is next?`],
      ];
    },
  },
  {
    type: "longest-leader",
    find: (f) => {
      const counts = new Map<number, number>();
      for (const id of leaders(f)) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
      const best = f.g >= 6 ? onlyBest([...Array.from(counts), [0, 0] as [number, number]], ([, count]) => count) : null;
      return best && f.ids.includes(best[0]) ? [{ about: [best[0]], score: 56 + cap(0, best[1] * 3, 32), figure: `${best[1]}`, unit: "gameweeks in first place", d: { n: best[1], m: leaders(f).length, x: f.place(best[0])! } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have led our season for ${weeks(d.n)}, longer than anybody.`, `Counted since gameweek 3. ${d.x === 1 ? "And still there." : `Right now it is ${ordinal(d.x)}.`}`],
      [`${t.a} were first after ${d.n} of the last ${d.m} gameweeks.`, `No other team has been there so often.`],
      [`${weeks(d.n)} in first place this season: ${t.a}.`, `Nobody has more. The door should have a name on it.`],
      [`No team led our season longer than ${t.a}: ${weeks(d.n)}.`, `${d.x === 1 ? "And still there." : "Someone else sits there now."}`],
      [`${t.a} have ${weeks(d.n)} as leaders, the most of all of us.`, `Since gameweek 3. ${t.They} know every stone at the top.`],
    ],
  },
  {
    type: "from-the-bottom",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      const y = f.place(id)!;
      const low = f.weeks.filter((week) => week.gameweek >= 4 && (f.place(id, week.gameweek) ?? 0) > f.rows(week.gameweek).length - 4).pop()?.gameweek;
      return low && y <= f.ids.length * 0.5 ? [{ about: [id], score: 86, figure: `${ordinal(f.place(id, low)!)} \u2192 ${ordinal(y)}`, unit: "in the season", d: { x: f.place(id, low)!, y, g: low, m: f.rows(low).length } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} were ${ordinal(d.x)} of ${d.m} after gameweek ${d.g}. Now it is ${ordinal(d.y)}.`, `From the cellar to the better half.`],
      [`${t.a} went from ${ordinal(d.x)} after gameweek ${d.g} to ${ordinal(d.y)} now.`, `Do not count anybody out.`],
      [`${t.a} are ${ordinal(d.y)}, and were ${ordinal(d.x)} after gameweek ${d.g}.`, `It looked dark. Somebody found the switch.`],
      [`From ${ordinal(d.x)} of ${d.m} to ${ordinal(d.y)}: ${t.a} since gameweek ${d.g}.`, `One of the long climbs of our season.`],
      [`${ordinal(d.y)} in the season now for ${t.a}, and ${ordinal(d.x)} in gameweek ${d.g}.`, `${t.They} have seen the bottom, and did not like it.`],
    ],
  },
  {
    type: "from-the-top", own: true,
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      const y = f.place(id)!;
      const high = f.weeks.filter((week) => week.gameweek >= 4 && (f.place(id, week.gameweek) ?? 99) <= 3).pop()?.gameweek;
      return high && y > f.ids.length * 0.5 ? [{ about: [id], score: 70, figure: `${ordinal(f.place(id, high)!)} \u2192 ${ordinal(y)}`, unit: "in the season", d: { x: f.place(id, high)!, y, g: high } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} were ${ordinal(d.x)} after gameweek ${d.g}, and are ${ordinal(d.y)} now.`, `The good old days are not that old.`],
      [`${ordinal(d.x)} in gameweek ${d.g}, ${ordinal(d.y)} today: ${t.a}.`, `The way back is known, at least.`],
      [`From ${ordinal(d.x)} to ${ordinal(d.y)}: a long way for ${t.a}.`, `That was after gameweek ${d.g}. Top three, once upon a time.`],
      [`${t.a} went from ${ordinal(d.x)} to ${ordinal(d.y)} since gameweek ${d.g}.`, `There is work to do.`],
      [`${t.a} are ${ordinal(d.y)} now. After gameweek ${d.g} it was ${ordinal(d.x)}.`, `That day deserves a photo on the wall.`],
    ],
  },
  {
    type: "stuck",
    find: (f) => f.ids.flatMap((id) => {
      const x = f.place(id);
      let n = 1;
      while (f.g - n >= 3 && f.place(id, f.g - n) === x) n++;
      // Nobody else needs to read who is stuck near the bottom.
      return x && n >= 4 ? [{ about: [id], own: x > f.ids.length * 0.6, score: 52 + cap(0, n * 5, 36), figure: ordinal(x), unit: `for ${n} gameweeks`, d: { n, x } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have been ${ordinal(d.x)} for ${weeks(d.n)} in a row.`, `Up or down, everybody moves, but this chair is taken.`],
      [`${t.a} are ${ordinal(d.x)} again, ${weeks(d.n)} in a row.`, `${ordinal(d.x)}, ${ordinal(d.x)}, ${ordinal(d.x)}.`],
      [`${ordinal(d.x)} place for ${t.a}, ${weeks(d.n)} long.`, `Parked. The engine may need a push.`],
      [`${t.a} have not moved from ${ordinal(d.x)} place for ${weeks(d.n)}.`, `Everybody else goes up and down.`],
      [`${weeks(d.n)} in a row in ${ordinal(d.x)} place: ${t.a}.`, `The landlord is asking questions.`],
    ],
  },
  {
    type: "slow-start",
    find: (f) => f.g < 11 ? [] : f.ids.flatMap((id) => {
      const [x, y] = [averagePlace(f, id, 1, 5), averagePlace(f, id, f.g - 4, f.g)];
      return x && y && x - y >= 7 ? [{ about: [id], score: 54 + cap(0, (x - y) * 2, 36), figure: `${ordinal(x)} \u2192 ${ordinal(y)}`, unit: "in a normal week", d: { x, y } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} came ${ordinal(d.x)} on average in the first 5 gameweeks, and ${ordinal(d.y)} in the last 5.`, `Some teams need time to warm up.`],
      [`From an average of ${ordinal(d.x)} place to ${ordinal(d.y)}: ${t.a}.`, `First 5 gameweeks against the last 5. Slow start, strong now.`],
      [`${own(t.a)} average place was ${ordinal(d.x)} at the start, and is ${ordinal(d.y)} now.`, `First 5 gameweeks against the last 5. A diesel engine.`],
      [`${t.a} are ${ordinal(d.y)} on average in the last 5 gameweeks. It was ${ordinal(d.x)} in the first 5.`, `Better late than never.`],
      [`On average ${ordinal(d.y)} in the last 5 gameweeks, and ${ordinal(d.x)} in the first 5: ${t.a}.`, `The soup got better on the second day.`],
    ],
  },
  {
    type: "fast-start", own: true,
    find: (f) => f.g < 11 ? [] : f.ids.flatMap((id) => {
      const [x, y] = [averagePlace(f, id, 1, 5), averagePlace(f, id, f.g - 4, f.g)];
      return x && y && y - x >= 7 ? [{ about: [id], score: 52 + cap(0, (y - x) * 2, 30), figure: `${ordinal(x)} \u2192 ${ordinal(y)}`, unit: "in a normal week", d: { x, y } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} came ${ordinal(d.x)} on average in the first 5 gameweeks, and ${ordinal(d.y)} in the last 5.`, `Started like a rocket. Fuel, please.`],
      [`From an average of ${ordinal(d.x)} place to ${ordinal(d.y)}: ${t.a}.`, `First 5 gameweeks against the last 5. The first were the best days.`],
      [`${own(t.a)} average place was ${ordinal(d.x)} at the start, and is ${ordinal(d.y)} now.`, `Quick out of the blocks, and then the race got long.`],
      [`${t.a} are ${ordinal(d.y)} on average in the last 5 gameweeks. It was ${ordinal(d.x)} in the first 5.`, `Where is that team now?`],
      [`On average ${ordinal(d.x)} in the first 5 gameweeks, and ${ordinal(d.y)} in the last 5: ${t.a}.`, `It is a marathon.`],
    ],
  },
  {
    type: "tight-ten",
    find: (f) => {
      const rows = f.rows();
      if (f.g < 4 || rows.length < 14) return [];
      const best = rows.slice(0, rows.length - 9).map((row, i) => ({ i, n: row.points - rows[i + 9].points })).sort((a, b) => a.n - b.n)[0];
      return best.n <= 60 ? [{ about: NO_TEAMS, score: 60 + cap(0, (60 - best.n) / 1.5, 32), figure: `${best.n}`, unit: "points between 10 teams", d: { n: best.n, x: best.i + 1, y: best.i + 10 } }] : [];
    },
    say: (_, d) => [
      [`10 of us are within ${pts(d.n)} of each other in the season.`, `From ${ordinal(d.x)} to ${ordinal(d.y)}. One good captain changes everything there.`],
      [`Only ${pts(d.n)} between ${ordinal(d.x)} and ${ordinal(d.y)} in the season.`, `10 teams on one small bench.`],
      [`10 teams from ${ordinal(d.x)} to ${ordinal(d.y)}, and only ${pts(d.n)} apart.`, `The most crowded part of our season. Watch out for elbows.`],
      [`${pts(d.n)} can turn ${ordinal(d.y)} into ${ordinal(d.x)} in the season.`, `One gameweek, and those 10 teams can stand upside down.`],
      [`10 teams within ${pts(d.n)}, from ${ordinal(d.x)} to ${ordinal(d.y)}.`, `That is a full trotro.`],
    ],
  },
  {
    type: "gap-to-top",
    find: (f) => {
      const top = f.rows()[0];
      const then = f.g >= 7 ? f.rows(f.g - 4)[0] : null;
      if (!top || !then) return [];
      return f.ids.flatMap((id) => {
        const [n, m] = [then.points - f.total(id, f.g - 4), top.points - f.total(id)];
        return m > 0 && n - m >= 25 && m <= 150 ? [{ about: [id], score: 50 + cap(0, (n - m) * 0.9, 40), figure: `${m}`, unit: "points to first place", duel: pointsDuel([[top.entryId, top.points], [id, f.total(id)]], "season "), d: { n, m, k: n - m } }] : [];
      });
    },
    say: (t, d) => [
      [`${t.a} were ${pts(d.n)} from first place, and now ${d.m}.`, `That took 4 gameweeks. The leaders can hear footsteps.`],
      [`${pts(d.k)} closer to the top in 4 gameweeks: ${t.a}.`, `Still ${d.m} to go, but the leaders can hear footsteps.`],
      [`First place was ${pts(d.n)} away for ${t.a}. Now it is ${d.m}.`, `That happened in only 4 gameweeks.`],
      [`${t.a} took ${pts(d.k)} off the gap to first place in 4 gameweeks.`, `Still ${d.m} to go. ${t.They} are eating it bite by bite.`],
      [`${pts(d.m)} from first place now: ${t.a}. It was ${d.n}.`, `That was four gameweeks ago. The top is coming into view.`],
    ],
  },
  {
    type: "always-near-top",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      const list = f.weeks.filter((week) => week.gameweek >= 3).map((week) => f.place(id, week.gameweek) ?? 99);
      const m = Math.max(...list);
      return m <= Math.max(3, Math.round(f.ids.length * 0.2)) ? [{ about: [id], score: 80 - m, figure: ordinal(m), unit: "is the lowest place so far", d: { n: list.length, m, x: f.place(id)! } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have never been lower than ${ordinal(d.m)} since gameweek 3.`, `${weeks(d.n)} near the top, and ${ordinal(d.x)} now.`],
      [`${weeks(d.n)} in a row in the top ${d.m} for ${t.a}.`, `${ordinal(d.x)} now. The top feels like home.`],
      [`${own(t.a)} lowest place since gameweek 3 is ${ordinal(d.m)}.`, `${t.They} do not know how the middle of the table looks.`],
      [`${t.a} have been in the top ${d.m} for ${weeks(d.n)}, every single one.`, `Now ${ordinal(d.x)}. Always in the picture.`],
      [`Not one gameweek outside the top ${d.m} for ${t.a} since gameweek 3.`, `That is a season ticket.`],
    ],
  },
]);
