"use client";

import { useCallback, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import GameweekBoard from "@/components/leaderboard/GameweekBoard";
import PeriodBoard from "@/components/leaderboard/PeriodBoard";
import ErrorState from "@/components/ui/ErrorState";
import { LeaderboardSkeleton } from "@/components/ui/LoadingSkeleton";
import Tabs from "@/components/ui/Tabs";
import {
  getGameweekLeaderboard,
  getMonthLeaderboard,
  getSeasonLeaderboard,
} from "@/lib/api";
import { useLoad } from "@/lib/useLoad";

type Scope = "gameweek" | "month" | "season";

const SELECT_STYLE =
  "h-12 w-full rounded-xl border border-line bg-bg-raised px-4 text-base text-ink";

export default function TablePage() {
  const [scope, setScope] = useState<Scope>("gameweek");

  return (
    <PageContainer className="flex flex-col gap-6 py-6 sm:py-10">
      <h1 className="font-display text-3xl font-bold text-ink">Table</h1>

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
        <select
          aria-label="Gameweek"
          value={gameweek ?? newest}
          onChange={(event) => setGameweek(Number(event.target.value))}
          className={SELECT_STYLE}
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
        <LeaderboardSkeleton />
      ) : data ? (
        <GameweekBoard board={data} />
      ) : (
        <ErrorState description={error ?? undefined} onRetry={reload} />
      )}
    </>
  );
}

function SeasonView() {
  const { data, error, loading, reload } = useLoad(getSeasonLeaderboard);

  if (loading) {
    return <LeaderboardSkeleton />;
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
        <select
          aria-label="Month"
          value={data.title}
          onChange={(event) => setMonth(event.target.value)}
          className={SELECT_STYLE}
        >
          {[...data.months].reverse().map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )}

      {loading ? (
        <LeaderboardSkeleton />
      ) : data ? (
        <PeriodBoard board={data} />
      ) : (
        <ErrorState description={error ?? undefined} onRetry={reload} />
      )}
    </>
  );
}
