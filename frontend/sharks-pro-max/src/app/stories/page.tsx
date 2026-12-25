"use client";

import AllStories from "@/components/stories/AllStories";
import { useScoreSheet } from "@/components/leaderboard/ScoreSheet";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { useWeek } from "@/lib/live/useWeek";
import styles from "@/components/home/home.module.css";

// Every story of this week. Home shows only the biggest.
export default function StoriesPage() {
  const { home, moment, meId, saveMyTeam, stories, feed, season, isReady } = useWeek();
  const { show, sheet } = useScoreSheet();
  const { data } = home;

  if (!data || !stories || !isReady) {
    return (
      <main>
        <PagePanel title="Stories" />
        <PageContainer>
          {home.loading || data ? <ListSkeleton /> : <ErrorState description={home.error ?? undefined} onRetry={home.reload} />}
        </PageContainer>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <AllStories
        data={data}
        stories={stories}
        feed={feed}
        season={season}
        moment={moment}
        meId={meId}
        onPickMe={saveMyTeam}
        onShow={show}
      />
      {sheet}
    </main>
  );
}
