import type { SeasonMemory, MemoryPlayer } from "../types";
import { addUpSeason, played, type SeasonRow, type StoryWeek } from "../stories/week";

// The whole season so far, worked out from our own saved data. It is only
// data: nothing here calls the web or a database.

export type Player = MemoryPlayer;

// A player in one team in one gameweek.
export interface Mate {
  p: Player;
  // 1 to 11 is the pitch, 12 to 15 is the bench.
  position: number;
  // How often this player counts with OUR rules: 0, 1 or 2.
  times: number;
  isCaptain: boolean;
  isVice: boolean;
  // Came in by an automatic substitution.
  cameIn: boolean;
}

// One team in one finished gameweek.
export interface TeamWeek {
  id: number;
  gw: number;
  score: number;
  // Among all of us in that gameweek.
  place: number;
  cost: number;
  chip: string | null;
  squad: Mate[];
  // The IDs of those 15 players.
  has: Set<number>;
  pitch: Mate[];
  bench: Mate[];
  // The captain they picked, and the player who got the double points.
  captain: Mate;
  doubled: Mate | null;
}

export interface Moves {
  ins: Mate[];
  // null: we do not know what this player did, because none of us had him.
  outs: { p: Player; points: number | null }[];
  isWildcard: boolean;
}

export interface Extra {
  deadlines: { id: number; deadlineTime: string }[];
  months: Record<number, string>;
}

export const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);
export const percent = (part: number, whole: number) => Math.round((part * 100) / whole);
export const worth = (mate: Mate) => mate.p.points * mate.times;
// What the pitch shows next to his name: the captain counts twice there.
export const shown = (mate: Mate) => mate.p.points * (mate.times === 2 ? 2 : 1);
export const isDoubled = (mate: Mate) => mate.times === 2;
export const stat = (player: Player, name: string) => player.stats[name] ?? 0;
export const minutes = (player: Player) => stat(player, "minutes");
const isTemporary = (week: TeamWeek) => week.chip === "freehit";

export class Season {
  readonly memory: SeasonMemory;
  readonly extra: Extra;
  readonly weeks: StoryWeek[];
  readonly players = new Map<number, Map<number, Player>>();
  readonly teams = new Map<number, Map<number, TeamWeek>>();
  readonly tables = new Map<number, SeasonRow[]>();
  readonly last: number;

  constructor(memory: SeasonMemory, weeks: StoryWeek[], extra: Extra) {
    this.memory = memory;
    this.extra = extra;
    this.weeks = weeks.filter((week) => week.isFinal).sort((a, b) => a.gameweek - b.gameweek);

    for (const { gameweekId, players, teams } of memory.weeks) {
      const board = this.weeks.find((week) => week.gameweek === gameweekId);
      if (!board) continue;

      const known = new Map(players.map((player) => [player.id, player]));
      const scores = board.entries.filter(played);
      const found = new Map<number, TeamWeek>();

      for (const team of teams) {
        // Who started fresh later has a new season, so the old weeks are over.
        if (board.zeros.includes(team.entryId)) continue;
        const entry = scores.find((item) => item.entryId === team.entryId);
        const week = entry && makeTeam(team, known, gameweekId, entry.sharksPoints!, entry.transferCost ?? 0);
        if (!week) continue;
        week.place = 1 + scores.filter((other) => other.sharksPoints! > week.score).length;
        found.set(team.entryId, week);
      }

      this.players.set(gameweekId, known);
      this.teams.set(gameweekId, found);
    }

    // Every gameweek must be there, or "all season" would not be true.
    let last = 0;
    while (this.teams.get(last + 1)?.size && this.weeks[last]?.gameweek === last + 1) last++;
    this.last = last;
    for (let gw = 1; gw <= last; gw++) this.tables.set(gw, addUpSeason(this.weeks.slice(0, gw)));
  }
}

function makeTeam(
  team: SeasonMemory["weeks"][number]["teams"][number], players: Map<number, Player>, gw: number, score: number, cost: number,
): TeamWeek | null {
  const squad: Mate[] = [];

  for (const [id, position, multiplier, armband, cameInFor] of team.picks) {
    const p = players.get(id);
    if (!p) return null;
    squad.push({
      p, position, times: position <= 11 ? Math.min(multiplier, 2) : 0,
      isCaptain: armband === 1, isVice: armband === 2, cameIn: cameInFor > 0,
    });
  }

  const captain = squad.find((mate) => mate.isCaptain);
  // The players must give the score of the table. If not, we tell no stories
  // about this team in this gameweek.
  if (squad.length !== 15 || !captain || sum(squad.map(worth)) - cost !== score) return null;

  return {
    id: team.entryId, gw, score, place: 0, cost, chip: team.chip, squad, captain, has: new Set(squad.map((mate) => mate.p.id)),
    pitch: squad.filter((mate) => mate.position <= 11),
    bench: squad.filter((mate) => mate.position > 11),
    doubled: squad.find((mate) => mate.times === 2) ?? null,
  };
}

