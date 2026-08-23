"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import GameweekList from "@/components/gameweeks/GameweekList";
import GameweekHistory, {
  type GameweekHistoryEntry,
} from "@/components/gameweeks/GameweekHistory";
import ErrorState from "@/components/ui/ErrorState";
import { getGameweekSummary } from "@/lib/api";
import type { GameweekSummary } from "@/lib/types";

export default function GameweeksPage() {
  const [summaries, setSummaries] = useState<GameweekSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);

    try {
      const data = await getGameweekSummary();

      setSummaries(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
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

  const gameweeks = summaries.map((summary) => ({
    id: summary.id,
    name: summary.name,
  }));

  const currentGameweekId =
    summaries.find((summary) => summary.isCurrent)?.id ?? null;

  const history: GameweekHistoryEntry[] = summaries.map((summary) => ({
    id: summary.id,
    name: summary.name,
    entryCount: summary.entryCount,
    collectedMinorUnits: summary.collectedMinorUnits,
    isCurrent: summary.isCurrent,
  }));

  return (
    <PageContainer className="flex flex-col gap-12 py-6 sm:gap-16 sm:py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Gameweeks</h1>

        <p className="mt-1.5 text-sm text-ink-muted">
          Browse every Sharks Pro Max gameweek.
        </p>
      </div>

      <GameweekList
        gameweeks={gameweeks}
        currentGameweekId={currentGameweekId}
        loading={loading}
      />

      {!loading && history.length > 0 && <GameweekHistory entries={history} />}
    </PageContainer>
  );
}
