// The second calculation. For every story type we work out the facts again,
// straight from the raw scores and without the app's own helpers. Then we
// compare the names and numbers, and read every wording.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { KINDS } = await import("./kinds.ts");
const { gatherFacts } = await import("./week.ts");
const { plain, speak, wordsFor } = await import("./you.ts");
const { pickAll } = await import("./pick.ts");
const { checkTeams, checkYou, checkPlain, checkRepeat } = await import("./you.check.mjs");

let seed = 11;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const chance = (part) => random() < part;
const letters = "abcdefghijklmnopqrstuvwxyz";
const nameOf = (id) => `Mem${letters[id % 26]}${letters[Math.floor(id / 26)]}`;
const MONTHS = ["August", "September", "October", "November", "December", "January", "February", "March", "April", "May"];

// ---- Random seasons, pushed towards the rare situations -------------------

function makeSeason() {
  const size = chance(0.2) ? 12 : 16 + Math.floor(random() * 16);
  const strength = Array.from({ length: size }, () => random() * 14);
  const swing = [6, 18, 50][Math.floor(random() * 3)];
  const weeks = [];

  for (let gameweek = 1; gameweek <= 38; gameweek++) {
    const base = 25 + random() * 40;
    const mode = random();

    const entries = strength.map((extra, index) => {
      const fplPoints = Math.round(base + extra + random() * (chance(0.15) ? 6 : swing));
      const chip = random();
      const transferCost = chance(0.12) ? 4 : 0;
      const tripleCaptainExtra = chip < 0.05 ? Math.floor(random() * 16) : 0;
      const benchBoostPoints = chip > 0.95 ? Math.floor(random() * 20) : 0;

      return {
        entryId: index + 1,
        managerName: `Person ${index + 1}`,
        teamName: nameOf(index + 1),
        rank: null, entrantRank: null, isProvisional: false, note: null, hasLeft: false,
        chipUsed: chip < 0.05 ? "3xc" : chip > 0.95 ? "bboost" : chip < 0.1 ? "wildcard" : chip < 0.14 ? "freehit" : null,
        // Nobody, one person, everyone, or some.
        isIn: mode < 0.06 ? false : mode < 0.1 ? index === 3 : mode < 0.18 ? true : chance(0.55),
        fplPoints, transferCost, tripleCaptainExtra, benchBoostPoints,
        sharksPoints: fplPoints - transferCost - tripleCaptainExtra - benchBoostPoints,
      };
    });

    weeks.push({
      gameweek, entries, zeros: [], isFinal: true,
      month: MONTHS[Math.floor((gameweek - 1) / 4)],
      kickOffs: gameweek === 18 ? ["2026-12-24T15:00:00Z", "2026-12-26T12:30:00Z", "2026-12-27T14:00:00Z"] : gameweek === 20 ? ["2027-01-01T17:30:00Z"] : [],
      hasEntries: entries.some((entry) => entry.isIn),
    });
  }

  return weeks;
}

// Before the deadline nobody has a score, and we only know who is in.
const asNext = (week) => ({
  ...week, isFinal: false,
  entries: week.entries.map((entry) => ({ ...entry, fplPoints: null, sharksPoints: null, transferCost: null, tripleCaptainExtra: null, benchBoostPoints: null, chipUsed: null })),
});

// What the app says, finished: the words for "they", "you" and the names.
const read = (words, found, gameweek) =>
  speak(...words({ a: found.a, b: found.b ?? "", n: found.n ?? 0, m: found.m ?? 0, gw: gameweek, ...wordsFor(found.a) }));

// ---- The facts again, in another way --------------------------------------

