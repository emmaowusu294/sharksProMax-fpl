"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import MonthFlyerLink from "@/components/flyers/MonthFlyerLink";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import PeriodBoard from "@/components/leaderboard/PeriodBoard";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import GameweekPicker from "@/components/ui/GameweekPicker";
import MonthPicker from "@/components/ui/MonthPicker";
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

  const { data, error, loading, reload } = useLoad(load);

  return (
    <>
      {newest && (
        <GameweekPicker value={gameweek ?? newest} max={newest} onChange={setGameweek} />
      )}

      {loading ? (
        <ListSkeleton />
      ) : data ? (
        <GameweekBoard board={data} showWinner />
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

  const { data, error, loading, reload } = useLoad(load);

  return (
    <>
      {data && (
        <MonthPicker value={data.title} months={data.months} onChange={setMonth} />
      )}

      {loading ? (
        <ListSkeleton />
      ) : data ? (
        <>
          <MonthFlyerLink board={data} />
          <PeriodBoard board={data} />
        </>
      ) : (
        <ErrorState description={error ?? undefined} onRetry={reload} />
      )}
    </>
  );
}
