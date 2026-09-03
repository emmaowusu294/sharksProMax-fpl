"use client";

import { useEffect, useRef } from "react";
import type { Fixture } from "@/lib/types";
import FixtureCard from "./FixtureCard";

interface FixturesModalProps {
  open: boolean;
  onClose: () => void;
  gameweek: number;
  fixtures: Fixture[];
  onFixtureClick: (fixture: Fixture) => void;
}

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

export default function FixturesModal({
  open,
  onClose,
  gameweek,
  fixtures,
  onFixtureClick,
}: FixturesModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";

      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const groupedFixtures = groupFixturesByDay(fixtures);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Gameweek ${gameweek} fixtures`}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="relative flex max-h-[calc(100dvh-1rem)] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border border-line bg-bg-surface sm:max-h-[90dvh] sm:rounded-[28px]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-5 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
              Matches
            </p>

            <h2 className="mt-1 text-xl font-bold text-ink">
              Gameweek {gameweek}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close fixtures"
            className="rounded-full p-2 text-ink-muted transition-colors hover:bg-bg-raised hover:text-ink"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Fixtures */}
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {groupedFixtures.map((group, groupIndex) => (
            <section key={group.key} className={groupIndex > 0 ? "mt-5" : ""}>
              {/* Day heading */}
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">{group.label}</h3>

                <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                  {group.fixtures.length}{" "}
                  {group.fixtures.length === 1 ? "match" : "matches"}
                </span>
              </div>

              {/* Matches */}
              <div className="divide-y divide-line">
                {group.fixtures.map((fixture) => (
                  <FixtureCard
                    key={fixture.id}
                    fixture={fixture}
                    onClick={() => onFixtureClick(fixture)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
