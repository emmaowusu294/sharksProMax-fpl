"use client";

import { useEffect } from "react";
import Link from "next/link";
import PageContainer from "@/components/layout/PageContainer";
import GameweekPreview from "@/components/home/GameweekPreview";
import CommunityCTA from "@/components/home/CommunityCTA";
import LeaderboardSection from "@/components/leaderboard/LeaderboardSection";
import FixturePreview from "@/components/fixtures/FixturePreview";
import ErrorState from "@/components/ui/ErrorState";
import { LeaderboardSkeleton } from "@/components/ui/LoadingSkeleton";
import { useGameweek } from "@/context/GameweekContext";
import { getGameweekLeaderboard, getGameweeks } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";

// Outside the component, so it stays the same function every time.
const loadNewest = () => getGameweekLeaderboard();

export default function HomePage() {
  const { currentGameweek, reloadGameweek } = useGameweek();
  const { myTeam } = useMyTeam();

  // Each part loads by itself. If FPL is down, the leaderboard can still
  // show saved results.
  const leaderboard = useLoad(loadNewest);
  const gameweeks = useLoad(getGameweeks);

  const needsGameweek = currentGameweek === null;

  useEffect(() => {
    // The server could not get the gameweek, so ask again from the browser.
    if (needsGameweek) {
      reloadGameweek().catch(() => {
        // We simply leave the fixtures out.
      });
    }
  }, [needsGameweek, reloadGameweek]);

  async function tryAgain() {
    leaderboard.reload();
    gameweeks.reload();

    if (needsGameweek) {
      await reloadGameweek().catch(() => {});
    }
  }

  return (
    <PageContainer className="flex flex-col gap-10 py-6 sm:gap-16 sm:py-10">
      {myTeam && (
        <Link href={`/members/${myTeam}`} className="btn-secondary self-start">
          My page →
        </Link>
      )}

      {leaderboard.data ? (
        <LeaderboardSection leaderboard={leaderboard.data} />
      ) : leaderboard.loading ? (
        <LeaderboardSkeleton />
      ) : (
        <ErrorState
          title="We couldn't load the leaderboard."
          description={leaderboard.error ?? undefined}
          onRetry={tryAgain}
        />
      )}

      {currentGameweek && <FixturePreview gameweek={currentGameweek.id} />}

      {!gameweeks.error && (
        <GameweekPreview
          gameweeks={gameweeks.data ?? []}
          currentGameweekId={currentGameweek?.id ?? null}
          loading={gameweeks.loading}
        />
      )}

      <CommunityCTA />
    </PageContainer>
  );
}
