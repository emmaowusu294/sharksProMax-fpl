"use client";

import { useEffect, useMemo, useState } from "react";
import type { Fixture } from "@/lib/types";
import { getFixtures } from "@/lib/api";
import FixtureCard from "./FixtureCard";
import FixturesModal from "./FixturesModal";
import FixtureDetailsModal from "./FixtureDetailsModal";
import { sendGAEvent } from "@next/third-parties/google";

interface FixtureDayGroup {
  key: string;
  label: string;
  fixtures: Fixture[];
}

function getDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function getDayLabel(date: Date) {
  const today = new Date();

  const todayKey = getDateKey(today);
  const fixtureKey = getDateKey(date);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const yesterdayKey = getDateKey(yesterday);
  const tomorrowKey = getDateKey(tomorrow);

  if (fixtureKey === todayKey) {
    return "Today";
  }

  if (fixtureKey === tomorrowKey) {
    return "Tomorrow";
  }

  if (fixtureKey === yesterdayKey) {
    return "Yesterday";
  }

  return date.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function getFixtureTime(fixture: Fixture) {
  return fixture.kickoffTime
    ? new Date(fixture.kickoffTime).getTime()
    : Number.MAX_SAFE_INTEGER;
}

function selectPreviewFixtures(fixtures: Fixture[]) {
  const live = fixtures
    .filter((fixture) => fixture.started && !fixture.finished)
    .sort((a, b) => getFixtureTime(a) - getFixtureTime(b));

  const upcoming = fixtures
    .filter((fixture) => !fixture.started && !fixture.finished)
    .sort((a, b) => getFixtureTime(a) - getFixtureTime(b));

  const finished = fixtures
    .filter((fixture) => fixture.finished)
    .sort((a, b) => getFixtureTime(b) - getFixtureTime(a));

  if (live.length > 0) {
    return [...live, ...upcoming].slice(0, 3);
  }

  if (upcoming.length > 0) {
    return upcoming.slice(0, 3);
  }

  return finished.slice(0, 3);
}

function groupFixturesByDay(fixtures: Fixture[]): FixtureDayGroup[] {
  const groups = new Map<string, FixtureDayGroup>();

  const sortedFixtures = [...fixtures].sort(
    (a, b) => getFixtureTime(a) - getFixtureTime(b),
  );

  for (const fixture of sortedFixtures) {
    if (!fixture.kickoffTime) {
      const key = "unknown";

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: "Date TBC",
          fixtures: [],
        });
      }

      groups.get(key)!.fixtures.push(fixture);

      continue;
    }

    const date = new Date(fixture.kickoffTime);
    const key = getDateKey(date);

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        label: getDayLabel(date),
        fixtures: [],
      });
    }

    groups.get(key)!.fixtures.push(fixture);
  }

  return Array.from(groups.values());
}

interface FixturePreviewProps {
  gameweek: number;
}

