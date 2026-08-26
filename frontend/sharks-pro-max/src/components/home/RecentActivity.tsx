import { formatRelativeTime, isSuccessful } from "@/lib/utils";
import EmptyState from "@/components/ui/EmptyState";
import type { Payment } from "@/lib/types";

export default function RecentActivity({ payments }: { payments: Payment[] }) {
  const recent = [...payments]
    .filter(isSuccessful)
    .filter((p) => p.paidAt)
    .sort(
      (a, b) =>
        new Date(b.paidAt as string).getTime() -
        new Date(a.paidAt as string).getTime(),
    )
    .slice(0, 4);

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-bold text-ink">
        Recent activity
      </h2>

      {recent.length === 0 ? (
        <EmptyState
          title="No activity yet."
          description="Recent entries will appear here as managers pay."
        />
      ) : (
        <ul className="surface-card divide-y divide-line px-5">
          {recent.map((payment) => (
            <li
              key={payment.id}
              className="flex items-center justify-between gap-3 py-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {payment.fplTeamName}
                </p>
                <p className="text-xs text-ink-muted">
                  joined Gameweek {payment.gameweek}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs text-ink-faint">
                {formatRelativeTime(payment.paidAt as string)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
