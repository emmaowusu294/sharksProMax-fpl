import type {
  GameweekLeaderboard,
  LeaderboardEntry,
  ScoreBreakdown,
} from "./types";
import { isolate, plain } from "./stories/you";

// For example: "92 FPL points, -12 Triple Captain, -4 transfers = 76"
export function explainScore(score: ScoreBreakdown): string {
  if (score.sharksPoints === null) {
    return "Waiting for FPL";
  }

  const parts = [`${score.fplPoints} FPL points`];

  // A tripled captain with negative points gives points back.
  const takeOff = (points: number | null, reason: string) => {
    if (points) {
      parts.push(`${points > 0 ? "-" : "+"}${Math.abs(points)} ${reason}`);
    }
  };

  takeOff(score.tripleCaptainExtra, "Triple Captain");
  takeOff(score.benchBoostPoints, "Bench Boost");
  takeOff(score.transferCost, "transfers");

  return `${parts.join(", ")} = ${score.sharksPoints}`;
}

// The same sum as a list of steps, for the score sheet.
export function getScoreSteps(score: ScoreBreakdown) {
  return [
    { label: "FPL points", value: score.fplPoints ?? 0 },
    { label: "Triple Captain", value: -(score.tripleCaptainExtra ?? 0) },
    { label: "Bench Boost", value: -(score.benchBoostPoints ?? 0) },
    { label: "Transfers", value: -(score.transferCost ?? 0) },
  ].filter((step, index) => index === 0 || step.value !== 0);
}

// A real minus sign, which lines up better with numbers than a hyphen.
export const signed = (value: number) => (value < 0 ? `\u2212${-value}` : `${value}`);

// "Tue 22 Dec, 21:30" in the visitor's own time.
export function formatTime(time: string): string {
  return new Date(time).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// "Saturday, 11:00" in the visitor's own time. More than 6 days away, the day
// alone could be another week, so then it says "Saturday 2 January, 11:00".
export function formatDeadline(time: string, now = Date.now()): string {
  const date = new Date(time);
  const isFar = date.getTime() - now > 6 * 24 * 3_600_000;
  const day = date.toLocaleDateString("en-GB", { weekday: "long" });
  const clock = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  return isFar
    ? `${day} ${date.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, ${clock}`
    : `${day}, ${clock}`;
}

export function getEntrants(board: GameweekLeaderboard): LeaderboardEntry[] {
  return board.entries
    .filter((entry) => entry.isIn)
    .sort(
      (a, b) =>
        (a.entrantRank ?? Infinity) - (b.entrantRank ?? Infinity) ||
        a.teamName.localeCompare(b.teamName),
    );
}

export function getWinners(board: GameweekLeaderboard): LeaderboardEntry[] {
  return board.entries.filter((entry) => board.winners.includes(entry.entryId));
}

// For example: "Winner", "Joint winners" or "Leading so far"
export function getWinnerTitle(board: GameweekLeaderboard): string {
  if (!board.winnerIsFinal) {
    return "Leading so far";
  }

  return board.winners.length > 1 ? "Joint winners" : "Winner";
}

// "Red City (Somebody)"
const nameBoth = ({ teamName, managerName }: LeaderboardEntry) =>
  `${isolate(teamName)} (${isolate(managerName)})`;

// The message an admin pastes into WhatsApp. *Stars* make text bold there.
export function makeWhatsAppText(
  board: GameweekLeaderboard,
  story: { headline: string; detail: string } | null,
): string {
  const entrants = getEntrants(board);
  const winners = getWinners(board);

  const lines = [`🦈 *Sharks Pro Max: Gameweek ${board.gameweekId}*`];

  if (!board.winnerIsFinal) {
    lines.push("Not final yet. Scores can still change.");
  }

  if (story) {
    lines.push("", `*${plain(story.headline)}*`, plain(story.detail));
  }

  if (winners.length > 0) {
    lines.push(
      "",
      `🏆 *${getWinnerTitle(board)}: ${winners
        .map(nameBoth)
        .join(" & ")}* (${winners[0].sharksPoints} pts)`,
    );
  }

  lines.push(
    "",
    ...entrants.map(
      (entry) =>
        `${entry.entrantRank ?? "–"}. ${nameBoth(entry)}: ${
          entry.sharksPoints ?? "waiting"
        }`,
    ),
    "",
    "https://sharkspromax.vercel.app",
  );

  return lines.join("\n");
}
