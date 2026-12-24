"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import GameweekSteps from "@/components/pitch/GameweekSteps";
import TeamsMessage from "@/components/pitch/TeamsMessage";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { getSeasonLeaderboard } from "@/lib/api";
import { findRival } from "@/lib/pitch/compare";
import { useTeams } from "@/lib/pitch/useTeams";
import { isolate } from "@/lib/stories/you";
import type { PeriodEntry } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";
import CompareResult from "./CompareResult";
import ShareLink from "./ShareLink";

// Two teams next to each other. The address is the only place that remembers
// the choice: /compare?a=1&b=2&gw=16. So the link always opens the same thing.
export default function CompareView() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { myTeam } = useMyTeam();
  const { data: season, error, loading, reload } = useLoad(getSeasonLeaderboard);

  const read = (name: string) => Number(params.get(name)) || null;
  const known = (id: number | null) => (season?.entries.some((entry) => entry.entryId === id) ? id : null);

  const a = known(read("a"));
  const b = known(read("b"));
  const asked = read("gw");
  // A gameweek that has not started, or a wrong number, opens the newest one.
  const gameweek =
    season && asked && Number.isInteger(asked) && asked >= 1 && asked <= season.lastGameweek ? asked : null;
  const isReady = a !== null && b !== null;

  const teams = useTeams(isReady ? [a, b] : [], gameweek);
  const shown = teams.data?.gameweekId ?? null;

  function open(next: { a?: number | null; b?: number | null; gw?: number | null }) {
    const all = { a, b, gw: gameweek, ...next };
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(all)) if (value) query.set(name, String(value));

    router.replace(`${path}?${query}`, { scroll: false });
  }

  // No teams in the address: start with me and my closest rival.
  const hasChoice = params.has("a") || params.has("b");
  useEffect(() => {
    if (!season || hasChoice || !myTeam) return;

    const rival = findRival(season, myTeam);
    if (rival) router.replace(`${path}?a=${myTeam}&b=${rival}`, { scroll: false });
  }, [season, hasChoice, myTeam, path, router]);

  // The newest gameweek changes every week, so a link needs its number.
  useEffect(() => {
    if (isReady && shown && !gameweek) {
      router.replace(`${path}?a=${a}&b=${b}&gw=${shown}`, { scroll: false });
    }
  }, [isReady, shown, gameweek, a, b, path, router]);

  // The same team twice says nothing, so the two change places.
  const pick = (side: "a" | "b", id: number) => {
    const other = side === "a" ? b : a;
    const mine = side === "a" ? a : b;
    const swap = id === other ? { [side === "a" ? "b" : "a"]: mine } : {};

    open({ ...swap, [side]: id });
  };

  return (
    <main>
      <PagePanel title="Compare two teams">
        {season && (
          <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
            <TeamSelect label="First team" people={season.entries} value={a} onPick={(id) => pick("a", id)} />
            <TeamSelect label="Second team" people={season.entries} value={b} onPick={(id) => pick("b", id)} />
          </div>
        )}
      </PagePanel>

      <PageContainer className="flex max-w-3xl flex-col gap-5">
        {loading && <ListSkeleton />}
        {!loading && !season && <ErrorState description={error ?? undefined} onRetry={reload} />}
        {season && !isReady && (hasChoice || !myTeam) && <p>Pick two teams to see the difference.</p>}

        {isReady && !teams.data && (teams.loading ? <ListSkeleton /> : <TeamsMessage problem={teams.problem} onRetry={teams.reload} />)}

        {isReady && teams.data && (
          <>
            <GameweekSteps
              value={gameweek ?? teams.data.gameweekId}
              latest={teams.data.latestGameweekId}
              nextDeadline={teams.data.nextDeadline}
              onChange={(gw) => open({ gw })}
            />
            <CompareResult data={teams.data} meId={myTeam} busy={teams.loading} />
            <ShareLink />
          </>
        )}
      </PageContainer>
    </main>
  );
}

interface TeamSelectProps {
  label: string;
  people: PeriodEntry[];
  value: number | null;
  onPick: (entryId: number) => void;
}

function TeamSelect({ label, people, value, onPick }: TeamSelectProps) {
  const sorted = [...people].sort((x, y) => x.teamName.localeCompare(y.teamName));

  return (
    <select
      aria-label={label}
      className="field font-semibold"
      value={value ?? ""}
      onChange={(event) => onPick(Number(event.target.value))}
    >
      <option value="" disabled>
        {label}
      </option>
      {sorted.map((person) => (
        <option key={person.entryId} value={person.entryId}>
          {isolate(person.teamName)} ({isolate(person.managerName)})
        </option>
      ))}
    </select>
  );
}
