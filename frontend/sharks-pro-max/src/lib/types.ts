// Types that mirror the existing backend API contract exactly.
// Do not add fields here that the backend does not actually return.

export interface Gameweek {
  id: number;
  name: string;
}

export interface FplLeagueManager {
  entryId: number;

  managerName: string;

  teamName: string;
}

export interface LeaderboardEntry {
  entryId: number;
  managerName: string;
  teamName: string;

  // null means FPL has not given us the data yet.
  rank: number | null;
  chipUsed: string | null;

  // How the score was worked out:
  // fplPoints - transferCost - tripleCaptainExtra - benchBoostPoints
  fplPoints: number | null;
  transferCost: number | null;
  tripleCaptainExtra: number | null;
  benchBoostPoints: number | null;
  sharksPoints: number | null;

  // true until FPL marks the gameweek final.
  isProvisional: boolean;
}

export interface GameweekLeaderboard {
  gameweekId: number;

  lastUpdated: string;

  isProvisional: boolean;

  entries: LeaderboardEntry[];
}

export interface FixtureEvent {
  type: "goal" | "own_goal" | "assist";
  playerId: number;
  playerName: string;
  playerImageUrl: string;
  teamId: number;
  minute: number;
}

export interface Fixture {
  id: number;
  gameweek: number;

  homeTeamId: number;
  homeTeamName: string;
  homeTeamShortName: string;
  homeTeamBadgeUrl: string;

  awayTeamId: number;
  awayTeamName: string;
  awayTeamShortName: string;
  awayTeamBadgeUrl: string;

  homeScore: number | null;
  awayScore: number | null;

  kickoffTime: string | null;

  started: boolean;
  finished: boolean;
  finishedProvisional: boolean;
  minutes: number;

  events: FixtureEvent[];
}

// Admin login

export interface AdminLoginPayload {
  accessCode: string;
}

export interface AdminAuthResponse {
  success: boolean;
  message: string;
}
