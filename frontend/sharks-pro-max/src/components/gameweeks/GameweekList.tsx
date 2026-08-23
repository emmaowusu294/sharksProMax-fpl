import GameweekCard from "./GameweekCard";
import { GameweekCardSkeleton } from "@/components/ui/LoadingSkeleton";
import EmptyState from "@/components/ui/EmptyState";
import type { Gameweek } from "@/lib/types";

export default function GameweekList({
  gameweeks,
  currentGameweekId,
  loading,
}: {
  gameweeks: Gameweek[];
  currentGameweekId: number | null;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <GameweekCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (gameweeks.length === 0) {
    return <EmptyState title="No gameweeks available." />;
  }

  return (
    <div className="flex flex-col gap-3">
      {gameweeks.map((gw) => (
        <GameweekCard key={gw.id} gameweek={gw} isCurrent={gw.id === currentGameweekId} />
      ))}
    </div>
  );
}
