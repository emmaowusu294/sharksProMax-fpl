// Live stories: made-up match days in every phase, and a second calculation
// that reads the raw answer of the API without the app's own helpers.
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { LIVE_KINDS: CALM_KINDS } = await import("./kinds.ts");
const { DRAMA_KINDS } = await import("./drama.ts");
const LIVE_KINDS = [...CALM_KINDS, ...DRAMA_KINDS];
const { gatherLiveFacts } = await import("./facts.ts");
const { pickLive } = await import("./pick.ts");
const { keepOrder } = await import("./order.ts");
const { findKickOff, hasNoPoints, makeLineup } = await import("./lineup.ts");
const { ME, forOthers, plain: withoutMarks, speak } = await import("../stories/you.ts");
const { checkTeams, checkYou, checkPlain, checkRepeat, withoutTeams } = await import("../stories/you.check.mjs");
const { pickStories } = await import("../stories/pick.ts");

let seed = 5;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const upTo = (count) => Math.floor(random() * count);
const letters = "abcdefghijklmnopqrstuvwxyz";
const personName = (id) => `Mem${letters[id % 26]}${letters[Math.floor(id / 26)]}`;
const playerName = (id) => `Pla${letters[id % 26]}${letters[Math.floor(id / 26)]}`;
const clubName = (id) => `Club${letters[id].toUpperCase()}`;

// ---- Made-up match days ----------------------------------------------------

const STATES = {
  after: ["over", "over"], before: ["over", "over"], locked: ["waiting", "waiting"],
  live: ["over", "playing"], between: ["over", "waiting"], done: ["over", "over"],
};
const POINTS = { goals_scored: 5, assists: 3, clean_sheets: 4, red_cards: -3, penalties_saved: 5, penalties_missed: -2 };

// armbands: "late" gives most of them to a player who still has to play, and
// "same" to the same few players.
function makeDay(phase, size, hasEntries, armbands = null) {
  const isFinal = phase === "after" || phase === "before";
  const matches = Array.from({ length: 8 }, (_, index) => {
    const day = 19 + Math.floor(index / 3);
    const state = phase === "live" && index > 5 ? "waiting" : STATES[phase][index < 4 ? 0 : 1];
    const score = state === "waiting" ? null : upTo(4);
    return { id: index + 1, home: clubName(index * 2), away: clubName(index * 2 + 1), homeScore: score, awayScore: score, kickoffTime: `2026-12-${day}T15:00:00+00:00`, state };
  });
  const matchOf = (club) => matches.find((match) => match.home === club || match.away === club);

  const players = Array.from({ length: 60 }, (_, index) => {
    const club = clubName(index % 16);
    const match = matchOf(club);
    const stats = {};
    if (match.state !== "waiting" && random() < 0.9) {
      stats.minutes = 90;
      for (const [name, chance] of [["goals_scored", 0.25], ["assists", 0.25], ["clean_sheets", 0.4], ["red_cards", 0.05], ["penalties_saved", 0.03], ["penalties_missed", 0.05]]) {
        if (random() < chance) stats[name] = name === "goals_scored" || name === "assists" ? 1 + upTo(3) : 1;
      }
      if (random() < 0.15) stats.saves = 3 + upTo(6);
    }
    const points = (stats.minutes ? 2 : 0) + Object.entries(POINTS).reduce((sum, [name, value]) => sum + (stats[name] ?? 0) * value, 0);
    const status = random() < 0.15 ? "disu"[upTo(4)] : "a";
    return { id: index + 1, name: playerName(index + 1), club, role: 1 + (index % 4), points, status, chance: status === "d" ? 25 * (1 + upTo(3)) : status === "a" ? null : 0, matches: [{ matchId: match.id, points, stats }] };
  });
  // Some players are popular and some are hardly ever chosen.
  const draw = () => Math.min(60, 1 + Math.floor(60 * random() ** 2.2));

  const lastDay = matches.filter((match) => match.state !== "waiting").map((match) => match.kickoffTime).sort().pop();
  const teams = Array.from({ length: size }, (_, index) => {
    const ids = new Set();
    while (ids.size < 15) ids.add(draw());
    const chip = random() < 0.2 ? ["3xc", "bboost", "wildcard", "freehit"][upTo(4)] : null;
    let captain = 1 + upTo(11);
    if (armbands && random() < 0.8) {
      const eleven = Array.from(ids).slice(0, 11);
      const good = eleven.findIndex((id) => (armbands === "same" ? id < 5 : matchOf(players[id - 1].club).state === "waiting"));
      if (good >= 0) captain = good + 1;
    }
    const picks = Array.from(ids, (playerId, place) => ({
      playerId, position: place + 1, isCaptain: place + 1 === captain, isViceCaptain: place + 1 === (captain % 11) + 1,
      multiplier: place + 1 === captain ? (chip === "3xc" ? 3 : 2) : place < 11 || chip === "bboost" ? 1 : 0,
    }));
    return { entryId: index + 1, chip, picks, transferCost: random() < 0.2 ? 4 : 0, pointsBeforeToday: null };
  });

  // The API works these out with its own scoring class. Here they are added up.
  const score = (team, pointsOf) => team.picks.reduce((sum, pick) => sum + (pick.position <= 11 ? Math.min(2, pick.multiplier) * pointsOf(players[pick.playerId - 1]) : 0), 0) - team.transferCost;
  const isEarlier = (player) => matchOf(player.club).kickoffTime < lastDay && matchOf(player.club).state !== "waiting";
  const hasEarlier = matches.some((match) => match.kickoffTime < lastDay && match.state !== "waiting");
  for (const team of teams) team.pointsBeforeToday = hasEarlier ? score(team, (player) => (isEarlier(player) ? player.points : 0)) : null;

  const entries = teams.map((team) => ({
    entryId: team.entryId, managerName: `Person ${team.entryId}`, teamName: personName(team.entryId), rank: null, entrantRank: null, hasLeft: false, note: null, isProvisional: !isFinal,
    isIn: hasEntries && random() < 0.6, chipUsed: team.chip, transferCost: team.transferCost, tripleCaptainExtra: 0, benchBoostPoints: 0,
    fplPoints: score(team, (player) => player.points) + team.transferCost, sharksPoints: score(team, (player) => player.points),
  }));

  return {
    gameweekId: 6, phase, updatedAt: "2026-12-21T16:00:00Z", isOld: false, refreshSeconds: 60, nextGameweekId: 7, nextDeadline: "2026-12-23T11:00:00Z",
    board: { gameweekId: 6, lastUpdated: null, isProvisional: !isFinal, isSavedCopy: false, hasEntries: entries.some((entry) => entry.isIn), winners: [], winnerIsFinal: isFinal, entries },
    teams, players, matches,
  };
}

