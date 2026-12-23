import type { PeriodLeaderboard } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import BoardNotice from "./BoardNotice";
import BoardRow from "./BoardRow";

// The month or season leaderboard. Everyone is in this one.
export default function PeriodBoard({ board }: { board: PeriodLeaderboard }) {
  const { myTeam } = useMyTeam();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-muted">
        {board.firstGameweek === board.lastGameweek
          ? `Gameweek ${board.firstGameweek}`
          : `Gameweeks ${board.firstGameweek} to ${board.lastGameweek}`}
        , all members
      </p>

      <ol className="divide-y divide-line">
        {board.entries.map((entry) => (
          <BoardRow
            key={entry.entryId}
            entryId={entry.entryId}
            rank={entry.rank}
            teamName={entry.teamName}
            managerName={entry.managerName}
            points={entry.sharksPoints}
            isMe={entry.entryId === myTeam}
            note={entry.note}
          />
        ))}
      </ol>

      <BoardNotice
        isSavedCopy={board.isSavedCopy}
        isProvisional={board.isProvisional}
        lastUpdated={board.lastUpdated}
      />
    </div>
  );
}
