import { own } from "../../stories/you";
import { bestEleven, sum, worth, type Facts } from "../facts";
import { cap, full, makeFamily, ordinal, places, pts, weeks } from "../kind";

// None of these happened. Every headline says "What if", so nobody can take one
// for a real score.

// The season place of one team with another total. The others keep theirs.
const placeWith = (f: Facts, id: number, total: number) =>
  1 + f.rows().filter((row) => row.entryId !== id && row.points > total).length;

// A season table with other points for everybody, best first.
const newTable = (f: Facts, points: (id: number) => number) =>
  f.ids.filter(f.isWhole).map((id) => ({ id, n: points(id) })).sort((a, b) => b.n - a.n);

const placeIn = (table: { id: number; n: number }[], id: number) => {
  const mine = table.find((row) => row.id === id);
  return mine ? 1 + table.filter((row) => row.n > mine.n).length : null;
};
const leader = (f: Facts) => (f.rows()[0]?.points > (f.rows()[1]?.points ?? 0) ? f.rows()[0].entryId : null);

export const WHAT_IF = makeFamily("what-if", [
  {
    type: "if-favourite",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      // Only where the team had that player on the pitch, so it was possible.
      const gaps = f.all(id).flatMap((week) => {
        const top = f.favourite(week.gw);
        const mate = week.pitch.find((item) => item.p.id === top?.p.id);
        return mate && week.doubled ? [mate.p.points - week.doubled.p.points] : [];
      });
      const n = sum(gaps);
      return Math.abs(n) >= 15 ? [{ about: [id], score: 48 + cap(0, Math.abs(n), 38), figure: `${n > 0 ? "+" : "\u2212"}${Math.abs(n)}`, unit: "points in a what-if", d: { n: Math.abs(n), up: n > 0 ? 1 : 0, m: f.place(id)!, k: placeWith(f, id, f.total(id) + n) } }] : [];
    }),
    say: (t, d) => d.up
      ? [
          [`What if the group's favourite was always ${own(t.a)} captain? ${pts(d.n)} more this season.`, `That counts the weeks when the player was in the team.`],
          [`What if ${t.a} had followed the crowd with the armband? ${pts(d.n)} more.`, `${ordinal(d.k)} place, and not ${ordinal(d.m)}. Do not tell anybody.`],
          [`What if ${own(t.a)} group chose the captain? The season had ${pts(d.n)} more.`, `Sometimes many heads know more than one.`],
          [`What if ${t.a} had copied our favourite captain every week? ${pts(d.n)} more so far.`, `Copying is only a sin in school.`],
          [`What if ${t.a} never had to think about a captain? ${pts(d.n)} more.`, `That is with the group's favourite each week.`],
        ]
      : [
          [`What if the group's favourite was always ${own(t.a)} captain? ${pts(d.n)} less this season.`, `The own choices were better.`],
          [`What if ${t.a} had followed the crowd with the armband? ${pts(d.n)} less.`, `${ordinal(d.k)} place, and not ${ordinal(d.m)}. Good thing nobody asked.`],
          [`What if ${own(t.a)} group chose the captain? The season had ${pts(d.n)} less.`, `Keep choosing alone.`],
          [`What if ${t.a} had copied our favourite captain every week? ${pts(d.n)} less so far.`, `Trust your own head.`],
          [`What if ${t.a} never had to think about a captain? ${pts(d.n)} less.`, `That is with the group's favourite each week. The thinking paid.`],
        ],
  },
  {
    type: "if-vice",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const n = sum(f.all(id).map((week) => {
        const vice = week.pitch.find((mate) => mate.isVice);
        return vice && week.doubled ? vice.p.points - week.doubled.p.points : 0;
      }));
      return n >= 8 ? [{ about: [id], score: 58 + cap(0, n, 34), figure: `+${n}`, unit: "points in a what-if", d: { n, m: f.place(id)!, k: placeWith(f, id, f.total(id) + n) } }] : [];
    }),
    say: (t, d) => [
      [`What if ${own(t.a)} vice-captain was always the captain? ${pts(d.n)} more this season.`, `The second choice was the better one.`],
      [`What if ${own(t.a)} captain and vice-captain swapped jobs? ${pts(d.n)} more so far.`, `HR should look at this.`],
      [`What if ${t.a} trusted the number two? ${pts(d.n)} more in the season.`, `${d.k === d.m ? "The place would stay the same, but the pride would not" : `That would be ${ordinal(d.k)}, and not ${ordinal(d.m)}`}.`],
      [`What if ${t.a} made the assistant the boss? ${pts(d.n)} more.`, `The vice-captain as captain, every week of the season.`],
      [`What if ${t.a} had turned the two names around? ${pts(d.n)} more.`, `Vice first, captain second.`],
    ],
  },
  {
    type: "if-no-costs",
    find: (f) => f.g < 4 ? [] : f.ids.flatMap((id) => {
      const n = sum(f.all(id).map((week) => week.cost));
      const [m, k] = [f.place(id)!, placeWith(f, id, f.total(id) + n)];
      return n >= 12 && m - k >= 2 ? [{ about: [id], score: 50 + cap(0, (m - k) * 6, 40), figure: `+${m - k}`, unit: "places in a what-if", d: { n, m, k } }] : [];
    }),
    say: (t, d) => [
      [`What if extra transfers took no points away? ${t.a} would be ${ordinal(d.k)}, not ${ordinal(d.m)}.`, `${pts(d.n)} went off for transfers so far.`],
      [`What if ${t.a} got all the transfer points back? ${pts(d.n)} more.`, `That is ${places(d.m - d.k)} higher in the season.`],
      [`What if extra transfers had an undo button? ${t.a} would climb from ${ordinal(d.m)} to ${ordinal(d.k)}.`, `It would give ${pts(d.n)} back. FPL says no.`],
      [`What if ${t.a} had no minus for transfers? ${ordinal(d.k)} place, not ${ordinal(d.m)}.`, `Same players, ${pts(d.n)} more.`],
      [`What if those ${pts(d.n)} for extra transfers never happened? ${t.a} would be ${ordinal(d.k)}.`, `Now it is ${ordinal(d.m)}. Patience is free.`],
    ],
  },
  {
    type: "if-last-team",
    find: (f) => f.g < 2 ? [] : f.ids.flatMap((id) => {
      const [now, last] = [f.now(id), f.at(id, f.g - 1)];
      const moves = f.moves(id);
      if (!last?.doubled || !moves?.ins.length || last.chip === "freehit") return [];
      const old = last.pitch.map((mate) => ({ times: mate.times, points: f.player(mate.p.id)?.points }));
      if (old.some((mate) => mate.points === undefined)) return [];
      const m = sum(old.map((mate) => mate.points! * mate.times));
      const n = m - now.score;
      return Math.abs(n) >= 12 ? [{ about: [id], score: 50 + cap(0, Math.abs(n) * 1.4, 40), figure: `${n > 0 ? "+" : "\u2212"}${Math.abs(n)}`, unit: "points in a what-if", d: { n: Math.abs(n), m, k: now.score, up: n > 0 ? 1 : 0 } }] : [];
    }),
    say: (t, d) => d.up
      ? [
          [`What if ${t.a} had changed nothing this week? ${d.m}, not ${d.k}.`, `That is last week's 11 with the same captain.`],
          [`What if ${t.a} had forgotten the deadline? ${pts(d.n)} more.`, `The old team would have ${d.m}, not ${d.k}. Next time, take a nap.`],
          [`What if ${own(t.a)} team from last week played again? ${d.m} against ${d.k}.`, `${pts(d.n)} more than what really happened.`],
          [`What if ${t.a} had left the team alone? ${pts(d.m)}, and not ${d.k}.`, `Sometimes the best work is no work.`],
          [`What if nothing had changed for ${t.a}? ${pts(d.n)} more this week.`, `Old is gold.`],
        ]
      : [
          [`What if ${t.a} had changed nothing this week? Only ${d.m}, not ${d.k}.`, `That is last week's 11 with the same captain.`],
          [`What if ${t.a} had forgotten the deadline? ${pts(d.n)} less.`, `${d.m}, and not ${d.k}. Good that the alarm worked.`],
          [`What if ${own(t.a)} team from last week played again? Only ${d.m} against ${d.k}.`, `${pts(d.n)} less than what really happened.`],
          [`What if ${t.a} had left the team alone? Only ${d.m}, and not ${d.k}.`, `The changes were worth the trouble.`],
          [`What if nothing had changed for ${t.a}? ${pts(d.n)} less this week.`, `Good work on the team sheet.`],
        ],
  },
  {
    type: "if-perfect-bench",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const n = sum(f.all(id).map((week) => (week.chip === "bboost" ? 0 : bestEleven(week) - week.cost - week.score)));
      const [m, k] = [f.place(id)!, placeWith(f, id, f.total(id) + n)];
      return m - k >= 5 ? [{ about: [id], score: 44 + cap(0, (m - k) * 2, 40), figure: `+${n}`, unit: "points in a what-if", d: { n, m, k } }] : [];
    }),
    say: (t, d) => [
      [`What if ${t.a} had picked the right 11 every week? ${pts(d.n)} more.`, `Same 15 players, same captain. That would be ${ordinal(d.k)}, not ${ordinal(d.m)}.`],
      [`What if ${own(t.a)} best players never sat on the bench? ${ordinal(d.k)} place, not ${ordinal(d.m)}.`, `${pts(d.n)} more this season, with the same captains.`],
      [`What if ${t.a} could see the future? ${pts(d.n)} more this season.`, `That is with the best 11 every week. Prophets, please apply.`],
      [`What if ${own(t.a)} bench was always the right bench? ${pts(d.n)} more so far.`, `It would be ${ordinal(d.k)} place, if the others stayed the same.`],
      [`What if ${own(t.a)} line-up was perfect every week? ${ordinal(d.k)} in the season.`, `Now it is ${ordinal(d.m)}. The players were there all along.`],
    ],
  },
  {
    type: "if-no-armband",
    find: (f) => {
      const top = leader(f);
      if (f.g < 4 || !top) return [];
      const table = newTable(f, (id) => f.total(id) - sum(f.all(id).map((week) => week.doubled?.p.points ?? 0)));
      return table[0] && table[0].id !== top && table[0].n > (table[1]?.n ?? 0) && placeIn(table, top)
        ? [{ about: [table[0].id, top], score: 80, figure: "1st", unit: "in a what-if", d: { n: table[0].n, m: f.place(table[0].id)!, k: placeIn(table, top)! } }] : [];
    },
    say: (t, d) => [
      [`What if captains did not count twice? ${t.a} would lead the season.`, `Then ${t.b} would be ${ordinal(d.k)}. Now ${t.a} are ${ordinal(d.m)}.`],
      [`What if nobody had an armband? ${t.a} would be first, not ${ordinal(d.m)}.`, `${d.n} points without any double.`],
      [`What if a captain was just a player? ${t.a} would be first with ${d.n}.`, `In the real table it is ${ordinal(d.m)}.`],
      [`What if we took the captain points away? ${t.a} would pass ${t.b} and be first.`, `Some teams are strong without a boss.`],
      [`What if there were no captains? First place for ${t.a}, not ${t.b}.`, `The real season says ${ordinal(d.m)}.`],
    ],
  },
  {
    type: "if-no-best-week",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const best = [...f.all(id)].sort((a, b) => b.score - a.score)[0];
      const [m, k] = [f.place(id)!, placeWith(f, id, f.total(id) - best.score + Math.round(sum(f.all(id).map((week) => week.score)) / f.all(id).length))];
      return k - m >= 4 ? [{ about: [id], score: 46 + cap(0, (k - m) * 4, 40), figure: `${best.score}`, unit: "points in one gameweek", gameweek: best.gw, d: { n: best.score, g: best.gw, m, k } }] : [];
    }),
    say: (t, d) => [
      [`What if gameweek ${d.g} was a normal week for ${t.a}? ${ordinal(d.k)}, not ${ordinal(d.m)}.`, `That is with ${t.their} usual score instead of ${d.n}.`],
      [`What if ${t.a} had ${t.their} usual score in gameweek ${d.g}, not ${d.n}? ${ordinal(d.k)} place now.`, `It is ${ordinal(d.m)}, thanks to that one big week.`],
      [`What if ${own(t.a)} ${d.n} points in gameweek ${d.g} were only the usual score? ${places(d.k - d.m)} lower.`, `One good harvest can feed a whole year.`],
      [`What if ${t.a} had no big week, only the usual score? ${ordinal(d.k)}, and not ${ordinal(d.m)}.`, `The big one was gameweek ${d.g}, with ${pts(d.n)}.`],
      [`What if luck had skipped ${t.a} in gameweek ${d.g}? ${ordinal(d.k)} in the season.`, `That is with ${t.their} usual score instead of ${d.n}. Now it is ${ordinal(d.m)}.`],
    ],
  },
  {
    type: "if-late-start",
    find: (f) => {
      const top = leader(f);
      if (f.g < 9 || !top) return [];
      const from = f.g - 4;
      const table = newTable(f, (id) => sum(f.all(id).filter((week) => week.gw >= from).map((week) => week.score)));
      const m = table[0] ? f.place(table[0].id)! : 1;
      return table[0]?.n > (table[1]?.n ?? 0) && m >= 4 ? [{ about: [table[0].id], score: 70 + cap(0, m, 20), figure: `${table[0].n}`, unit: "points in 5 gameweeks", d: { n: table[0].n, from, m } }] : [];
    },
    say: (t, d) => [
      [`What if the season had started in gameweek ${d.from}? ${t.a} would be first.`, `${pts(d.n)} since then. In the real table it is ${ordinal(d.m)} place.`],
      [`What if only the last 5 gameweeks counted? ${t.a} would be first with ${d.n}.`, `The real season says ${ordinal(d.m)}.`],
      [`What if everybody had slept until gameweek ${d.from}? ${t.a} would lead now.`, `The early weeks are why it is ${ordinal(d.m)}.`],
      [`What if we forgot everything before gameweek ${d.from}? First place for ${t.a}.`, `The real season says ${ordinal(d.m)}, but the form is clear.`],
      [`What if the table was only 5 gameweeks old? ${t.a} would be first, not ${ordinal(d.m)}.`, `${pts(d.n)} in that time. The rest of us should look at that.`],
    ],
  },
  {
    type: "if-one-captain",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      if (!f.isWhole(id)) return [];
      const best = f.now(id).squad.map(({ p }) => {
        const weeksWith = f.all(id).map((week) => ({ week, mate: week.pitch.find((mate) => mate.p.id === p.id) }));
        return { p, n: weeksWith.every(({ mate }) => mate) ? sum(weeksWith.map(({ week, mate }) => mate!.p.points - (week.doubled?.p.points ?? 0))) : -999 };
      }).sort((a, b) => b.n - a.n)[0];
      return best.n >= 12 ? [{ about: [id], score: 54 + cap(0, best.n, 36), figure: `+${best.n}`, unit: "points in a what-if", players: [best.p.id], d: { p: full(best.p), n: best.n, m: f.g, k: f.all(id).filter((week) => week.captain.p.id === best.p.id).length } }] : [];
    }),
    say: (t, d) => [
      [`What if ${d.p} had been ${own(t.a)} captain every week? ${pts(d.n)} more.`, `He was on the pitch all ${d.m} times.`],
      [`What if ${t.a} had one captain all season? ${pts(d.n)} more with ${d.p}.`, `He had the armband ${d.k === 0 ? "in no gameweek at all" : `in ${weeks(d.k)}`}.`],
      [`What if ${t.a} never took the armband from ${d.p}? ${pts(d.n)} more this season.`, `The answer lived in the house.`],
      [`What if the answer was always ${d.p}? ${pts(d.n)} more for ${t.a}.`, `The same captain every week. Simple, and nobody saw it.`],
      [`What if ${t.a} had stopped searching for a captain? ${pts(d.n)} more.`, `${d.p} every week was enough.`],
    ],
  },
  {
    type: "if-only-defence",
    find: (f) => {
      if (f.g < 4) return [];
      const table = newTable(f, (id) => sum(f.all(id).flatMap((week) => week.pitch.filter((mate) => mate.p.role <= 2).map(worth))));
      const m = table[0] ? f.place(table[0].id)! : 1;
      return table[0]?.n > (table[1]?.n ?? 0) && m >= 3 ? [{ about: [table[0].id], score: 66 + cap(0, m, 20), figure: `${table[0].n}`, unit: "points from the back", d: { n: table[0].n, m, k: table[1]?.n ?? 0 } }] : [];
    },
    say: (t, d) => [
      [`What if only goalkeepers and defenders counted? ${t.a} would be first with ${d.n}.`, `In the real table it is ${ordinal(d.m)}.`],
      [`What if there were no goals, only defending? ${t.a} would lead with ${d.n}.`, `The next team has ${d.k}.`],
      [`What if our game was only about the back line? First place for ${t.a}.`, `${pts(d.n)} from there, and the next has ${d.k}.`],
      [`What if midfielders and forwards stayed at home? ${t.a} would be first, not ${ordinal(d.m)}.`, `Strong gate, strong house.`],
      [`What if we only counted the players at the back? ${t.a} would win with ${d.n}.`, `The real season says ${ordinal(d.m)}.`],
    ],
  },
  {
    type: "if-fpl-rules",
    find: (f) => f.g < 4 ? [] : f.ids.flatMap((id) => {
      const extra = (team: number) => sum(f.weeks.map((week) => {
        const entry = week.entries.find((item) => item.entryId === team);
        return entry && f.at(team, week.gameweek) && !week.zeros.includes(team) ? (entry.tripleCaptainExtra ?? 0) + (entry.benchBoostPoints ?? 0) : 0;
      }));
      const table = f.once("fpl-rules", () => newTable(f, (team) => f.total(team) + extra(team)));
      // Places among the teams that have played every gameweek.
      const real = f.once("our-rules", () => newTable(f, f.total));
      const [m, k] = [placeIn(real, id), placeIn(table, id)];
      const n = extra(id);
      return m && k && m === f.place(id) && Math.abs(m - k) >= 3 ? [{ about: [id], score: 52 + cap(0, Math.abs(m - k) * 6, 36), figure: ordinal(k), unit: "with the rules of FPL", d: { m, k, n } }] : [];
    }),
    say: (t, d) => [
      [`What if we counted chips like FPL does? ${t.a} would be ${ordinal(d.k)}, not ${ordinal(d.m)}.`, `Our rules, our table.`],
      [`What if our own chip rules did not exist? ${ordinal(d.k)} place for ${t.a}.`, `${d.n > 0 ? `${pts(d.n)} from chips are not in our table.` : "The chips of others would change the table."} Here it is ${ordinal(d.m)}.`],
      [`What if a Triple Captain counted three times here? ${t.a} would be ${ordinal(d.k)}.`, `That is with all chip points of FPL. Here it is ${ordinal(d.m)}.`],
      [`What if this group used the normal FPL score? ${ordinal(d.k)} place for ${t.a}.`, `With our rules it is ${ordinal(d.m)}.`],
      [`What if the chip points were back? ${t.a} would go from ${ordinal(d.m)} to ${ordinal(d.k)}.`, `The bench and the third captain point, that is.`],
    ],
  },
]);
