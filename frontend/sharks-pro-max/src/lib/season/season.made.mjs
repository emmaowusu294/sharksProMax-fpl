// Makes up a whole season from a number. The same number always gives the same
// season. Some teams are lazy, some change everything, some copy each other, so
// that every kind of story happens somewhere.
export function makeRandom(seed) {
  let state = seed * 2654435761 % 2 ** 32;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (from, to) => from + Math.floor(next() * (to - from + 1));
  return { next, int, chance: (part) => next() < part, pick: (list) => list[int(0, list.length - 1)] };
}

const DAY = 86_400_000;
const CLUBS = ["Arsenal", "Spurs", "Leeds", "Everton", "Fulham", "Wolves", "Chelsea", "Brighton", "Burnley", "Villa", "Forest", "Brentford"];
const TEAMS = ["Red City", "Rovers", "Blue F.C.", "Kotoko Kids", "Saints", "United", "Hearts Fan", "Osu Stars", "Black Mambas", "Accra Lions", "Gunners 4 Life", "United", "Team M", "Tema Boys", "No Kaka", "B1NZ"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CHIPS = ["3xc", "bboost", "wildcard", "freehit"];

export function makeSeason(seed) {
  const r = makeRandom(seed);
  const size = r.int(8, 16);
  const last = r.int(8, 20);
  const flat = r.chance(0.3);

  // 1. The players: 2 goalkeepers, 4 defenders, 4 midfielders and 2 forwards per club.
  const pool = CLUBS.flatMap((club, c) => [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4].map((role, i) => ({
    id: c * 20 + i + 1, name: `P${c}x${i}`, club, role, quality: r.next(), fame: r.next() ** 3 * (club === "Burnley" ? 0.02 : 1),
    // Out for a while, and then back.
    away: r.chance(0.15) ? [r.int(1, last), r.int(3, 6)] : null, streaky: r.chance(0.06), rough: r.chance(0.05),
  })));

  // 2. The calendar.
  const deadlines = [];
  let time = Date.parse("2026-08-21T17:30:00Z");
  for (let id = 1; id <= last + 4; id++) {
    deadlines.push({ id, deadlineTime: new Date(time).toISOString() });
    time += r.pick([3, 4, 7, 7, 7, 8, 14]) * DAY;
  }
  const months = Object.fromEntries(deadlines.map((item) => [item.id, MONTHS[new Date(item.deadlineTime).getUTCMonth()]]));

  // 3. The teams.
  const popular = (role, not) => {
    const list = pool.filter((p) => p.role === role && !not.has(p.id));
    let at = r.next() * list.reduce((sum, p) => sum + p.fame + 0.02, 0);
    return list.find((p) => (at -= p.fame + 0.02) <= 0) ?? list[0];
  };
  const fresh = () => {
    const squad = [];
    const has = new Set();
    for (const role of [1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4]) { const p = popular(role, has); squad.push(p); has.add(p.id); }
    return squad;
  };
  const swap = (squad, count) => {
    const next = [...squad];
    for (let i = 0; i < count; i++) {
      const at = r.int(0, 14);
      next[at] = popular(next[at].role, new Set([...squad, ...next].map((p) => p.id)));
    }
    return next;
  };
  const teams = Array.from({ length: size }, (_, i) => ({
    entryId: 100 + i * 7 + seed % 5, teamName: TEAMS[i], managerName: `Boss Nr${i}`,
    moves: r.pick([0, 0.3, 0.6, 1, 1, 2, 5]), captain: r.pick(["one", "one", "best", "crowd", "crowd", "any", "odd"]),
    late: r.chance(0.05), leaves: r.chance(0.04), chips: {}, squad: null, love: null, joins: r.pick([0.2, 0.5, 0.8, 1]), careful: r.chance(0.4),
  }));
  teams.forEach((team, i) => { team.squad = i > 0 && r.chance(0.35) ? swap(teams[i - 1].squad, r.int(1, 4)) : fresh(); });
  const crowd = [...pool].filter((p) => p.role > 2).sort((a, b) => b.fame - a.fame)[0];
  const quiet = r.chance(0.5);

  const weeks = [];
  const memory = [];
  const isLate = (team, gw) => team.late && gw < 4;

  for (let gw = 1; gw <= last; gw++) {
    // 4. The matches and what every player did.
    const clubs = [...CLUBS].sort(() => r.next() - 0.5);
    const start = Date.parse(deadlines[gw - 1].deadlineTime);
    const matches = Array.from({ length: 6 }, (_, i) => ({
      home: clubs[i * 2], away: clubs[i * 2 + 1], kickoffTime: new Date(start + 5_400_000 + (i === 0 ? 0 : r.int(1, 8) * 21_600_000)).toISOString(),
    }));
    const score = new Map(pool.map((p) => {
      const match = matches.find((item) => item.home === p.club || item.away === p.club);
      const isAway = (p.away && gw >= p.away[0] && gw < p.away[0] + p.away[1]) || r.chance(0.08);
      const minutes = isAway ? 0 : r.chance(0.08) ? r.int(1, 10) : r.chance(0.1) ? r.int(20, 59) : 90;
      const stats = { minutes };
      let points = minutes === 0 ? 0 : minutes >= 60 ? 2 : 1;
      if (minutes > 10 && !(flat && r.chance(0.7))) {
        const goals = p.role === 1 ? 0 : p.streaky ? r.pick([1, 1, 1, 2]) : r.chance(p.quality * [0, 0, 0.12, 0.3, 0.5][p.role]) ? r.pick([1, 1, 1, 2, 3]) : 0;
        if (goals) { stats.goals_scored = goals; points += goals * [0, 10, 6, 5, 4][p.role]; }
        if (r.chance(p.quality * 0.25)) { stats.assists = 1; points += 3; }
        if (minutes >= 60 && p.role <= 2 && r.chance(0.3)) { stats.clean_sheets = 1; points += 4; }
        if (p.role === 1) { stats.saves = r.int(0, 9); points += Math.floor(stats.saves / 3); }
        if (r.chance(p.rough ? 0.8 : 0.1)) { stats.yellow_cards = 1; points -= 1; }
        if (r.chance(0.015)) { stats.own_goals = 1; points -= 2; }
        if (r.chance(0.02)) { stats.red_cards = 1; points -= 3; }
        if (goals && r.chance(0.5)) { stats.bonus = 3; points += 3; }
      }
      return [p.id, { id: p.id, name: p.name, club: p.club, role: p.role, points, stats, matches: match ? [{ ...match, points }] : [] }];
    }));

    // 5. What every team did.
    const saved = [];
    const entries = [];
    const hasEntries = !quiet && (gw < last - 9 ? r.chance(0.5) : true);
    for (const team of teams) {
      const base = { entryId: team.entryId, managerName: team.managerName, teamName: team.teamName, note: null, hasLeft: team.leaves, isIn: false, entrantRank: null, rank: null, isProvisional: false };
      if (isLate(team, gw)) { entries.push({ ...base, sharksPoints: null, fplPoints: null, transferCost: null, chipUsed: null, tripleCaptainExtra: 0, benchBoostPoints: 0, note: "Not here yet" }); continue; }

      const joined = team.late ? 4 : 1;
      let chip = null;
      if (gw > joined && r.chance(0.12)) {
        const left = CHIPS.filter((name) => !team.chips[`${name}-${gw < 20 ? 1 : 2}`]);
        if (left.length) { chip = r.pick(left); team.chips[`${chip}-${gw < 20 ? 1 : 2}`] = true; }
      }
      let squad = team.squad;
      let cost = 0;
      if (chip === "freehit") squad = fresh();
      else if (gw > joined) {
        const count = chip === "wildcard" ? r.int(5, 12) : team.moves === 5 ? r.int(0, 9) : r.chance(team.moves % 1 || 1) ? Math.ceil(team.moves) && r.int(team.moves >= 1 ? 1 : 0, Math.ceil(team.moves)) : 0;
        // Sometimes an old friend comes back.
        squad = swap(squad, count);
        const old = team.before && r.chance(0.08) ? team.before.find((p) => !squad.some((q) => q.id === p.id)) : null;
        if (old) squad = squad.map((p, i) => (i === squad.findIndex((q) => q.role === old.role) ? old : p));
        const moved = squad.filter((p) => !team.squad.some((q) => q.id === p.id)).length;
        cost = chip === "wildcard" || team.careful ? 0 : Math.max(0, moved - r.int(1, 3)) * 4;
        if (gw % 4 === 0) team.before = team.squad;
        team.squad = squad;
      }

      // The first of every role play, in a legal shape.
      const [d, m, f] = r.pick([[3, 4, 3], [4, 4, 2], [3, 5, 2], [4, 3, 3], [5, 3, 2], [4, 5, 1]]);
      const rank = (p) => (r.chance(0.75) ? p.quality : r.next());
      const byRole = [1, 2, 3, 4].map((role) => squad.filter((p) => p.role === role).map((p) => [rank(p), p]).sort((a, b) => b[0] - a[0]).map(([, p]) => p));
      const pitch = [1, d, m, f].flatMap((count, i) => byRole[i].slice(0, count));
      const bench = [byRole[0][1], ...squad.filter((p) => p.role > 1 && !pitch.includes(p))];

      if (!team.love || !squad.includes(team.love)) team.love = [...pitch].sort((a, b) => b.fame - a.fame)[0];
      const choose = {
        one: () => team.love, crowd: () => pitch.find((p) => p === crowd) ?? team.love, any: () => r.pick(pitch),
        best: () => [...pitch].sort((a, b) => b.quality - a.quality)[0], odd: () => pitch[r.int(0, 3)],
      }[team.captain]();
      const captain = pitch.includes(choose) ? choose : pitch[pitch.length - 1];
      const vice = r.pick(pitch.filter((p) => p !== captain));

      // Somebody who did not play makes room for the bench: same role only.
      const subs = new Map();
      if (chip !== "bboost") {
        for (const p of [...pitch]) {
          if (score.get(p.id).stats.minutes > 0) continue;
          const at = bench.findIndex((q) => q.role === p.role && score.get(q.id).stats.minutes > 0 && !subs.has(q.id));
          if (at === -1) continue;
          subs.set(bench[at].id, p.id);
          pitch[pitch.indexOf(p)] = bench[at];
          bench[at] = p;
        }
      }
      const played = (p) => score.get(p.id).stats.minutes > 0;
      const doubled = played(captain) ? captain : played(vice) ? vice : captain;
      const extra = chip === "3xc" ? 3 : 2;
      const picks = [...pitch, ...bench].map((p, i) => [
        p.id, i + 1, p === doubled && i < 11 ? extra : i < 11 || chip === "bboost" ? 1 : 0, p === captain ? 1 : p === vice ? 2 : 0, subs.get(p.id) ?? 0,
      ]);
      const total = picks.reduce((sum, [id, position, x]) => sum + (position <= 11 ? score.get(id).points * Math.min(x, 2) : 0), 0) - cost;
      const triple = chip === "3xc" && pitch.includes(doubled) ? score.get(doubled.id).points : 0;
      const boost = chip === "bboost" ? bench.reduce((sum, p) => sum + score.get(p.id).points, 0) : 0;

      saved.push({ entryId: team.entryId, chip, picks });
      entries.push({ ...base, sharksPoints: total, fplPoints: total + cost + triple + boost, transferCost: cost, chipUsed: chip, tripleCaptainExtra: triple, benchBoostPoints: boost, isIn: hasEntries && r.chance(gw === last && r.chance(0.3) ? 0.2 : team.joins) });
    }

    const owned = new Set(saved.flatMap((team) => team.picks.map(([id]) => id)));
    memory.push({ gameweekId: gw, players: [...score.values()].filter((p) => owned.has(p.id)), teams: saved });
    weeks.push({ gameweek: gw, month: months[gw], kickOffs: [], isFinal: true, hasEntries: hasEntries && entries.some((entry) => entry.isIn), entries, zeros: r.chance(0.03) ? [teams[0].entryId] : [] });

    if (gw === last) {
      // In every third season the finished months say who was in their table.
      // Some of those teams have left, and one missed a gameweek.
      if (seed % 3 === 0) {
        for (const week of weeks.filter((item) => item.month !== months[last + 1] || item.gameweek < last && item.month !== months[last])) {
          week.monthIds = week.entries
            .filter((entry) => entry.sharksPoints !== null && (entry.entryId !== teams[1].entryId || week.gameweek % 4))
            .map((entry) => entry.entryId);
        }
      }
      const free = [...score.values()].filter((p) => !owned.has(p.id)).sort((a, b) => b.points - a.points)[0] ?? null;
      const chips = ["wildcard", "freehit", "bboost", "3xc"].flatMap((name) => [
        { name, firstGameweek: name === "wildcard" || name === "freehit" ? 2 : 1, lastGameweek: 19 }, { name, firstGameweek: 20, lastGameweek: 38 },
      ]);
      return { memory: { season: "made up", version: `made-${seed}`, weeks: memory, chips, ignored: free }, weeks, extra: { deadlines, months } };
    }
  }
}
