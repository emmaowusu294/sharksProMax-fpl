"use client";

import CommunityCTA from "@/components/home/CommunityCTA";
import SeasonBreak from "@/components/home/SeasonBreak";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { getSeasonBreak } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";

interface NoTableProps {
  error: string | null;
  onRetry: () => void;
}

// Home without a table. Either a new season has not started yet, or something
// went wrong.
export default function NoTable({ error, onRetry }: NoTableProps) {
  const { data, loading } = useLoad(getSeasonBreak);

  return (
    <main>
      <PagePanel title={loading ? "One moment..." : data ? "The new season starts soon" : "Sorry about this."} />
      <PageContainer className="flex max-w-3xl flex-col gap-10">
        {loading ? (
          <ListSkeleton />
        ) : data ? (
          <>
            <SeasonBreak pause={data} />
            <CommunityCTA />
          </>
        ) : (
          <ErrorState
            title="We couldn't load the leaderboard."
            description={error ?? undefined}
            onRetry={onRetry}
          />
        )}
      </PageContainer>
    </main>
  );
}
