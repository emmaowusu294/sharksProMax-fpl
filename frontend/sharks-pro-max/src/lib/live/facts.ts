import { addUpSeason, bestFirst, makeNames, placeOf, type SeasonRow, type StoryWeek } from "../stories/week";
import type {
  LeaderboardEntry,
  LiveMatch,
  LivePick,
  LivePlayer,
  LiveSnapshot,
  LiveTeam,
} from "../types";

// A player in somebody's team, with what they are worth by OUR rules.
export interface Owned {
  player: LivePlayer;
  pick: LivePick;
  // On the pitch, so not on the bench.
  plays: boolean;
  // 1, or 2 for the captain. Never 3, because we count a captain twice.
  times: number;
  // points x times. 0 for the bench.
  worth: number;
}

export interface Side {
  entry: LeaderboardEntry;
  team: LiveTeam;
  name: string;
  points: number;
  squad: Owned[];
  // The players on the pitch who still have to start a match.
  left: Owned[];
  captain: Owned;
  benchPoints: number;
}

export interface LiveFacts {
  live: LiveSnapshot;
  now: number;
  weeks: StoryWeek[];
  season: SeasonRow[];
  // Everybody whose team we know, best first.
  everyone: Side[];
  // Only the teams that are in, or everybody while that is not known.
  race: Side[];
  me: Side | null;
  hasStarted: boolean;
  // The day of the newest match that has started, as "2026-12-20".
  today: string | null;
  name: (entryId: number) => string;
  side: (entryId: number) => Side | undefined;
  ownersOf: (playerId: number) => { side: Side; owned: Owned }[];
  count: (player: LivePlayer, stat: string) => number;
  hasToPlay: (player: LivePlayer) => boolean;
  isDone: (player: LivePlayer) => boolean;
  isPlaying: (player: LivePlayer) => boolean;
  // The newest match of this player that has started.
  lastMatch: (player: LivePlayer) => LiveMatch | undefined;
}

export const dayOf = (time: string) => time.slice(0, 10);

export function gatherLiveFacts(
  live: LiveSnapshot,
  weeks: StoryWeek[],
  meId: number | null,
  now: number,
  // false: use the name of my team and not "you", for a flyer that others read.
  saysYou = true,
): LiveFacts {
  const players = new Map(live.players.map((player) => [player.id, player]));
  const name = makeNames(live.board.entries, saysYou ? meId : null);

  const matchesOf = (player: LivePlayer) =>
    live.matches.filter((match) => match.home === player.club || match.away === player.club);
  const hasToPlay = (player: LivePlayer) =>
    matchesOf(player).some((match) => match.state === "waiting");

  const makeSide = (team: LiveTeam): Side | null => {
    const entry = live.board.entries.find((item) => item.entryId === team.entryId);
    if (!entry || entry.sharksPoints === null || entry.fplPoints === null) return null;

    const squad: Owned[] = [];
    for (const pick of team.picks) {
      const player = players.get(pick.playerId);
      if (!player) return null;
      const plays = pick.position <= 11;
      const times = Math.min(pick.multiplier, 2);
      squad.push({ player, pick, plays, times, worth: plays ? player.points * times : 0 });
    }

    // The table must say the same as the players. If not, we tell no stories
    // about this team.
    const total = squad.reduce((sum, item) => sum + item.worth, 0) - (entry.transferCost ?? 0);
    const captain = squad.find((item) => item.pick.multiplier > 1) ?? squad.find((item) => item.pick.isCaptain);
    if (total !== entry.sharksPoints || !captain) return null;

    return {
      entry,
      team,
      name: name(entry.entryId),
      points: entry.sharksPoints,
      squad,
      left: squad.filter((item) => item.plays && hasToPlay(item.player)),
      captain,
      benchPoints: squad.filter((item) => !item.plays).reduce((sum, item) => sum + item.player.points, 0),
    };
  };

  const everyone = live.teams
    .map(makeSide)
    .filter((side): side is Side => side !== null)
    .sort((a, b) => b.points - a.points || a.entry.teamName.localeCompare(b.entry.teamName));

  const started = live.matches.filter((match) => match.state !== "waiting" && match.kickoffTime);
  const lastMatch = (player: LivePlayer) =>
    matchesOf(player).filter((match) => match.state !== "waiting").pop();

  return {
    live,
    now,
    weeks,
    season: addUpSeason(weeks.filter((week) => week.isFinal)),
    everyone,
    race: live.board.hasEntries ? everyone.filter((side) => side.entry.isIn) : everyone,
    me: everyone.find((side) => side.entry.entryId === meId) ?? null,
    hasStarted: started.length > 0,
    today: started.map((match) => dayOf(match.kickoffTime!)).sort().pop() ?? null,
    name,
    side: (entryId) => everyone.find((side) => side.entry.entryId === entryId),
    ownersOf: (playerId) =>
      everyone.flatMap((side) => {
        const owned = side.squad.find((item) => item.player.id === playerId);
        return owned ? [{ side, owned }] : [];
      }),
    count: (player, stat) => player.matches.reduce((sum, match) => sum + (match.stats[stat] ?? 0), 0),
    hasToPlay,
    isDone: (player) => {
      const own = matchesOf(player);
      return own.length > 0 && own.every((match) => match.state === "over");
    },
    isPlaying: (player) => matchesOf(player).some((match) => match.state === "playing"),
    lastMatch,
  };
}

// Someone's place among a group, by our points.
export const placeIn = (group: Side[], side: Side) =>
  1 + group.filter((other) => other.points > side.points).length;

// The places of everybody before the first match of today.
export function placesBeforeToday(facts: LiveFacts): Map<number, number> | null {
  const known = facts.everyone.filter((side) => side.team.pointsBeforeToday !== null);
  if (known.length === 0 || known.length < facts.everyone.length) return null;

  return new Map(
    known.map((side) => [
      side.entry.entryId,
      1 + known.filter((other) => other.team.pointsBeforeToday! > side.team.pointsBeforeToday!).length,
    ]),
  );
}

export { bestFirst, placeOf };
