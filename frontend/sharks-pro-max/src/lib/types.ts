// Types that mirror the existing backend API contract exactly.
// Do not add fields here that the backend does not actually return.

export interface Gameweek {
  id: number;
  name: string;
  deadlineTime: string;
}

export interface FplLeagueManager {
  entryId: number;

  managerName: string;

  teamName: string;
}

// How a score was worked out:
// fplPoints - transferCost - tripleCaptainExtra - benchBoostPoints
// null means FPL has not given us the data yet.
export interface ScoreBreakdown {
  fplPoints: number | null;
  transferCost: number | null;
  tripleCaptainExtra: number | null;
  benchBoostPoints: number | null;
  sharksPoints: number | null;
}

export interface LeaderboardEntry extends ScoreBreakdown {
  entryId: number;
  managerName: string;
  teamName: string;

  // Place among everybody in this table.
  rank: number | null;

  // Played that week, but is no longer a member.
  hasLeft: boolean;

  // Is this person in for the gameweek, and their place among those people.
  isIn: boolean;
  entrantRank: number | null;

  chipUsed: string | null;

  // true until FPL marks the gameweek final.
  isProvisional: boolean;

  note: string | null;
}

export interface GameweekLeaderboard {
  gameweekId: number;

  lastUpdated: string | null;

  isProvisional: boolean;

  // true when FPL is down and we show what we saved before.
  isSavedCopy: boolean;

  hasEntries: boolean;

  // Entry IDs. More than one means a tie.
  winners: number[];
  winnerIsFinal: boolean;

  entries: LeaderboardEntry[];
}

// A month or the whole season.
export interface PeriodLeaderboard {
  title: string;
  firstGameweek: number;
  lastGameweek: number;
  lastUpdated: string | null;
  isProvisional: boolean;
  isSavedCopy: boolean;
  // true when the last gameweek of this month is final.
  isMonthFinal: boolean;
  months: string[];
  entries: PeriodEntry[];
}

export interface PeriodEntry {
  entryId: number;
  managerName: string;
  teamName: string;
  rank: number | null;
  sharksPoints: number | null;
  note: string | null;
  // Only in a finished month: was in this table, but is no longer a member.
  hasLeft: boolean;
  // Only in a finished month: the gameweeks that counted as 0 for this team.
  // null while the table can still change.
  zeroGameweeks: number[] | null;
}

export interface Member {
  entryId: number;
  managerName: string;
  teamName: string;
  season: string;
  seasonPoints: number | null;
  seasonRank: number | null;
  memberCount: number;
  lastUpdated: string | null;
  isSavedCopy: boolean;
  weeks: MemberWeek[];
}

