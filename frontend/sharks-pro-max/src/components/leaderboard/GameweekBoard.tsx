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
import { useScoreSheet } from "./ScoreSheet";

type View = "entries" | "everyone";

interface GameweekBoardProps {
  board: GameweekLeaderboard;
  // Home shows only the first few rows.
  limit?: number;
  // Pages with a big story about the winner do not need the box as well.
  showWinner?: boolean;
}

export default function GameweekBoard({ board, limit, showWinner = false }: GameweekBoardProps) {
  const [view, setView] = useState<View>(board.hasEntries ? "entries" : "everyone");
  const { myTeam } = useMyTeam();
  const { show, sheet } = useScoreSheet();

  const showEntries = view === "entries";
  const winners = getWinners(board);

  const rows = showEntries
    ? getEntrants(board)
    : board.entries.filter((entry) => !entry.hasLeft);

  return (
    <div className="flex flex-col gap-4">
      {showWinner && winners.length > 0 && (
        <div className="rounded-[4px_28px_4px_4px] bg-green px-5 py-4">
          <p className="text-[15px] font-bold">{getWinnerTitle(board)}</p>
          <p className="text-2xl font-black [overflow-wrap:anywhere]">
            {winners.map((winner) => winner.managerName).join(" & ")}
          </p>
          <p>{winners[0].sharksPoints} points</p>
        </div>
      )}

      <Tabs
        label="Who to show"
        tabs={[
          { value: "entries", label: "This week's entries" },
          { value: "everyone", label: "Everyone" },
        ]}
        selected={view}
        onSelect={setView}
      />

      {!board.hasEntries && (
        <EmptyState
          title="Entries not confirmed yet"
          description="There is no winner until then."
        />
      )}

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
          <p className="px-5 py-3 text-[15px] text-purple-soft">
            {rows.length} {rows.length === 1 ? "person" : "people"}. Tap a score to see the sum.
          </p>
          <ol>
            {rows.slice(0, limit).map((entry) => (
              <BoardRow
                key={entry.entryId}
                entryId={entry.entryId}
                rank={showEntries ? entry.entrantRank : entry.rank}
                teamName={entry.teamName}
                managerName={entry.managerName}
                points={entry.sharksPoints}
                isMe={entry.entryId === myTeam}
                isLeader={showEntries && board.winners.includes(entry.entryId)}
                note={entry.note}
                hasPage={!entry.hasLeft}
                onShowSum={entry.note === null ? () => show(entry) : undefined}
                badges={
                  <>
                    {!showEntries && entry.isIn && (
                      <span className="shrink-0 rounded border border-purple px-1.5 text-[13px] font-bold">
                        In
                      </span>
                    )}
                    <ScoreBadges chipUsed={entry.chipUsed} transferCost={entry.transferCost} />
                  </>
                }
              />
            ))}
          </ol>
        </div>
      )}

      <BoardNotice
        isSavedCopy={board.isSavedCopy}
        isProvisional={board.isProvisional}
        lastUpdated={board.lastUpdated}
      />
      {sheet}
    </div>
  );
}
