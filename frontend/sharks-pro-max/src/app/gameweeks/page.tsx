"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import GameweekList from "@/components/gameweeks/GameweekList";
import GameweekHistory, {
  type GameweekHistoryEntry,
} from "@/components/gameweeks/GameweekHistory";
import ErrorState from "@/components/ui/ErrorState";
import { getCurrentGameweek, getGameweeks, getPayments } from "@/lib/api";
import { getSuccessfulPayments, getTotalCollectedMinorUnits } from "@/lib/utils";
import type { Gameweek } from "@/lib/types";

export default function GameweeksPage() {
  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [history, setHistory] = useState<GameweekHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);
    try {
      const [gws, current] = await Promise.all([getGameweeks(), getCurrentGameweek()]);
      setGameweeks(gws);
      setCurrentId(current.id);

      const entries = await Promise.all(
        gws.map(async (gw): Promise<GameweekHistoryEntry> => {
          try {
            const payments = await getPayments(gw.id);
            const successful = getSuccessfulPayments(payments);
            return {
              id: gw.id,
              name: gw.name,
              entryCount: successful.length,
              collectedMinorUnits: getTotalCollectedMinorUnits(payments),
              isCurrent: gw.id === current.id,
            };
          } catch {
            return {
              id: gw.id,
              name: gw.name,
              entryCount: null,
              collectedMinorUnits: null,
              isCurrent: gw.id === current.id,
            };
          }
        })
      );
      setHistory(entries);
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

  return (
    <PageContainer className="flex flex-col gap-12 py-6 sm:gap-16 sm:py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Gameweeks</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Browse every Sharks Pro Max gameweek.
        </p>
      </div>

      <GameweekList gameweeks={gameweeks} currentGameweekId={currentId} loading={loading} />

      {!loading && history.length > 0 && <GameweekHistory entries={history} />}
    </PageContainer>
  );
}
