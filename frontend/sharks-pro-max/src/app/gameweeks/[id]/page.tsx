"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import FixtureList from "@/components/fixtures/FixtureList";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import { useScoreSheet } from "@/components/leaderboard/ScoreSheet";
import Countdown from "@/components/stories/Countdown";
import MainStory from "@/components/stories/MainStory";
import ShortStories from "@/components/stories/ShortStories";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { ApiError, getGameweekLeaderboard, getGameweeks, getNextEntries, getStoryHistory } from "@/lib/api";
import { pickStories } from "@/lib/stories/pick";
import { NO_HISTORY, getMoment, getTeamsIn, joinWeeks, makeNextWeek } from "@/lib/stories/weeks";
import type { GameweekLeaderboard } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";

export default function GameweekDetailsPage() {
  const gameweek = Number(useParams<{ id: string }>().id);

  // An FPL season always has gameweeks 1 to 38.
  const isValid = Number.isInteger(gameweek) && gameweek >= 1 && gameweek <= 38;

  return isValid ? (
    <GameweekView key={gameweek} gameweek={gameweek} />
  ) : (
    <main>
      <PagePanel title="Gameweek not found.">
        <p>Gameweeks go from 1 to 38.</p>
      </PagePanel>
      <PageContainer>
        <Link href="/gameweeks" className="btn-primary">
          See all gameweeks
        </Link>
      </PageContainer>
    </main>
  );
}

function GameweekView({ gameweek }: { gameweek: number }) {
  const gameweeks = useLoad(getGameweeks);
  const { show, sheet } = useScoreSheet();
  const { myTeam } = useMyTeam();

  const load = useCallback(async () => {
    const [board, history] = await Promise.all([
      getBoardOrNull(gameweek),
      getStoryHistory().catch(() => NO_HISTORY),
    ]);

    if (board) {
      return { board, history, weeks: joinWeeks(board, history), moment: getMoment(board) };
    }

    // Not started. The next gameweek still gets stories that look ahead.
    const entries = await getNextEntries().catch(() => null);
    const next = makeNextWeek(gameweek, history, getTeamsIn(entries, gameweek));
    return { board: null, history, weeks: next ? [...history.weeks, next] : [], moment: "before" as const };
  }, [gameweek]);

  const { data, setData, error, loading, reload } = useLoad(load);

  // The stories and the table change together.
  const showNewer = (board: GameweekLeaderboard) =>
    setData((now) => now && { ...now, board, weeks: joinWeeks(board, now.history), moment: getMoment(board) });

  const stories = useMemo(
    () => (data && data.weeks.length > 0 ? pickStories(data.weeks, gameweek, data.moment, myTeam) : null),
    [data, gameweek, myTeam],
  );
  const week = data?.weeks[data.weeks.length - 1];

  return (
    <main>
      <PagePanel
        title={`Gameweek ${gameweek}`}
        edge={stories?.main ? (stories.main.isWin ? "green" : "calm") : undefined}
      >
        {/* Only the next gameweek has a countdown. */}
        <Countdown gameweeks={gameweeks.data} only={gameweek} />
        <nav aria-label="On this page" className="flex flex-wrap gap-x-6">
          {gameweek > 1 && (
            <Link href={`/gameweeks/${gameweek - 1}`} className="text-link">
              Gameweek {gameweek - 1}
            </Link>
          )}
          {gameweek < 38 && (
            <Link href={`/gameweeks/${gameweek + 1}`} className="text-link">
              Gameweek {gameweek + 1}
            </Link>
          )}
          <a href="#matches" className="text-link">
            Matches
          </a>
        </nav>
      </PagePanel>

      <div className="mx-auto w-full max-w-3xl">
        {stories && week && (
          <section aria-label="Stories of this gameweek">
            {stories.main && (
              <MainStory main={stories.main} week={week} moment={data!.moment} meId={myTeam} onShow={show} />
            )}
            <ShortStories stories={stories.shorts} week={week} onShow={show} />
          </section>
        )}
      </div>

      <PageContainer className="flex max-w-3xl flex-col gap-10">
        {loading && <ListSkeleton />}

        {!loading && !data && (
          <ErrorState
            title="We couldn't load the scores."
            description={error ?? undefined}
            onRetry={reload}
          />
        )}

        {data?.board && (
          <section>
            <GameweekBoard board={data.board} title="Table" onNewer={showNewer} />
          </section>
        )}

        <FixtureList gameweek={gameweek} />
      </PageContainer>
      {sheet}
    </main>
  );
}

// 404 only means that this gameweek has not started.
async function getBoardOrNull(gameweek: number): Promise<GameweekLeaderboard | null> {
  try {
    return await getGameweekLeaderboard(gameweek);
  } catch (problem) {
    if (problem instanceof ApiError && problem.status === 404) return null;
    throw problem;
  }
}
