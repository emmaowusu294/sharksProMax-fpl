"use client";

import { useCallback, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import MostWins from "@/components/winners/MostWins";
import WinnerList from "@/components/winners/WinnerList";
import { ApiError, getWinners } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import type { Winners } from "@/lib/types";

// 404 only means that no gameweek is saved yet.
async function getWinnersOrNull(season: string | null): Promise<Winners | "none"> {
  try {
    return await getWinners(season);
  } catch (problem) {
    if (problem instanceof ApiError && problem.status === 404) return "none";
    throw problem;
  }
}

export default function WinnersPage() {
  // null means the newest season.
  const [season, setSeason] = useState<string | null>(null);
  const load = useCallback(() => getWinnersOrNull(season), [season]);
  const { data, error, loading, reload } = useLoad(load);

  const winners = data === "none" ? null : data;

  return (
    <main>
      <PagePanel title="Winners">{winners && <p>Season {winners.season}</p>}</PagePanel>

      <PageContainer className="flex max-w-3xl flex-col gap-8">
        {/* Only when there is something to choose from. */}
        {winners && winners.seasons.length > 1 && (
          <select
            aria-label="Season"
            value={winners.season}
            onChange={(event) => setSeason(event.target.value)}
            className="field font-semibold"
          >
            {winners.seasons.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}

        {loading && !winners && <ListSkeleton />}
        {!loading && data === null && <ErrorState description={error ?? undefined} onRetry={reload} />}
        {data === "none" && (
          <EmptyState title="No winners yet" description="The first one comes when gameweek 1 is final." />
        )}

        {winners && (
          <>
            <MostWins winners={winners} />
            <WinnerList winners={winners} />
          </>
        )}
      </PageContainer>
    </main>
  );
}
