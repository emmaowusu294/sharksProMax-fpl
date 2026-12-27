import type { PeriodLeaderboard } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import BoardNotice from "./BoardNotice";
import BoardRow from "./BoardRow";

// The month or season leaderboard. Everyone is in this one. A finished month
// never changes, so it can also have teams that are no longer members.
export default function PeriodBoard({ board }: { board: PeriodLeaderboard }) {
  const { myTeam } = useMyTeam();

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
        <p className="px-5 py-3 text-[15px] text-purple-soft">
          {board.firstGameweek === board.lastGameweek
            ? `Gameweek ${board.firstGameweek}`
            : `Gameweeks ${board.firstGameweek} to ${board.lastGameweek}`}
          , all teams
        </p>
        <ol>
          {board.entries.map((entry) => (
            <BoardRow
              key={entry.entryId}
              entryId={entry.entryId}
              rank={entry.rank}
              teamName={entry.teamName}
              managerName={entry.managerName}
              points={entry.sharksPoints}
              isMe={entry.entryId === myTeam}
              isLeader={entry.rank === 1}
              note={entry.note}
              hasLeft={entry.hasLeft}
            />
          ))}
        </ol>
      </div>

      <BoardNotice
        isSavedCopy={board.isSavedCopy}
        isProvisional={board.isProvisional}
        lastUpdated={board.lastUpdated}
      />
    </div>
  );
}
