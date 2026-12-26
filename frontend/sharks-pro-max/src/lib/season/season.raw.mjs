// The second calculation. It uses nothing from the stories: only the saved rows
// and its own, slower code. For every kind it works out all the numbers again.
import assert from "node:assert/strict";

const add = (list) => list.reduce((a, b) => a + b, 0);
const span = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const DAY = 86_400_000;
const CHIP = { "3xc": "Triple Captain", bboost: "Bench Boost", wildcard: "Wildcard", freehit: "Free Hit" };
const words = (list) => (list.length < 2 ? list[0] ?? "" : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
const dayNames = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const known = {};
const weekday = (date) => (known[date] ??= dayNames.format(new Date(`${date}T12:00:00Z`)));
const some = (count) => (count === 0 ? "nobody here" : count === 1 ? "one of us" : `${count} of us`);

export class Raw {
  constructor({ memory, weeks, extra }) {
    Object.assign(this, { memory, weeks, extra, cache: new Map() });
    this.p = memory.weeks.map((week) => new Map(week.players.map((player) => [player.id, player])));
  }
  keep(key, make) { if (!this.cache.has(key)) this.cache.set(key, make()); return this.cache.get(key); }
  player(id, g) { return this.p[g - 1]?.get(id); }
  entry(t, g) { return this.weeks[g - 1]?.entries.find((e) => e.entryId === t); }
  // The rows of one team, only when they add up to the table.
  team(t, g) {
    return this.keep(`t${t}-${g}`, () => {
      const row = this.memory.weeks[g - 1]?.teams.find((x) => x.entryId === t);
      const e = this.entry(t, g);
      if (!row || !e || e.sharksPoints === null || e.note !== null || this.weeks[g - 1].zeros.includes(t)) return null;
      const all = row.picks.map(([id, pos, mult, arm]) => ({ id, pos, x: pos > 11 ? 0 : mult === 3 ? 2 : mult, arm, ...this.pick(id, g) }));
      if (all.some((m) => m.points === undefined)) return null;
      if (add(all.map((m) => m.points * m.x)) - e.transferCost !== e.sharksPoints) return null;
      return { all, on: all.filter((m) => m.pos < 12), off: all.filter((m) => m.pos > 11), cap: all.find((m) => m.arm === 1), vice: all.find((m) => m.arm === 2), two: all.find((m) => m.x === 2), chip: row.chip, cost: e.transferCost, score: e.sharksPoints };
    });
  }
  pick(id, g) { const p = this.player(id, g); return p ? { points: p.points, role: p.role, club: p.club, name: `${p.name} (${p.club})`, short: p.name, stats: p.stats, matches: p.matches } : {}; }
  ids(g) { return this.keep(`i${g}`, () => this.memory.weeks[g - 1].teams.map((x) => x.entryId).filter((t) => this.team(t, g) && !this.entry(t, g).hasLeft)); }
  everyone(g) { return this.memory.weeks[g - 1].teams.map((x) => x.entryId).filter((t) => this.team(t, g)); }
  has(t, id, g) { return this.keep(`h${t}-${g}`, () => new Set(this.team(t, g)?.all.map((m) => m.id))).has(id); }
  whole(t, g) { return span(1, g).every((w) => this.team(t, w)); }
  weeksOf(t, g, from = 1) { return this.keep(`w${t}-${g}-${from}`, () => span(from, g).filter((w) => this.team(t, w))); }
  real(t, g) { return this.weeksOf(t, g).filter((w) => this.team(t, w).chip !== "freehit"); }
  total(t, g) { return this.keep(`s${t}-${g}`, () => add(span(1, g).map((w) => (this.weeks[w - 1].zeros.includes(t) || this.entry(t, w)?.hasLeft ? 0 : this.entry(t, w)?.sharksPoints ?? 0)))); }
  table(g) { return this.keep(`T${g}`, () => [...new Set(span(1, g).flatMap((w) => this.weeks[w - 1].entries.filter((e) => !e.hasLeft).map((e) => e.entryId)))].map((t) => ({ t, n: this.total(t, g) })).sort((a, b) => b.n - a.n)); }
  rank(t, g) { return this.keep(`r${t}-${g}`, () => 1 + this.table(g).filter((x) => x.n > this.total(t, g)).length); }
  // Everybody with a score counts, also when we do not know the players.
  place(t, g) { return this.keep(`l${t}-${g}`, () => 1 + this.weeks[g - 1].entries.filter((e) => e.note === null && e.sharksPoints > this.entry(t, g).sharksPoints).length); }
  average(g) { return this.keep(`a${g}`, () => { const list = this.everyone(g).map((t) => this.team(t, g).score); return add(list) / list.length; }); }
  gave(t, id, g, from = 1) { return add(this.weeksOf(t, g, from).map((w) => { const m = this.team(t, w).all.find((x) => x.id === id); return m ? m.points * m.x : 0; })); }
  owners(id, g) { return this.keep(`o${id}-${g}`, () => this.ids(g).filter((t) => this.has(t, id, g))); }
  ownersThen(id, now, then) { return this.ids(now).filter((t) => this.has(t, id, then)); }
  users(id, g) { return this.ids(g).filter((t) => this.team(t, g).on.some((m) => m.id === id)); }
  find(name, g) { for (let w = g; w > 0; w--) for (const p of this.p[w - 1].values()) if (`${p.name} (${p.club})` === name) return p.id; throw new Error(`No player ${name}`); }
  run(t, g, test) { let n = 0; for (let w = g; w > 0 && this.team(t, w) && test(this.team(t, w), w); w--) n++; return n; }
  change(t, g) { return this.keep(`c${t}-${g}`, () => this.findChange(t, g)); }
  findChange(t, g) {
    const now = this.team(t, g);
    let w = g - 1;
    while (w > 0 && this.team(t, w)?.chip === "freehit") w--;
    const old = this.team(t, w);
    if (!now || !old || now.chip === "freehit") return null;
    return { ins: now.all.filter((m) => !old.all.some((o) => o.id === m.id)), outs: old.all.filter((o) => !now.all.some((m) => m.id === o.id)).map((o) => ({ ...o, points: this.player(o.id, g)?.points })), wild: now.chip === "wildcard", from: w };
  }
  same(a, b, g) { return this.keep(`e${a}-${b}-${g}`, () => this.findSame(a, b, g)); }
  findSame(a, b, g) { return this.team(a, g) && this.team(b, g) ? this.team(a, g).all.filter((m) => this.has(b, m.id, g)).length : 0; }
  duel(a, b, g) { const list = span(1, g).filter((w) => this.team(a, w) && this.team(b, w)).map((w) => Math.sign(this.team(a, w).score - this.team(b, w).score)); return { win: list.filter((x) => x > 0).length, loss: list.filter((x) => x < 0).length, all: list.length }; }
  favourite(g, now) { return this.keep(`f${g}-${now}`, () => this.findFavourite(g, now)); }
  findFavourite(g, now) { const n = {}; const ids = this.ids(now).filter((t) => this.team(t, g)); ids.forEach((t) => { const c = this.team(t, g).cap.id; n[c] = (n[c] ?? 0) + 1; }); const list = Object.entries(n).sort((x, y) => y[1] - x[1]); return list[1] && list[1][1] === list[0][1] ? null : { id: +list[0][0], n: list[0][1], share: list[0][1] / ids.length }; }
  // The best 11 with the same captain: try every allowed shape.
  best(t, g) { return this.keep(`b${t}-${g}`, () => this.findBest(t, g)); }
  findBest(t, g) {
    const { all, two } = this.team(t, g);
    let top = -999;
    for (let d = 3; d <= 5; d++) for (let m = 2; m <= 5; m++) {
      const f = 10 - d - m;
      if (f < 1 || f > 3) continue;
      const need = [0, 1, d, m, f];
      if (two) need[two.role]--;
      const lines = [1, 2, 3, 4].map((role) => all.filter((x) => x.role === role && x !== two).map((x) => x.points).sort((a, b) => b - a).slice(0, need[role]));
      top = Math.max(top, add(lines.flat()) + (two ? two.points * 2 : 0));
    }
    return top;
  }
  leaders(g) { return span(3, g).map((w) => { const [a, b] = this.table(w); return a && a.n > (b?.n ?? -1) ? a.t : null; }); }
  // Who was in, best first.
  lists(g) { return span(1, g).filter((w) => this.weeks[w - 1].hasEntries).map((w) => ({ w, in: this.weeks[w - 1].entries.filter((e) => e.isIn && e.sharksPoints !== null && e.note === null) })).filter((x) => x.in.length > 1).map((x) => ({ w: x.w, size: x.in.length, at: new Map(x.in.map((e) => [e.entryId, 1 + x.in.filter((o) => o.sharksPoints > e.sharksPoints).length])) })); }
  monthWeeks(name, g) { const list = []; for (let w = g; w > 0; w--) { if (this.extra.months[w] === name) list.unshift(w); else if (list.length) break; } return list; }
  // The teams of a finished month, and their points in its table.
  closed(list) { return this.weeks[list.at(-1) - 1].monthIds ?? null; }
  closedScore(t, list) { return this.closed(list) && add(list.filter((w) => this.weeks[w - 1].monthIds.includes(t)).map((w) => this.entry(t, w).sharksPoints)); }
  monthScore(t, list) { return list.every((w) => this.team(t, w)) ? add(list.map((w) => this.team(t, w).score)) : null; }
  lastKick(g) { return this.memory.weeks[g - 1].players.flatMap((p) => p.matches.map((m) => m.kickoffTime)).filter(Boolean).sort().at(-1); }
  deadline(g) { return Date.parse(this.extra.deadlines.find((x) => x.id === g).deadlineTime); }
  statRun(id, g, test) { let n = 0; while (g - n > 0 && this.player(id, g - n) && test(this.player(id, g - n))) n++; return n; }
}

// The number next to a name on the pitch. Only the captain counts twice.
// Did the captain count twice in one of these rows, or for a player in these gameweeks?
const arm = (list) => (list.some((m) => m.x === 2) ? 1 : 0);
const armWeeks = (r, a, id, g, from = 1) => (span(from, g).some((w) => r.team(a, w)?.two?.id === id) ? 1 : 0);
const seen = (m) => (m.x === 2 ? m.points + m.points : m.points);
const ok = (value) => assert.ok(value);
const most = (list, value, all) => ok(all.every((x) => x <= value) && all.filter((x) => x === value).length === 1);
const top = (values, value) => ok(value === Math.max(...values));
const clubSum = (mates) => { const n = {}; mates.forEach((m) => { n[m.club] = (n[m.club] ?? 0) + m.points * m.x; }); return n; };
const matesOf = (r, t, g) => r.keep(`m${t}-${g}`, () => r.weeksOf(t, g).flatMap((w) => r.team(t, w).all));
const later = (r, t, id, g) => { let w = r.real(t, g).at(-1); let first = w; for (const x of r.real(t, g).reverse()) { if (!r.has(t, id, x)) break; first = x; } return first; };
// The table with other points, for the what-if stories.
const wouldBe = (r, t, g, points) => 1 + r.table(g).filter((x) => x.t !== t && x.n > points).length;
const firstOf = (r, g, points) => { const list = r.ids(g).filter((t) => r.whole(t, g)).map((t) => ({ t, n: points(t) })).sort((a, b) => b.n - a.n); return { list, at: (t) => 1 + list.filter((x) => x.n > list.find((y) => y.t === t).n).length }; };

// type: (r, g, [a, b], d) => every number and name in d, worked out again.
export const AGAIN = {
  // ---------------------------------------------------------------- Loyalty
  "same-captain": (r, g, [a]) => { const c = r.team(a, g).cap; const n = r.run(a, g, (x) => x.cap.id === c.id); return { n, p: c.name, m: r.gave(a, c.id, g, g - n + 1) }; },
  "one-captain": (r, g, [a]) => { const c = r.team(a, g).cap; ok(span(1, g).every((w) => r.team(a, w).cap.id === c.id)); return { n: g, p: c.name, m: r.gave(a, c.id, g) }; },
  "last-original": (r, g, [a], d) => { const id = r.find(d.p, g); const kept = r.team(a, r.real(a, g)[0]).all.filter((m) => r.real(a, g).every((w) => r.has(a, m.id, w))); ok(kept.length === 1 && kept[0].id === id && r.has(a, id, g)); return { n: g, p: d.p, m: r.gave(a, id, g), c: armWeeks(r, a, id, g) }; },
  "all-new": (r, g, [a]) => { ok(r.team(a, 1).all.every((m) => !r.has(a, m.id, g))); return { n: g, m: new Set(r.real(a, g).flatMap((w) => r.team(a, w).all.map((m) => m.id))).size }; },
  "only-faithful": (r, g, [a], d) => { const id = r.find(d.p, g); const keeps = (t) => r.real(t, g).every((w) => r.has(t, id, w)); const all = r.ids(g).filter((t) => r.whole(t, g)); ok(all.filter(keeps).length === 1 && keeps(a)); return { p: d.p, short: r.player(id, g).name, n: all.filter((t) => t !== a && r.has(t, id, 1)).length, m: r.gave(a, id, g), c: armWeeks(r, a, id, g), g }; },
  "big-share": (r, g, [a], d) => { const id = r.find(d.p, g); const all = matesOf(r, a, g); const m = r.gave(a, id, g); top([...new Set(all.map((x) => x.id))].map((x) => r.gave(a, x, g)), m); ok(r.has(a, id, g)); return { p: d.p, short: r.player(id, g).name, m, c: armWeeks(r, a, id, g), n: Math.round((100 * m) / add(all.map((x) => x.points * x.x))) }; },
  "no-armband": (r, g, [a], d) => { const id = r.find(d.p, g); const w = r.weeksOf(a, g); ok(w.every((x) => r.team(a, x).cap.id !== id && r.team(a, x).two?.id !== id)); return { p: d.p, short: r.player(id, g).name, n: w.filter((x) => r.team(a, x).on.some((m) => m.id === id)).length, m: r.gave(a, id, g) }; },
  "unchanged": (r, g, [a]) => { let n = 0; while (g - n > 0 && r.change(a, g - n)?.ins.length === 0) n++; return { n, m: add(r.weeksOf(a, g).slice(-n).map((w) => r.team(a, w).score)), g }; },
  "kept-most": (r, g, [a]) => { const all = r.ids(g).filter((t) => r.whole(t, g)).map((t) => r.team(t, 1).all.filter((m) => r.has(t, m.id, g)).length); const n = r.team(a, 1).all.filter((m) => r.has(a, m.id, g)).length; most(0, n, all); return { n, g }; },
  "changed-most": (r, g, [a]) => { const count = (t) => new Set(matesOf(r, t, g).map((m) => m.id)).size; const all = r.ids(g).map(count); most(0, count(a), all); return { n: count(a), m: Math.round(add(all) / all.length), g }; },
  "many-captains": (r, g, [a]) => { const c = (t) => new Set(r.weeksOf(t, g).map((w) => r.team(t, w).cap.id)); const n = c(a).size; most(0, n, r.ids(g).map((t) => c(t).size)); const names = new Set(r.ids(g).flatMap((t) => r.weeksOf(t, g).map((w) => r.team(t, w).cap.short))); return { n, g, k: names.size }; },
  "bench-regular": (r, g, [a], d) => { const id = r.find(d.p, g); const n = r.run(a, g, (x) => x.off.some((m) => m.id === id)); return { p: d.p, short: r.player(id, g).name, n, m: add(span(g - n + 1, g).map((w) => r.player(id, w).points)) }; },

  // -------------------------------------------------------------- Transfers
  "sold-scored": (r, g, [a], d) => { const c = r.change(a, g); const known = c.outs.filter((o) => o.points !== undefined); const n = Math.max(...known.map((o) => o.points)); ok(known.some((o) => o.points === n && r.pick(o.id, g).name === d.p && r.pick(o.id, g).short === d.short)); return { p: d.p, short: d.short, n, m: Math.max(...c.ins.map(seen)), c: arm(c.ins.filter((x) => seen(x) === Math.max(...c.ins.map(seen)))) }; },
  "signing-hit": (r, g, [a], d) => { const x = r.change(a, g).ins.find((m) => m.name === d.p); top(r.change(a, g).ins.map((m) => m.points * m.x), x.points * x.x); ok(x.points >= 10); return { p: x.name, short: x.short, n: x.points * x.x, c: arm([x]) }; },
  "signing-blank": (r, g, [a], d) => { const x = r.change(a, g).ins.filter((m) => m.x > 0); const n = Math.max(...x.map(seen)); ok(n <= 2 && x.some((m) => m.name === d.p && seen(m) === n)); return { p: d.p, n, m: r.team(a, g).cost, k: x.length, c: arm(x.filter((m) => m.name === d.p)) }; },
  "best-signing": (r, g, [a], d) => { const got = r.team(a, g).all.map((m) => ({ m, from: later(r, a, m.id, g) })).filter((x) => x.from > r.real(a, g)[0] && x.from <= g - 3).map((x) => ({ ...x, n: r.gave(a, x.m.id, g, x.from) })); const x = got.find((y) => y.m.name === d.p); top(got.map((y) => y.n), x.n); return { p: d.p, short: x.m.short, n: x.n, m: x.from, c: armWeeks(r, a, x.m.id, g, x.from) }; },
  "got-away": (r, g, [a], d) => { const id = r.find(d.p, g); const had = r.real(a, g).filter((w) => r.has(a, id, w)); const next = r.real(a, g).find((w) => w > had.at(-1)); const w = span(next, g); ok(w.every((x) => !r.has(a, id, x) && r.player(id, x))); return { p: d.p, short: r.player(id, g).name, n: add(w.map((x) => r.player(id, x).points)), m: next, k: w.length }; },
  "bought-back": (r, g, [a], d) => { const x = r.change(a, g).ins.find((m) => m.name === d.p); const before = r.real(a, g).filter((w) => w < g); const k = before.filter((w) => r.has(a, x.id, w)).at(-1); return { p: d.p, short: x.short, m: seen(x), c: arm([x]), k, n: before.filter((w) => w > k).length }; },
  "transfers-lost": (r, g, [a]) => { const c = r.change(a, g); const [i, o, m] = [add(c.ins.map((x) => x.points)), add(c.outs.map((x) => x.points)), r.team(a, g).cost]; return { n: o + m - i, i, o, m, c: [...c.ins, ...c.outs].some((x) => x.id === r.team(a, g).two?.id || x.id === r.team(a, c.from).two?.id) ? 1 : 0 }; },
  "transfers-won": (r, g, [a]) => { const c = r.change(a, g); const [i, o, m] = [add(c.ins.map((x) => x.points)), add(c.outs.map((x) => x.points)), r.team(a, g).cost]; return { n: i - o - m, i, o, m, c: [...c.ins, ...c.outs].some((x) => x.id === r.team(a, g).two?.id || x.id === r.team(a, c.from).two?.id) ? 1 : 0 }; },
  "short-stay": (r, g, [a], d) => { const id = r.find(d.p, g); const had = r.real(a, g).filter((w) => r.has(a, id, w)); ok(had.length === 1 && r.change(a, g).from === had[0]); return { p: d.p, short: d.p.split(" (")[0], m: seen(r.team(a, had[0]).all.find((x) => x.id === id)), k: had[0], c: armWeeks(r, a, id, had[0], had[0]) }; },
  "signing-benched": (r, g, [a], d) => { const x = r.change(a, g).ins.find((m) => m.name === d.p); ok(x.pos > 11 && r.team(a, g).chip !== "bboost"); top(r.change(a, g).ins.filter((m) => m.pos > 11).map((m) => m.points), x.points); return { p: d.p, short: x.short, n: x.points }; },
  "signing-captain": (r, g, [a]) => { const c = r.team(a, g).cap; ok(r.change(a, g).ins.some((m) => m.id === c.id) && c.x === 2); return { p: c.name, short: c.short, n: c.points * 2 }; },
  "passed-on": (r, g, [a, b], d) => { const x = r.change(a, g).ins.find((m) => m.name === d.p); ok(x.x > 0 && r.change(b, g).outs.some((o) => o.id === x.id)); return { p: d.p, short: x.short, n: seen(x), c: arm([x]) }; },
  "no-extra-transfers": (r, g) => { const n = r.ids(g).filter((t) => r.whole(t, g) && span(1, g).every((w) => r.entry(t, w).transferCost === 0)).length; return { n, m: g, k: r.ids(g).length }; },
  "most-moves": (r, g, [a]) => { const n = (t) => { const c = r.change(t, g); return c && !c.wild ? c.ins.length : 0; }; most(0, n(a), r.ids(g).map(n)); return { n: n(a), m: r.team(a, g).cost, s: r.team(a, g).score }; },

  // ----------------------------------------------------------------- Regret
  "bench-place": (r, g, [a]) => { const { score, cost } = r.team(a, g); const n = r.best(a, g) - cost - score; const at = (x) => 1 + r.ids(g).filter((t) => t !== a && r.team(t, g).score > x).length; return { n, m: at(score), k: at(score + n) }; },
  "one-swap-away": (r, g, [a], d) => { const x = r.team(a, g); const board = r.weeks[g - 1]; const race = r.ids(g).filter((t) => !board.hasEntries || r.entry(t, g).isIn); const m = Math.max(...race.map((t) => r.team(t, g).score)); const [i, o] = [x.off.find((y) => y.name === d.p), x.on.find((y) => y.name === d.out)]; const shape = [1, 2, 3, 4].map((role) => x.on.filter((y) => y !== o && y.role === role).length + (i.role === role ? 1 : 0)); ok(shape[0] === 1 && shape[1] >= 3 && shape[2] >= 2 && shape[3] >= 1 && o !== x.two && x.score + i.points - o.points > m); return { p: i.name, out: o.name, n: m - x.score, m, k: i.points - o.points, s: x.score }; },
  "wrong-captain": (r, g, [a], d) => { const x = r.team(a, g); const i = Math.max(...x.on.map((m) => m.points)); ok(x.on.some((m) => m.points === i && m.name === d.p)); return { p: d.p, q: x.two.name, n: i - x.two.points, i, o: seen(x.two) }; },
  "wrong-keeper": (r, g, [a]) => { const x = r.team(a, g); const [q, p] = [x.on.find((m) => m.role === 1), x.off.find((m) => m.role === 1)]; ok(q.x === 1); return { p: p.name, q: q.name, i: p.points, o: q.points, n: p.points - q.points }; },
  "bench-beat-attack": (r, g, [a]) => { const x = r.team(a, g); const f = x.on.filter((m) => m.role === 4); return { n: add(x.off.map((m) => m.points)), m: add(f.map(seen)), k: f.length, c: arm(f) }; },
  "cold-armband": (r, g, [a]) => { const n = r.run(a, g, (x) => x.cap.points <= 2); return { n, m: add(span(g - n + 1, g).map((w) => 2 * r.team(a, w).cap.points)) }; },
  "big-one-on-bench": (r, g, [a], d) => { const x = r.team(a, g); const n = Math.max(...x.off.map((m) => m.points)); ok(x.off.some((m) => m.points === n && m.name === d.p) && x.chip !== "bboost"); return { p: d.p, n, m: Math.max(...x.on.map(seen)) }; },
  "vice-knew": (r, g, [a]) => { const w = r.weeksOf(a, g).filter((x) => r.team(a, x).vice); return { n: w.filter((x) => r.team(a, x).vice.points > r.team(a, x).cap.points).length, m: w.length }; },
  "one-more-point": (r, g, [a]) => { const s = r.team(a, g).score; const all = r.ids(g).filter((t) => t !== a).map((t) => r.team(t, g).score); return { s, n: all.filter((x) => x === s + 1).length, m: 1 + all.filter((x) => x > s).length, k: 1 + all.filter((x) => x > s + 1).length }; },
  "captain-missing": (r, g, [a]) => { const x = r.team(a, g); ok(!x.cap.stats.minutes); const v = x.two && x.two !== x.cap ? x.two : null; return { p: x.cap.name, q: v?.name ?? "", n: v ? v.points * 2 : 0 }; },
  "bench-empty": (r, g, [a]) => { const x = r.team(a, g); ok(r.best(a, g) - x.cost === x.score && x.score >= r.average(g)); return { n: add(x.off.map((m) => m.points)), m: x.score }; },
  "bench-season": (r, g, [a]) => { const n = (t) => add(span(1, g).filter((w) => r.team(t, w).chip !== "bboost").flatMap((w) => r.team(t, w).off.map((m) => m.points))); const all = r.ids(g).filter((t) => r.whole(t, g)).map(n); most(0, n(a), all); return { n: n(a), m: Math.round(add(all) / all.length), g }; },

  // ----------------------------------------------------------------- Rivals
  "owns": (r, g, [a, b]) => { const x = r.duel(a, b, g); ok(x.win / x.all >= 0.75); return { n: x.win, k: x.loss, m: x.all }; },
  "long-run-over": (r, g, [a, b]) => ({ n: r.run(a, g, (x, w) => r.team(b, w) && x.score > r.team(b, w).score), x: r.team(a, g).score, y: r.team(b, g).score }),
  "run-ended": (r, g, [a, b]) => { ok(r.team(a, g).score > r.team(b, g).score); return { n: r.run(b, g - 1, (x, w) => r.team(a, w) && x.score > r.team(a, w).score), x: r.team(a, g).score, y: r.team(b, g).score }; },
  "swap-places": (r, g, [a, b]) => { let n = 0; let who = 0; for (let w = 3; w <= g; w++) { const now = Math.sign(r.total(a, w) - r.total(b, w)); if (now && who && now !== who) n++; if (now) who = now; } return { n, m: r.total(a, g) - r.total(b, g), x: r.rank(a, g), y: r.rank(b, g) }; },
  "dead-level": (r, g, [a, b]) => { const x = r.duel(a, b, g); ok(x.win === x.loss); return { n: x.win, k: x.all - x.win - x.loss, m: Math.abs(r.total(a, g) - r.total(b, g)) }; },
  "passed-at-last": (r, g, [a, b]) => { let n = 0; while (g - n - 1 > 0 && r.total(a, g - n - 1) < r.total(b, g - n - 1)) n++; return { n, m: r.total(a, g) - r.total(b, g), x: r.rank(a, g) }; },
  "chasing-down": (r, g, [a, b]) => { const gap = (w) => r.total(b, w) - r.total(a, w); return { n: gap(g - 4), m: gap(g), k: gap(g - 4) - gap(g) }; },
  "big-week-over-neighbour": (r, g, [a, b]) => { ok(Math.abs(r.rank(a, g - 1) - r.rank(b, g - 1)) === 1); const [x, y] = [r.team(a, g).score, r.team(b, g).score]; return { n: x - y, x, y }; },
  "one-left-to-beat": (r, g, [a, b]) => { const not = r.ids(g).filter((t) => t !== a && r.duel(a, t, g).win === 0); ok(not.length === 1 && not[0] === b); return { n: r.ids(g).length - 2, m: r.duel(a, b, g).all }; },
  "beaten-by-all": (r, g, [a]) => { const o = r.ids(g).filter((t) => t !== a); ok(o.every((t) => r.duel(a, t, g).win > 0)); return { n: o.length, m: g }; },
  "bogey-team": (r, g, [a, b]) => { const x = r.duel(b, a, g); ok(r.rank(b, g) > r.rank(a, g)); return { n: x.win, k: x.loss, x: r.rank(a, g), y: r.rank(b, g), z: x.all - x.win - x.loss }; },

  // ------------------------------------------------------------------- Bold
  "bold-right": (r, g, [a]) => { const f = r.favourite(g, g); const c = r.team(a, g).cap; ok(f.share >= 0.4 && c.id !== f.id); return { p: c.name, q: r.pick(f.id, g).name, n: c.points * 2, m: r.player(f.id, g).points * 2, k: f.n }; },
  "bold-wrong": (r, g, [a]) => { const f = r.favourite(g, g); const c = r.team(a, g).cap; ok(f.share >= 0.4 && c.id !== f.id); return { p: c.name, q: r.pick(f.id, g).name, n: c.points * 2, m: r.player(f.id, g).points * 2, k: f.n }; },
  "against-the-group": (r, g, [a]) => { const w = r.weeksOf(a, g).filter((x) => { const f = r.favourite(x, g); return f && f.share >= 0.4 && f.id !== r.team(a, x).cap.id; }); return { n: w.filter((x) => r.team(a, x).cap.points > r.player(r.favourite(x, g).id, x).points).length, m: w.length }; },
  "only-mine": (r, g, [a]) => { const x = r.team(a, g).on.filter((m) => m.x > 0 && r.owners(m.id, g).length === 1).sort((p, q) => q.points * q.x - p.points * p.x); const names = x.map((m) => m.name); return { n: add(x.map((m) => m.points * m.x)), k: x.length, c: arm(x), names: names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : words(names) }; },
  "without-hurt": (r, g, [a], d) => { const id = r.find(d.p, g); const m = r.owners(id, g).length; ok(!r.has(a, id, g)); return { p: d.p, n: r.player(id, g).points, m, k: r.ids(g).length - m }; },
  "without-happy": (r, g, [a], d) => { const id = r.find(d.p, g); const m = r.owners(id, g).length; ok(!r.has(a, id, g)); return { p: d.p, n: r.player(id, g).points, m, k: r.ids(g).length - m }; },
  "secret-weapon": (r, g, [a], d) => { const id = r.find(d.p, g); ok(r.ids(g).every((t) => t === a || r.weeksOf(t, g).every((w) => !r.has(t, id, w)))); return { p: d.p, short: r.player(id, g).name, n: r.gave(a, id, g), c: armWeeks(r, a, id, g), m: r.weeksOf(a, g).filter((w) => r.has(a, id, w)).length }; },
  "first-to-spot": (r, g, [a], d) => { const id = r.find(d.p, g); const first = (t) => r.weeksOf(t, g).find((w) => r.has(t, id, w)) ?? 99; const others = Math.min(g, ...r.ids(g).filter((t) => t !== a).map(first)); ok(first(a) < others && r.has(a, id, g)); return { p: d.p, m: first(a), k: others, n: r.owners(id, g).length }; },
  "odd-captain": (r, g, [a]) => { const c = r.team(a, g).cap; ok(c.role < 3 && c.x === 2); return { p: c.name, r: c.role === 1 ? "goalkeeper" : "defender", n: c.points * 2, k: r.ids(g).filter((t) => r.team(t, g).cap.role < 3).length }; },
  "with-the-crowd": (r, g, [a]) => ({ n: r.run(a, g, (x, w) => r.favourite(w, g)?.id === x.cap.id) }),
  "late-to-the-party": (r, g, [a], d) => { const x = r.change(a, g).ins.find((m) => m.name === d.p); ok(x.x > 0 && r.weeksOf(a, g - 1).every((w) => !r.has(a, x.id, w))); return { p: d.p, n: seen(x), c: arm([x]), m: r.ownersThen(x.id, g, g - 1).length }; },

  // ------------------------------------------------------------------ Twins
  "twins": (r, g, [a, b]) => ({ n: r.same(a, b, g), x: r.team(a, g).score, y: r.team(b, g).score }),
  "twins-apart": (r, g, [a, b]) => ({ n: r.same(a, b, g), m: r.team(a, g).score - r.team(b, g).score, x: r.team(a, g).score, y: r.team(b, g).score }),
  "most-different": (r, g, [a]) => { const n = (t) => add(r.ids(g).filter((o) => o !== t).map((o) => r.same(t, o, g))) / (r.ids(g).length - 1); ok(r.ids(g).every((t) => t === a || n(t) > n(a))); return { n: n(a).toFixed(1), k: r.team(a, g).all.filter((m) => r.owners(m.id, g).length === 1).length, x: r.place(a, g) }; },
  "strangers": (r, g, [a, b]) => { ok(r.same(a, b, g) === 0); return { x: r.team(a, g).score, y: r.team(b, g).score }; },
  "armband-decided": (r, g, [a, b]) => { const [x, y] = [r.team(a, g), r.team(b, g)]; const k = (x.two.points - y.two.points) * 2; ok(x.two.id !== y.two.id && k >= x.score - y.score); return { n: r.same(a, b, g), m: x.score - y.score, k, p: x.two.name, q: y.two.name, x: x.two.points * 2, y: y.two.points * 2 }; },
  "grew-apart": (r, g, [a, b]) => ({ n: r.same(a, b, 1), m: r.same(a, b, g), x: r.total(a, g), y: r.total(b, g) }),
  "grew-together": (r, g, [a, b]) => ({ n: r.same(a, b, 1), m: r.same(a, b, g) }),
  "most-typical": (r, g, [a]) => { const n = (t) => add(r.ids(g).filter((o) => o !== t).map((o) => r.same(t, o, g))) / (r.ids(g).length - 1); ok(r.ids(g).every((t) => t === a || n(t) < n(a))); return { n: n(a).toFixed(1), x: r.place(a, g), m: r.team(a, g).score, k: Math.round(r.average(g)) }; },
  "neighbour-twins": (r, g, [a, b]) => { ok(r.rank(b, g) - r.rank(a, g) === 1); return { n: r.same(a, b, g), m: r.total(a, g) - r.total(b, g), x: r.rank(a, g), y: r.rank(b, g) }; },
  "leader-copy": (r, g, [a, b]) => { ok(r.table(g)[0].t === b && r.table(g)[1].n < r.table(g)[0].n); const n = r.same(a, b, g); most(0, n, r.ids(g).filter((t) => t !== b).map((t) => r.same(t, b, g))); return { n, x: r.rank(a, g), m: r.total(b, g) - r.total(a, g) }; },
  "same-score-other-team": (r, g, [a, b]) => { ok(r.team(a, g).score === r.team(b, g).score); return { n: r.team(a, g).score, m: r.same(a, b, g) }; },

  // ---------------------------------------------------------------- What if
  "if-favourite": (r, g, [a]) => { const n = add(r.weeksOf(a, g).map((w) => { const x = r.team(a, w); const m = x.on.find((y) => y.id === r.favourite(w, g)?.id); return m && x.two ? m.points - x.two.points : 0; })); return { n: Math.abs(n), up: n > 0 ? 1 : 0, m: r.rank(a, g), k: wouldBe(r, a, g, r.total(a, g) + n) }; },
  "if-vice": (r, g, [a]) => { const n = add(r.weeksOf(a, g).map((w) => { const x = r.team(a, w); return x.vice?.pos < 12 && x.two ? x.vice.points - x.two.points : 0; })); return { n, m: r.rank(a, g), k: wouldBe(r, a, g, r.total(a, g) + n) }; },
  "if-no-costs": (r, g, [a]) => { const n = add(r.weeksOf(a, g).map((w) => r.entry(a, w).transferCost)); return { n, m: r.rank(a, g), k: wouldBe(r, a, g, r.total(a, g) + n) }; },
  "if-last-team": (r, g, [a]) => { ok(r.team(a, g - 1).chip !== "freehit"); const m = add(r.team(a, g - 1).on.map((x) => r.player(x.id, g).points * x.x)); const k = r.team(a, g).score; return { n: Math.abs(m - k), m, k, up: m > k ? 1 : 0 }; },
  "if-perfect-bench": (r, g, [a]) => { const n = add(r.weeksOf(a, g).filter((w) => r.team(a, w).chip !== "bboost").map((w) => r.best(a, w) - add(r.team(a, w).on.map((m) => m.points * m.x)))); return { n, m: r.rank(a, g), k: wouldBe(r, a, g, r.total(a, g) + n) }; },
  "if-no-armband": (r, g, [a, b]) => { const t = firstOf(r, g, (x) => r.total(x, g) - add(r.weeksOf(x, g).map((w) => r.team(x, w).two?.points ?? 0))); ok(t.list[0].t === a && t.list[0].n > t.list[1].n && r.rank(b, g) === 1); return { n: t.list[0].n, m: r.rank(a, g), k: t.at(b) }; },
  "if-no-best-week": (r, g, [a], d) => { const w = r.weeksOf(a, g); const s = w.map((x) => r.team(a, x).score); const n = Math.max(...s); ok(r.team(a, d.g).score === n); return { n, g: d.g, m: r.rank(a, g), k: wouldBe(r, a, g, r.total(a, g) - n + Math.round(add(s) / s.length)) }; },
  "if-late-start": (r, g, [a]) => { const t = firstOf(r, g, (x) => add(span(g - 4, g).map((w) => r.team(x, w).score))); ok(t.list[0].t === a && t.list[0].n > t.list[1].n); return { n: t.list[0].n, from: g - 4, m: r.rank(a, g) }; },
  "if-one-captain": (r, g, [a], d) => { const id = r.find(d.p, g); ok(span(1, g).every((w) => r.team(a, w).on.some((m) => m.id === id))); return { p: d.p, n: add(span(1, g).map((w) => r.player(id, w).points - (r.team(a, w).two?.points ?? 0))), m: g, k: span(1, g).filter((w) => r.team(a, w).cap.id === id).length }; },
  "if-only-defence": (r, g, [a]) => { const t = firstOf(r, g, (x) => add(span(1, g).flatMap((w) => r.team(x, w).on.filter((m) => m.role < 3).map((m) => m.points * m.x)))); ok(t.list[0].t === a); return { n: t.list[0].n, m: r.rank(a, g), k: t.list[1].n }; },
  "if-fpl-rules": (r, g, [a]) => { const more = (x) => add(span(1, g).filter((w) => !r.weeks[w - 1].zeros.includes(x)).map((w) => r.entry(x, w).tripleCaptainExtra + r.entry(x, w).benchBoostPoints)); return { m: firstOf(r, g, (x) => r.total(x, g)).at(a), k: firstOf(r, g, (x) => r.total(x, g) + more(x)).at(a), n: more(a) }; },

  // ------------------------------------------------------------------- Mood
  "mass-buy": (r, g, _, d) => { const id = r.find(d.p, g); const n = (x) => r.ids(g).filter((t) => r.change(t, g)?.ins.some((m) => m.id === x)).length; most(0, n(id), [...r.p[g - 1].keys()].map(n)); return { p: d.p, n: n(id), m: r.player(id, g).points }; },
  "mass-sale": (r, g, _, d) => { const id = r.find(d.p, g); const n = (x) => r.ids(g).filter((t) => r.change(t, g)?.outs.some((m) => m.id === x)).length; most(0, n(id), [...r.p[g - 1].keys()].map(n)); return { p: d.p, n: n(id), m: r.player(id, g).points }; },
  "group-hero": (r, g, _, d) => { const id = r.find(d.p, g); const n = (x) => add(r.ids(g).map((t) => r.gave(t, x, g, g))); most(0, n(id), r.memory.weeks[g - 1].players.map((p) => n(p.id))); const all = add(r.ids(g).flatMap((t) => r.team(t, g).all.map((m) => m.points * m.x))); return { p: d.p, n: n(id), m: r.users(id, g).length, k: Math.round((100 * n(id)) / all) }; },
  "long-silence": (r, g, _, d) => { const id = r.find(d.p, g); return { p: d.p, n: add(span(g - 3, g).map((w) => r.player(id, w).points)), m: r.owners(id, g).length }; },
  "ignored": (r, g) => { const p = r.memory.ignored; ok(g === r.memory.weeks.length && !r.player(p.id, g)); return { p: `${p.name} (${p.club})`, n: p.points, m: r.ids(g).length }; },
  "season-darling": (r, g, _, d) => { const id = r.find(d.p, g); const all = r.ids(g).flatMap((t) => matesOf(r, t, g).map((m) => m.id)); const count = {}; all.forEach((x) => { count[x] = (count[x] ?? 0) + 1; }); most(0, count[id], Object.values(count)); return { p: d.p, n: Math.round((100 * count[id]) / (all.length / 15)), m: add(r.ids(g).map((t) => r.gave(t, id, g))), g }; },
  "gone-for-all": (r, g, _, d) => { const id = r.find(d.p, 1); ok(r.owners(id, g).length === 0); return { p: d.p, n: r.ownersThen(id, g, 1).length, g }; },
  "in-fashion": (r, g, _, d) => { const id = r.find(d.p, g); return { p: d.p, n: r.owners(id, g).length, m: r.ownersThen(id, g, g - 5).length, k: r.player(id, g).points }; },
  "out-of-fashion": (r, g, _, d) => { const id = r.find(d.p, g - 5); return { p: d.p, m: r.owners(id, g).length, n: r.ownersThen(id, g, g - 5).length }; },
  "in-every-team": (r, g, _, d) => { const id = r.find(d.p, g); const n = r.owners(id, g).length; top(r.memory.weeks[g - 1].players.map((p) => r.owners(p.id, g).length), n); return { p: d.p, n, m: r.ids(g).length, k: r.player(id, g).points }; },
  "busy-market": (r, g) => { const n = (w) => r.ids(g).map((t) => (r.change(t, w) && !r.change(t, w).wild ? r.change(t, w).ins.length : 0)); const before = span(2, g - 1).map((w) => add(n(w))); ok(add(n(g)) > Math.max(...before)); return { n: add(n(g)), m: Math.max(...before), k: n(g).filter(Boolean).length }; },
  "bench-together": (r, g, _, d) => { const id = r.find(d.p, g); const n = r.ids(g).filter((t) => r.team(t, g).chip !== "bboost" && r.team(t, g).off.some((m) => m.id === id)).length; const m = r.player(id, g).points; return { p: d.p, n, m, k: n * m }; },

  // ------------------------------------------------------------------ Clubs
  "club-share": (r, g, [a], d) => { const all = matesOf(r, a, g); const n = clubSum(all); top(Object.values(n), n[d.c]); return { c: d.c, m: n[d.c], n: Math.round((100 * n[d.c]) / add(Object.values(n))) }; },
  "club-crash": (r, g, [a], d) => { const x = r.team(a, g).on.filter((m) => m.club === d.c); ok(x.length >= 3); return { c: d.c, n: add(x.map((m) => m.points * m.x)), k: x.length, x: arm(x) }; },
  "club-feast": (r, g, [a], d) => { const x = r.team(a, g).on.filter((m) => m.club === d.c); return { c: d.c, n: add(x.map((m) => m.points * m.x)), k: x.length, s: r.team(a, g).score, x: arm(x) }; },
  "club-of-the-week": (r, g, _, d) => { const n = clubSum(r.ids(g).flatMap((t) => r.team(t, g).all)); most(0, n[d.c], Object.values(n)); return { c: d.c, n: n[d.c], k: Math.round((100 * n[d.c]) / add(Object.values(n))) }; },
  "empty-club": (r, g) => { const mates = r.ids(g).flatMap((t) => r.team(t, g).all); const clubs = new Set(mates.flatMap((m) => m.matches.flatMap((x) => [x.home, x.away]))); mates.forEach((m) => clubs.delete(m.club)); return { c: [...clubs].sort().join(" or "), n: r.ids(g).length, k: r.ids(g).length * 15 }; },
  "both-sides": (r, g, [a], d) => { const x = r.team(a, g).on.filter((m) => m.matches.some((y) => y.home === d.h && y.away === d.w)); return { h: d.h, w: d.w, x: x.filter((m) => m.club === d.h).length, y: x.filter((m) => m.club === d.w).length, k: x.length, c: arm(x), n: add(x.map((m) => m.points * m.x)) }; },
  "club-loyal": (r, g, [a], d) => { ok(r.real(a, g).every((w) => r.team(a, w).all.filter((m) => m.club === d.c).length >= 2)); return { c: d.c, g, n: clubSum(matesOf(r, a, g))[d.c] }; },
  "never-club": (r, g, [a], d) => { const all = clubSum(r.ids(g).flatMap((t) => matesOf(r, t, g))); const has = (t) => matesOf(r, t, g).some((m) => m.club === d.c); ok(!has(a)); return { c: d.c, g, k: d.k, m: Math.round(all[d.c] / r.ids(g).filter(has).length), ...(top([...Object.values(all)].sort((x, y) => y - x).slice(d.k - 1), all[d.c]), {}) }; },
  "season-club": (r, g, _, d) => { const n = clubSum(r.ids(g).flatMap((t) => matesOf(r, t, g))); const [x, y] = Object.values(n).sort((p, q) => q - p); ok(n[d.c] === x && n[d.c2] === y); return { c: d.c, c2: d.c2, n: x, m: y, k: Math.round((100 * x) / add(Object.values(n))) }; },
  "one-match-feast": (r, g, [a], d) => { const x = r.team(a, g).on.filter((m) => m.matches.some((y) => y.home === d.h && y.away === d.w)); return { h: d.h, w: d.w, k: x.length, c: arm(x), s: r.team(a, g).score, n: add(x.map((m) => m.x * m.matches.find((y) => y.home === d.h).points)) }; },

  // ---------------------------------------------------------------- Players
  "hat-trick": (r, g, _, d) => { const id = r.find(d.p, g); const n = r.player(id, g).stats.goals_scored; ok(n >= 3); return { p: d.p, n, m: r.player(id, g).points, k: some(r.users(id, g).length), c: r.ids(g).filter((t) => r.team(t, g).two?.id === id).length }; },
  "season-haul": (r, g, _, d) => { const id = r.find(d.p, g); const n = r.player(id, g).points; const m = Math.max(...span(1, g - 1).flatMap((w) => r.memory.weeks[w - 1].players.map((p) => p.points))); ok(n > m); return { p: d.p, n, m, k: some(r.users(id, g).length) }; },
  "own-goal": (r, g, _, d) => { const id = r.find(d.p, g); ok(r.player(id, g).stats.own_goals); return { p: d.p, n: r.player(id, g).points, k: some(r.users(id, g).length) }; },
  "card-collector": (r, g, _, d) => { const id = r.find(d.p, g); return { p: d.p, g, n: add(span(1, g).map((w) => r.player(id, w).stats.yellow_cards ?? 0)), k: some(r.owners(id, g).length) }; },
  "keeper-beats-forwards": (r, g, [a]) => { const x = r.team(a, g).on; const f = x.filter((m) => m.role === 4); const k = x.find((m) => m.role === 1); return { p: k.name, n: seen(k), m: add(f.map(seen)), k: f.length, c: arm([k]), x: arm(f) }; },
  "back-on-the-pitch": (r, g, _, d) => { const id = r.find(d.p, g); const k = r.users(id, g).length; ok(r.player(id, g).stats.minutes > 0); return { p: d.p, n: r.statRun(id, g - 1, (p) => !p.stats.minutes), m: r.player(id, g).points, k, w: k ? `He was on the pitch for ${some(k)}.` : "But nobody here had him on the pitch. Ei." }; },
  "scoring-run": (r, g, _, d) => { const id = r.find(d.p, g); const n = r.statRun(id, g, (p) => p.stats.goals_scored > 0); return { p: d.p, n, m: add(span(g - n + 1, g).map((w) => r.player(id, w).stats.goals_scored)), k: some(r.owners(id, g).length) }; },
  "scoring-defender": (r, g, _, d) => { const id = r.find(d.p, g); const p = r.player(id, g); ok(p.role < 3); return { p: d.p, r: p.role === 1 ? "goalkeeper" : "defender", n: p.stats.goals_scored, m: p.points, k: some(r.users(id, g).length), b: r.owners(id, g).length - r.users(id, g).length }; },
  "dry-attacker": (r, g, _, d) => { const id = r.find(d.p, g); const p = r.player(id, g); ok(p.role > 2); return { p: d.p, r: p.role === 4 ? "forward" : "midfielder", n: r.statRun(id, g, (x) => x.stats.minutes >= 45 && !x.stats.goals_scored && !x.stats.assists), k: some(r.owners(id, g).length) }; },
  "minus-player": (r, g, _, d) => { const id = r.find(d.p, g); return { p: d.p, n: -r.player(id, g).points, k: some(r.users(id, g).length), c: r.ids(g).filter((t) => r.team(t, g).two?.id === id).length }; },
  "few-minutes": (r, g, [a], d) => { const x = r.team(a, g).on.find((m) => m.name === d.p); return { p: d.p, n: x.stats.minutes, m: x.points * x.x, c: x.x === 2 ? 1 : 0, b: Math.max(...r.team(a, g).off.map((m) => m.points)) }; },
  "busy-goalkeeper": (r, g, _, d) => { const id = r.find(d.p, g); return { p: d.p, n: r.player(id, g).stats.saves, m: r.player(id, g).points, k: some(r.users(id, g).length) }; },

  // ---------------------------------------------------------------- Streaks
  "above-average-run": (r, g, [a]) => ({ n: r.run(a, g, (x, w) => x.score > r.average(w)), s: r.team(a, g).score, m: Math.round(r.average(g)) }),
  "below-average-run": (r, g, [a]) => ({ n: r.run(a, g, (x, w) => x.score < r.average(w)), s: r.team(a, g).score, m: Math.round(r.average(g)) }),
  "climbing-run": (r, g, [a]) => { let n = 0; while (g - n > 3 && r.rank(a, g - n) < r.rank(a, g - n - 1)) n++; return { n, x: r.rank(a, g - n), y: r.rank(a, g) }; },
  "falling-run": (r, g, [a]) => { let n = 0; while (g - n > 3 && r.rank(a, g - n) > r.rank(a, g - n - 1)) n++; return { n, x: r.rank(a, g - n), y: r.rank(a, g) }; },
  "first-over": (r, g, [a]) => { const n = r.team(a, g).score; const k = Math.max(...r.weeksOf(a, g - 1).map((w) => r.team(a, w).score)); const m = Math.min(120, Math.floor(n / 10) * 10); ok(k < m && n >= 80); return { n, m, k }; },
  "first-under": (r, g, [a]) => { const n = r.team(a, g).score; const k = Math.min(...r.weeksOf(a, g - 1).map((w) => r.team(a, w).score)); const m = Math.max(20, (Math.floor(n / 10) + 1) * 10); ok(k >= m && n < 50); return { n, m, k }; },
  "best-then-worst": (r, g, [a]) => { const s = r.weeksOf(a, g).map((w) => r.team(a, w).score); const [x, y] = s.slice(-2); const o = s.slice(0, -2); ok(Math.max(x, y) > Math.max(...o) && Math.min(x, y) < Math.min(...o)); return { x, y, up: y > x ? 1 : 0 }; },
  "top-half-run": (r, g, [a]) => ({ n: r.run(a, g, (x, w) => r.place(a, w) * 2 <= r.everyone(w).length), x: r.place(a, g), m: r.ids(g).length }),
  "yo-yo": (r, g, [a]) => { const s = []; for (let w = g; w > 3; w--) s.push(Math.sign(r.rank(a, w) - r.rank(a, w - 1))); let n = 1; while (n < s.length && s[n] && s[n] + s[n - 1] === 0) n++; return { n, x: r.rank(a, g) }; },
  "better-each-week": (r, g, [a]) => { let n = 0; while (g - n > 1 && r.team(a, g - n - 1) && r.team(a, g - n).score > r.team(a, g - n - 1).score) n++; return { n, list: words(span(g - n, g).map((w) => `${r.team(a, w).score}`)) }; },
  "steady-hand": (r, g, [a]) => { const s = (t) => r.weeksOf(t, g).map((w) => r.team(t, w).score); const k = (t) => Math.max(...s(t)) - Math.min(...s(t)); ok(r.ids(g).filter((t) => r.whole(t, g) && t !== a).every((t) => k(t) > k(a))); return { n: Math.min(...s(a)), m: Math.max(...s(a)), k: k(a) }; },
  "big-jump": (r, g, [a]) => { const [x, y] = [r.team(a, g - 1).score, r.team(a, g).score]; return { n: y - x, x, y, k: r.place(a, g - 1) - r.place(a, g) }; },
  "hot-armband": (r, g, [a]) => { const n = r.run(a, g, (x) => x.two?.points >= 6); return { n, m: add(span(g - n + 1, g).map((w) => r.team(a, w).two.points * 2)) }; },

  // ---------------------------------------------------------------- Numbers
  "same-twice": (r, g, [a]) => { const n = r.team(a, g).score; return { n, k: r.run(a, g, (x) => x.score === n), x: r.place(a, g), y: r.place(a, g - 1) }; },
  "three-the-same": (r, g, _, d) => { const x = r.ids(g).filter((t) => r.team(t, g).score === d.n); ok(d.ids.every((t) => x.includes(t)) && d.ids.length === Math.min(4, x.length)); top(r.ids(g).map((t) => r.ids(g).filter((o) => r.team(o, g).score === r.team(t, g).score).length), x.length); return { n: d.n, k: x.length, ids: d.ids }; },
  "exactly-average": (r, g, [a]) => { const n = Math.round(r.average(g)); ok(r.team(a, g).score === n); return { n, x: r.place(a, g), m: r.ids(g).length }; },
  "mirror": (r, g, [a, b]) => { const [x, y] = [r.team(a, g).score, r.team(b, g).score]; ok(x % 10 === Math.floor(y / 10) && y % 10 === Math.floor(x / 10)); return { x, y }; },
  "favourite-number": (r, g, [a]) => { const n = r.team(a, g).score; const w = r.weeksOf(a, g).filter((x) => r.team(a, x).score === n); return { n, k: w.length, g: w.slice(0, -1).join(" and "), one: w.length - 1 }; },
  "same-total": (r, g, [a, b]) => { ok(r.total(a, g) === r.total(b, g)); return { n: r.total(a, g), g, x: r.rank(b, g) }; },
  "exact-double": (r, g, [a]) => { const [x, y] = [r.team(a, g - 1).score, r.team(a, g).score]; ok(x + x === y); return { x, y }; },
  "all-the-same": (r, g, [a], d) => ({ n: r.team(a, g).on.filter((m) => seen(m) === d.m).length, m: d.m, s: r.team(a, g).score, c: d.m === 0 ? 0 : arm(r.team(a, g).on.filter((m) => seen(m) === d.m)) }),
  "captain-carried": (r, g, [a]) => { const x = r.team(a, g); return { p: x.two.name, m: x.two.points * 2, s: x.score, n: Math.round((200 * x.two.points) / (x.score + x.cost)) }; },
  "place-is-gameweek": (r, g, [a]) => { ok(r.place(a, g) === g && r.rank(a, g) === g); return { g, n: r.team(a, g).score }; },
  "half-and-half": (r, g, [a]) => { const x = r.team(a, g).on; const n = add(x.filter((m) => m.role < 3).map((m) => m.points * m.x)); ok(n === add(x.filter((m) => m.role > 2).map((m) => m.points * m.x))); return { n, c: arm(x) }; },

  // ------------------------------------------------------------------ Chips
  "best-triple": (r, g, [a], d) => { const x = r.ids(g).flatMap((t) => r.weeksOf(t, g).filter((w) => r.team(t, w).chip === "3xc" && r.team(t, w).two).map((w) => ({ t, w, m: r.team(t, w).two }))); const y = x.find((z) => z.t === a && z.w === d.g); most(0, y.m.points, x.map((z) => z.m.points)); return { p: y.m.name, n: y.m.points * 2, g: y.w, k: x.length }; },
  "flat-triple": (r, g, [a], d) => { const x = r.team(a, d.g); ok(x.chip === "3xc"); return { p: x.two.name, n: x.two.points * 2, g: d.g }; },
  "chips-expire": (r, g, [a], d) => { const w = r.memory.chips.filter((c) => c.lastGameweek === d.m && c.firstGameweek <= g + 1 && !r.weeksOf(a, g).some((x) => x >= c.firstGameweek && r.team(a, x).chip === c.name)); ok(r.whole(a, g)); return { n: w.length, m: d.m, k: d.m - g, g, list: words(w.map((c) => CHIP[c.name]).sort()) }; },
  "chips-gone": (r, g, [a]) => { const half = g < 20 ? 1 : 2; const set = r.memory.chips.filter((c) => (c.lastGameweek < 20 ? 1 : 2) === half && c.firstGameweek <= g); const gone = (t) => r.whole(t, g) && set.every((c) => r.weeksOf(t, g).some((w) => w >= c.firstGameweek && r.team(t, w).chip === c.name)); ok(gone(a)); return { n: set.length, m: half === 1 ? 19 : 38, k: r.ids(g).filter(gone).length, g }; },
  "chips-waiting": (r, g, _, d) => { const left = r.ids(g).filter((t) => r.whole(t, g)).map((t) => r.memory.chips.filter((c) => c.lastGameweek === d.m && c.firstGameweek <= g + 1 && !r.weeksOf(t, g).some((x) => x >= c.firstGameweek && r.team(t, x).chip === c.name)).length); return { n: add(left), m: d.m, g, k: left.filter(Boolean).length, x: d.m - g }; },
  "same-chip-day": (r, g, [a]) => { const c = r.team(a, g).chip; const x = r.ids(g).filter((t) => r.team(t, g).chip === c).map((t) => r.team(t, g).score); most(0, r.team(a, g).score, x); return { c: CHIP[c], n: x.length, x: Math.max(...x), y: Math.min(...x) }; },
  "free-hit-good": (r, g, [a]) => { ok(r.team(a, g).chip === "freehit"); return { n: r.team(a, g).score, x: r.place(a, g), m: r.ids(g).length }; },
  "free-hit-flat": (r, g, [a]) => { ok(r.team(a, g).chip === "freehit"); return { n: r.team(a, g).score, x: r.place(a, g), m: Math.round(r.average(g)) }; },
  "wildcard-effect": (r, g, [a], d) => { ok(r.team(a, d.g).chip === "wildcard" && g - d.g === 3); const over = (from, to) => add(span(from, to).map((w) => r.team(a, w).score - r.average(w))) / 4; const n = Math.round(over(g - 3, g) - over(g - 7, g - 4)); return { n: Math.abs(n), up: n > 0 ? 1 : 0, g: g - 3 }; },

  // ----------------------------------------------------------------- Season
  "month-ago-up": (r, g, [a]) => ({ x: r.rank(a, g - 4), y: r.rank(a, g), n: r.rank(a, g - 4) - r.rank(a, g), g: g - 4 }),
  "month-ago-down": (r, g, [a]) => ({ x: r.rank(a, g - 4), y: r.rank(a, g), n: r.rank(a, g) - r.rank(a, g - 4), g: g - 4 }),
  "leaders-so-far": (r, g) => { const l = r.leaders(g).filter(Boolean); const all = [...new Set(l)]; let k = 0; l.forEach((t, i) => { if (i && t !== l[i - 1]) k++; }); return { n: all.length, k, ids: all.slice(-4), more: Math.max(0, all.length - 4) }; },
  "longest-leader": (r, g, [a]) => { const l = r.leaders(g); const n = (t) => l.filter((x) => x === t).length; ok([...new Set(l)].every((t) => t === null || t === a || n(t) < n(a))); return { n: n(a), m: l.length, x: r.rank(a, g) }; },
  "from-the-bottom": (r, g, [a], d) => { ok(d.g > 3 && r.rank(a, d.g) >= r.table(d.g).length - 3); return { x: r.rank(a, d.g), y: r.rank(a, g), g: d.g, m: r.table(d.g).length }; },
  "from-the-top": (r, g, [a], d) => { ok(d.g > 3 && r.rank(a, d.g) <= 3); return { x: r.rank(a, d.g), y: r.rank(a, g), g: d.g }; },
  "stuck": (r, g, [a]) => { const x = r.rank(a, g); let n = 1; while (g - n > 2 && r.rank(a, g - n) === x) n++; return { n, x }; },
  "slow-start": (r, g, [a]) => { const at = (from, to) => Math.round(add(span(from, to).map((w) => r.place(a, w))) / 5); return { x: at(1, 5), y: at(g - 4, g) }; },
  "fast-start": (r, g, [a]) => { const at = (from, to) => Math.round(add(span(from, to).map((w) => r.place(a, w))) / 5); return { x: at(1, 5), y: at(g - 4, g) }; },
  "tight-ten": (r, g, _, d) => { const t = r.table(g); const gaps = span(0, t.length - 10).map((i) => t[i].n - t[i + 9].n); top(gaps.map((x) => -x), -d.n); return { n: gaps[d.x - 1], x: d.x, y: d.x + 9 }; },
  "gap-to-top": (r, g, [a]) => { const gap = (w) => r.table(w)[0].n - r.total(a, w); return { n: gap(g - 4), m: gap(g), k: gap(g - 4) - gap(g) }; },
  "always-near-top": (r, g, [a]) => ({ n: g - 2, m: Math.max(...span(3, g).map((w) => r.rank(a, w))), x: r.rank(a, g) }),

  // --------------------------------------------------------------- Calendar
  "best-month": (r, g, [a]) => { const names = [...new Set(span(1, g).map((w) => r.extra.months[w]))]; const rate = (name) => { const w = span(1, g).filter((x) => r.extra.months[x] === name); return r.monthScore(a, w) / w.length; }; const mo = names.pop(); const m = Math.max(...names.map(rate)); ok(rate(mo) - m >= 5); return { mo, n: Math.round(rate(mo)), m: Math.round(m), k: r.monthWeeks(mo, g).length }; },
  "same-stage": (r, g, [a], d) => { const w = r.monthWeeks(r.extra.months[g], g); const old = r.monthWeeks(r.extra.months[w[0] - 1], w[0] - 1).slice(0, w.length); const [n, m] = [r.monthScore(a, w), r.monthScore(a, old)]; return { mo: r.extra.months[g], old: r.extra.months[w[0] - 1], n, m, k: w.length, x: n - m }; },
  "last-day-hero": (r, g, [a]) => { const day = r.ids(g).flatMap((t) => r.team(t, g).all.flatMap((m) => m.matches.map((x) => x.kickoffTime.slice(0, 10)))).sort().at(-1); const n = (t) => add(r.team(t, g).on.flatMap((m) => m.matches.filter((x) => x.kickoffTime.startsWith(day)).map((x) => x.points * m.x))); most(0, n(a), r.ids(g).map(n)); return { day: weekday(day), n: n(a), x: r.place(a, g) }; },
  "opening-match": (r, g, [a], d) => { const all = r.ids(g).flatMap((t) => r.team(t, g).all.flatMap((m) => m.matches)); const first = all.map((x) => x.kickoffTime).sort()[0]; ok(all.filter((x) => x.kickoffTime === first).every((x) => x.home === d.h && x.away === d.w)); const p = (t) => r.team(t, g).on.filter((m) => m.matches.some((x) => x.home === d.h && x.away === d.w)); const n = (t) => add(p(t).map((m) => m.x * m.matches.find((x) => x.home === d.h).points)); most(0, n(a), r.ids(g).map(n)); return { h: d.h, w: d.w, n: n(a), k: p(a).length, c: arm(p(a)) }; },
  "day-lover": (r, g, [a], d) => { const share = (t) => { const all = r.weeksOf(t, g).flatMap((w) => r.team(t, w).on.flatMap((m) => m.matches.map((x) => [weekday(x.kickoffTime.slice(0, 10)), x.points * m.x]))); return (100 * add(all.filter(([day]) => day === d.day).map(([, x]) => x))) / add(all.map(([, x]) => x)); }; const all = r.ids(g).map(share); most(0, share(a), all); return { day: d.day, n: Math.round(share(a)), m: Math.round(add(all) / all.length) }; },
  "busy-time": (r, g, _, d) => { const n = span(g + 1, g + 9).filter((w) => r.extra.deadlines.some((x) => x.id === w) && r.deadline(w) - r.deadline(g + 1) <= 11 * DAY).length; return { n, g: g + 1, h: g + n, k: Math.round((r.deadline(g + n) - r.deadline(g + 1)) / DAY) }; },
  "long-break": (r, g, [a]) => { ok(r.rank(a, g) === 1); const day = r.ids(g).flatMap((t) => r.team(t, g).all.flatMap((m) => m.matches.map((x) => x.kickoffTime.slice(0, 10)))).sort().at(-1); return { n: Math.floor((r.deadline(g + 1) - Date.parse(`${day}T23:00:00Z`)) / DAY), g: g + 1 }; },
  "month-last-chance": (r, g, [a, b]) => { const mo = r.extra.months[g]; ok(r.extra.months[g + 1] === mo && r.extra.months[g + 2] !== mo); const w = r.monthWeeks(mo, g); const s = r.ids(g).map((t) => r.monthScore(t, w) ?? -1).sort((x, y) => y - x); ok(r.monthScore(a, w) === s[0] && r.monthScore(b, w) === s[1]); return { mo, n: s[0] - s[1], g: g + 1 }; },
  "month-over": (r, g, [a]) => { const mo = r.extra.months[g]; const w = r.monthWeeks(mo, g); const own = (t) => r.closedScore(t, w) ?? r.monthScore(t, w) ?? -1; const s = (r.closed(w) ?? r.ids(g)).map(own).sort((x, y) => y - x); ok(r.extra.months[g + 1] !== mo && r.ids(g).includes(a) && own(a) === s[0] && s[0] > s[1]); return { mo, next: r.extra.months[g + 1], n: s[0], m: s[0] - s[1], k: w.length, x: r.rank(a, g) }; },

  // ---------------------------------------------------------------- Entries
  "never-missed": (r, g, [a]) => { const l = r.lists(g); const always = (t) => l.every((x) => x.at.has(t)); ok(always(a)); return { n: l.length, k: r.ids(g).filter(always).length, w: l.filter((x) => x.at.get(a) === 1).length }; },
  "still-waiting": (r, g, [a]) => { const mine = r.lists(g).filter((x) => x.at.has(a)); ok(mine.every((x) => x.at.get(a) > 1)); return { n: mine.length, x: Math.min(...mine.map((x) => x.at.get(a))) }; },
  "always-second": (r, g, [a]) => { const n = (t) => r.lists(g).filter((x) => x.at.get(t) === 2).length; most(0, n(a), r.ids(g).map(n)); return { n: n(a), w: r.lists(g).filter((x) => x.at.get(a) === 1).length }; },
  "best-win-rate": (r, g, [a]) => { const f = (t) => { const x = r.lists(g).filter((y) => y.at.has(t)); return [x.filter((y) => y.at.get(t) === 1).length, x.length]; }; const [n, m] = f(a); ok(r.ids(g).every((t) => { const [w, all] = f(t); return t === a || all < 3 || w < 2 || w / all < n / m; })); return { n, m }; },
  "small-field": (r, g, [a]) => { const l = r.lists(g); const now = l.pop(); ok(now.at.get(a) === 1 && l.every((x) => x.size > now.size)); return { n: now.size, m: Math.min(...l.map((x) => x.size)) }; },
  "new-winner-every-time": (r, g) => { const won = r.lists(g).map((x) => [...x.at].filter(([, p]) => p === 1).map(([t]) => t)).reverse(); let n = 0; const seen = []; while (n < won.length && !won[n].some((t) => seen.includes(t))) { seen.push(...won[n]); n++; } return { n, g }; },
  "same-top-two": (r, g, [a, b]) => { const l = r.lists(g).filter((x) => { const two = [...x.at].filter(([, p]) => p <= 2).map(([t]) => t); return two.length === 2 && two.includes(a) && two.includes(b); }); ok(l.at(-1).w === g); return { n: l.length, g: l.at(-2).w }; },
  "podium-regular": (r, g, [a]) => { const n = (t) => r.lists(g).filter((x) => x.at.get(t) <= 3).length; most(0, n(a), r.ids(g).map(n)); return { n: n(a), m: r.lists(g).filter((x) => x.at.has(a)).length }; },
  "entry-duel": (r, g, [a, b]) => { const l = r.lists(g).filter((x) => x.at.has(a) && x.at.has(b)); return { n: l.filter((x) => x.at.get(a) < x.at.get(b)).length, k: l.filter((x) => x.at.get(a) > x.at.get(b)).length, m: l.length, x: l.filter((y) => y.at.get(a) === y.at.get(b)).length }; },
};
