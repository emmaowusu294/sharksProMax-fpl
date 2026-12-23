"use client";

import { useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import Opening from "@/components/home/Opening";
import StoryFeed from "@/components/home/StoryFeed";
import CommunityCTA from "@/components/home/CommunityCTA";
import FixtureList from "@/components/fixtures/FixtureList";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import { useScoreSheet } from "@/components/leaderboard/ScoreSheet";
import MainStory from "@/components/stories/MainStory";
import ShortStories from "@/components/stories/ShortStories";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { useGameweek } from "@/context/GameweekContext";
import { getGameweekLeaderboard, getGameweeks, getStoryHistory } from "@/lib/api";
import { pickStories, tellFor } from "@/lib/stories/pick";
import { NO_HISTORY, getMoment, joinWeeks } from "@/lib/stories/weeks";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";
import styles from "@/components/home/home.module.css";

// Outside the component, so it stays the same function every time.
async function loadHome() {
  const [board, history] = await Promise.all([
    getGameweekLeaderboard(),
    // Without the older gameweeks there are simply fewer stories.
    getStoryHistory().catch(() => NO_HISTORY),
  ]);

  return { board, weeks: joinWeeks(board, history) };
}

export default function HomePage() {
  const { currentGameweek, reloadGameweek } = useGameweek();
  const { myTeam, saveMyTeam } = useMyTeam();
  const { show, sheet } = useScoreSheet();

  // The deadline loads by itself. If FPL is down, the rest can still show
  // saved results.
  const home = useLoad(loadHome);
  const gameweeks = useLoad(getGameweeks);

  const needsGameweek = currentGameweek === null;

  useEffect(() => {
    // The server could not get the gameweek, so ask again from the browser.
    if (needsGameweek) {
      reloadGameweek().catch(() => {
        // We simply leave the matches out.
      });
    }
  }, [needsGameweek, reloadGameweek]);

  const tryAgain = useCallback(() => {
    home.reload();
    gameweeks.reload();
  }, [home, gameweeks]);

  const data = home.data;
  const moment = data ? getMoment(data.board) : "final";
  const stories = useMemo(
    () => (data ? pickStories(data.weeks, data.board.gameweekId, getMoment(data.board)) : null),
    [data],
  );

  if (!data || !stories) {
    return (
      <main>
        <PagePanel title={home.loading ? "One moment..." : "Sorry about this."} />
        <PageContainer>
          {home.loading ? (
            <ListSkeleton />
          ) : (
            <ErrorState
              title="We couldn't load the leaderboard."
              description={home.error ?? undefined}
              onRetry={tryAgain}
            />
          )}
        </PageContainer>
      </main>
    );
  }

  const { board, weeks } = data;
  const week = weeks[weeks.length - 1];
  const me = board.entries.find((entry) => entry.entryId === myTeam && !entry.hasLeft) ?? null;

  // When I lead or have won, the top of the page already says so.
  const { main, shorts, note } = tellFor(stories, me?.entryId ?? null);

  return (
    <main>
      <Opening
        board={board}
        weeks={weeks}
        moment={moment}
        me={me}
        note={note}
        gameweeks={gameweeks.data}
        // The wave takes the colour of the panel below it.
        edge={!main ? "lilac" : main.isWin ? "green" : "calm"}
        onPickMe={saveMyTeam}
        onShow={show}
      />

      <div className={styles.columns}>
        <section aria-label="Stories of the week">
          {main && <MainStory main={main} week={week} moment={moment} onShow={show} />}
          <ShortStories stories={shorts.slice(0, 2)} week={week} onShow={show} />
        </section>

        <section id="table" className={styles.table}>
          <h2 className="mb-3 text-[28px]">Gameweek {board.gameweekId} table</h2>
          <GameweekBoard board={board} limit={7} />
          <Link href="/table" className="btn-secondary mt-4 w-full">
            View full table
          </Link>
        </section>
      </div>

      <StoryFeed stories={shorts.slice(2)} weeks={weeks} onShow={show} />

      <PageContainer className="flex flex-col gap-10">
        {currentGameweek && <FixtureList gameweek={currentGameweek.id} limit={3} />}
        <CommunityCTA />
      </PageContainer>

      {sheet}
    </main>
  );
}
