"use client";

import { useState } from "react";
import Link from "next/link";
import WinnerFlyer from "@/components/flyers/WinnerFlyer";
import EmptyState from "@/components/ui/EmptyState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import Tabs from "@/components/ui/Tabs";
import { useLineup } from "@/lib/live/useLineup";
import { whyNoWinnerFlyer } from "@/lib/flyers/facts";
import { getEntrants, getWinners, getWinnerTitle } from "@/lib/scores";
import type { GameweekLeaderboard, LiveSnapshot } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import BoardNotice from "./BoardNotice";
import BoardRow from "./BoardRow";
import LineupList from "./LineupList";
import ScoreBadges from "./ScoreBadges";
import { useScoreSheet } from "./ScoreSheet";

type View = "entries" | "everyone";

interface GameweekBoardProps {
  board: GameweekLeaderboard;
  // Until the first kick-off this becomes "Who is in".
  title?: string;
  // Home already has the live data. Leave it out, and it is asked for only
  // when nobody has points yet.
  live?: LiveSnapshot | null;
  // Home shows only the first few rows, with a link to all of them.
  limit?: number;
  // Pages with a big story about the winner do not need the box as well.
  showWinner?: boolean;
  // Pages that offer the winner flyer. It brings the newest table with it.
  onNewer?: (board: GameweekLeaderboard) => void;
}

export default function GameweekBoard({ board, title, live, limit, showWinner = false, onNewer }: GameweekBoardProps) {
  const [view, setView] = useState<View>(board.hasEntries ? "entries" : "everyone");
  const { myTeam } = useMyTeam();
  const { show, sheet } = useScoreSheet();

  const lineup = useLineup(board, myTeam, live);
  const isLineup = lineup.show === "lineup";

  const showEntries = view === "entries";
  // Nobody is in front before the first match.
  const winners = lineup.show === "table" ? getWinners(board) : [];

  const rows = showEntries
    ? getEntrants(board)
    : board.entries.filter((entry) => !entry.hasLeft);

  return (
    <div className="flex flex-col gap-4">
      {title && (
        <h2 className="-mb-1 text-[28px]">
          {isLineup ? `Who is in gameweek ${board.gameweekId}` : title}
        </h2>
      )}

      {showWinner && winners.length > 0 && (
        <div className="rounded-[4px_28px_4px_4px] bg-green px-5 py-4">
          <p className="text-[15px] font-bold">{getWinnerTitle(board)}</p>
          <p className="text-2xl font-black [overflow-wrap:anywhere]">
            {winners.map((winner) => winner.teamName).join(" & ")}
          </p>
          <p className="text-[15px]">{winners.map((winner) => winner.managerName).join(" & ")}</p>
          <p>{winners[0].sharksPoints} points</p>
        </div>
      )}

      {/* The notices below already say why there is no winner yet. */}
      {onNewer && whyNoWinnerFlyer(board) === null && (
        <WinnerFlyer gameweek={board.gameweekId} className="btn-secondary w-full" onNewer={onNewer} />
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

      {lineup.show === "loading" && <ListSkeleton />}

      {isLineup && (showEntries ? board.hasEntries : true) && (
        <>
          <LineupList
            rows={showEntries ? lineup.rows.filter((row) => row.entry.isIn) : lineup.rows}
            limit={limit}
            meId={myTeam}
            markIn={!showEntries}
          />
          <p className="text-[15px] text-purple-soft">The table starts with the first match.</p>
        </>
      )}

      {lineup.show === "table" && rows.length > 0 && (
        <div className="overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
          <p className="px-5 py-3 text-[15px] text-purple-soft">
            {rows.length} {rows.length === 1 ? "team" : "teams"}. Tap a score to see the sum.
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

      {lineup.show === "table" && (
        <BoardNotice
          isSavedCopy={board.isSavedCopy}
          isProvisional={board.isProvisional}
          lastUpdated={board.lastUpdated}
        />
      )}

      {limit && (
        <Link href="/table" className="btn-secondary w-full">
          {isLineup ? "See everyone" : "View full table"}
        </Link>
      )}
      {sheet}
    </div>
  );
}
