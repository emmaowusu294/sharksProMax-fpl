"use client";

import { useState } from "react";
import EmptyState from "@/components/ui/EmptyState";
import Tabs from "@/components/ui/Tabs";
import { getEntrants, getWinners, getWinnerTitle } from "@/lib/scores";
import type { GameweekLeaderboard } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import BoardNotice from "./BoardNotice";
import BoardRow from "./BoardRow";
import ScoreBadges from "./ScoreBadges";

type View = "entries" | "everyone";

interface GameweekBoardProps {
  board: GameweekLeaderboard;
  // The home page shows only the first few rows.
  limit?: number;
}

export default function GameweekBoard({ board, limit }: GameweekBoardProps) {
  const [view, setView] = useState<View>("entries");
  const { myTeam } = useMyTeam();

  const showEntries = view === "entries";
  const winners = getWinners(board);

  const rows = showEntries
    ? getEntrants(board)
    : board.entries.filter((entry) => !entry.hasLeft);

  return (
    <div className="flex flex-col gap-5">
      <Tabs
        label="Who to show"
        tabs={[
          { value: "entries", label: "This week's entries" },
          { value: "everyone", label: "Everyone" },
        ]}
        selected={view}
        onSelect={setView}
      />

      {showEntries && !board.hasEntries && (
        <EmptyState
          title="Entries not confirmed yet"
          description="The admin has not confirmed who is in for this gameweek."
        />
      )}

      {showEntries && winners.length > 0 && (
        <div className="rounded-2xl border border-cyan/30 bg-cyan/10 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-cyan">
            {board.winnerIsFinal && "🏆 "}
            {getWinnerTitle(board)}
          </p>
          <p className="mt-1 font-semibold text-ink">
            {winners.map((winner) => winner.managerName).join(" & ")}
          </p>
          <p className="text-sm text-ink-muted">
            {winners[0].sharksPoints} points
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <ol className="divide-y divide-line">
          {rows.slice(0, limit).map((entry) => (
            <BoardRow
              key={entry.entryId}
              entryId={entry.entryId}
              rank={showEntries ? entry.entrantRank : entry.rank}
              teamName={entry.teamName}
              managerName={entry.managerName}
              points={entry.sharksPoints}
              isMe={entry.entryId === myTeam}
              note={entry.note}
              hasPage={!entry.hasLeft}
              badges={
                <>
                  {!showEntries && entry.isIn && (
                    <span className="shrink-0 rounded-md bg-success/15 px-1.5 py-0.5 text-[11px] font-bold text-success">
                      In
                    </span>
                  )}
                  <ScoreBadges
                    chipUsed={entry.chipUsed}
                    transferCost={entry.transferCost}
                  />
                </>
              }
            />
          ))}
        </ol>
      )}

      <BoardNotice
        isSavedCopy={board.isSavedCopy}
        isProvisional={board.isProvisional}
        lastUpdated={board.lastUpdated}
      />
    </div>
  );
}
