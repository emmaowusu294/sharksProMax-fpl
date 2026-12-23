"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import GameweekList from "@/components/gameweeks/GameweekList";
import ErrorState from "@/components/ui/ErrorState";
import { getGameweeks } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";
import type { Gameweek } from "@/lib/types";

export default function GameweeksPage() {
  const { currentGameweek, reloadGameweek } = useGameweek();

  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);

    // Only needed for the "Current" label, so a failure here is not shown.
    if (!currentGameweek) {
      reloadGameweek().catch(() => {});
    }

    try {
      setGameweeks(await getGameweeks());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // We only want this to run once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error && !loading) {
    return (
      <PageContainer className="py-16">
        <ErrorState
          title="Something went wrong."
          description="We couldn't load the gameweeks."
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-12 py-6 sm:gap-16 sm:py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Gameweeks</h1>

        <p className="mt-1.5 text-sm text-ink-muted">
          Pick a gameweek to see its fixtures.
        </p>
      </div>

      <GameweekList
        gameweeks={gameweeks}
        currentGameweekId={currentGameweek?.id ?? null}
        loading={loading}
      />
    </PageContainer>
  );
}