function makeWeeks(live) {
  const old = [1, 2, 3, 4, 5].map((gameweek) => ({
    gameweek, month: "December", kickOffs: [], isFinal: true, hasEntries: false, zeros: [],
    entries: live.board.entries.map((entry) => { const points = 30 + upTo(50); return { ...entry, isIn: false, isProvisional: false, fplPoints: points, transferCost: 0, sharksPoints: points }; }),
  }));
  return [...old, { gameweek: 6, month: "December", kickOffs: [], isFinal: !live.board.isProvisional, hasEntries: live.board.hasEntries, zeros: [], entries: live.board.entries }];
}

// ---- The second calculation -------------------------------------------------

function recount(live, weeks, meId) {
  const entry = (id) => live.board.entries.find((item) => item.entryId === id);
  const score = (id) => entry(id).sharksPoints;
  const player = (id) => live.players.find((item) => item.id === id);
  const matchesOf = (item) => live.matches.filter((match) => match.home === item.club || match.away === item.club);
  const stat = (item, name) => item.matches.reduce((sum, match) => sum + (match.stats[name] ?? 0), 0);
  const ids = live.teams.map((team) => team.entryId);
  const race = ids.some((id) => entry(id).isIn) ? ids.filter((id) => entry(id).isIn) : ids;
  const eleven = (id) => live.teams.find((team) => team.entryId === id).picks.filter((pick) => pick.position < 12);
  const bench = (id) => live.teams.find((team) => team.entryId === id).picks.filter((pick) => pick.position > 11);
  const captain = (id) => { const { picks } = live.teams.find((team) => team.entryId === id); return (picks.find((pick) => pick.multiplier >= 2) ?? picks.find((pick) => pick.isCaptain)).playerId; };
  const plays = (playerId) => ids.filter((id) => eleven(id).some((pick) => pick.playerId === playerId));
  const has = (playerId) => ids.filter((id) => [...eleven(id), ...bench(id)].some((pick) => pick.playerId === playerId));
  const captains = (playerId) => ids.filter((id) => captain(id) === playerId);
  const left = (id) => eleven(id).filter((pick) => matchesOf(player(pick.playerId)).some((match) => match.state === "waiting")).length;
  const benchPoints = (id) => bench(id).reduce((sum, pick) => sum + player(pick.playerId).points, 0);
  const over = (item) => matchesOf(item).length > 0 && matchesOf(item).every((match) => match.state === "over");
  const before = (id) => live.teams.find((team) => team.entryId === id).pointsBeforeToday;
  const place = (list, value, of) => 1 + list.filter((id) => of(id) > value).length;
  const season = new Map(ids.map((id) => [id, weeks.filter((week) => week.isFinal).reduce((sum, week) => sum + (week.entries.find((item) => item.entryId === id)?.sharksPoints ?? 0), 0)]));
  const down = [...race].sort((a, b) => score(b) - score(a));

  return { live, weeks, meId, entry, score, player, matchesOf, stat, ids, race, eleven, bench, captain, plays, has, captains, left, benchPoints, over, before, place, season, down };
}

const max = (list) => Math.max(...list);
const total = (list) => list.reduce((sum, value) => sum + value, 0);
// How far my nearest rival is.
const nearest = (r, list) => Math.min(...list.filter((id) => id !== r.meId).map((id) => Math.abs(r.score(id) - r.score(r.meId))));
const group = (r) => (r.race.includes(r.meId) ? r.race : r.ids);

