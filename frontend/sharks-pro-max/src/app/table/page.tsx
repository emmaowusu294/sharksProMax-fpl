"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import MonthFlyer from "@/components/flyers/MonthFlyer";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import PeriodBoard from "@/components/leaderboard/PeriodBoard";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import Tabs from "@/components/ui/Tabs";
import {
  getGameweekLeaderboard,
  getMonthLeaderboard,
  getSeasonLeaderboard,
} from "@/lib/api";
import { useLoad } from "@/lib/useLoad";

type Scope = "gameweek" | "month" | "season";

export default function TablePage() {
  const [scope, setScope] = useState<Scope>("gameweek");

  return (
    <main>
      <PagePanel title="Table">
        <Link href="/winners" className="text-link">
          All winners this season
        </Link>
      </PagePanel>
      <PageContainer className="flex max-w-3xl flex-col gap-5">
        <Tabs
          label="Which table"
          tabs={[
            { value: "gameweek", label: "Gameweek" },
            { value: "month", label: "Month" },
            { value: "season", label: "Season" },
          ]}
          selected={scope}
          onSelect={setScope}
        />

        {scope === "gameweek" && <GameweekView />}
        {scope === "month" && <MonthView />}
        {scope === "season" && <SeasonView />}
      </PageContainer>
    </main>
  );
}

function GameweekView() {
  // null means the newest gameweek.
  const [gameweek, setGameweek] = useState<number | null>(null);

  // The first answer tells us which gameweek is the newest.
  const [newest, setNewest] = useState<number | null>(null);

  const load = useCallback(async () => {
    const board = await getGameweekLeaderboard(gameweek ?? undefined);

    if (gameweek === null) {
      setNewest(board.gameweekId);
    }

    return board;
  }, [gameweek]);

  const { data, setData, error, loading, reload } = useLoad(load);

  return (
    <>
      {newest && (
        <select
          aria-label="Gameweek"
          value={gameweek ?? newest}
          onChange={(event) => setGameweek(Number(event.target.value))}
          className="field font-semibold"
        >
          {Array.from({ length: newest }, (_, index) => newest - index).map(
            (id) => (
              <option key={id} value={id}>
                Gameweek {id}
              </option>
            ),
          )}
        </select>
      )}

      {loading ? (
        <ListSkeleton />
      ) : data ? (
        <GameweekBoard board={data} showWinner onNewer={setData} />
      ) : (
        <ErrorState description={error ?? undefined} onRetry={reload} />
      )}
    </>
  );
}

function SeasonView() {
  const { data, error, loading, reload } = useLoad(getSeasonLeaderboard);

  if (loading) {
    return <ListSkeleton />;
  }

  return data ? (
    <PeriodBoard board={data} />
  ) : (
    <ErrorState description={error ?? undefined} onRetry={reload} />
  );
}

function MonthView() {
  const [month, setMonth] = useState<string | null>(null);

  // The season answer has the list of months, so we ask for that first
  // and start with the newest month.
  const load = useCallback(async () => {
    if (month) {
      return getMonthLeaderboard(month);
    }

    const season = await getSeasonLeaderboard();
    const newest = season.months[season.months.length - 1];

    return newest ? getMonthLeaderboard(newest) : season;
  }, [month]);

  const { data, setData, error, loading, reload } = useLoad(load);

  return (
    <>
      {data && (
        <select
          aria-label="Month"
          value={data.title}
          onChange={(event) => setMonth(event.target.value)}
          className="field font-semibold"
        >
          {[...data.months].reverse().map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )}

      {loading ? (
        <ListSkeleton />
      ) : data ? (
        <>
          <MonthFlyer board={data} onNewer={setData} />
          <PeriodBoard board={data} />
        </>
      ) : (
        <ErrorState description={error ?? undefined} onRetry={reload} />
      )}
    </>
  );
}
