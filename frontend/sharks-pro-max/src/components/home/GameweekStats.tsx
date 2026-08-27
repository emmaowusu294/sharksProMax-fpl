import StatCard from "@/components/ui/StatCard";
import { StatCardSkeleton } from "@/components/ui/LoadingSkeleton";
import { formatCurrency } from "@/lib/utils";

interface GameweekStatsProps {
  participantCount: number;
  totalCollectedMinorUnits: number;
  status: "open" | "upcoming" | "closed";
  loading?: boolean;
}

export default function GameweekStats({
  participantCount,
  totalCollectedMinorUnits,
  status,
  loading,
}: GameweekStatsProps) {
  if (loading) {
    return (
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </section>
    );
  }

  const statusValue =
    status === "open" ? "Open" : status === "upcoming" ? "Upcoming" : "Closed";

  const statusAccent =
    status === "open" ? "success" : status === "upcoming" ? "cyan" : "neutral";

  return (
    <section
      className="flex w-full gap-2.5 sm:gap-4"
      aria-label="Gameweek overview"
    >
      <StatCard
        label="Managers"
        value={String(participantCount).padStart(2, "0")}
        accent="cyan"
        className="flex-[0.9]"
      />

      <StatCard
        label="Collected"
        value={formatCurrency(totalCollectedMinorUnits)}
        accent="lavender"
        className="flex-[1.2]"
      />

      <StatCard
        label="Status"
        value={statusValue}
        accent={statusAccent}
        className="flex-[0.9]"
      />
    </section>
  );
}
