import { own } from "../../stories/you";
import type { StoryWeek } from "../../stories/week";
import { played } from "../../stories/week";
import type { Facts } from "../facts";
import { alsoLevel, cap, makeFamily, NO_TEAMS, onlyBest, ordinal, times, wereLevel } from "../kind";

interface Book { gw: number; ids: number[]; winners: number[]; place: (id: number) => number }

// The gameweeks where we know who was in. "On record" means only these.
const books = (f: Facts): Book[] => f.once("books", () => f.weeks.filter((week) => week.hasEntries).flatMap((week: StoryWeek) => {
  const people = week.entries.filter((entry) => entry.isIn && played(entry)).sort((a, b) => b.sharksPoints! - a.sharksPoints!);
  const place = (id: number) => 1 + people.filter((entry) => entry.sharksPoints! > (people.find((item) => item.entryId === id)?.sharksPoints ?? -999)).length;
  return people.length > 1
    ? [{ gw: week.gameweek, ids: people.map((entry) => entry.entryId), winners: people.filter((entry) => entry.sharksPoints === people[0].sharksPoints).map((entry) => entry.entryId), place }]
    : [];
}));
// A story names only teams that are in this week. The others did not ask for it.
const isInNow = (f: Facts, id: number) => books(f)[books(f).length - 1].ids.includes(id);
const enough = (f: Facts) => books(f).length >= 5 && books(f)[books(f).length - 1].gw === f.g;

