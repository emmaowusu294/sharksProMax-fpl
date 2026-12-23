import Link from "next/link";
import { cn } from "@/lib/utils";

interface BoardRowProps {
  entryId: number;
  rank: number | null;
  teamName: string;
  managerName: string;
  points: number | null;
  isMe: boolean;
  badges?: React.ReactNode;
  note?: string | null;
  // People who have left do not have a member page.
  hasPage?: boolean;
}

export default function BoardRow({
  entryId,
  rank,
  teamName,
  managerName,
  points,
  isMe,
  badges,
  note,
  hasPage = true,
}: BoardRowProps) {
  const content = (
    <>
      <span
        className={cn(
          "scoreboard-digit w-7 shrink-0 text-lg font-bold",
          rank === 1 ? "text-cyan" : "text-ink-muted",
        )}
      >
        {rank ?? "–"}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold text-ink">{teamName}</span>
          {isMe && (
            <span className="shrink-0 rounded-md bg-lavender/20 px-1.5 py-0.5 text-[11px] font-bold text-lavender-soft">
              You
            </span>
          )}
          {badges}
        </span>

        <span className="block truncate text-sm text-ink-muted">
          {managerName}
        </span>

        {note && <span className="block text-xs text-pending">{note}</span>}
      </span>

      <span className="scoreboard-digit text-xl font-bold text-ink">
        {points ?? "–"}
      </span>
    </>
  );

  const style = "flex items-center gap-3 py-3.5";

  return (
    <li>
      {hasPage ? (
        <Link href={`/members/${entryId}`} className={style}>
          {content}
        </Link>
      ) : (
        <div className={style}>{content}</div>
      )}
    </li>
  );
}
