import { cn, formatCurrency } from "@/lib/utils";

export interface GameweekHistoryEntry {
  id: number;
  name: string;
  entryCount: number | null; // null when no payment data has loaded for this gameweek
  collectedMinorUnits: number | null;
  isCurrent: boolean;
}

export default function GameweekHistory({ entries }: { entries: GameweekHistoryEntry[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-bold text-ink">Gameweek history</h2>

      <div className="surface-card divide-y divide-line px-5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between gap-4 py-4"
          >
            <div className="flex items-center gap-3">
              <span className="scoreboard-digit text-sm font-bold text-ink-muted">
                GW {entry.id}
              </span>
              {entry.isCurrent && (
                <span className="rounded-full bg-cyan/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan">
                  Current
                </span>
              )}
            </div>

            {entry.entryCount === null ? (
              <span className="text-sm text-ink-faint">Upcoming · No entries yet</span>
            ) : (
              <div className={cn("text-right text-sm", "text-ink-muted")}>
                <span className="text-ink">{entry.entryCount} entries</span>
                <span className="mx-2 text-ink-faint">·</span>
                <span>{formatCurrency(entry.collectedMinorUnits ?? 0)} collected</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