export const ENTRIES = makeFamily("entries", [
  {
    type: "never-missed",
    find: (f) => {
      const always = !enough(f) ? [] : f.ids.filter((id) => books(f).every((book) => book.ids.includes(id)));
      return always.length > 0 && always.length <= 4 ? always.map((id) => ({ about: [id], score: 90 - always.length * 4, figure: `${books(f).length}`, unit: "entries, never missed one", d: { n: books(f).length, k: always.length, w: books(f).filter((book) => book.winners.includes(id)).length } })) : [];
    },
    say: (t, d) => [
      [`${t.a} have been in all ${d.n} gameweeks on record.`, `Not one missed.`],
      [`${d.n} out of ${d.n}: ${t.a} are in every time.`, `${d.k === 1 ? "No other team" : `Only ${d.k} teams`} can say that. ${d.w === 0 ? "The first win is still to come." : `It brought ${d.w === 1 ? "one win" : `${d.w} wins`}.`}`],
      [`${d.n} entries on record, and ${t.a} missed none.`, `Rain or shine.`],
      [`${t.a} were in for every one of ${d.n} gameweeks on record.`, `The most faithful name on our list.`],
      [`Zero missed out of ${d.n} on record: ${t.a}.`, `If the list is open, ${t.they} are on it.`],
    ],
  },
  {
    type: "still-waiting",
    find: (f) => {
      if (!enough(f)) return [];
      const teams = f.ids.map((id) => {
        const mine = books(f).filter((book) => book.ids.includes(id));
        return { id, n: mine.length, wins: mine.filter((book) => book.winners.includes(id)).length, best: Math.min(99, ...mine.map((book) => book.place(id))) };
      });
      const best = onlyBest(teams.filter((team) => team.wins === 0), (team) => team.n);
      return best && isInNow(f, best.id) && best.n >= 5 ? [{ about: [best.id], score: 66 + cap(0, best.n, 16), figure: `${best.n}`, unit: "entries without a win", d: { n: best.n, x: best.best } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have been in ${d.n} times, and have not won yet.`, `The best place so far was ${ordinal(d.x)}. The day will come.`],
      [`${d.n} entries without a win for ${t.a}, the longest wait of all.`, `Closest: ${ordinal(d.x)}. It is counted on our records.`],
      [`${d.n} entries, no win yet: ${t.a}.`, `${ordinal(d.x)} was the best so far. When it comes, we all dance.`],
      [`${t.a} are still without a win after ${d.n} entries.`, `${ordinal(d.x)} is the best place so far. The first one will be big.`],
      [`${own(t.a)} best place in ${d.n} entries is ${ordinal(d.x)}.`, `No win yet on record. ${t.They} keep knocking on the door.`],
    ],
  },
  {
    type: "always-second",
    find: (f) => {
      if (!enough(f)) return [];
      const teams = f.ids.map((id) => ({ id, n: books(f).filter((book) => book.ids.includes(id) && book.place(id) === 2).length }));
      const best = onlyBest(teams, (team) => team.n);
      return best && isInNow(f, best.id) && best.n >= 2 ? [{ about: [best.id], score: 64 + best.n * 5, figure: `${best.n}\u00d7`, unit: "second place", d: { n: best.n, w: books(f).filter((book) => book.winners.includes(best.id)).length } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have come second ${times(d.n)}, more than anybody.`, `That is on record. So close, so often.`],
      [`${t.a} have ${d.n} second places on record.`, `${d.w === 0 ? "And no win yet. Ei." : `The wins on record: ${d.w}.`}`],
      [`${d.n} times second: ${t.a}.`, `Nobody in our group has more on record. Often the trotro mate, not the driver.`],
      [`Second place went to ${t.a} ${times(d.n)} so far.`, `More than to any other team on record. It knows the way.`],
      [`${times(d.n)} one step short: ${t.a} came second more than anybody.`, `Counted on our records.`],
    ],
  },
  {
    type: "best-win-rate",
    find: (f) => {
      if (!enough(f)) return [];
      const teams = f.ids.map((id) => {
        const mine = books(f).filter((book) => book.ids.includes(id));
        return { id, m: mine.length, n: mine.filter((book) => book.winners.includes(id)).length };
      }).filter((team) => team.m >= 3 && team.n >= 2);
      const best = teams.length === 1 ? teams[0] : onlyBest(teams, (team) => team.n / team.m);
      return best && isInNow(f, best.id) ? [{ about: [best.id], score: 78, figure: `${best.n} of ${best.m}`, unit: "entries won", d: { n: best.n, m: best.m } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have ${d.n} wins from ${d.m} entries, the best record of all.`, `When ${t.they} are in, watch out.`],
      [`${t.a} have won ${d.n} of ${d.m} entries on record.`, `That is the best rate in our group.`],
      [`${d.m} times in, ${d.n} times first: ${t.a}.`, `Maybe hide the list next time.`],
      [`${t.a} needed only ${d.m} entries for ${d.n} wins.`, `Nobody wins as easily, on our records.`],
      [`${d.n} wins from ${d.m} entries: nobody does better than ${t.a}.`, `Counted on our records. Maybe hide the list next time.`],
    ],
  },
  {
    type: "small-field",
    find: (f) => {
      if (!enough(f)) return [];
      const sizes = books(f).map((book) => book.ids.length);
      const now = sizes.pop()!;
      return now < Math.min(...sizes) ? [{ about: [books(f)[books(f).length - 1].winners[0]], score: 62, figure: `${now}`, unit: "teams in", d: { n: now, m: Math.min(...sizes) } }] : [];
    },
    say: (t, d) => [
      [`Only ${d.n} teams were in this week, the fewest on record.`, `${t.a} did not mind, and came first.`],
      [`${d.n} teams in this week. The old low was ${d.m}.`, `Never fewer on record. ${t.a} were the best of them.`],
      [`${t.a} beat the smallest group on record: ${d.n} teams.`, `A small table. Before this, it was never below ${d.m}.`],
      [`Only ${d.n} teams were in, and ${t.a} came first.`, `The fewest on record so far. Where was everybody?`],
      [`${d.n} teams in, our smallest race on record.`, `${t.a} used the space.`],
    ],
  },
  {
    type: "new-winner-every-time",
    find: (f) => {
      if (!enough(f)) return [];
      const seen = new Set<number>();
      let n = 0;
      for (const book of [...books(f)].reverse()) {
        if (book.winners.some((id) => seen.has(id))) break;
        book.winners.forEach((id) => seen.add(id));
        n++;
      }
      return n >= 4 ? [{ about: NO_TEAMS, score: 62 + cap(0, n * 4, 30), figure: `${n}`, unit: "weeks, always a new winner", d: { n, g: f.g } }] : [];
    },
    say: (_, d) => [
      [`The last ${d.n} gameweeks on record all had different winners.`, `Nobody can win twice at the moment. Good news for the rest.`],
      [`The last ${d.n} gameweeks on record, and never the same winner twice.`, `First place goes around like a plate of kelewele.`],
      [`${d.n} gameweeks in a row with a new winner.`, `Counted over the weeks where we wrote down who was in.`],
      [`No team won twice in the last ${d.n} gameweeks on record.`, `Nobody owns first place in our group.`],
      [`${d.n} gameweeks in a row, each with another winner. Who is next?`, `Counted on our records. The door is open for all of us.`],
    ],
  },
  {
    type: "same-top-two",
    find: (f) => {
      const list = books(f);
      if (!enough(f)) return [];
      const top = (book: Book) => book.ids.filter((id) => book.place(id) <= 2);
      const now = top(list[list.length - 1]);
      const before = list.slice(0, -1).filter((book) => now.length === 2 && top(book).length === 2 && now.every((id) => top(book).includes(id)));
      const last = before.pop();
      return last ? [{ about: [now[0], now[1]], score: 80, figure: `${before.length + 2}\u00d7`, unit: "the same top two", d: { g: last.gw, n: before.length + 2 } }] : [];
    },
    say: (t, d) => [
      [`${t.a} and ${t.b} are the top two for the ${ordinal(d.n)} time.`, `The last time was gameweek ${d.g}. These names know each other.`],
      [`${t.a} and ${t.b} are the top two again, like in gameweek ${d.g}.`, `That makes ${times(d.n)} on record. We have seen this before.`],
      [`The same top two as in gameweek ${d.g}: ${t.a} and ${t.b}.`, `The rest of us are guests at this wedding.`],
      [`${t.a} and ${t.b} have shared the top two ${times(d.n)}.`, `On record, that is. A table for two, always booked.`],
      [`The top two of gameweek ${d.g} did it again: ${t.a} and ${t.b}.`, `${times(d.n)[0].toUpperCase()}${times(d.n).slice(1)} on record now.`],
    ],
  },
  {
    type: "podium-regular",
    find: (f) => {
      if (!enough(f)) return [];
      const teams = f.ids.map((id) => {
        const mine = books(f).filter((book) => book.ids.includes(id));
        return { id, m: mine.length, n: mine.filter((book) => book.place(id) <= 3).length };
      });
      const best = onlyBest(teams, (team) => team.n);
      return best && isInNow(f, best.id) && best.n >= 3 ? [{ about: [best.id], score: 68 + cap(0, best.n * 2, 18), figure: `${best.n}\u00d7`, unit: "in the top 3", d: { n: best.n, m: best.m } }] : [];
    },
    say: (t, d) => [
      [`${t.a} have ${d.n} top 3 places, more than anybody.`, `From ${d.m} entries on record.`],
      [`${d.n} of ${own(t.a)} ${d.m} entries ended in the top 3.`, `Nobody has more on record. The top 3 without them is rare.`],
      [`${t.a} were in the top 3 in ${d.n} of ${d.m} entries.`, `On record, that is. A chair at the big table.`],
      [`${d.n} times top 3 for ${t.a}.`, `Nobody in our group has done it more often, on record.`],
      [`Top 3 in ${d.n} of ${d.m} entries: ${t.a}.`, `Look at the first names, and one of them is often this one.`],
    ],
  },
  {
    type: "entry-duel",
    find: (f) => !enough(f) ? [] : f.pairs((a, b) => {
      const both = books(f).filter((book) => book.ids.includes(a) && book.ids.includes(b));
      const n = both.filter((book) => book.place(a) < book.place(b)).length;
      const k = both.filter((book) => book.place(a) > book.place(b)).length;
      return both.length >= 5 && both[both.length - 1].gw === f.g && n - k >= 4 ? { about: [a, b], score: 52 + cap(0, (n - k) * 5, 36), figure: `${n}\u2013${k}`, unit: "when both were in", duel: [{ entryId: a, value: n, unit: "times ahead" }, { entryId: b, value: k, unit: k === 1 ? "time ahead" : "times ahead" }], d: { n, k, m: both.length, x: both.length - n - k } } : null;
    }),
    say: (t, d) => [
      [`${t.a} finished above ${t.b} ${d.n} of ${d.m} times when both were in.`, `On record, ${d.k === 0 ? "it never went the other way" : `${times(d.k)} it went the other way`}${d.x > 0 ? `, and ${wereLevel(t, d.x)}` : ""}.`],
      [`${t.a} against ${t.b}, only the weeks with both in: ${d.n} to ${d.k}.`, `That is how often each one was ahead.${alsoLevel(t, d.x)}`],
      [`${d.m} times on the same list, and ${d.n} times ${t.a} came out ahead of ${t.b}.`, `The other way around: ${d.k === 0 ? "never" : times(d.k)}.${alsoLevel(t, d.x)}`],
      [`${t.b} finished below ${t.a} in ${d.n} of ${d.m} weeks with both in.`, `${d.k === 0 ? "Never above" : `Above ${times(d.k)}`}, on record.${alsoLevel(t, d.x)}`],
      [`${t.a} beat ${t.b} ${d.n} of ${d.m} times on the weeks both were in.`, `The other way around: ${d.k === 0 ? "never" : times(d.k)}.${alsoLevel(t, d.x)}`],
    ],
  },
]);
