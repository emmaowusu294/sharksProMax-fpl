import { own } from "../../stories/you";
import { pointsDuel } from "../../stories/week";
import { isDoubled, sum, type Facts } from "../facts";
import { cap, makeFamily, NO_TEAMS, onlyBest, pts, weeks, twice } from "../kind";

const DAY = 86_400_000;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayName = (date: string) => DAYS[new Date(date).getUTCDay()];

// The gameweeks of each month that are over, in order.
const months = (f: Facts) => f.once("months", () => {
  const found: { name: string; gws: number[] }[] = [];
  for (const { gameweek } of f.weeks) {
    const name = f.month(gameweek);
    if (found[found.length - 1]?.name === name) found[found.length - 1].gws.push(gameweek);
    else found.push({ name, gws: [gameweek] });
  }
  return found.filter((month) => month.name);
});
const inWeeks = (f: Facts, id: number, gws: number[]) => {
  const list = gws.map((gw) => f.at(id, gw)?.score);
  return list.every((score) => score !== undefined) ? sum(list as number[]) : null;
};

// The table of a finished month: the same as on the page Table. Without it we
// count the members who played every gameweek.
const monthTable = (f: Facts, gws: number[]) => {
  const list = f.weeks.filter((week) => gws.includes(week.gameweek));
  const last = list[list.length - 1];
  const rows = last.monthIds
    ? last.monthIds.map((id) => ({
        id, n: sum(list.map((week) => (week.monthIds?.includes(id) ? (week.entries.find((entry) => entry.entryId === id)?.sharksPoints ?? 0) : 0))),
      }))
    : f.ids.map((id) => ({ id, n: inWeeks(f, id, gws) ?? -1 }));
  return rows.sort((a, b) => b.n - a.n);
};

// The points of a team on each day of this gameweek.
const byDay = (f: Facts, id: number, gw = f.g) => {
  const days = new Map<string, number>();
  for (const mate of f.at(id, gw)?.pitch ?? []) for (const match of mate.p.matches) {
    if (match.kickoffTime) days.set(match.kickoffTime.slice(0, 10), (days.get(match.kickoffTime.slice(0, 10)) ?? 0) + match.points * mate.times);
  }
  return days;
};
const matchDays = (f: Facts) => Array.from(new Set(f.playersNow().flatMap((p) => p.matches.flatMap((match) => match.kickoffTime?.slice(0, 10) ?? [])))).sort();
const nextDeadlines = (f: Facts) => f.season.extra.deadlines.filter((item) => item.id > f.g).sort((a, b) => a.id - b.id);

