"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import FixtureList from "@/components/fixtures/FixtureList";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import Countdown from "@/components/stories/Countdown";
import StoryText from "@/components/stories/StoryText";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { useGameweek } from "@/context/GameweekContext";
import { getGameweeks, getStoryHistory } from "@/lib/api";
import { formatTime } from "@/lib/scores";
import { pickAll } from "@/lib/stories/pick";
import { NO_HISTORY } from "@/lib/stories/weeks";
import type { Gameweek } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";

async function loadGameweeks() {
  const [gameweeks, history] = await Promise.all([
    getGameweeks(),
    getStoryHistory().catch(() => NO_HISTORY),
  ]);

  return { gameweeks, history };
}

export default function GameweeksPage() {
  const { currentGameweek, reloadGameweek } = useGameweek();
  const [noMatches, setNoMatches] = useState(false);
  const { data, error, loading, reload } = useLoad(loadGameweeks);

  // The server could not get the gameweek, so ask again from the browser.
  const needsGameweek = currentGameweek === null;
  const findGameweek = useCallback(() => {
    setNoMatches(false);
    reloadGameweek().catch(() => setNoMatches(true));
  }, [reloadGameweek]);

  useEffect(() => {
    if (needsGameweek) findGameweek();
  }, [needsGameweek, findGameweek]);

  const { myTeam } = useMyTeam();
  const stories = useMemo(() => pickAll(data?.history.weeks ?? [], myTeam), [data, myTeam]);

  const currentId = currentGameweek?.id ?? null;
  const gameweeks = data?.gameweeks ?? [];
  const current = gameweeks.filter((item) => item.id === currentId);
  const done = gameweeks.filter((item) => stories.has(item.id) && item.id !== currentId).reverse();
  const rest = gameweeks.filter((item) => !current.includes(item) && !done.includes(item));

  return (
    <main>
      <PagePanel title="Gameweeks">
        <Countdown gameweeks={data?.gameweeks ?? null} />
      </PagePanel>

      <PageContainer className="flex max-w-3xl flex-col gap-8">
        {loading && <ListSkeleton />}

        {!loading && !data && (
          <ErrorState
            title="We couldn't load the gameweeks."
            description={error ?? undefined}
            onRetry={reload}
          />
        )}

        <GameweekGroup title="Now" gameweeks={current} />
        {currentGameweek ? (
          <FixtureList gameweek={currentGameweek.id} limit={3} />
        ) : (
          noMatches && <ErrorState title="We couldn't load the matches." onRetry={findGameweek} />
        )}
        <GameweekGroup
          title="The story so far"
          gameweeks={done}
          describe={(id) => stories.get(id)?.main?.headline}
        />
        <GameweekGroup title="Still to come" gameweeks={rest} />
      </PageContainer>
    </main>
  );
}

interface GameweekGroupProps {
  title: string;
  gameweeks: Gameweek[];
  describe?: (gameweek: number) => string | undefined;
}

function GameweekGroup({ title, gameweeks, describe }: GameweekGroupProps) {
  if (gameweeks.length === 0) return null;

  return (
    <section>
      <h2 className="text-[28px]">{title}</h2>
      <ul className="mt-3 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
        {gameweeks.map((gameweek) => (
          <li key={gameweek.id} className="border-t border-line first:border-t-0">
            <Link href={`/gameweeks/${gameweek.id}`} className="flex min-h-16 items-center gap-4 px-5 py-2.5">
              <span className="w-9 shrink-0 text-2xl font-black">{gameweek.id}</span>
              <span className="min-w-0">
                <b className="block leading-snug"><StoryText text={describe?.(gameweek.id) ?? gameweek.name} /></b>
                <span className="text-sm text-purple-soft">Deadline {formatTime(gameweek.deadlineTime)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
