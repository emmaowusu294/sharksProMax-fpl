import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Gameweek } from "@/lib/types";

export default function GameweekCard({
  gameweek,
  isCurrent,
}: {
  gameweek: Gameweek;
  isCurrent: boolean;
}) {
  return (
    <Link
      href={`/gameweeks/${gameweek.id}`}
      className={cn(
        "flex items-center justify-between gap-4 rounded-2xl border px-5 py-4 transition-colors",
        isCurrent
          ? "border-cyan/40 bg-cyan/5"
          : "border-line bg-bg-surface hover:border-lavender-dim"
      )}
    >
      <div className="flex items-center gap-4">
        <span className="scoreboard-digit text-lg font-bold text-ink">
          GW {gameweek.id}
        </span>
        <div>
          <p className="text-sm font-medium text-ink">{gameweek.name}</p>
          {isCurrent && (
            <span className="mt-0.5 inline-block text-[11px] font-semibold uppercase tracking-wide text-cyan">
              Current
            </span>
          )}
        </div>
      </div>
      <span className="text-sm font-medium text-ink-muted">View →</span>
    </Link>
  );
}