// For every type: ok = it is true. numbers = every number the words may use.
const RECOUNT = {
  "players-left": (r, d) => { const [a, b] = r.down.map(r.left); return { ok: r.score(r.down[0]) > r.score(r.down[1]) && d.sides[0].value === a && d.sides[1].value === b, numbers: [a, b] }; },
  "chaser-needs": (r) => { const [a, b] = r.down; const gap = r.score(a) - r.score(b); return { ok: gap > 0 && r.left(b) > 0, numbers: [gap, gap + 1, r.left(b)], figure: `${gap + 1}` }; },
  "best-outside": (r, d) => ({ ok: !r.entry(d.star).isIn && r.score(d.star) === max(r.ids.map(r.score)) && r.score(d.star) > max(r.race.map(r.score)), numbers: [r.score(d.star)] }),
  mover: (r, d) => { const from = r.place(r.ids, r.before(d.star), r.before), to = r.place(r.ids, r.score(d.star), r.score); const ups = r.ids.map((id) => r.place(r.ids, r.before(id), r.before) - r.place(r.ids, r.score(id), r.score)); return { ok: from - to === max(ups), numbers: [from, to, from - to, r.score(d.star) - r.before(d.star)], figure: `+${from - to}` }; },
  "best-day": (r, d) => { const gains = r.ids.map((id) => r.score(id) - r.before(id)).sort((a, b) => b - a); const mine = r.score(d.star) - r.before(d.star); return { ok: mine === gains[0] && gains[0] > gains[1], numbers: [mine, gains[1]], figure: `+${mine}` }; },
  goals: (r, d) => { const p = r.player(d.player); return { ok: r.stat(p, "goals_scored") > 0, numbers: [r.stat(p, "goals_scored"), r.stat(p, "assists"), p.points, r.plays(p.id).length, r.captains(p.id).length], figure: `${p.points}` }; },
  assists: (r, d) => { const p = r.player(d.player); return { ok: r.stat(p, "assists") > 1, numbers: [r.stat(p, "assists"), p.points, r.plays(p.id).length, r.captains(p.id).length], figure: `${p.points}` }; },
  "clean-sheet": (r, d) => { const kept = r.live.players.filter((p) => p.club === d.key && p.role < 3 && r.stat(p, "clean_sheets") > 0); const owners = new Set(kept.flatMap((p) => r.plays(p.id))).size; return { ok: kept.length > 0 && kept.every(r.over), numbers: [owners] }; },
  "red-card": (r, d) => { const p = r.player(d.player); return { ok: r.stat(p, "red_cards") > 0, numbers: [p.points, r.plays(p.id).length, r.captains(p.id).length] }; },
  penalty: (r, d) => { const p = r.player(d.player); const saved = r.stat(p, "penalties_saved") > 0; return { ok: (saved || r.stat(p, "penalties_missed") > 0) && d.say.every(([a, b]) => /\bsave|stopped a penalty/i.test(a + b) === saved), numbers: [p.points, r.plays(p.id).length, r.captains(p.id).length] }; },
  saves: (r, d) => { const p = r.player(d.player); return { ok: true, numbers: [r.stat(p, "saves"), r.plays(p.id).length, r.captains(p.id).length], figure: `${r.stat(p, "saves")}` }; },
  "popular-blank": (r, d) => { const p = r.player(d.player); return { ok: r.over(p) && p.points < 3, numbers: [p.points, r.plays(p.id).length, r.captains(p.id).length] }; },
  "captain-choices": (r, d) => { const counts = r.live.players.map((p) => r.captains(p.id).length).filter(Boolean).sort((a, b) => b - a); return { ok: r.captains(d.player).length === counts[0], numbers: [counts[0], counts[1], r.ids.length, r.ids.length - counts[0], counts.length], figure: `${counts[0]}` }; },
  "lone-captain": (r, d) => ({ ok: r.captains(d.player).length === 1 && r.captain(d.star) === d.player, numbers: [] }),
  "best-captain": (r, d) => { const p = r.player(d.player); return { ok: p.points === max(r.ids.map((id) => r.player(r.captain(id)).points)), numbers: [p.points, p.points * 2, r.captains(p.id).length], figure: `${p.points * 2}` }; },
  "quiet-captain": (r, d) => { const p = r.player(d.player); return { ok: r.over(p), numbers: [p.points, p.points * 2, r.captains(p.id).length] }; },
  chips: (r) => { const chips = r.live.teams.map((team) => team.chip).filter(Boolean); return { ok: chips.length > 0, numbers: [chips.length, ...["3xc", "bboost", "wildcard", "freehit"].map((chip) => chips.filter((item) => item === chip).length)], figure: `${chips.length}` }; },
  "only-one": (r, d) => ({ ok: r.has(d.player).length === 1 && r.has(d.player)[0] === d.star && r.plays(d.player).length === 1, numbers: [r.player(d.player).points * (r.captain(d.star) === d.player ? 2 : 1), r.ids.length - 1] }),
  "top-two-teams": (r, d) => { const [a, b] = d.key.split("-").map(Number); const mine = r.eleven(a).map((pick) => pick.playerId); const theirs = r.eleven(b).map((pick) => pick.playerId); const same = mine.filter((id) => theirs.includes(id)).length; const isTop = r.live.phase === "locked" ? r.season.get(a) === max([...r.season.values()]) : r.score(a) === max(r.race.map(r.score)); return { ok: isTop, numbers: [same, 11 - same, 11], figure: `${same}` }; },
  bench: (r, d) => ({ ok: r.benchPoints(d.star) === max(r.live.teams.filter((team) => team.chip !== "bboost").map((team) => r.benchPoints(team.entryId))), numbers: [r.benchPoints(d.star), max(r.bench(d.star).map((pick) => r.player(pick.playerId).points))], figure: `${r.benchPoints(d.star)}` }),
  "benches-together": (r) => { const all = total(r.live.teams.filter((team) => team.chip !== "bboost").map((team) => r.benchPoints(team.entryId))); return { ok: true, numbers: [all], figure: `${all}` }; },
  "captains-together": (r) => { const all = total(r.ids.map((id) => r.player(r.captain(id)).points * 2)); return { ok: true, numbers: [all, r.ids.length], figure: `${all}` }; },
  "next-match": (r, d) => { const match = r.live.matches.find((item) => item.id === d.key); const own = r.live.players.filter((p) => p.club === match.home || p.club === match.away); return { ok: match.state === "waiting", numbers: [new Set(own.flatMap((p) => r.plays(p.id))).size, max(own.map((p) => r.plays(p.id).length))] }; },
  "most-to-come": (r, d) => { const p = r.player(d.player); return { ok: r.matchesOf(p).some((match) => match.state === "waiting"), numbers: [r.plays(p.id).length, r.captains(p.id).length, r.ids.length], figure: `${r.plays(p.id).length}` }; },
  waiting: (r) => ({ ok: r.live.matches.every((match) => match.state === "over") && r.live.board.isProvisional, numbers: [r.ids.filter((id) => r.eleven(id).some((pick) => r.stat(r.player(pick.playerId), "minutes") === 0)).length] }),
  deadline: (r) => { const hours = (Date.parse(r.live.nextDeadline) - r.now) / 3_600_000; return { ok: hours > 0, numbers: [hours >= 48 ? Math.round(hours / 24) : Math.round(hours), r.live.nextGameweekId] }; },
  doubt: (r, d) => { const p = r.player(d.player); return { ok: p.status !== "a" && d.say.every(([a, b]) => (a + b).includes({ i: "injured", s: "suspended", u: "not available", d: "% chance" }[p.status])), numbers: [p.chance, r.live.gameweekId, r.has(p.id).filter((id) => r.live.teams.find((team) => team.entryId === id).chip !== "freehit").length] }; },
  split: (r, d) => { const owners = r.has(d.player).filter((id) => r.live.phase === "locked" || r.live.teams.find((team) => team.entryId === id).chip !== "freehit").length; return { ok: d.sides[0].value === owners && d.sides[1].value === r.ids.length - owners, numbers: [owners, r.ids.length - owners, r.live.gameweekId] }; },
  "most-owned": (r, d) => { const count = (id) => r.has(id).filter((x) => r.live.teams.find((team) => team.entryId === x).chip !== "freehit").length; return { ok: count(d.player) === max(r.live.players.map((p) => count(p.id))), numbers: [count(d.player), r.ids.length, r.live.gameweekId] }; },
  "my-captain": (r, d) => { const p = r.player(r.captain(r.meId)); return { ok: d.player === p.id, numbers: [p.points, p.points * 2, r.captains(p.id).length - 1] }; },
  "my-best": (r, d) => { const p = r.player(d.player); return { ok: p.points === max(r.eleven(r.meId).filter((pick) => pick.playerId !== r.captain(r.meId)).map((pick) => r.player(pick.playerId).points)), numbers: [p.points, r.plays(p.id).length - 1], figure: `${p.points}` }; },
  "my-rival": (r, d) => { const gap = Math.abs(r.score(d.star) - r.score(r.meId)); return { ok: gap === nearest(r, group(r)) && d.sides[0].value === r.score(r.meId) && d.sides[1].value === r.score(d.star), numbers: [gap, r.score(r.meId), r.left(r.meId), r.left(d.star)] }; },
  "my-chase": (r, d) => { const gap = r.score(d.star) - r.score(r.meId); return { ok: gap > 0 && r.left(r.meId) > 0, numbers: [gap, r.left(r.meId), r.left(d.star), r.place(group(r), r.score(d.star), r.score)], figure: `${gap}` }; },
  "my-left": (r) => ({ ok: true, numbers: [r.left(r.meId)] }),
  "my-bench": (r) => ({ ok: true, numbers: [r.benchPoints(r.meId), max(r.bench(r.meId).map((pick) => r.player(pick.playerId).points))], figure: `${r.benchPoints(r.meId)}` }),
  "my-day": (r) => { const gained = r.score(r.meId) - r.before(r.meId); return { ok: gained > 0, numbers: [gained, r.place(r.ids, r.before(r.meId), r.before), r.place(r.ids, r.score(r.meId), r.score)], figure: `+${gained}` }; },
  "my-only": (r) => ({ ok: true, numbers: [r.eleven(r.meId).filter((pick) => r.has(pick.playerId).length === 1).length] }),
  "my-doubts": (r) => ({ ok: [...r.eleven(r.meId), ...r.bench(r.meId)].some((pick) => r.player(pick.playerId).status !== "a"), numbers: [[...r.eleven(r.meId), ...r.bench(r.meId)].filter((pick) => r.player(pick.playerId).status !== "a").length - 3, ...[...r.eleven(r.meId), ...r.bench(r.meId)].map((pick) => r.player(pick.playerId).chance)] }),
  "my-season-chase": (r, d) => { const mine = r.season.get(r.meId); const other = r.season.get(d.key); const values = [...r.season.values()]; const above = values.filter((value) => value > mine); return { ok: other === (above.length ? Math.min(...above) : max(values.filter((value) => value < mine))), numbers: [Math.abs(other - mine), 1 + above.length, 1 + values.filter((value) => value > other).length] }; },
  "my-form": (r) => { const old = r.weeks.filter((week) => week.gameweek < r.live.gameweekId).map((week) => week.entries.find((item) => item.entryId === r.meId)).filter((item) => item && item.note === null).map((item) => item.sharksPoints); const average = Math.round(total(old) / old.length); return { ok: true, numbers: [r.score(r.meId), average, Math.abs(r.score(r.meId) - average)] }; },
};

