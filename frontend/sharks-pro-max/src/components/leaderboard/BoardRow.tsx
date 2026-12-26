import Link from "next/link";
import HasLeft from "@/components/ui/HasLeft";
import { cn } from "@/lib/utils";

interface BoardRowProps {
  entryId: number;
  rank: number | null;
  teamName: string;
  managerName: string;
  points: number | null;
  isMe: boolean;
  // Green is only for whoever leads or has won.
  isLeader?: boolean;
  badges?: React.ReactNode;
  note?: string | null;
  // A team that is no longer a member. It has no member page.
  hasLeft?: boolean;
  // Opens the sum behind the score.
  onShowSum?: () => void;
}

export default function BoardRow({
  entryId,
  rank,
  teamName,
  managerName,
  points,
  isMe,
  isLeader = false,
  badges,
  note,
  hasLeft = false,
  onShowSum,
}: BoardRowProps) {
  const who = (
    <>
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-lg font-extrabold",
          isLeader && "bg-green",
        )}
      >
        {rank ?? "–"}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-bold">
            <bdi>{teamName}</bdi>
          </span>
          {isMe && <span className="shrink-0 rounded bg-cyan px-1.5 text-sm font-bold">You</span>}
        </span>
        <span className="flex items-center gap-1.5 text-sm">
          {badges}
          <span className="truncate text-purple-soft">
            <bdi>{managerName}</bdi>
          </span>
          {hasLeft && <HasLeft />}
        </span>
        {note && <span className="block text-sm text-purple-soft">{note}</span>}
      </span>
    </>
  );

  const score = "min-w-14 pr-5 text-right text-2xl font-black";
  const style = "flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-5 pr-2";

  return (
    <li className={cn("flex items-stretch border-t border-line", isMe && "bg-cyan-pale")}>
      {hasLeft ? (
        <div className={style}>{who}</div>
      ) : (
        <Link href={`/members/${entryId}`} className={style}>
          {who}
        </Link>
      )}

      {onShowSum && points !== null ? (
        <button
          type="button"
          onClick={onShowSum}
          aria-label={`${points} points. See the sum for ${teamName}`}
          className={cn(score, "underline decoration-line decoration-2 underline-offset-[6px]")}
        >
          {points}
        </button>
      ) : (
        <span className={cn(score, "self-center")}>{points ?? "–"}</span>
      )}
    </li>
  );
}
