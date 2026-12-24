"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import HomeStories from "@/components/home/HomeStories";
import CommunityCTA from "@/components/home/CommunityCTA";
import WhoIsIn from "@/components/home/WhoIsIn";
import FixtureList from "@/components/fixtures/FixtureList";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import { useScoreSheet } from "@/components/leaderboard/ScoreSheet";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { useGameweek } from "@/context/GameweekContext";
import { getGameweeks } from "@/lib/api";
import { useFeed } from "@/lib/live/useFeed";
import { useHome } from "@/lib/live/useHome";
import { pickStories } from "@/lib/stories/pick";
import { getMoment } from "@/lib/stories/weeks";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";
import styles from "@/components/home/home.module.css";

export default function HomePage() {
  const { currentGameweek, reloadGameweek } = useGameweek();
  const { myTeam, saveMyTeam } = useMyTeam();
  const { show, sheet } = useScoreSheet();

  // The deadline loads by itself. If FPL is down, the rest can still show
  // saved results.
  const home = useHome();
  const gameweeks = useLoad(getGameweeks);

  const needsGameweek = currentGameweek === null;
  const [noMatches, setNoMatches] = useState(false);

  const findGameweek = useCallback(() => {
    setNoMatches(false);
    reloadGameweek().catch(() => setNoMatches(true));
  }, [reloadGameweek]);

  useEffect(() => {
    // The server could not get the gameweek, so ask again from the browser.
    if (needsGameweek) {
      findGameweek();
    }
  }, [needsGameweek, findGameweek]);

  const tryAgain = useCallback(() => {
    home.reload();
    gameweeks.reload();
  }, [home, gameweeks]);

  const data = home.data;
  const moment = data ? getMoment(data.board) : "final";
  const board = data?.board;
  const me = board?.entries.find((entry) => entry.entryId === myTeam && !entry.hasLeft) ?? null;
  const meId = me?.entryId ?? null;

  const stories = useMemo(
    () => (data ? pickStories(data.weeks, data.board.gameweekId, getMoment(data.board), meId) : null),
    [data, meId],
  );
  const { feed, unseen } = useFeed(data, stories, meId);

  if (!data || !board || !stories) {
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

  // The table is the same with and without live stories.
  const table = (
    <div>
      <div className={styles.whoIsIn}>
        <WhoIsIn next={data.next} board={board} meId={meId} />
      </div>
      <section id="table" data-keep="table" className={styles.table}>
        <GameweekBoard
          board={board}
          live={data.live}
          title={`Gameweek ${board.gameweekId} table`}
          limit={7}
        />
      </section>
    </div>
  );

  return (
    <main className={styles.page}>
      <HomeStories
        data={data}
        stories={stories}
        feed={feed}
        unseen={unseen}
        moment={moment}
        me={me}
        gameweeks={gameweeks.data}
        table={table}
        onPickMe={saveMyTeam}
        onShow={show}
      />

      <PageContainer className="flex flex-col gap-10">
        {currentGameweek ? (
          <div data-keep="matches">
            <FixtureList gameweek={currentGameweek.id} limit={3} />
          </div>
        ) : (
          noMatches && <ErrorState title="We couldn't load the matches." onRetry={findGameweek} />
        )}
        <CommunityCTA />
      </PageContainer>

      {sheet}
    </main>
  );
}