// The drama. Again from the raw answer: what each team had this morning, who
// still has to play, and the rules of FPL for a substitution.
const morning = (r, list) => [...list].sort((a, b) => r.before(b) - r.before(a));
const placeNow = (r, list, id) => r.place(list, r.score(id), r.score);
const leftIds = (r, id) => r.eleven(id).map((pick) => pick.playerId).filter((x) => r.matchesOf(r.player(x)).some((match) => match.state === "waiting"));
const minutesOf = (r, id) => r.stat(r.player(id), "minutes");

function comesIn(r, id) {
  const absent = r.eleven(id).filter((pick) => r.over(r.player(pick.playerId)) && !minutesOf(r, pick.playerId));
  if (absent.length !== 1 || absent[0].isCaptain || r.live.teams.find((team) => team.entryId === id).chip === "bboost") return null;
  const out = r.player(absent[0].playerId);
  const roles = [0, 0, 0, 0, 0];
  for (const pick of r.eleven(id)) if (pick !== absent[0]) roles[r.player(pick.playerId).role]++;
  for (const position of [12, 13, 14, 15]) {
    const next = r.player(r.bench(id).find((pick) => pick.position === position).playerId);
    const all = roles.map((count, role) => count + (role === next.role ? 1 : 0));
    if (all[1] !== 1 || all[2] < 3 || all[3] < 2 || all[4] < 1) continue;
    if (minutesOf(r, next.id)) return { out, in: next };
    if (!r.over(next)) return null;
  }
  return null;
}

