import StatCard from "@/components/ui/StatCard";
import { StatCardSkeleton } from "@/components/ui/LoadingSkeleton";
import { formatCurrency } from "@/lib/utils";

interface GameweekStatsProps {
  participantCount: number;
  totalCollectedMinorUnits: number;
  status: "open" | "closed";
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

  return (
    <section className="grid grid-cols-3 gap-3 sm:gap-4" aria-label="Gameweek overview">
      <StatCard
        label="Managers"
        value={String(participantCount).padStart(2, "0")}
        accent="cyan"
      />
      <StatCard
        label="Collected"
        value={formatCurrency(totalCollectedMinorUnits)}
        accent="lavender"
      />
      <StatCard
        label="Status"
        value={status === "open" ? "Open" : "Closed"}
        accent={status === "open" ? "success" : "neutral"}
      />
    </section>
  );
}