export const CALENDAR = makeFamily("calendar", [
  {
    type: "best-month",
    find: (f) => {
      const list = months(f);
      const now = list[list.length - 1];
      if (list.length < 3 || now.gws.length < 2) return [];
      return f.ids.filter(f.isWhole).flatMap((id) => {
        const rates = list.map((month) => inWeeks(f, id, month.gws)! / month.gws.length);
        const n = rates.pop()!;
        const m = Math.max(...rates);
        return n - m >= 5 ? [{ about: [id], score: 54 + cap(0, (n - m) * 2, 34), figure: `${Math.round(n)}`, unit: "points a week", d: { mo: now.name, n: Math.round(n), m: Math.round(m), k: now.gws.length } }] : [];
      });
    },
    say: (t, d) => [
      [`${d.mo} is ${own(t.a)} best month: ${pts(d.n)} a week.`, `On average, that is. No earlier month was above ${d.m}.`],
      [`${t.a} get ${pts(d.n)} a week in ${d.mo}, ${t.their} best month.`, `${d.m} was the best of the other months.`],
      [`${pts(d.n)} a week in ${d.mo} for ${t.a}, more than in any month before.`, `The best until now had ${d.m}, on average. Something in the air.`],
      [`No month was better for ${t.a} than ${d.mo}: ${pts(d.n)} a week.`, `${t.They} saved the best for now.`],
      [`${t.a} went from ${d.m} a week at best to ${d.n} in ${d.mo}.`, `On average, over ${weeks(d.k)}. Can this month stay?`],
    ],
  },
  {
    type: "same-stage",
    find: (f) => {
      const list = months(f);
      const [last, now] = list.slice(-2);
      if (!now || list.length < 2 || last.gws.length < now.gws.length || now.gws.length < 2) return [];
      const k = now.gws.length;
      return f.ids.flatMap((id) => {
        const [n, m] = [inWeeks(f, id, now.gws), inWeeks(f, id, last.gws.slice(0, k))];
        return n !== null && m !== null && n - m >= 35 ? [{ about: [id], score: 50 + cap(0, (n - m) * 0.7, 40), figure: `+${n - m}`, unit: `points on ${last.name}`, d: { mo: now.name, old: last.name, n, m, k, x: n - m } }] : [];
      });
    },
    say: (t, d) => [
      [`${t.a} have ${pts(d.x)} more in ${d.mo} than in ${d.old} at this stage.`, `${d.n} after ${weeks(d.k)}, and it was ${d.m} then.`],
      [`${d.n} in ${d.mo} for ${t.a}, and ${d.m} in ${d.old} at the same stage.`, `Much better this time, after ${weeks(d.k)}.`],
      [`${t.a} have ${pts(d.n)} after ${weeks(d.k)} of ${d.mo}. In ${d.old} it was ${d.m}.`, `Same stage, other team.`],
      [`${pts(d.x)} more than in ${d.old} at this stage: ${own(t.a)} ${d.mo}.`, `${t.They} have learned something.`],
      [`${t.a} are ${pts(d.x)} ahead of ${t.their} own ${d.old}.`, `${d.mo} has ${d.n} after ${weeks(d.k)}, and it was ${d.m} then.`],
    ],
  },
  {
    type: "last-day-hero",
    find: (f) => {
      const days = matchDays(f);
      if (days.length < 2) return [];
      const best = onlyBest(f.ids.map((id) => ({ id, n: byDay(f, id).get(days[days.length - 1]) ?? 0 })), (item) => item.n);
      return best && best.n >= 12 ? [{ about: [best.id], score: 56 + cap(0, best.n, 32), figure: `${best.n}`, unit: "points on the last day", d: { day: dayName(days[days.length - 1]), n: best.n, x: f.now(best.id).place } }] : [];
    },
    say: (t, d) => [
      [`${t.a} got ${pts(d.n)} on ${d.day}, the most of all of us.`, `That was the last day of the gameweek. Late food is sweet food.`],
      [`${pts(d.n)} for ${t.a} on the last day, more than anybody.`, `${t.They} saved the best for ${d.day}.`],
      [`Nobody got more on ${d.day} than ${t.a}: ${pts(d.n)}.`, `When the others were done, ${t.they} were still eating.`],
      [`The last day gave ${t.a} ${pts(d.n)}.`, `More than any other team on ${d.day}.`],
      [`${t.a} got ${pts(d.n)} from the matches on ${d.day}.`, `The best last day in our group.`],
    ],
  },
  {
    type: "opening-match",
    find: (f) => {
      const first = f.playersNow().flatMap((p) => p.matches).filter((match) => match.kickoffTime).sort((a, b) => a.kickoffTime!.localeCompare(b.kickoffTime!))[0];
      const isAlone = first && !f.playersNow().some((p) => p.matches.some((match) => match.kickoffTime === first.kickoffTime && match.home !== first.home));
      if (!isAlone) return [];
      const teams = f.ids.map((id) => {
        const mates = f.now(id).pitch.filter((mate) => mate.p.matches.some((match) => match.home === first.home && match.away === first.away));
        return { id, mates, n: sum(mates.map((mate) => mate.times * sum(mate.p.matches.filter((match) => match.home === first.home).map((match) => match.points)))) };
      });
      const best = onlyBest(teams, (item) => item.n);
      return best && best.n >= 14 ? [{ about: [best.id], score: 54 + cap(0, best.n, 34), figure: `${best.n}`, unit: "points from the first match", players: best.mates.map((mate) => mate.p.id), d: { h: first.home, w: first.away, n: best.n, k: best.mates.length, c: best.mates.some(isDoubled) ? 1 : 0 } }] : [];
    },
    say: (t, d) => [
      [`${t.a} got ${pts(d.n)} from the first match, ${d.h} against ${d.w}.`, `Off to a flying start.${twice(d.c)}`],
      [`One match played, and ${t.a} already had ${d.n}.`, `${d.h} against ${d.w} opened the gameweek, with ${d.k === 1 ? "one player" : `${d.k} players`} of ${t.their} own in it.${twice(d.c)}`],
      [`${pts(d.n)} for ${t.a} from the opening match.`, `${d.h} against ${d.w}. A match made to order.${twice(d.c)}`],
      [`${t.a} had ${pts(d.n)} after one match.`, `Nobody got more from ${d.h} against ${d.w}.${twice(d.c)}`],
      [`${d.h} against ${d.w} opened the week with ${pts(d.n)} for ${t.a}.`, `The early bird.${twice(d.c)}`],
    ],
  },
  {
    type: "day-lover",
    find: (f) => {
      if (f.g < 8) return [];
      const share = (id: number) => {
        const days = new Map<string, number>();
        for (const week of f.all(id)) byDay(f, id, week.gw).forEach((points, date) => days.set(dayName(date), (days.get(dayName(date)) ?? 0) + points));
        const total = sum(Array.from(days.values()));
        return new Map(Array.from(days, ([day, points]) => [day, (points / total) * 100]));
      };
      const all = f.ids.map((id) => ({ id, days: share(id) }));
      return ["Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"].flatMap((day) => {
        const m = sum(all.map((item) => item.days.get(day) ?? 0)) / all.length;
        const best = onlyBest(all, (item) => item.days.get(day) ?? 0);
        const n = best?.days.get(day) ?? 0;
        return best && n - m >= 7 && n >= 15 ? [{ about: [best.id], score: 54 + cap(0, (n - m) * 2.5, 34), figure: `${Math.round(n)}%`, unit: `of all points on a ${day}`, d: { day, n: Math.round(n), m: Math.round(m) } }] : [];
      });
    },
    say: (t, d) => [
      [`${d.n}% of ${own(t.a)} points come on a ${d.day}.`, `For the group it is ${d.m}%.`],
      [`${t.a} get ${d.n}% of all points on a ${d.day}, more than anybody.`, `${d.m}% is normal in our group. Keep that day free.`],
      [`Nobody gets more out of a ${d.day} than ${t.a}: ${d.n}% of ${t.their} points.`, `In our group it is ${d.m}% on average.`],
      [`${d.n} of every 100 points for ${t.a} come on a ${d.day}.`, `In our group it is ${d.m} on average. Do not call them on that day.`],
      [`Every ${d.day}, ${t.a} get more than anybody: ${d.n}% of ${t.their} points.`, `The group gets ${d.m}%. That phone does not stop.`],
    ],
  },
  {
    type: "busy-time",
    find: (f) => {
      const next = nextDeadlines(f);
      const start = next[0] && Date.parse(next[0].deadlineTime);
      const count = next.filter((item) => Date.parse(item.deadlineTime) - start <= 11 * DAY).length;
      if (!start || count < 3) return [];
      const k = Math.round((Date.parse(next[count - 1].deadlineTime) - start) / DAY);
      return [{ about: NO_TEAMS, score: 76, figure: `${count}`, unit: `deadlines in ${k} days`, d: { n: count, k, g: next[0].id, h: next[count - 1].id } }];
    },
    say: (_, d) => [
      [`${d.n} deadlines in ${d.k} days are coming.`, `Gameweeks ${d.g} to ${d.h}. Set the alarm now, not later.`],
      [`FPL gives nobody a rest: ${d.n} deadlines in ${d.k} days.`, `That is gameweek ${d.g} to ${d.h}. One forgotten deadline can cost a season.`],
      [`Busy days ahead: gameweeks ${d.g} to ${d.h} come within ${d.k} days.`, `${d.n} deadlines. Put the charger next to the bed.`],
      [`Gameweeks ${d.g} to ${d.h} have ${d.n} deadlines in ${d.k} days.`, `The family should know about this.`],
      [`Eat well and sleep well: ${d.n} deadlines in ${d.k} days.`, `Gameweeks ${d.g} to ${d.h} come right after each other.`],
    ],
  },
  {
    type: "long-break",
    find: (f) => {
      const [next] = nextDeadlines(f);
      const last = matchDays(f).pop();
      const n = next && last ? Math.floor((Date.parse(next.deadlineTime) - Date.parse(`${last}T23:00:00Z`)) / DAY) : 0;
      return n >= 10 && f.rows()[0] ? [{ about: [f.rows()[0].entryId], score: 70, figure: `${n}`, unit: "days without a deadline", d: { n, g: next.id } }] : [];
    },
    say: (t, d) => [
      [`No deadline for ${d.n} days.`, `Gameweek ${d.g} is far away. ${t.a} can enjoy first place in the season a bit longer.`],
      [`FPL takes a break: ${d.n} days until the next deadline.`, `The table stays as it is, with ${t.a} on top.`],
      [`Gameweek ${d.g} is ${d.n} days away.`, `Time to think about the next transfer. Not too much, that is how it goes wrong.`],
      [`A long wait for gameweek ${d.g}: ${d.n} days.`, `Time to call the family again. ${t.a} lead the season until then.`],
      [`${d.n} days without FPL points until gameweek ${d.g}.`, `We will survive.`],
    ],
  },
  {
    type: "month-last-chance",
    find: (f) => {
      const mo = f.month(f.g);
      const list = months(f);
      const gws = list[list.length - 1]?.gws ?? [];
      // The next gameweek is in this month, and the one after it is not.
      if (!mo || f.month(f.g + 1) !== mo || f.month(f.g + 2) === mo) return [];
      const rows = f.ids.map((id) => ({ id, n: inWeeks(f, id, gws) ?? -1 })).sort((a, b) => b.n - a.n);
      const gap = rows[0].n - (rows[1]?.n ?? 0);
      return rows[1] && gap > 0 && gap <= 25 ? [{ about: [rows[0].id, rows[1].id], score: 80, figure: `${gap}`, unit: "points in the month", duel: pointsDuel([[rows[0].id, rows[0].n], [rows[1].id, rows[1].n]], " this month"), d: { mo, n: gap, g: f.g + 1 } }] : [];
    },
    say: (t, d) => [
      [`One gameweek left in ${d.mo}, and ${t.a} lead ${t.b} by ${pts(d.n)}.`, `Gameweek ${d.g} decides the manager of the month.`],
      [`${t.a} lead ${d.mo} by ${pts(d.n)}, with only gameweek ${d.g} left.`, `${t.b} are the ones behind. The month is not over yet.`],
      [`${t.a} have ${pts(d.n)} more than ${t.b} in ${d.mo}, with one gameweek left.`, `It goes to the last day.`],
      [`${pts(d.n)} between ${t.a} and ${t.b} in ${d.mo}, and one gameweek left.`, `Gameweek ${d.g} is the last call.`],
      [`${t.b} need ${pts(d.n)} in gameweek ${d.g} to catch ${t.a} in ${d.mo}.`, `That is to get level. One gameweek, no second chance.`],
    ],
  },
  {
    type: "month-over",
    find: (f) => {
      const list = months(f);
      const now = list[list.length - 1];
      if (!now || !f.month(f.g + 1) || f.month(f.g + 1) === now.name || now.gws.length < 2) return [];
      const rows = monthTable(f, now.gws);
      // The winner can have left since then, and then there is no story.
      return rows[1] && rows[0].n > rows[1].n && f.ids.includes(rows[0].id) ? [{ about: [rows[0].id], score: 88, figure: `${rows[0].n}`, unit: `points in ${now.name}`, d: { mo: now.name, next: f.month(f.g + 1), n: rows[0].n, m: rows[0].n - rows[1].n, k: now.gws.length, x: f.place(rows[0].id)! } }] : [];
    },
    say: (t, d) => [
      [`${t.a} got the most points in ${d.mo}: ${d.n}, ${d.m} more than the next.`, `That took ${weeks(d.k)}. In ${d.next} everybody starts from zero again.`],
      [`${t.a} were the best team of ${d.mo}, with ${pts(d.n)}.`, `The lead was ${d.m}. Now ${d.next} begins.`],
      [`${d.mo} belongs to ${t.a}: ${pts(d.n)} in ${weeks(d.k)}.`, `A new race starts in ${d.next}.`],
      [`${pts(d.n)} in ${d.mo}, more than anybody: ${t.a}.`, `${d.next} is a clean page.`],
      [`${t.a} finished ${d.mo} ${pts(d.m)} ahead of the next team.`, `${pts(d.n)} in all. Close the book.`],
    ],
  },
]);