export interface MemberWeek extends ScoreBreakdown {
  gameweekId: number;
  chipUsed: string | null;
  captainName: string | null;
  isProvisional: boolean;
  note: string | null;
  seasonRank: number | null;
  rankChange: number | null;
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

// Admin pages

// Who is in for the gameweek that has not started yet, by team name.
export interface NextEntries {
  // null after the last gameweek of the season.
  gameweekId: number | null;
  deadline: string | null;
  // When an admin last saved the list. null while nobody is in.
  changedAt: string | null;
  teams: TeamIn[];
}

export interface TeamIn {
  entryId: number;
  teamName: string;
  managerName: string;
}

export interface AdminMember {
  id: string;
  entryId: number;
  managerName: string;
  teamName: string;
  status: "pending" | "approved" | "removed";
  joinedGameweek: number | null;
  requestedAt: string | null;
  approvedAt: string | null;
  removedAt: string | null;
  // Not in our league on FPL any more. false when we are not sure.
  hasLeftFplLeague: boolean;
  // The first gameweek that counts in this season.
  countsFrom: number | null;
  // The weeks before countsFrom stay 0, because an admin started them fresh.
  startedFresh: boolean;
}

export interface EntryPerson {
  id: string;
  entryId: number;
  managerName: string;
  teamName: string;
  isIn: boolean;
}

export interface EntryList {
  gameweekId: number;
  deadline: string;
  isAfterDeadline: boolean;
  lastChangedAt: string | null;
  lastLateChangeAt: string | null;
  people: EntryPerson[];
}

export interface SavedGameweek {
  gameweekId: number;
  // Scores.
  saved: number;
  missing: number;
  pitchesMissing: number;
}

// What FPL changed in a gameweek after we saved it.
export interface Correction {
  gameweekId: number;
  lines: { name: string; saved: number; now: number }[];
}

// The winners page. See WinnersDto in the API.

export interface Winners {
  season: string;
  // false for older seasons, which have no gameweek pages any more.
  isCurrent: boolean;
  seasons: string[];
  gameweeks: GameweekWinner[];
  // Only finished months.
  months: MonthWinner[];
  mostWins: WinnerTeam[];
  mostWinsCount: number;
}

export interface WinnerTeam extends TeamIn {
  hasLeft: boolean;
}

export interface GameweekWinner {
  gameweekId: number;
  month: string;
  // 0 means that nobody wrote down who was in.
  teamsIn: number;
  // Empty when we do not know. More than one is a shared win.
  winners: WinnerTeam[];
  points: number | null;
  gap: number | null;
}

export interface MonthWinner {
  name: string;
  firstGameweek: number;
  lastGameweek: number;
  winners: WinnerTeam[];
  points: number;
  gap: number | null;
}

// Between two seasons, when there is no table yet.
export interface SeasonBreak {
  lastSeason: string;
  newSeason: string;
  firstDeadline: string | null;
  top: (WinnerTeam & { rank: number; points: number })[];
}

// Live stories: everything from one moment. See LiveDto in the API.

export type LivePhase = "after" | "before" | "locked" | "live" | "between" | "done";

export interface LiveSnapshot {
  gameweekId: number;
  phase: LivePhase;
  updatedAt: string;
  // true when FPL is down and this is the last answer the API kept.
  isOld: boolean;
  refreshSeconds: number;
  nextGameweekId: number | null;
  nextDeadline: string | null;
  // The same board as the gameweek table.
  board: GameweekLeaderboard;
  teams: LiveTeam[];
  players: LivePlayer[];
  matches: LiveMatch[];
}

export interface LiveTeam {
  entryId: number;
  chip: string | null;
  picks: LivePick[];
  pointsBeforeToday: number | null;
}

export interface LivePick {
  playerId: number;
  position: number;
  multiplier: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
}

export interface LivePlayer {
  id: number;
  name: string;
  club: string;
  role: number;
  points: number;
  status: string;
  chance: number | null;
  matches: { matchId: number; points: number; stats: Record<string, number> }[];
}

export interface LiveMatch {
  id: number;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  kickoffTime: string | null;
  state: "waiting" | "playing" | "over";
}

// The pitch and the compare page. See TeamsDto in the API.

export interface TeamsAnswer {
  gameweekId: number;
  // The newest gameweek with teams. Later ones are secret until the deadline.
  latestGameweekId: number;
  isFinal: boolean;
  updatedAt: string;
  // null when nothing changes any more.
  refreshSeconds: number | null;
  nextGameweekId: number | null;
  nextDeadline: string | null;
  teams: Team[];
}

export interface Team {
  entryId: number;
  teamName: string;
  managerName: string;
  // Why there is no team. Otherwise null.
  note: string | null;
  // The same score as in the table.
  sharksPoints: number | null;
  transferCost: number;
  chip: string | null;
  // true when the players minus the transfer cost are exactly sharksPoints.
  addsUp: boolean;
  players: TeamPlayer[];
  subs: { inId: number; outId: number }[];
}

// How many of our teams had each player in one gameweek, also on the bench.
export interface Owners {
  gameweekId: number;
  teamCount: number;
  // By player ID.
  owners: Record<number, number>;
}

export interface TeamPlayer {
  id: number;
  name: string;
  club: string;
  clubCode: string;
  // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
  role: number;
  // 12 to 15 is the bench.
  position: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
  // How often this player counts with our rules: 0, 1 or 2.
  times: number;
  // Points for one time.
  points: number;
  matches: TeamPlayerMatch[];
}

export interface TeamPlayerMatch {
  matchId: number;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  kickoffTime: string | null;
  state: "waiting" | "playing" | "over";
  minutes: number;
  reasons: { name: string; count: number; points: number }[];
}

// Every saved team of the season, for the season stories. See SeasonMemoryDto
// in the API.

export interface SeasonMemoryVersion {
  season: string;
  gameweekId: number;
  version: string;
}

export interface SeasonMemory {
  season: string;
  version: string;
  weeks: {
    gameweekId: number;
    // Everybody that at least one of us had.
    players: MemoryPlayer[];
    // A pick: player ID, position, multiplier, armband (1 captain, 2 vice) and
    // the ID of the player whose place he took.
    teams: { entryId: number; chip: string | null; picks: number[][] }[];
  }[];
  // Empty when FPL did not tell us.
  chips: { name: string; firstGameweek: number; lastGameweek: number }[];
  // The best player of the newest gameweek that none of us had.
  ignored: MemoryPlayer | null;
}

export interface MemoryPlayer {
  id: number;
  name: string;
  club: string;
  // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
  role: number;
  points: number;
  // Counts with FPL's names, such as goals_scored.
  stats: Record<string, number>;
  matches: { home: string; away: string; kickoffTime: string | null; points: number }[];
}