Object.assign(RECOUNT, {
  "lead-change": (r, d) => { const [first] = r.down; const old = morning(r, r.race)[0]; const gap = r.score(first) - r.score(old); return { ok: first !== old && d.key === `${first}-${old}` && gap > 0, numbers: [gap, r.score(first), r.score(old)], figure: `+${gap}` }; },
  "fallen-leader": (r, d) => { const old = morning(r, r.race)[0]; const place = placeNow(r, r.race, old); return { ok: d.star === old && place > 2, numbers: [1, place, r.score(r.down[0]) - r.score(old)] }; },
  "last-man": (r, d) => { const [a, b] = r.down; const [last] = leftIds(r, b); const gap = r.score(a) - r.score(b); return { ok: r.left(a) === 0 && r.left(b) === 1 && last === d.player && d.say.every((say) => /count twice/.test(say.join()) === (r.captain(b) === last && r.eleven(b).some((pick) => pick.playerId === last && pick.multiplier > 1))), numbers: [gap], figure: `${gap}` }; },
  "captain-v-captain": (r, d) => { const [a, b] = r.down; return { ok: r.captain(a) !== r.captain(b) && [a, b].every((id) => leftIds(r, id).includes(r.captain(id))) && d.players[0] === r.captain(a), numbers: [r.score(a) - r.score(b)] }; },
  "only-theirs": (r, d) => { const [a, b] = r.down; const plays = r.eleven(a).map((pick) => pick.playerId); const extra = leftIds(r, b).filter((id) => !plays.includes(id)); const others = r.eleven(b).map((pick) => pick.playerId); assert.deepEqual([...d.players].sort(), [...extra].sort()); return { ok: leftIds(r, a).every((id) => others.includes(id)), numbers: [r.score(a) - r.score(b)] }; },
  "leader-waits": (r, d) => { const [a] = r.down; const near = r.race.filter((id) => id !== a && r.left(id) > 0 && r.score(a) - r.score(id) <= r.left(id) * 6); const next = d.duel.find((side) => side.entryId !== a).entryId; return { ok: r.left(a) === 0 && r.score(next) === max(near.map(r.score)), numbers: [near.length, r.score(a) - r.score(next), r.left(next), 11], figure: `${near.length}` }; },
  "same-captain-top": (r, d) => { const same = r.race.filter((id) => r.captain(id) === d.player); return { ok: r.down.slice(0, 2).every((id) => same.includes(id)) && d.key.split("-").slice(1).every((id) => same.includes(Number(id)) && placeNow(r, r.race, Number(id)) < 4), numbers: [same.length, 10] }; },
  "pack-at-top": (r) => { const top = r.score(r.down[0]); const pack = r.race.filter((id) => top - r.score(id) < 7); const low = Math.min(...pack.map(r.score)); return { ok: pack.length > 3, numbers: [pack.length, top - low, top, low], figure: `${pack.length}` }; },
  "captains-to-come": (r, d) => { const wait = r.race.filter((id) => leftIds(r, id).includes(r.captain(id))); return { ok: wait.includes(d.star) && r.score(d.star) === max(wait.map(r.score)), numbers: [wait.length, placeNow(r, r.race, d.star), r.race.length - wait.length], figure: `${wait.length}` }; },
  "bench-coming": (r, d) => { const change = comesIn(r, d.star); const best = max(r.race.map((id) => comesIn(r, id)?.in.points ?? 0)); const more = r.score(d.star) + change.in.points; return { ok: change.in.id === d.player && change.in.points === best && d.players[1] === change.out.id, numbers: [best, placeNow(r, r.race, d.star), 1 + r.race.filter((id) => id !== d.star && r.score(id) > more).length], figure: `+${best}` }; },
  "my-bench-coming": (r, d) => { const change = comesIn(r, r.meId); assert.deepEqual(d.players, [change.in.id, change.out.id]); return { ok: true, numbers: [change.in.points], figure: `+${change.in.points}` }; },
  "my-passed": (r, d) => { const was = (id) => r.place(r.ids, r.before(id), r.before) - r.place(r.ids, r.before(r.meId), r.before); const is = (id) => r.score(id) - r.score(r.meId); const up = r.ids.filter((id) => was(id) < 0 && is(id) < 0); const down = r.ids.filter((id) => was(id) > 0 && is(id) > 0); const list = up.length >= down.length ? up : down; return { ok: list.includes(d.star) && list.every((id) => Math.abs(is(id)) >= Math.abs(is(d.star))) && d.key.startsWith(`${list === up}`), numbers: [list.length, list.length - 1, Math.abs(is(d.star))], figure: `${list.length}` }; },
  "my-next-day": (r, d) => { const waiting = r.live.matches.filter((match) => match.state === "waiting"); const day = waiting.map((match) => match.kickoffTime.slice(0, 10)).sort()[0]; const count = (id) => r.eleven(id).filter((pick) => waiting.some((match) => match.kickoffTime.startsWith(day) && [match.home, match.away].includes(r.player(pick.playerId).club))).length; const mine = count(r.meId); return { ok: d.key === day, numbers: [mine, 11, r.ids.filter((id) => count(id) > mine).length], figure: `${mine}` }; },
});

