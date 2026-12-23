"use client";

import { useParams } from "next/navigation";
import PageContainer from "@/components/layout/PageContainer";
import FixturePreview from "@/components/fixtures/FixturePreview";
import EmptyState from "@/components/ui/EmptyState";
import { useGameweek } from "@/context/GameweekContext";

export default function GameweekDetailsPage() {
  const params = useParams<{ id: string }>();
  const gameweekId = Number(params.id);

  const { currentGameweek } = useGameweek();

  // An FPL season always has gameweeks 1 to 38.
  const isValid =
    Number.isInteger(gameweekId) && gameweekId >= 1 && gameweekId <= 38;

  if (!isValid) {
    return (
      <PageContainer className="py-16">
        <EmptyState
          title="Gameweek not found."
          description="Gameweeks go from 1 to 38."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-10 py-6 sm:py-10">
      <div className="flex items-center gap-3">
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
          Gameweek {gameweekId}
        </h1>

        {gameweekId === currentGameweek?.id && (
          <span className="rounded-full bg-cyan/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-cyan">
            Current
          </span>
        )}
      </div>

      <FixturePreview gameweek={gameweekId} />
    </PageContainer>
  );
}
