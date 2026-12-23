"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sendGAEvent } from "@next/third-parties/google";
import EmptyState from "@/components/ui/EmptyState";
import Sheet from "@/components/ui/Sheet";
import { getFixtures } from "@/lib/api";
import { getStatus, groupByDay, pickNextMatches } from "@/lib/fixtures";
import type { Fixture } from "@/lib/types";
import FixtureDetails from "./FixtureDetails";
import FixtureRow from "./FixtureRow";

interface FixtureListProps {
  gameweek: number;
  // Home shows only the next few matches.
  limit?: number;
}

export default function FixtureList({ gameweek, limit }: FixtureListProps) {
  const { fixtures, error } = useFixtures(gameweek);
  const [selected, setSelected] = useState<Fixture | null>(null);
  const [open, setOpen] = useState(false);

  function showDetails(fixture: Fixture) {
    sendGAEvent("event", "fixture_selected", {
      gameweek: fixture.gameweek,
      fixture_id: fixture.id,
      home_team: fixture.homeTeamName,
      away_team: fixture.awayTeamName,
      source: limit ? "preview" : "gameweek_page",
    });

    setSelected(fixture);
    setOpen(true);
  }

  const shown = fixtures && limit ? pickNextMatches(fixtures, limit) : fixtures;
  const liveCount = (fixtures ?? []).filter((fixture) => getStatus(fixture) === "live").length;

  return (
    <section id="matches" className="scroll-mt-20">
      <h2 className="text-[28px]">
        {limit ? `Gameweek ${gameweek} matches` : "Matches"}
        {liveCount > 0 && (
          <span className="ml-2 inline-block rounded-lg bg-purple px-2 py-1 align-middle text-sm text-white">
            {liveCount} live
          </span>
        )}
      </h2>

      {!shown && !error && <div className="skeleton mt-4 h-56" role="status" aria-label="Loading" />}
      {!shown && error && <p className="mt-3">{error}</p>}
      {shown?.length === 0 && (
        <div className="mt-4">
          <EmptyState title="No matches yet for this gameweek." />
        </div>
      )}

      {shown &&
        groupByDay(shown).map((day) => (
          <div key={day.key} className="mt-4">
            <h3 className="font-extrabold">{day.label}</h3>
            <ul className="mt-2 overflow-hidden rounded-[4px_20px_4px_4px] bg-white">
              {day.fixtures.map((fixture) => (
                <FixtureRow key={fixture.id} fixture={fixture} onSelect={() => showDetails(fixture)} />
              ))}
            </ul>
          </div>
        ))}

      {limit && shown && shown.length > 0 && (
        <Link
          href={`/gameweeks/${gameweek}#matches`}
          className="btn-secondary mt-4 w-full"
          onClick={() => sendGAEvent("event", "view_all_fixtures", { gameweek })}
        >
          View all matches
        </Link>
      )}

      <Sheet label="Match details" open={open} onClose={() => setOpen(false)}>
        {selected && (
          // Take the newest copy, so the score in the sheet stays fresh.
          <FixtureDetails fixture={fixtures?.find((item) => item.id === selected.id) ?? selected} />
        )}
      </Sheet>
    </section>
  );
}

// Loads the matches, and again every minute while the page is on screen.
function useFixtures(gameweek: number) {
  const [fixtures, setFixtures] = useState<Fixture[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (document.visibilityState !== "visible") return;

      try {
        const answer = await getFixtures(gameweek);
        if (!cancelled) {
          setFixtures(answer);
          setError(null);
        }
      } catch (problem) {
        if (!cancelled) {
          setError(problem instanceof Error ? problem.message : "We couldn't load the matches.");
        }
      }
    }

    setFixtures(null);
    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [gameweek]);

  return { fixtures, error };
}
