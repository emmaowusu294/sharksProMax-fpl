import Link from "next/link";
import type { LineupRow } from "@/lib/live/lineup";
import { cn } from "@/lib/utils";

interface LineupListProps {
  rows: LineupRow[];
  limit?: number;
  meId: number | null;
  // Mark who is in, when the list also has teams that are not.
  markIn: boolean;
}

// Who is in, their captain and their chip, until the first kick-off.
export default function LineupList({ rows, limit, meId, markIn }: LineupListProps) {
  // Without live data nobody has a captain here, so we leave the column out.
  const hasCaptains = rows.some((row) => row.captain);

  return (
    <div className="overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
      <p className="flex justify-between gap-3 px-5 py-3 text-[15px] text-purple-soft">
        <span>
          {rows.length} {rows.length === 1 ? "team" : "teams"}
        </span>
        {hasCaptains && <span>Captain</span>}
      </p>
      <ul>
        {rows.slice(0, limit).map(({ entry, captain, chip }) => (
          <li
            key={entry.entryId}
            className={cn("border-t border-line", entry.entryId === meId && "bg-cyan-pale")}
          >
            <Link
              href={`/members/${entry.entryId}`}
              className="flex min-h-16 items-center gap-3 px-5 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-bold">
                    <bdi>{entry.teamName}</bdi>
                  </span>
                  {entry.entryId === meId && (
                    <span className="shrink-0 rounded bg-cyan px-1.5 text-sm font-bold">You</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5 text-sm">
                  {markIn && entry.isIn && (
                    <span className="shrink-0 rounded border border-purple px-1.5 text-[13px] font-bold">
                      In
                    </span>
                  )}
                  <span className="truncate text-purple-soft">
                    <bdi>{entry.managerName}</bdi>
                  </span>
                </span>
              </span>

              <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
                {hasCaptains && <span className="max-w-full truncate font-bold">{captain ?? "\u2013"}</span>}
                {chip && (
                  <span className="rounded bg-lilac-deep px-1.5 text-[13px] font-bold">{chip}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
