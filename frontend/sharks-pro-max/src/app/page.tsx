"use client";

import { useCallback, useEffect, useState } from "react";

import PageContainer from "@/components/layout/PageContainer";
import GameweekPreview from "@/components/home/GameweekPreview";
import CommunityCTA from "@/components/home/CommunityCTA";
import LeaderboardSection from "@/components/leaderboard/LeaderboardSection";
import FixturePreview from "@/components/fixtures/FixturePreview";
import ErrorState from "@/components/ui/ErrorState";
import { LeaderboardSkeleton } from "@/components/ui/LoadingSkeleton";

import { getCurrentGameweekLeaderboard, getGameweeks } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";
import type { Gameweek, GameweekLeaderboard } from "@/lib/types";

export default function HomePage() {
  const { currentGameweek, reloadGameweek } = useGameweek();

  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [leaderboard, setLeaderboard] = useState<GameweekLeaderboard | null>(
    null,
  );

  const [loading, setLoading] = useState(true);
  const [gameweekFailed, setGameweekFailed] = useState(false);

  const hasGameweek = currentGameweek !== null;

  const loadData = useCallback(async () => {
    setLoading(true);
    setGameweekFailed(false);

    // The server could not get the gameweek, so ask again from the browser.
    // When it works, hasGameweek changes and this function runs once more
    // to load the rest of the page.
    if (!hasGameweek) {
      try {
        await reloadGameweek();
      } catch {
        setGameweekFailed(true);
        setLoading(false);
      }
      return;
    }

    // allSettled lets one request fail without losing the other one.
    const [gameweeksResult, leaderboardResult] = await Promise.allSettled([
      getGameweeks(),
      getCurrentGameweekLeaderboard(),
    ]);

    if (gameweeksResult.status === "fulfilled") {
      setGameweeks(gameweeksResult.value);
    }

    if (leaderboardResult.status === "fulfilled") {
      setLeaderboard(leaderboardResult.value);
    }

    setLoading(false);
  }, [hasGameweek, reloadGameweek]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (gameweekFailed) {
    return (
      <PageContainer className="py-16">
        <ErrorState
          title="Something went wrong."
          description="We couldn't load the gameweek information."
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-12 py-6 sm:gap-16 sm:py-10">
      {leaderboard ? (
        <LeaderboardSection leaderboard={leaderboard} />
      ) : loading ? (
        <LeaderboardSkeleton />
      ) : (
        <ErrorState
          title="We couldn't load the leaderboard."
          description="The scores may be updating. Please try again in a moment."
          onRetry={loadData}
        />
      )}

      {currentGameweek && <FixturePreview gameweek={currentGameweek.id} />}

      <GameweekPreview
        gameweeks={gameweeks}
        currentGameweekId={currentGameweek?.id ?? null}
        loading={loading && gameweeks.length === 0}
      />

      <CommunityCTA />
    </PageContainer>
  );
}