function recount(weeks, gameweek, moment) {
  const now = weeks[gameweek - 1];
  const old = weeks.slice(0, gameweek - 1);
  const ids = now.entries.map((entry) => entry.entryId);
  const get = (week, id) => week.entries[id - 1];
  const score = (week, id) => get(week, id).sharksPoints;
  const down = (list) => [...list].sort((a, b) => b - a);
  const sum = (list) => list.reduce((total, value) => total + value, 0);
  const insOf = (week) => ids.filter((id) => get(week, id).isIn);
  const ins = insOf(now);
  // Everyone, unless we know who is in.
  const pool = ins.length ? ins : ids;
  const inScores = down(ins.map((id) => score(now, id)));
  const allScores = down(ids.map((id) => score(now, id)));
  const top = inScores[0];
  const next = inScores.find((value) => value < top);
  const winners = ins.filter((id) => score(now, id) === top);
  const one = winners.length === 1 ? winners[0] : null;
  const gap = next === undefined ? 0 : top - next;
  const seconds = ins.filter((id) => score(now, id) === next);
  const books = old.filter((week) => insOf(week).length > 0).map((week) => {
    const values = down(insOf(week).map((id) => score(week, id)));
    const lower = values.find((value) => value < values[0]);
    return {
      gameweek: week.gameweek, top: values[0], size: values.length,
      gap: lower === undefined ? 0 : values[0] - lower,
      winners: insOf(week).filter((id) => score(week, id) === values[0]),
    };
  });
  const wonIn = (id) => books.filter((book) => book.winners.includes(id)).map((book) => book.gameweek);
  const totals = (list) => new Map(ids.map((id) => [id, sum(list.map((week) => score(week, id)))]));
  const place = (map, id) => 1 + [...map.values()].filter((value) => value > map.get(id)).length;
  const poolPlace = (id, points = score(now, id)) => 1 + pool.filter((other) => score(now, other) > points).length;
  const month = (list) => totals(list.filter((week) => week.month === now.month));
  const mean = (week) => Math.round(sum(ids.map((id) => score(week, id))) / ids.length);
  const streak = (list, id) => {
    let run = 0;
    for (const week of [...list].reverse()) {
      if (ids.filter((other) => score(week, other) > score(week, id)).length >= 10) break;
      run++;
    }
    return run;
  };

  // The gameweeks in a row that somebody was not in, just before this one.
  const away = (id) => {
    const lastIn = old.filter((week) => get(week, id).isIn).at(-1)?.gameweek;
    const known = old.filter((week) => week.gameweek >= lastIn).every((week) => insOf(week).length > 0);
    return lastIn && known ? now.gameweek - 1 - lastIn : 0;
  };

  return { moment, away, now, old, ids, get, score, down, sum, ins, pool, inScores, allScores, top, winners, one, gap, seconds, books,
    wonIn, totals, place, poolPlace, month, mean, streak, before: totals(old), after: totals([...old, now]) };
}

