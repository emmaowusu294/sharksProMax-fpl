import type { Team, TeamPlayer, TeamPlayerMatch } from "../types";

const BENCH = 12;

export const isOnBench = (player: TeamPlayer) => player.position >= BENCH;

// What a player gives this team: points times 0, 1 or 2.
export const countPoints = (player: TeamPlayer) => player.points * player.times;

export const sumPitch = (team: Team) =>
  team.players.reduce((sum, player) => sum + countPoints(player), 0);

export const sumBench = (team: Team) =>
  team.players.filter(isOnBench).reduce((sum, player) => sum + player.points, 0);

// Goalkeeper, defenders, midfielders, forwards. An empty line is left out.
export function getLines(team: Team): TeamPlayer[][] {
  const pitch = team.players.filter((player) => !isOnBench(player));
  // Role 0 is a player FPL no longer lists. He must not disappear.
  return [1, 2, 3, 4, 0]
    .map((role) => pitch.filter((player) => player.role === role))
    .filter((line) => line.length > 0);
}

export const getFormation = (team: Team) =>
  getLines(team)
    .slice(1)
    .map((line) => line.length)
    .join("-");

export type PlayerState = "playing" | "waiting" | "over" | "none";

// "waiting" only before his first match. With two matches in one gameweek he
// already has points after the first one.
export function getState(player: TeamPlayer): PlayerState {
  const { matches } = player;

  if (matches.length === 0) return "none";
  if (matches.some((match) => match.state === "playing" && match.minutes > 0)) return "playing";
  if (matches.every((match) => match.state === "waiting")) return "waiting";
  return "over";
}

// true when at least one of the players has started a match.
export const hasStarted = (team: Team) =>
  team.players.some((player) => ["playing", "over"].includes(getState(player)));

export const getNextMatch = (player: TeamPlayer): TeamPlayerMatch | null =>
  player.matches.find((match) => match.state === "waiting") ?? null;

// "Sat 15:00" in the visitor's own time.
export function formatKickOff(time: string | null): string {
  if (!time) return "No date";

  const date = new Date(time);
  const day = date.toLocaleDateString("en-GB", { weekday: "short" });
  return `${day} ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

// The letters on a shirt. The C goes to the player who really counts twice.
export function getBadge(player: TeamPlayer, team: Team): "C" | "V" | null {
  const doubled = team.players.find((item) => item.times === 2);

  if (doubled ? player.id === doubled.id : player.isCaptain) return "C";
  return player.isViceCaptain ? "V" : null;
}

// What the chip or FPL did to this team, in short sentences.
export function explainTeam(team: Team, isFinal: boolean): string[] {
  const lines: string[] = [];
  const find = (id: number) => team.players.find((player) => player.id === id);
  const captain = team.players.find((player) => player.isCaptain);
  const doubled = team.players.find((player) => player.times === 2);

  if (team.chip === "3xc") {
    lines.push("Triple Captain was played. With our rules the captain counts twice.");
  }

  if (team.chip === "bboost") {
    lines.push(`Bench Boost was played. With our rules the bench does not count (${points(sumBench(team))}).`);
  }

  if (captain && doubled && doubled !== captain) {
    lines.push(`${captain.name} did not play, so ${doubled.name} was captain and counts twice.`);
  } else if (captain && !doubled && isFinal) {
    lines.push("The captain and the vice-captain did not play, so nobody counts twice.");
  }

  for (const { inId, outId } of team.subs) {
    lines.push(`${find(inId)?.name ?? "A player"} came in for ${find(outId)?.name ?? "a player"}, who did not play.`);
  }

  return lines;
}

export const points = (count: number) => `${count} ${Math.abs(count) === 1 ? "point" : "points"}`;

const REASONS: Record<string, [one: string, more: string]> = {
  minutes: ["minute", "minutes"],
  goals_scored: ["goal", "goals"],
  assists: ["assist", "assists"],
  clean_sheets: ["Clean sheet", "Clean sheets"],
  goals_conceded: ["goal against", "goals against"],
  own_goals: ["own goal", "own goals"],
  penalties_saved: ["penalty saved", "penalties saved"],
  penalties_missed: ["penalty missed", "penalties missed"],
  yellow_cards: ["Yellow card", "Yellow cards"],
  red_cards: ["Red card", "Red cards"],
  saves: ["save", "saves"],
  bonus: ["Bonus", "Bonus"],
  defensive_contribution: ["defensive action", "defensive actions"],
  other: ["Other points from FPL", "Other points from FPL"],
};

// Things that happen once need no number, so "Clean sheet" and not "1 Clean sheet".
const NO_COUNT = ["clean_sheets", "yellow_cards", "red_cards", "bonus", "other"];

export function nameReason({ name, count }: { name: string; count: number }): string {
  // A new word from FPL is still readable: "big_chances" becomes "big chances".
  const [one, more] = REASONS[name] ?? [name.replace(/_/g, " "), name.replace(/_/g, " ")];
  const word = count === 1 ? one : more;

  return NO_COUNT.includes(name) ? word : `${count} ${word}`;
}