function remember<T>(map: Map<number, T>, key: number, make: () => T): T {
  const known = map.get(key);
  if (known !== undefined) return known;
  const value = make();
  map.set(key, value);
  return value;
}

// The season as it was after one gameweek. A later gameweek never changes what
// was true before.
export class Facts {
  readonly season: Season;
  readonly g: number;
  // Every team that played this gameweek and is still with us.
  readonly ids: number[];
  readonly weeks: StoryWeek[];
  private readonly remembered = new Map<string, unknown>();
  private readonly weeksOf = new Map<number, TeamWeek[]>();
  private readonly averages = new Map<number, number>();
  private readonly ownersOf = new Map<number, Map<number, TeamWeek[]>>();

  constructor(season: Season, g: number) {
    this.season = season;
    this.g = g;
    this.weeks = season.weeks.slice(0, g);
    const left = new Set(this.weeks[g - 1].entries.filter((entry) => entry.hasLeft).map((entry) => entry.entryId));
    this.ids = Array.from(season.teams.get(g)!.keys()).filter((id) => !left.has(id));
  }

  // Many stories need the same thing, so we work it out once.
  once<T>(key: string, make: () => T): T {
    if (!this.remembered.has(key)) this.remembered.set(key, make());
    return this.remembered.get(key) as T;
  }

  at = (id: number, gw = this.g): TeamWeek | undefined => this.season.teams.get(gw)?.get(id);
  now = (id: number): TeamWeek => this.at(id)!;

  // Every gameweek of this team so far, oldest first.
  all = (id: number): TeamWeek[] =>
    remember(this.weeksOf, id, () => this.weeks.flatMap((week) => this.at(id, week.gameweek) ?? []));

  // true when we have this team from gameweek 1 until now, without a hole.
  isWhole = (id: number) => this.all(id).length === this.g;

  // How many gameweeks in a row this was true, ending with this one.
  streak(id: number, test: (week: TeamWeek) => boolean): number {
    let count = 0;
    for (let gw = this.g; gw > 0; gw--) {
      const week = this.at(id, gw);
      if (!week || !test(week)) break;
      count++;
    }
    return count;
  }

  // Without the Free Hit weeks: those 15 players leave again.
  real = (id: number): TeamWeek[] => this.once(`real-${id}`, () => this.all(id).filter((week) => !isTemporary(week)));

  player = (id: number, gw = this.g): Player | undefined => this.season.players.get(gw)?.get(id);
  playersNow = (): Player[] => this.once("players", () => {
    const owned = new Set(this.ids.flatMap((id) => this.now(id).squad.map((mate) => mate.p.id)));
    return Array.from(this.season.players.get(this.g)!.values()).filter((player) => owned.has(player.id));
  });

  // The teams that had this player.
  owners = (player: number, gw = this.g): TeamWeek[] =>
    (remember(this.ownersOf, gw, () => {
      const found = new Map<number, TeamWeek[]>();
      for (const id of this.ids) {
        const week = this.at(id, gw);
        week?.squad.forEach(({ p }) => {
          const list = found.get(p.id);
          if (list) list.push(week);
          else found.set(p.id, [week]);
        });
      }
      return found;
    })).get(player) ?? [];

  // The teams that had this player on the pitch.
  users = (player: number, gw = this.g) => this.owners(player, gw).filter((week) => week.pitch.some((mate) => mate.p.id === player));

  rows = (gw = this.g): SeasonRow[] => this.season.tables.get(gw) ?? [];
  row = (id: number, gw = this.g) => this.rows(gw).find((row) => row.entryId === id);
  // The place in the season after a gameweek.
  place = (id: number, gw = this.g): number | null => this.row(id, gw)?.rank ?? null;
  total = (id: number, gw = this.g): number => this.row(id, gw)?.points ?? 0;

  // Our average in one gameweek.
  average = (gw = this.g): number =>
    remember(this.averages, gw, () => {
      const scores = Array.from(this.season.teams.get(gw)!.values(), (week) => week.score);
      return sum(scores) / scores.length;
    });

  // Who came and who went before this gameweek. null when we cannot tell.
  moves = (id: number, gw = this.g): Moves | null =>
    this.once(`moves-${id}-${gw}`, () => {
      const week = this.at(id, gw);
      const before = this.real(id).filter((item) => item.gw < gw).pop();
      // A hole means that we do not know what happened in between.
      const isNext = before && this.all(id).filter((item) => item.gw > before.gw && item.gw < gw).length === gw - before.gw - 1;
      if (!week || !before || !isNext || isTemporary(week)) return null;

      const { has: had } = before;
      const { has } = week;
      return {
        ins: week.squad.filter((mate) => !had.has(mate.p.id)),
        outs: before.squad
          .filter((mate) => !has.has(mate.p.id))
          .map(({ p }) => ({ p: this.player(p.id, gw) ?? p, points: this.player(p.id, gw)?.points ?? null })),
        isWildcard: week.chip === "wildcard",
      };
    });