const th = (n) => `${n}${[11, 12, 13].includes(n % 100) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
// On the clock of this computer, like the website does it.
const clock = (time) => { const date = new Date(time); return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":"); };
const minus = (n) => `\u2212${n}`;
// The people at one place of a list of totals.
const at = (map, index) => {
  const values = [...map.values()].sort((a, b) => b - a);
  return [...map.keys()].filter((id) => map.get(id) === values[index]);
};
const lead = (map) => {
  const values = [...map.values()].sort((a, b) => b - a);
  return values[0] - values[1];
};

// a and b: who it may be about. n, m, figure: the exact values.
// ok: anything else that must be true. extra: numbers that the words may use.
const RECOUNT = {
  runaway: (r) => ({ ok: r.gap >= 15, a: [r.one], b: r.seconds, n: r.gap, m: r.top, extra: [r.top - r.gap] }),
  "one-point": (r) => ({ ok: r.gap === 1, a: [r.one], b: r.seconds, n: r.top, m: r.top - 1 }),
  narrow: (r) => ({ ok: r.gap === 2 || r.gap === 3, a: [r.one], b: r.seconds, n: r.gap, m: r.top, extra: [r.top - r.gap] }),
  "shared-win": (r) => ({ ok: r.winners.length > 1, list: r.winners, n: r.top, m: r.winners.length }),
  shock: (r) => ({ ok: r.place(r.before, r.one) > r.ids.length / 2 && r.wonIn(r.one).length === 0, a: [r.one], n: r.top, m: r.place(r.before, r.one) }),
  "back-to-back": (r) => {
    let run = 1;
    while (r.wonIn(r.one).includes(r.now.gameweek - run)) run++;
    return { ok: run > 1, a: [r.one], n: run, m: r.top };
  },
  "first-win": (r) => ({ ok: r.wonIn(r.one).length === 0 && r.books.length >= 4, a: [r.one], n: r.top, m: r.gap }),
  "long-wait": (r) => {
    const last = Math.max(...r.wonIn(r.one));
    return { ok: r.now.gameweek - last >= 5, a: [r.one], text: String(last), n: r.now.gameweek - last, m: r.top, extra: [last, r.now.gameweek] };
  },
  "record-gap": (r) => ({ ok: r.books.length >= 4 && Math.max(...r.books.map((book) => book.gap)) < r.gap, a: [r.one], n: r.gap, m: r.top }),
  "record-score": (r) => ({ ok: r.books.length >= 4 && Math.max(...r.books.map((book) => book.top)) < r.top, a: [r.one], n: r.top, m: Math.max(...r.books.map((book) => book.top)) }),
  "low-win": (r) => ({ ok: r.books.length >= 4 && Math.min(...r.books.map((book) => book.top)) > r.top, a: [r.one], n: r.top, m: r.gap }),
  win: (r) => ({ ok: r.one, a: [r.one], b: r.seconds, n: r.gap, m: r.top, extra: [r.top - r.gap] }),
  alone: (r) => ({ ok: r.ins.length === 1, a: r.ins, n: r.top }),
  "live-runaway": (r) => ({ ok: r.gap >= 15, a: [r.one], b: r.seconds, n: r.gap, m: r.top }),
  "live-close": (r) => ({ ok: r.gap >= 1 && r.gap <= 3, a: [r.one], b: r.seconds, n: r.gap, m: r.top }),
  "live-shared": (r) => ({ ok: r.winners.length > 1, list: r.winners, n: r.top, m: r.winners.length }),
  "live-lead": (r) => ({ ok: r.one, a: [r.one], b: r.seconds, n: r.gap, m: r.top - r.gap }),
  defending: (r) => {
    const last = r.books.at(-1);
    return { ok: last.gameweek === r.now.gameweek - 1 && last.winners.length === 1, a: last.winners, n: r.now.gameweek, m: last.top };
  },
  // Who is in for the next gameweek.
  "winner-back": (r) => {
    const last = r.books.at(-1);
    return { ok: last.gameweek === r.now.gameweek - 1 && last.winners.every((id) => r.ins.includes(id)), list: last.winners, n: last.gameweek, m: last.top };
  },
  "top-two-in": (r) => {
    const [a, b] = [at(r.before, 0), at(r.before, 1)];
    return { ok: a.length === 1 && b.length === 1 && r.ins.includes(a[0]) && r.ins.includes(b[0]), a, b, n: lead(r.before), m: Math.max(...r.before.values()), figure: `${lead(r.before)}` };
  },
  "rivals-in": (r, found) => {
    const [x, y] = found.stars;
    const gap = r.before.get(x) - r.before.get(y);
    // Nobody stands between them, and they are not simply first and second.
    const between = r.ids.filter((id) => r.before.get(id) < r.before.get(x) && r.before.get(id) > r.before.get(y));
    return { ok: r.ins.includes(x) && r.ins.includes(y) && between.length === 0 && gap >= 0 && gap <= 10, list: [x, y], n: gap, figure: `${gap}` };
  },
  "back-again": (r) => {
    const longest = Math.max(...r.ins.map(r.away));
    return { ok: longest >= 3, a: r.ins.filter((id) => r.away(id) === longest), n: longest, m: r.now.gameweek - 1 - longest, figure: `${longest}` };
  },
  "near-record": (r) => {
    const record = Math.max(...r.books.map((book) => book.size));
    return { ok: r.books.length >= 4 && record >= r.ins.length && record - r.ins.length < 4, n: r.ins.length, m: record, figure: `${r.ins.length}`, extra: [record - r.ins.length + 1] };
  },
  "top-within-reach": (r) => ({ ok: lead(r.before) > 0, a: at(r.before, 0), b: at(r.before, 1), n: lead(r.before), m: Math.max(...r.before.values()), figure: `${lead(r.before)}`, extra: [lead(r.before) + 1] }),
  "on-a-run": (r) => {
    const best = Math.max(...r.ids.map((id) => r.streak(r.old, id)));
    return { ok: best >= 3, a: r.ids.filter((id) => r.streak(r.old, id) === best), n: best, figure: `${best}`, extra: [10] };
  },
  "month-race": (r) => ({ ok: lead(r.month(r.old)) > 0, a: at(r.month(r.old), 0), b: at(r.month(r.old), 1), n: lead(r.month(r.old)), m: 0, figure: `+${lead(r.month(r.old))}` }),
  "fresh-start": (r) => ({ ok: true, n: r.now.gameweek }),
  "close-top-three": (r) => ({
    ok: r.one && r.inScores[1] > r.inScores[3] && r.inScores[2] !== r.inScores[1],
    a: r.ins.filter((id) => r.score(r.now, id) === r.inScores[1]), b: r.ins.filter((id) => r.score(r.now, id) === r.inScores[2]),
    n: r.top - r.inScores[2], figure: `${r.top - r.inScores[2]}`,
  }),
  tie: (r, found) => {
    const both = r.pool.filter((id) => r.score(r.now, id) === found.n);
    return { ok: both.length === 2, a: both, b: both, n: found.n, m: r.poolPlace(both[0]), figure: `${found.n}` };
  },
  "new-season-leader": (r) => ({ ok: r.place(r.before, at(r.after, 0)[0]) > 1 && lead(r.before) > 0, a: at(r.after, 0), b: at(r.before, 0), n: Math.max(...r.after.values()), m: lead(r.after), figure: "1st" }),
  "new-month-leader": (r) => {
    const now = r.month([...r.old, r.now]);
    return { ok: at(now, 0)[0] !== at(r.month(r.old), 0)[0] && lead(now) > 0, a: at(now, 0), text: r.now.month, n: Math.max(...now.values()), m: lead(now), figure: `${Math.max(...now.values())}` };
  },
  "season-gap-closing": (r) => ({ ok: at(r.after, 0)[0] === at(r.before, 0)[0] && lead(r.before) - lead(r.after) >= 10, a: at(r.after, 1), b: at(r.after, 0), n: lead(r.after), m: lead(r.before), figure: `${lead(r.after)}` }),
  "season-gap-growing": (r) => ({ ok: at(r.before, 0).includes(at(r.after, 0)[0]) && lead(r.after) - lead(r.before) >= 10, a: at(r.after, 0), b: at(r.after, 1), n: lead(r.after), m: lead(r.before), figure: `+${lead(r.after)}` }),
  climber: (r) => {
    const up = (id) => r.place(r.before, id) - r.place(r.after, id);
    const best = Math.max(...r.ids.map(up));
    return { ok: best >= 4, a: r.ids.filter((id) => up(id) === best), n: best, m: (id) => r.place(r.after, id), figure: `+${best}`, extraOf: (id) => [r.place(r.before, id)] };
  },
  comeback: (r) => {
    const last = r.old.at(-1);
    const up = (id) => r.score(r.now, id) - r.score(last, id);
    const good = r.ids.filter((id) => r.ids.filter((other) => r.score(r.now, other) > r.score(r.now, id)).length < 5);
    const best = Math.max(...good.map(up));
    return { ok: best >= 35, a: good.filter((id) => up(id) === best), n: (id) => r.score(last, id), m: (id) => r.score(r.now, id), figure: `+${best}` };
  },
  "personal-best": (r) => ({
    a: r.ids.filter((id) => r.old.every((week) => r.score(week, id) < r.score(r.now, id))), ok: r.old.length >= 5,
    n: (id) => r.score(r.now, id), m: (id) => Math.max(...r.old.map((week) => r.score(week, id))),
  }),
  "good-run": (r) => {
    const run = (id) => r.streak([...r.old, r.now], id);
    const best = Math.max(...r.ids.map(run));
    return { ok: best >= 3, a: r.ids.filter((id) => run(id) === best), n: best, figure: `${best}`, extra: [10] };
  },
  "order-changed": (r) => {
    const net = (id) => r.get(r.now, id).fplPoints - r.get(r.now, id).transferCost;
    const off = (id) => net(id) - r.score(r.now, id);
    return { ok: true, a: r.ins.filter((id) => r.score(r.now, id) < r.top && net(id) > net(r.winners[0]) && off(id) > 0), b: r.winners, n: off, m: (id) => r.score(r.now, id) };
  },
  "chip-still-paid-off": (r, found) => ({
    ok: true, a: r.ins.filter((id) => r.poolPlace(id) <= 3),
    text: found.b,
    n: (id) => (found.b === "Triple Captain" ? r.get(r.now, id).tripleCaptainExtra : r.get(r.now, id).benchBoostPoints), m: (id) => r.poolPlace(id),
  }),
  "bench-boost": (r) => {
    const most = Math.max(...r.pool.map((id) => r.get(r.now, id).benchBoostPoints));
    return { ok: most >= 6, a: r.pool.filter((id) => r.get(r.now, id).benchBoostPoints === most), n: (id) => r.score(r.now, id), m: most, figure: minus(most) };
  },
  "triple-captain": (r) => {
    const most = Math.max(...r.pool.map((id) => r.get(r.now, id).tripleCaptainExtra));
    return { ok: most >= 6, a: r.pool.filter((id) => r.get(r.now, id).tripleCaptainExtra === most), n: (id) => r.score(r.now, id), m: most, figure: minus(most) };
  },
  wildcard: (r, found) => ({ ok: true, a: r.ins.filter((id) => r.poolPlace(id) <= 3 && r.get(r.now, id).chipUsed === { Wildcard: "wildcard", "Free Hit": "freehit" }[found.b]), text: found.b, n: (id) => r.score(r.now, id), m: (id) => r.poolPlace(id) }),
  "transfer-cost-place": (r) => {
    const cost = (id) => r.get(r.now, id).transferCost;
    const without = (id) => r.poolPlace(id, r.score(r.now, id) + cost(id));
    return { ok: true, a: r.ins.filter((id) => cost(id) > 0 && without(id) < r.poolPlace(id)), textOf: (id) => th(r.poolPlace(id)), n: cost, m: without };
  },
  "transfers-paid-off": (r) => ({ ok: r.one, a: [r.one], n: r.get(r.now, r.one).transferCost, m: r.top, figure: minus(r.get(r.now, r.one).transferCost) }),
  patience: (r) => {
    const paid = r.ins.filter((id) => r.get(r.now, id).transferCost > 0);
    return { ok: paid.every((id) => r.score(r.now, id) <= r.inScores[4]), n: paid.length, m: 5, figure: "0" };
  },
  "season-high-win": (r) => {
    const before = Math.max(...r.old.flatMap((week) => r.ids.map((id) => r.score(week, id))));
    return { ok: r.top === r.allScores[0] && r.top > r.allScores[1] && r.top > before, a: [r.one], n: r.top, m: before };
  },
  // The highest score by anyone, against every single score before it.
  "season-high": (r) => {
    const before = Math.max(...r.old.flatMap((week) => r.ids.map((id) => r.score(week, id))));
    return { ok: r.allScores[0] > before && r.allScores[0] > r.allScores[1], a: r.ids.filter((id) => r.score(r.now, id) === r.allScores[0]), n: r.allScores[0], m: before, figure: `${r.allScores[0]}` };
  },
  "top-score": (r) => ({ ok: r.ins.length === 0 && r.allScores[0] > r.allScores[1], a: r.ids.filter((id) => r.score(r.now, id) === r.allScores[0]), b: r.ids.filter((id) => r.score(r.now, id) === r.allScores[1]), n: r.allScores[0], m: r.allScores[1], figure: `${r.allScores[0]}`, extra: [r.allScores[0] - r.allScores[1]] }),
  "tight-pack": (r) => ({ ok: r.ids.length >= 15, n: r.allScores[0] - r.allScores[9], figure: `${r.allScores[0] - r.allScores[9]}`, extra: [10] }),
  "chip-week": (r) => {
    const count = r.pool.filter((id) => r.get(r.now, id).chipUsed).length;
    return { ok: count >= 5, n: count, figure: `${count}` };
  },
  "transfer-total": (r) => {
    const costs = r.pool.map((id) => r.get(r.now, id).transferCost).filter(Boolean);
    return { ok: true, n: r.sum(costs), m: costs.length, figure: minus(r.sum(costs)) };
  },
  "best-outside": (r) => ({ ok: r.allScores[0] > r.top, a: r.ids.filter((id) => !r.ins.includes(id) && r.score(r.now, id) === r.allScores[0]), n: r.allScores[0], m: r.allScores[0] - r.top, figure: `${r.allScores[0]}` }),
  "first-time-in": (r) => {
    const fresh = r.ins.filter((id) => r.old.every((week) => !r.get(week, id).isIn));
    return { ok: r.books.length >= 3, list: fresh, n: fresh.length };
  },
  "everyone-in": (r) => ({ ok: r.ins.length === r.ids.length, n: r.ids.length, figure: `${r.ids.length}` }),
  "most-in": (r) => ({ ok: r.books.every((book) => book.size < r.ins.length), n: r.ins.length, m: Math.max(...r.books.map((book) => book.size)), figure: `${r.ins.length}` }),
  "close-rivals": (r, found) => {
    const [x, y] = found.stars;
    const apart = [...r.old.slice(-3), r.now].map((week) => Math.abs(r.score(week, x) - r.score(week, y)));
    return { ok: apart.length === 4 && Math.max(...apart) <= 3, a: [x], b: [y], n: 4, m: apart.at(-1), figure: `${apart.at(-1)}`, extra: [3] };
  },
  "beat-rival": (r, found) => {
    const [x, y] = found.stars;
    const by = r.score(r.now, x) - r.score(r.now, y);
    return { ok: by > 0 && r.old.slice(-4).every((week) => r.score(week, y) > r.score(week, x)), a: [x], b: [y], n: 4, m: by, figure: `+${by}` };
  },
  milestone: (r, found) => ({ ok: Math.max(...r.before.values()) < found.n && r.after.get(found.stars[0]) === Math.max(...r.after.values()) && r.after.get(found.stars[0]) >= found.n, who: r.ids.filter((id) => r.after.get(id) >= found.n), n: found.n, figure: `${found.n}`, extra: [r.ids.filter((id) => r.after.get(id) >= found.n).length - 1] }),
  "high-week": (r) => ({ ok: r.mean(r.now) > Math.max(...r.old.map(r.mean)), n: r.mean(r.now), m: Math.max(...r.old.map(r.mean)), figure: `${r.mean(r.now)}` }),
  "low-week": (r) => ({ ok: r.mean(r.now) < Math.min(...r.old.map(r.mean)), n: r.mean(r.now), m: Math.min(...r.old.map(r.mean)), figure: `${r.mean(r.now)}` }),
  halfway: (r) => ({ ok: r.now.gameweek === 19, n: 19, figure: "19", extra: [38] }),
  "final-day": (r) => ({ ok: r.now.gameweek === 38, n: 38, figure: "38", extra: [38] }),
  "boxing-day": (r) => ({ ok: r.now.gameweek === 18, text: clock("2026-12-26T12:30:00Z"), n: r.moment === "before" ? 1 : 0, figure: "26 Dec", extra: [26, ...clock("2026-12-26T12:30:00Z").split(":")] }),
  "new-year": (r) => ({ ok: r.now.gameweek === 20, text: "1 January", figure: "1 Jan", extra: [1] }),
};

const NEEDS_ENTRIES_FREE = (kind, week, moment) => kind.everyone || week.hasEntries || moment === "before";

test("every story type has a second calculation", () => {
  assert.deepEqual(Object.keys(RECOUNT).sort(), KINDS.map((kind) => kind.type).sort());
});

test("the second calculation agrees with every story and every wording", () => {
  const seen = new Map();

  for (let season = 0; season < 60; season++) {
    const weeks = makeSeason();

    for (let gameweek = 1; gameweek <= 38; gameweek++) {
      const scored = gatherFacts(weeks, gameweek);
      const next = gatherFacts([...weeks.slice(0, gameweek - 1), asNext(weeks[gameweek - 1])], gameweek);

      for (const moment of ["before", "live", "final"]) {
        const facts = moment === "before" ? next : scored;
        const r = recount(weeks, gameweek, moment);
        for (const kind of KINDS) {
          if (!kind.when.includes(moment) || !NEEDS_ENTRIES_FREE(kind, r.now, moment)) continue;

          const raw = kind.find(facts);
          if (!raw) continue;

          // The same without the invisible marks around the names.
          const found = { ...raw, a: plain(raw.a), b: raw.b && plain(raw.b) };
          const real = RECOUNT[kind.type](r, found);
          const where = `${kind.type}, gameweek ${gameweek}, season ${season}`;
          const idOf = (name) => r.ids.find((id) => nameOf(id) === name);
          const who = idOf(found.a);
          const value = (item) => (typeof item === "function" ? item(who) : item);

          assert.ok(real.ok, `${where}: not true`);
          if (real.a) assert.ok(real.a.includes(who), `${where}: wrong person ${found.a}`);
          if (real.b) assert.ok(real.b.includes(idOf(found.b)), `${where}: wrong second person ${found.b}`);
          if (real.text) assert.equal(found.b, real.text, where);
          if (real.textOf) assert.equal(found.b, real.textOf(who), where);
          if (real.n !== undefined) assert.equal(found.n, value(real.n), `${where}: n`);
          if (real.m !== undefined) assert.equal(found.m, value(real.m), `${where}: m`);
          if (real.figure) assert.equal(found.figure, real.figure, `${where}: figure`);

          // The two teams and their numbers on a flyer.
          for (const side of raw.duel ?? []) {
            const all = moment === "before" ? r.before : r.after;
            const points = side.unit.startsWith("season") ? all.get(side.entryId)
              : side.unit.endsWith("this month") ? r.month(r.old).get(side.entryId) : r.score(r.now, side.entryId);
            assert.equal(side.value, points, `${where}: the flyer has another number`);
            const text = kind.say.map((say) => plain(read(say, raw, gameweek).join(" "))).join(" ");
            assert.ok(text.includes(nameOf(side.entryId)), `${where}: ${nameOf(side.entryId)} is not in the story`);
          }

          // Now read every wording. It may only use names and numbers that the
          // second calculation knows.
          const people = [...(real.list ?? real.who ?? []), who, idOf(found.b)].filter(Boolean);
          const numbers = [value(real.n), value(real.m), ...(real.extra ?? []), ...(real.extraOf?.(who) ?? []), gameweek].map(String);
          if (real.textOf) numbers.push(String(parseInt(found.b)));

          // A big number always says what it counts.
          assert.equal(Boolean(found.figure), Boolean(found.unit), `${where}: a number without a label`);
          assert.doesNotMatch(`${found.figure} ${found.unit}`, /^\D?1 points|\//, where);

          for (const say of kind.say) {
            const marked = read(say, raw, gameweek);
            checkTeams(marked.join(" "), r.now.entries, where);
            checkRepeat(marked, where);
            const text = plain(marked.join(" "));
            checkPlain(plain(marked[0]), [found.a, found.b], where);
            for (const number of text.match(/\d+/g) ?? []) {
              assert.ok(numbers.includes(number), `${where}: where does ${number} come from? "${text}"`);
            }
            for (const id of r.ids.filter((item) => text.includes(nameOf(item)))) {
              assert.ok(people.includes(id), `${where}: why ${nameOf(id)}? "${text}"`);
            }
            if (real.list) {
              for (const id of real.list) {
                if (text.includes(found.a)) assert.ok(text.includes(nameOf(id)), where);
              }
            }
            assert.doesNotMatch(text, /undefined|NaN|\bnull\b|Someone|\bby 0\b|\b1 points\b|\bit (is|was|had been|would be) (still )?(\d+(st|nd|rd|th)|Mem)/i, where);
          }

          seen.set(kind.type, (seen.get(kind.type) ?? 0) + 1);
        }
      }
    }
  }

  const missing = KINDS.map((kind) => kind.type).filter((type) => !seen.has(type));
  assert.deepEqual(missing, [], "these types never came up");
  console.log([...seen].sort((a, b) => a[1] - b[1]).slice(0, 6).map(([type, count]) => `${type} ${count}`).join(", "));
  console.log(`${seen.size} types, ${[...seen.values()].reduce((a, b) => a + b, 0)} stories checked`);
});

// ---- Stories about me ------------------------------------------------------

// Every type, read by every person it names. The facts must stay the same.
test("every weekly story about me says you", () => {
  const usesNames = new Set();
  const checked = new Map();

  for (let season = 0; season < 40; season++) {
    const weeks = makeSeason();

    for (let gameweek = 1; gameweek <= 38; gameweek++) {
      const week = weeks[gameweek - 1];
      const nextWeeks = [...weeks.slice(0, gameweek - 1), asNext(week)];
      const mine = new Map();

      for (const kind of KINDS) {
        if (!kind.when.some((moment) => NEEDS_ENTRIES_FREE(kind, week, moment))) continue;
        // Looking ahead happens before anyone has a score.
        const isNext = kind.when.join() === "before";
        const known = isNext ? nextWeeks : weeks;
        const facts = gatherFacts(known, gameweek);
        const found = kind.find(facts);
        if (!found) continue;

        for (const slot of ["a", "b"]) {
          for (const { entryId } of week.entries.filter((entry) => (found[slot] ?? "").includes(entry.teamName))) {
            const key = `${kind.type} ${slot}`;
            usesNames.add(key);
            if ((checked.get(key) ?? 0) >= 12) continue;
            checked.set(key, (checked.get(key) ?? 0) + 1);

            const mineKey = `${entryId} ${isNext}`;
            if (!mine.has(mineKey)) mine.set(mineKey, gatherFacts(known, gameweek, entryId));
            const forMe = kind.find(mine.get(mineKey));

            for (const words of kind.say) {
              const text = read(words, forMe, gameweek).join(" ");
              checkTeams(text, week.entries, kind.type);
              checkYou(text, nameOf(entryId), kind.type);
              // The same numbers as everybody else reads.
              assert.deepEqual(text.match(/\d+/g), read(words, found, gameweek).join(" ").match(/\d+/g), kind.type);
            }
          }
        }
      }
    }

    // The finished stories too, as the pages show them.
    for (const id of [1, 5, 9]) {
      const normal = pickAll(weeks);
      for (const [gameweek, { main, shorts }] of pickAll(weeks, id)) {
        const all = [main, ...shorts].filter(Boolean);
        const others = [normal.get(gameweek).main, ...normal.get(gameweek).shorts].filter(Boolean);
        assert.deepEqual(all.map((story) => [story.type, story.figure]), others.map((story) => [story.type, story.figure]));
        for (const story of all) checkYou(story.headline, nameOf(id), story.type), checkYou(story.detail, nameOf(id), story.type);
      }
      if (season > 8) break;
    }
  }

  assert.deepEqual([...usesNames].filter((key) => !checked.has(key)), []);
  console.log(`${new Set([...checked.keys()].map((key) => key.split(" ")[0])).size} weekly types with names, ${[...checked.values()].reduce((a, b) => a + b, 0)} read as "you"`);
});
