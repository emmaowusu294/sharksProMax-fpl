// Types that mirror the existing backend API contract exactly.
// Do not add fields here that the backend does not actually return.

export interface Gameweek {
  id: number;
  name: string;
}

export type PaymentStatus = "success" | "pending" | "failed" | string;

export interface Payment {
  id: string;
  gameweek: number;
  name: string;
  fplTeamName: string;
  email: string;
  customerPhone: string;
  paymentChannel: string | null;
  amount: number; // smallest currency unit, e.g. 500 = GHS 5.00
  currency: string;
  status: PaymentStatus;
  reference: string;
  paystackId: number | null;
  createdAt: string;
  paidAt: string | null;
}

export interface InitializePaymentPayload {
  fplEntryId: number;
  email: string;
  customerPhone: string;
}

// Shape returned by POST /api/payments. The backend initializes a Paystack
// transaction; we only rely on an authorization URL being present.
export interface InitializePaymentResponse {
  authorizationUrl?: string;
  authorization_url?: string;
  reference?: string;
  [key: string]: unknown;
}

// Public-safe projection of a Payment used anywhere participant data is
// rendered outside of the payer's own confirmation flow.
export interface PublicParticipant {
  name: string;
  fplTeamName: string;
  status: PaymentStatus;
}

export interface GameweekSummary {
  id: number;
  name: string;
  entryCount: number;
  collectedMinorUnits: number;
  isCurrent: boolean;
}

export interface GameweekEntryStatus {
  isOpen: boolean;
  status: "open" | "upcoming" | "closed";
  gameweekId?: number;
  deadlineTime?: string;
  message: string;
}

export interface FplLeagueManager {
  entryId: number;

  managerName: string;

  teamName: string;
}

export interface LeaderboardEntry {
  entryId: number;
  rank: number;
  managerName: string;
  teamName: string;
  points: number;
  chipUsed: string | null;
  hasExtraTransfers: boolean;
  isPaid: boolean;
}

export interface GameweekLeaderboard {
  gameweekId: number;

  lastUpdated: string;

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

// admin ish

export interface AdminLoginPayload {
  accessCode: string;
}

export interface AdminAuthResponse {
  success: boolean;
  message: string;
}

export interface AdminParticipantPayment {
  fplEntryId: number;
  name: string;
  fplTeamName: string;
  paidGameweeks: number[];
  missedGameweeks: number[];
  consecutiveMissedGameweeks: number;
  isSuspensionCandidate: boolean;
  neverPaid: boolean;
}

export interface AdminPaymentOverview {
  gameweek: number;
  totalParticipants: number;
  paidCount: number;
  unpaidCount: number;
  neverPaidCount: number;
  warningCount: number;
  suspensionCandidateCount: number;
  participants: AdminParticipantPayment[];
}

export interface AdminParticipantGameweek {
  gameweek: number;
  paid: boolean;
  amount: number;
  currency: string;
  paymentChannel: string;
  reference: string;
  paidAt: string | null;
}

export interface AdminParticipantDetails {
  fplEntryId: number;
  name: string;
  fplTeamName: string;
  gameweeks: AdminParticipantGameweek[];
  consecutiveMissedGameweeks: number;
  isSuspensionCandidate: boolean;
  neverPaid: boolean;
}
