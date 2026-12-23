import type {
  GameweekLeaderboard,
  LeaderboardEntry,
  ScoreBreakdown,
} from "./types";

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

export function getEntrants(board: GameweekLeaderboard): LeaderboardEntry[] {
  return board.entries
    .filter((entry) => entry.isIn)
    .sort(
      (a, b) =>
        (a.entrantRank ?? Infinity) - (b.entrantRank ?? Infinity) ||
        a.managerName.localeCompare(b.managerName),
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

// The message an admin pastes into WhatsApp. *Stars* make text bold there.
export function makeWhatsAppText(board: GameweekLeaderboard): string {
  const entrants = getEntrants(board);
  const winners = getWinners(board);

  const lines = [`🦈 *Sharks Pro Max: Gameweek ${board.gameweekId}*`];

  if (!board.winnerIsFinal) {
    lines.push("Not final yet. Scores can still change.");
  }

  if (winners.length > 0) {
    lines.push(
      "",
      `🏆 *${getWinnerTitle(board)}: ${winners
        .map((winner) => winner.managerName)
        .join(" & ")}* (${winners[0].sharksPoints} pts)`,
    );
  }

  lines.push(
    "",
    ...entrants.map(
      (entry) =>
        `${entry.entrantRank ?? "–"}. ${entry.managerName} (${entry.teamName}): ${
          entry.sharksPoints ?? "waiting"
        }`,
    ),
    "",
    "https://sharkspromax.vercel.app",
  );

  return lines.join("\n");
}
