import type { PeriodLeaderboard, Team, TeamPlayer } from "../types";
import { countPoints, isOnBench } from "./team";

// One player next to the two teams. null means that team does not have him.
export interface CompareRow {
  player: TeamPlayer;
  a: TeamPlayer | null;
  b: TeamPlayer | null;
  pointsA: number;
  pointsB: number;
}

export interface Comparison {
  // Players who count more for one team than for the other.
  different: CompareRow[];
  // Players who count the same for both.
  same: CompareRow[];
  // Players who count for nobody, because they are only on a bench.
  bench: CompareRow[];
  // Team A minus team B. null when a score is missing.
  gap: number | null;
  // The same gap, added up from the differences and the transfer costs.
  sum: number;
  // false when a pitch does not match the table. Then we hide the sum.
  addsUp: boolean;
}

export function compareTeams(a: Team, b: Team): Comparison {
  const rows = new Map<number, CompareRow>();

  for (const player of a.players) {
    rows.set(player.id, { player, a: player, b: null, pointsA: countPoints(player), pointsB: 0 });
  }

  for (const player of b.players) {
    const row = rows.get(player.id) ?? { player, a: null, b: null, pointsA: 0, pointsB: 0 };
    rows.set(player.id, { ...row, b: player, pointsB: countPoints(player) });
  }

  const different: CompareRow[] = [];
  const same: CompareRow[] = [];
  const bench: CompareRow[] = [];

  for (const row of rows.values()) {
    const timesA = row.a?.times ?? 0;
    const timesB = row.b?.times ?? 0;

    // We look at how often he counts, not at the points. So a captain who only
    // one team has is a difference, even while he has 0 points.
    if (timesA !== timesB) different.push(row);
    else if (timesA > 0) same.push(row);
    else if (isStarter(row.a) || isStarter(row.b)) same.push(row);
    else bench.push(row);
  }

  const byPoints = (x: CompareRow, y: CompareRow) => weigh(y) - weigh(x) || x.player.name.localeCompare(y.player.name);
  different.sort(byPoints);
  same.sort((x, y) => y.pointsA - x.pointsA || x.player.name.localeCompare(y.player.name));
  bench.sort((x, y) => y.player.points - x.player.points || x.player.name.localeCompare(y.player.name));

  const sum =
    different.reduce((total, row) => total + row.pointsA - row.pointsB, 0) - a.transferCost + b.transferCost;
  const gap = a.sharksPoints === null || b.sharksPoints === null ? null : a.sharksPoints - b.sharksPoints;
  const isRight = (team: Team) => team.addsUp || (team.players.length === 0 && team.sharksPoints === 0);

  return { different, same, bench, gap, sum, addsUp: isRight(a) && isRight(b) && sum === gap };
}

const isStarter = (player: TeamPlayer | null) => player !== null && !isOnBench(player);

// How much he helps one of the teams. A captain both teams have only gives the
// extra points.
const weigh = (row: CompareRow) =>
  row.a && row.b && row.a.times > 0 && row.b.times > 0
    ? Math.abs(row.pointsA - row.pointsB)
    : row.pointsA + row.pointsB;

// The team with the nearest season score. With two just as near, the one above.
export function findRival(season: PeriodLeaderboard, meId: number): number | null {
  const me = season.entries.find((entry) => entry.entryId === meId);
  const mine = me?.sharksPoints ?? null;
  if (mine === null) return null;

  const others = season.entries
    .filter((entry) => entry.entryId !== meId && entry.sharksPoints !== null)
    .map((entry) => ({ id: entry.entryId, gap: entry.sharksPoints! - mine }))
    .sort((x, y) => Math.abs(x.gap) - Math.abs(y.gap) || y.gap - x.gap);

  return others[0]?.id ?? null;
}
