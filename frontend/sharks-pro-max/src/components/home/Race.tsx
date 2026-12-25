import Link from "next/link";
import TeamName from "@/components/ui/TeamName";
import { getRace } from "@/lib/home/race";
import { getEntrants } from "@/lib/scores";
import type { Moment } from "@/lib/stories/week";
import type { GameweekLeaderboard, LeaderboardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RaceProps {
  board: GameweekLeaderboard;
  moment: Moment;
  meId: number | null;
  onShow: (entry: LeaderboardEntry) => void;
}

// The top 3 of this week's entries, and where I am.
export default function Race({ board, moment, meId, onShow }: RaceProps) {
  const { top, mine } = getRace(board, meId);
  const count = getEntrants(board).length;

  return (
    <section data-keep="race">
      <h2 className="text-[28px]">{moment === "final" && board.hasEntries ? "The result" : "The race"}</h2>

      {!board.hasEntries ? (
        <p className="mt-1">The entries are not confirmed yet, so there is no {moment === "final" ? "winner" : "leader"}.</p>
      ) : moment === "before" || top.length === 0 ? (
        <p className="mt-1">
          {count} {count === 1 ? "team is" : "teams are"} in. It starts with the first points.
        </p>
      ) : (
        <ol className="mt-3 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
          {[...top, ...(mine ? [mine] : [])].map((entry) => (
            <Row
              key={entry.entryId}
              entry={entry}
              board={board}
              isMe={entry.entryId === meId}
              // Somebody between the top 3 and me is left out.
              isApart={entry === mine}
              onShow={() => onShow(entry)}
            />
          ))}
        </ol>
      )}

      <Link href="/table" className="btn-secondary mt-3 w-full">
        Full table
      </Link>
    </section>
  );
}

interface RowProps {
  entry: LeaderboardEntry;
  board: GameweekLeaderboard;
  isMe: boolean;
  isApart: boolean;
  onShow: () => void;
}

function Row({ entry, board, isMe, isApart, onShow }: RowProps) {
  const isLeader = board.winners.includes(entry.entryId);
  // Two teams can have the same name. Only then we need the person too.
  const isDouble = board.entries.filter((other) => other.teamName === entry.teamName).length > 1;

  return (
    <li className={cn("border-line", isApart ? "border-t-4" : "border-t first:border-t-0", isMe && "bg-cyan-pale")}>
      <button
        type="button"
        onClick={onShow}
        aria-label={`${entry.entrantRank}. ${entry.teamName}, ${entry.sharksPoints} points. See the sum`}
        className="flex min-h-[60px] w-full items-center gap-3 px-5 py-2 text-left"
      >
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg font-extrabold", isLeader && "bg-green")}>
          {entry.entrantRank}
        </span>
        <span className="min-w-0 flex-1 font-bold leading-snug [overflow-wrap:anywhere]">
          <TeamName name={entry.teamName} />
          {isMe && <span className="ml-1.5 rounded bg-cyan px-1.5 text-sm">You</span>}
          {isDouble && <small className="block text-sm font-normal text-purple-soft">{entry.managerName}</small>}
        </span>
        <span className="text-2xl font-black">{entry.sharksPoints}</span>
      </button>
    </li>
  );
}