// Every player we name: "De Cuyper (Brighton)" the first time.
function checkClubs(text, live, where) {
  const members = live.board.entries.flatMap((entry) => [entry.teamName, ...entry.teamName.split(" ")]);
  for (const { name, club } of live.players) {
    if (members.includes(name) || live.players.some((other) => other.name !== name && other.name.includes(name))) continue;
    const at = text.search(new RegExp(`(?<![\\p{L}.])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u"));
    if (at < 0 || live.players.filter((other) => other.name === name).length > 1) continue;
    assert.ok(text.slice(at + name.length).startsWith(` (${club}`), `${where}: who is ${name}? "${text}"`);
  }
}

function checkAll(live, weeks, meId, now, seen, kinds = LIVE_KINDS) {
  const facts = gatherLiveFacts(live, weeks, meId, now);
  const r = { ...recount(live, weeks, meId), now };
  assert.equal(facts.everyone.length, live.teams.length, "every team agrees with the table");
  // Digits inside names are not numbers.
  const names = [...live.board.entries.map((entry) => entry.teamName), ...live.players.map((p) => p.name), ...live.matches.flatMap((match) => [match.home, match.away])];

  for (const kind of kinds) {
    if (!kind.when.includes(live.phase)) continue;

    for (const draft of kind.find(facts)) {
      const where = `${kind.type} in ${live.phase}`;
      assert.ok(RECOUNT[kind.type], `${kind.type} has a second calculation`);
      const real = RECOUNT[kind.type](r, draft);
      assert.ok(real.ok, `${where}: not true. ${JSON.stringify(draft).slice(0, 400)}`);
      if (real.figure) assert.equal(draft.figure, real.figure, where);
      assert.ok(draft.say.length >= 4 && new Set(draft.say.map((say) => say.join())).size >= 4, `${where}: 4 wordings`);

      // A big number always says what it counts, and a player gets the club at
      // the first mention.
      assert.equal(Boolean(draft.figure), Boolean(draft.unit), `${where}: a number without a label`);
      assert.doesNotMatch(`${draft.figure} ${draft.unit}`, /^\D?1 points|\//, where);
      for (const side of draft.sides ?? []) assert.ok(side.unit, where);
      // A footballer can have the same name as a person in the league.
      const people = live.board.entries.filter((entry) => !live.players.some((p) => p.name.includes(entry.managerName)));
      const spoken = draft.say.map((say) => speak(...say));

      // The two teams and their numbers on a flyer.
      for (const side of draft.duel ?? []) {
        const points = side.unit.includes("left") ? r.left(side.entryId) : side.unit.startsWith("season") ? r.season.get(side.entryId) : r.score(side.entryId);
        assert.equal(side.value, points, `${where}: the flyer has another number`);
      }

      // Others read a flyer, so my own stories name my team and never say "you".
      if (kind.mine) {
        const named = gatherLiveFacts(live, weeks, meId, now, false);
        const told = kind.find(named).find((item) => item.key === draft.key);
        const myName = named.me.name;
        for (const say of told.say) {
          const words = speak(...forOthers(say, myName));
          checkRepeat(words, where);
          const text = withoutMarks(words.join(" "));
          assert.doesNotMatch(text.replaceAll("Say thank you", ""), /\byou/i, where);
        }
        assert.deepEqual([told.figure, told.unit?.replace("your", "their")], [draft.figure, draft.unit?.replace("your", "their")], where);
      }
      for (const say of spoken) checkTeams(say.join(" "), people, where);
      for (const say of spoken) checkRepeat(say, where);
      for (const say of spoken) checkPlain(withoutMarks(say[0]), names, where);
      for (const say of spoken) checkClubs(withoutTeams(say.join(" ")), live, where);

      for (const say of spoken) {
        let text = `${withoutTeams(say.join(" "))} ${draft.unit ?? ""}`;
        assert.doesNotMatch(text, /undefined|\bNaN\b|\bnull\b|(?<!-)\b1 points\b|\b1 players\b|\b1 of us\b|unpaid|\bpaid\b|money|prize|\bwinner\b|\bwins\b|(?<!nobody )\bhas won\b/i, where);
        assert.doesNotMatch(text, /Someone/, where);
        for (const name of names) text = text.replaceAll(name, "~");
        for (const number of text.match(/\d+/g) ?? []) {
          assert.ok(real.numbers.map((value) => `${Math.abs(value)}`).includes(number), `${where}: where does ${number} come from? "${say.join(" ")}" ${real.numbers}`);
        }
      }
      seen.set(kind.type, (seen.get(kind.type) ?? 0) + 1);
    }
  }
}

test("every fact in every live story is right", () => {
  const seen = new Map();

  for (let day = 0; day < 480; day++) {
    const phase = Object.keys(STATES)[day % 6];
    const live = makeDay(phase, 8 + upTo(24), random() < 0.6, [null, "late", "same"][Math.floor(day / 6) % 3]);
    const weeks = makeWeeks(live);
    for (const meId of [null, 1 + upTo(live.teams.length), 1 + upTo(live.teams.length)]) {
      // The drama is rare, so it gets twice as many days.
      checkAll(live, weeks, meId, Date.parse("2026-12-21T16:00:00Z"), seen, day < 240 ? LIVE_KINDS : DRAMA_KINDS);
    }
  }

  assert.deepEqual(LIVE_KINDS.map((kind) => kind.type).filter((type) => !seen.has(type)), [], "these never came up");
  console.log(`${seen.size} live types, ${[...seen.values()].reduce((a, b) => a + b, 0)} live stories checked`);
});

// ---- Recorded match days ---------------------------------------------------
//
// Gameweek 16 of 2026/27 with the real matches, points and teams, as our API
// gave them. The members have made-up names and numbers, because the project is
// public. "playing" is in the last minute of three matches.
const RECORDED = ["locked", "first-match", "half-done", "playing", "one-left", "all-done", "final"];

function readRecorded(name) {
  const file = fileURLToPath(new URL(`./recorded/${name}.json`, import.meta.url));
  // Never skip quietly: without the file nobody would notice a mistake.
  assert.ok(existsSync(file), `A recorded match file is missing: ${file}`);
  return JSON.parse(readFileSync(file, "utf8"));
}

function readMatchDays() {
  // Gameweeks 1 to 15 are the same in every moment.
  const older = readRecorded("older-weeks");
  return RECORDED.map((name) => {
    const { now, live, week } = readRecorded(name);
    return { now, live, weeks: [...older, week] };
  });
}

test("recorded match days are right too", () => {
  const seen = new Map();
  for (const { live, weeks, now } of readMatchDays()) {
    for (const meId of [null, ...live.teams.map((team) => team.entryId)]) checkAll(live, weeks, meId, now, seen);
  }
  console.log(`${seen.size} types, ${[...seen.values()].reduce((a, b) => a + b, 0)} recorded stories checked`);
});

const HISTORY = { weeks: [], months: {}, kickOffs: {} };
const feedOf = (live, weeks, meId) =>
  pickLive(live, weeks, HISTORY, pickStories(weeks, 6, live.board.isProvisional ? "live" : "final", meId), meId, Date.parse("2026-12-21T16:00:00Z"));

test("everybody reads the same facts, and a refresh changes nothing", () => {
  for (let day = 0; day < 60; day++) {
    const live = makeDay(Object.keys(STATES)[day % 6], 20, true);
    const weeks = makeWeeks(live);
    const nobody = feedOf(live, weeks, null);
    const me = feedOf(live, weeks, 3);

    assert.deepEqual(feedOf(live, weeks, 3), me);
    assert.equal(nobody.mine.length, 0);
    // The league part may be shorter with my stories next to it, never different.
    const words = new Map(nobody.league.map((story) => [story.id, story.headline + story.detail + story.figure]));
    for (const story of me.league) if (words.has(story.id) && !/\byou/i.test(story.headline + story.detail)) assert.equal(story.headline + story.detail + story.figure, words.get(story.id));
    assert.ok(nobody.league.length <= 15 && me.league.length + me.mine.length <= 17);
    assert.equal(new Set([...me.mine, ...me.league].map((story) => story.id)).size, me.mine.length + me.league.length);
  }
});

test("a team that does not match the table gets no stories", () => {
  const live = makeDay("live", 20, true);
  live.board.entries[0].sharksPoints += 1;
  assert.equal(gatherLiveFacts(live, [], 1, 0).everyone.length, 19);
  assert.equal(gatherLiveFacts(live, [], 1, 0).me, null);

  for (const entry of live.board.entries.slice(0, 15)) entry.sharksPoints += 5;
  assert.throws(() => feedOf(live, makeWeeks(live), null), /do not match/);
});

test("after a refresh known stories keep their place and new ones come on top", () => {
  const stories = ["c", "new", "a", "b"].map((id) => ({ id }));
  assert.deepEqual(keepOrder(["a", "b", "gone", "c"], stories).map((story) => story.id), ["new", "a", "b", "c"]);
});

// ---- Stories about me ------------------------------------------------------

function readAsMe(live, weeks, now, checked) {
  const named = (draft, name) => [...draft.say.flat(), ...(draft.sides ?? []).map((side) => side.name)].some((text) => text.includes(name));
  const plain = gatherLiveFacts(live, weeks, null, now);

  for (const entry of live.board.entries) {
    const mine = gatherLiveFacts(live, weeks, entry.entryId, now);
    const name = plain.name(entry.entryId);
    // A footballer can have the same name as a member, like Gabriel. That name
    // may stay, so then we only look at the grammar.
    const isShared = live.players.some((player) => player.name.includes(name));

    for (const kind of LIVE_KINDS.filter((item) => item.when.includes(live.phase))) {
      const drafts = kind.find(mine);
      const others = kind.mine ? [] : kind.find(plain);
      if (!kind.mine) assert.deepEqual(drafts.map((draft) => [draft.key, draft.score, draft.figure]), others.map((draft) => [draft.key, draft.score, draft.figure]), kind.type);

      drafts.forEach((draft, index) => {
        if (!kind.mine && !named(isShared ? draft : others[index], isShared ? ME : name)) return;

        draft.say.forEach((say, number) => {
          const text = speak(...say).join(" ");
          checkTeams(text, kind.mine ? [] : live.board.entries.filter((item) => !live.players.some((p) => p.name.includes(item.managerName))), kind.type);
          checkYou(text, isShared ? ME : name, kind.type);
          if (!kind.mine) assert.deepEqual(withoutTeams(text).match(/\d+/g), withoutTeams(others[index].say[number].join(" ")).match(/\d+/g), kind.type);
        });
        for (const side of draft.sides ?? []) assert.ok(isShared || !speak(side.name)[0].includes(name), kind.type);
        checked.set(kind.type, (checked.get(kind.type) ?? 0) + 1);
      });
    }
  }
}

test("every live story about me says you, also in a head-to-head", () => {
  const checked = new Map();

  for (let day = 0; day < 60; day++) {
    const live = makeDay(Object.keys(STATES)[day % 6], 8 + upTo(16), random() < 0.6);
    const weeks = makeWeeks(live);
    readAsMe(live, weeks, Date.parse("2026-12-21T16:00:00Z"), checked);

    // And the finished feed, as the page shows it.
    for (const { entryId } of live.board.entries) {
      const { mine, league } = feedOf(live, weeks, entryId);
      for (const story of [...mine, ...league]) {
        for (const text of [story.headline, story.detail, ...(story.sides ?? []).map((side) => side.name)]) {
          assert.ok(!text.includes(personName(entryId)) && !text.includes("\u0001"), `${story.type}: ${text}`);
        }
        for (const side of story.sides ?? []) assert.equal(side.isMe, side.name === "You", story.type);
      }
    }
  }

  // These name people, so each must have come up.
  for (const type of ["players-left", "chaser-needs", "best-outside", "mover", "best-day", "lone-captain", "best-captain", "chips", "only-one", "top-two-teams", "bench"]) {
    assert.ok(checked.has(type), `${type} never came up`);
  }
  console.log(`${checked.size} live types, ${[...checked.values()].reduce((a, b) => a + b, 0)} read as "you"`);
});

test("recorded match days say you too", () => {
  const checked = new Map();
  for (const { live, weeks, now } of readMatchDays()) {
    readAsMe(live, weeks, now, checked);
  }
  console.log(`${[...checked.values()].reduce((a, b) => a + b, 0)} recorded stories read as "you"`);
});

// ---- Before the first kick-off ----------------------------------------------

test("before the first kick-off we know who is in, their captain and their chip", () => {
  const live = makeDay("locked", 20, true);
  for (const entry of live.board.entries) entry.fplPoints = 0;
  assert.ok(hasNoPoints(live.board));
  assert.equal(findKickOff(live.matches), Date.parse("2026-12-19T15:00:00Z"));
  assert.equal(findKickOff([{ kickoffTime: null }]), null);

  const rows = makeLineup(live.board, live, 7);
  assert.equal(rows[0].entry.entryId, 7);
  assert.equal(rows.length, 20);

  for (const { entry, captain, chip } of rows) {
    const team = live.teams.find((item) => item.entryId === entry.entryId);
    const id = team.picks.filter((pick) => pick.isCaptain).map((pick) => pick.playerId);
    assert.equal(captain, live.players.find((player) => player.id === id[0]).name);
    assert.equal(chip, { "3xc": "Triple Captain", bboost: "Bench Boost", wildcard: "Wildcard", freehit: "Free Hit" }[team.chip] ?? null);
  }

  // Live stories off: still who is in and the chips, but no captains.
  assert.ok(makeLineup(live.board, null, null).every((row, index, list) =>
    row.captain === null && (index === 0 || list[index - 1].entry.teamName <= row.entry.teamName)));

  // One point is enough for the normal table, and so is a final gameweek.
  live.board.entries[3].fplPoints = 1;
  assert.ok(!hasNoPoints(live.board));
  assert.ok(!hasNoPoints({ ...live.board, isProvisional: false, entries: [] }));
});