  // The captain most of us picked. null when two players share that.
  favourite = (gw = this.g): { p: Player; count: number; of: number } | null =>
    this.once(`favourite-${gw}`, () => {
      const counts = new Map<number, { p: Player; count: number }>();
      const weeks = this.ids.flatMap((id) => this.at(id, gw) ?? []);
      for (const { captain } of weeks) counts.set(captain.p.id, { p: captain.p, count: (counts.get(captain.p.id)?.count ?? 0) + 1 });
      const [first, second] = Array.from(counts.values()).sort((a, b) => b.count - a.count);
      return first && first.count > (second?.count ?? 0) ? { ...first, of: weeks.length } : null;
    });

  // How many players two teams have in common.
  shared = (a: number, b: number, gw = this.g): number => {
    const [one, two] = [this.at(a, gw), this.at(b, gw)];
    if (!one || !two) return 0;
    let count = 0;
    one.has.forEach((id) => (count += two.has.has(id) ? 1 : 0));
    return count;
  };

  // Every gameweek where both teams played.
  meetings = (a: number, b: number): { gw: number; a: number; b: number }[] =>
    this.once(`meet-${a}-${b}`, () =>
      this.all(a).flatMap((week) => {
        const other = this.at(b, week.gw);
        return other ? [{ gw: week.gw, a: week.score, b: other.score }] : [];
      }));

  // All pairs, both ways around.
  pairs = <T>(make: (a: number, b: number) => T | null): T[] =>
    this.ids.flatMap((a) => this.ids.flatMap((b) => (a === b ? [] : (make(a, b) ?? []))));

  month = (gw: number) => this.season.extra.months[gw] ?? "";
  deadline = (gw: number) => this.season.extra.deadlines.find((item) => item.id === gw)?.deadlineTime ?? null;

  // What one player gave this team in these gameweeks, by our rules.
  gave = (id: number, player: number, weeks?: TeamWeek[]): number => {
    if (!weeks) return this.givenBy(id).get(player) ?? 0;
    let points = 0;
    for (const week of weeks) {
      const mate = week.has.has(player) ? week.squad.find((item) => item.p.id === player) : undefined;
      if (mate) points += worth(mate);
    }
    return points;
  };

  // Did he count twice for this team in one of these gameweeks?
  led = (id: number, player: number, weeks = this.all(id)): number =>
    weeks.some((week) => week.doubled?.p.id === player) ? 1 : 0;

  // What every player gave this team so far.
  private givenBy = (id: number): Map<number, number> =>
    this.once(`given-${id}`, () => {
      const found = new Map<number, number>();
      for (const { squad } of this.all(id)) for (const mate of squad) found.set(mate.p.id, (found.get(mate.p.id) ?? 0) + worth(mate));
      return found;
    });
}

// The most points these 15 players could give, with the same captain. The
// captain stays, because FPL does not change that either.
export function bestEleven(week: TeamWeek): number {
  const doubled = week.doubled;
  const rest = week.squad.filter((mate) => mate !== doubled).sort((a, b) => b.p.points - a.p.points);
  const chosen: Mate[] = [];
  const count = (role: number) => chosen.filter((mate) => mate.p.role === role).length + (doubled?.p.role === role ? 1 : 0);
  const size = () => chosen.length + (doubled ? 1 : 0);

  // First what every team must have: a goalkeeper, 3 defenders, 2 midfielders and a forward.
  for (const [role, least] of [[1, 1], [2, 3], [3, 2], [4, 1]]) {
    for (const mate of rest) if (mate.p.role === role && count(role) < least) chosen.push(mate);
  }
  for (const mate of rest) if (size() < 11 && mate.p.role !== 1 && !chosen.includes(mate)) chosen.push(mate);

  return sum(chosen.map((mate) => mate.p.points)) + (doubled ? doubled.p.points * 2 : 0);
}

// The team when one player on the bench plays instead of one on the pitch.
export function bestSwap(week: TeamWeek): { p: Player; out: Player; gain: number } | null {
  const count = (role: number) => week.pitch.filter((mate) => mate.p.role === role).length;
  const least = [0, 1, 3, 2, 1];
  const swaps = week.bench.flatMap((bench) =>
    week.pitch
      .filter((mate) => mate !== week.doubled && (mate.p.role === bench.p.role
        || (mate.p.role !== 1 && bench.p.role !== 1 && count(mate.p.role) > least[mate.p.role])))
      .map((mate) => ({ p: bench.p, out: mate.p, gain: bench.p.points - mate.p.points })));
  return swaps.sort((a, b) => b.gain - a.gain)[0] ?? null;
}
