"use client";

import { useEffect, useMemo, useState } from "react";
import type { GameweekLeaderboard } from "@/lib/types";
import ChipIndicator from "./ChipIndicator";
// import UnpaidIndicator from "./UnpaidIndicator";
import ExtraTransferIndicator from "./ExtraTransferIndicator";

interface LeaderboardModalProps {
  leaderboard: GameweekLeaderboard;
  isOpen: boolean;
  onClose: () => void;
}

export default function LeaderboardModal({
  leaderboard,
  isOpen,
  onClose,
}: LeaderboardModalProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return leaderboard.entries;
    }

    return leaderboard.entries.filter(
      (entry) =>
        entry.managerName.toLowerCase().includes(query) ||
        entry.teamName.toLowerCase().includes(query),
    );
  }, [leaderboard.entries, searchQuery]);

  // Clear search when the modal closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
    }
  }, [isOpen]);

  // Prevent background scrolling when the modal is open
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Close with Escape key
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-[28px] border border-line bg-bg-surface shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line p-6">
          <div>
            <p className="eyebrow text-cyan">
              GAMEWEEK {leaderboard.gameweekId}
            </p>

            <h2
              id="leaderboard-title"
              className="font-display mt-2 text-2xl font-bold text-ink"
            >
              Full Leaderboard 🏆
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-lg text-ink-muted transition hover:bg-bg"
            aria-label="Close leaderboard"
          >
            ×
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-line px-6 py-4 sm:p-6">
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search manager or team..."
            className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-cyan"
          />
        </div>

        {/* Results */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          {filteredEntries.length > 0 ? (
            filteredEntries.map((entry) => (
              <div
                key={`${entry.rank}-${entry.teamName}`}
                className="flex items-center gap-4 border-b border-line py-4 last:border-b-0"
              >
                <div className="scoreboard-digit w-8 text-lg font-bold text-ink-muted">
                  {entry.rank}
                </div>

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

                <div className="text-right">
                  <p className="scoreboard-digit text-xl font-bold text-ink">
                    {entry.points}
                  </p>

                  <p className="eyebrow text-[9px] text-ink-faint">PTS</p>
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 text-center">
              <p className="font-semibold text-ink">No managers found</p>

              <p className="mt-1 text-sm text-ink-muted">
                Try searching for a different manager or team.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}

        <div className="border-t border-line px-6 py-4">
          <p className="text-xs text-ink-faint">
            Showing {filteredEntries.length} of {leaderboard.entries.length}{" "}
            managers
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
            <span className="font-semibold text-ink-faint">INDICATORS :</span>

            <span className="flex items-center gap-1.5">
              <ChipIndicator chipUsed="3xc" />
              Triple Captain used
            </span>

            <span className="flex items-center gap-1.5">
              <ChipIndicator chipUsed="bboost" />
              Bench Boost used
            </span>

            <span className="flex items-center gap-1.5">
              <ExtraTransferIndicator hasExtraTransfers />
              Extra transfer(s) made
            </span>

            {/* <span className="flex items-center gap-1.5">
              <UnpaidIndicator isPaid={false} />
              Bro did not pay😭
            </span> */}
          </div>
        </div>
      </div>
    </div>
  );
}