export default function FixturePreview({ gameweek }: FixturePreviewProps) {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);

  const [selectedFixture, setSelectedFixture] = useState<Fixture | null>(null);

  const [detailsOpenedFrom, setDetailsOpenedFrom] = useState<
    "preview" | "fixtures"
  >("preview");

  useEffect(() => {
    let cancelled = false;
    let interval: number | undefined;

    async function loadFixtures() {
      try {
        const data = await getFixtures(gameweek);

        if (!cancelled) {
          setFixtures(data);
          setError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setError(
            error instanceof Error ? error.message : "Unable to load fixtures.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    function startPolling() {
      if (interval !== undefined) {
        window.clearInterval(interval);
      }

      interval = window.setInterval(async () => {
        await loadFixtures();
      }, 60_000);
    }

    function stopPolling() {
      if (interval !== undefined) {
        window.clearInterval(interval);
        interval = undefined;
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadFixtures();
        startPolling();
      } else {
        stopPolling();
      }
    }

    loadFixtures();
    startPolling();

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;

      stopPolling();

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [gameweek]);

  const previewFixtures = useMemo(
    () => selectPreviewFixtures(fixtures),
    [fixtures],
  );

  const groupedFixtures = useMemo(
    () => groupFixturesByDay(previewFixtures),
    [previewFixtures],
  );

  const liveFixtureCount = fixtures.filter(
    (fixture) =>
      fixture.started && !fixture.finished && !fixture.finishedProvisional,
  ).length;

  function handlePreviewFixtureClick(fixture: Fixture) {
    sendGAEvent("event", "fixture_selected", {
      gameweek: fixture.gameweek,
      fixture_id: fixture.id,
      home_team: fixture.homeTeamName,
      away_team: fixture.awayTeamName,
      source: "preview",
    });

    setDetailsOpenedFrom("preview");
    setSelectedFixture(fixture);
  }

  function handleFixturesModalFixtureClick(fixture: Fixture) {
    sendGAEvent("event", "fixture_selected", {
      gameweek: fixture.gameweek,
      fixture_id: fixture.id,
      home_team: fixture.homeTeamName,
      away_team: fixture.awayTeamName,
      source: "fixtures_modal",
    });

    setDetailsOpenedFrom("fixtures");
    setSelectedFixture(fixture);
    setModalOpen(false);
  }

  function handleDetailsClose() {
    setSelectedFixture(null);

    if (detailsOpenedFrom === "fixtures") {
      setModalOpen(true);
    }
  }

  if (loading) {
    return (
      <section className="overflow-hidden rounded-[28px] border border-line bg-bg-surface p-5 sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
          Matches
        </p>

        <h2 className="mt-1 text-xl font-bold text-ink">Gameweek {gameweek}</h2>

        <div className="mt-5 animate-pulse space-y-4">
          <div className="h-4 w-24 rounded bg-bg-raised" />
          <div className="h-16 rounded-xl bg-bg-raised" />
          <div className="h-16 rounded-xl bg-bg-raised" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="overflow-hidden rounded-[28px] border border-line bg-bg-surface p-5 sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
          Matches
        </p>

        <h2 className="mt-1 text-xl font-bold text-ink">Gameweek {gameweek}</h2>

        <p className="mt-4 text-sm text-ink-muted">{error}</p>
      </section>
    );
  }

  if (previewFixtures.length === 0) {
    return (
      <section className="overflow-hidden rounded-[28px] border border-line bg-bg-surface p-5 sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
          Matches
        </p>

        <h2 className="mt-1 text-xl font-bold text-ink">Gameweek {gameweek}</h2>

        <p className="mt-4 text-sm text-ink-muted">
          No fixtures available for this gameweek.
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="overflow-hidden rounded-[28px] border border-line bg-bg-surface">
        <div className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
              Matches
            </p>

            <div className="mt-1 flex items-center gap-2">
              <h2 className="text-xl font-bold text-ink">GW {gameweek}</h2>

              {liveFixtureCount > 0 && (
                <span className="flex items-center gap-1.5 rounded-full bg-danger/10 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.12em] text-danger">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" />
                  {liveFixtureCount} Live
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sendGAEvent("event", "view_all_fixtures", {
                gameweek,
              });

              setModalOpen(true);
            }}
            className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan transition-opacity hover:opacity-80"
          >
            View all →
          </button>
        </div>

        <div className="px-5 pb-4 sm:px-6">
          {groupedFixtures.map((group, groupIndex) => (
            <div
              key={group.key}
              className={groupIndex > 0 ? "border-t border-line pt-3" : ""}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">{group.label}</h3>

                <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                  {group.fixtures.length}{" "}
                  {group.fixtures.length === 1 ? "match" : "matches"}
                </span>
              </div>

              <div className="divide-y divide-line">
                {group.fixtures.map((fixture) => (
                  <FixtureCard
                    key={fixture.id}
                    fixture={fixture}
                    onClick={() => handlePreviewFixtureClick(fixture)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <FixturesModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        gameweek={gameweek}
        fixtures={fixtures}
        onFixtureClick={handleFixturesModalFixtureClick}
      />

      <FixtureDetailsModal
        fixture={selectedFixture}
        open={selectedFixture !== null}
        onClose={handleDetailsClose}
      />
    </>
  );
}
