"use client";

import { useState } from "react";
import type { GameweekLeaderboard } from "@/lib/types";
import LeaderboardModal from "./LeaderboardModal";
import { sendGAEvent } from "@next/third-parties/google";
import ChipIndicator from "./ChipIndicator";
// import UnpaidIndicator from "./UnpaidIndicator";
import ExtraTransferIndicator from "./ExtraTransferIndicator";

interface LeaderboardSectionProps {
  leaderboard: GameweekLeaderboard;
}

export default function LeaderboardSection({
  leaderboard,
}: LeaderboardSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const topFive = leaderboard.entries.slice(0, 5);

  const getRankClassName = (rank: number) => {
    switch (rank) {
      case 1:
        return "text-cyan";
      case 2:
      case 3:
        return "text-ink";
      default:
        return "text-ink-muted";
    }
  };

  return (
    <>
      <section className="rounded-[28px] border border-line bg-bg-surface p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-cyan">
              GAMEWEEK {leaderboard.gameweekId}
            </p>

            <h2 className="font-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
              Leaderboard 🏆
            </h2>
          </div>

          <span className="text-xs text-ink-faint">Top 5</span>
        </div>

        {/* Top 5 */}
        <div className="mt-6 divide-y divide-line">
          {topFive.map((entry) => (
            <div
              key={`${entry.rank}-${entry.teamName}`}
              className="flex items-center gap-4 py-4"
            >
              {/* Rank */}
              <div
                className={`scoreboard-digit w-7 text-lg font-bold ${getRankClassName(
                  entry.rank,
                )}`}
              >
                {entry.rank}
              </div>

              {/* Manager and team */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold text-ink">
                    {entry.teamName}
                  </p>

                  <ChipIndicator chipUsed={entry.chipUsed} />

                  <ExtraTransferIndicator
                    hasExtraTransfers={entry.hasExtraTransfers}
                  />

                  {/* <UnpaidIndicator isPaid={entry.isPaid} /> */}
                </div>

                <p className="truncate text-sm text-ink-muted">
                  {entry.managerName}
                </p>
              </div>

              {/* Points */}
              <div className="text-right">
                <p className="scoreboard-digit text-xl font-bold text-ink">
                  {entry.points}
                </p>

                <p className="eyebrow text-[9px] text-ink-faint">PTS</p>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-ink-faint">
            Updated{" "}
            {new Date(leaderboard.lastUpdated).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>

          <button
            type="button"
            onClick={() => {
              sendGAEvent("event", "view_full_leaderboard", {
                gameweek: leaderboard.gameweekId,
              });

              setIsModalOpen(true);
            }}
            aria-expanded={isModalOpen}
            className="text-sm font-semibold text-cyan transition hover:opacity-80"
          >
            View full leaderboard →
          </button>
        </div>
      </section>

      <LeaderboardModal
        leaderboard={leaderboard}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
