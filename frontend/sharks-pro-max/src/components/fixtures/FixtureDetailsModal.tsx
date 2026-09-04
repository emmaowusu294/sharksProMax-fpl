"use client";

import { useEffect } from "react";
import type { Fixture, FixtureEvent } from "@/lib/types";

interface FixtureDetailsModalProps {
  fixture: Fixture | null;
  open: boolean;
  onClose: () => void;
}

function getFixtureStatus(fixture: Fixture) {
  if (fixture.started && !fixture.finished && !fixture.finishedProvisional) {
    return "live";
  }

  if (fixture.finished || fixture.finishedProvisional) {
    return "finished";
  }

  return "upcoming";
}

function getDisplayTeamName(name: string) {
  const displayNames: Record<string, string> = {
    "Ipswich Town": "Ipswich",
    "Manchester United": "Man Utd",
    "Manchester City": "Man City",
    "Tottenham Hotspur": "Spurs",
    "Hull City": "Hull",
    "Nottingham Forest": "Nott'm Forest",
    "Coventry City": "Coventry",
    "Crystal Palace": "Palace",
  };

  return displayNames[name] ?? name;
}

function formatKickoff(kickoffTime: string | null) {
  if (!kickoffTime) return null;

  return new Date(kickoffTime).toLocaleString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EventRow({
  event,
  fixture,
  type,
}: {
  event: FixtureEvent;
  fixture: Fixture;
  type: "goal" | "own_goal" | "assist";
}) {
  const isHomeTeam = event.teamId === fixture.homeTeamId;

  const teamBadge = isHomeTeam
    ? fixture.homeTeamBadgeUrl
    : fixture.awayTeamBadgeUrl;

  return (
    <div className="flex items-center gap-2.5 py-2">
      {/* Minute */}
      {/* <div
        className={[
          "flex h-8 min-w-9 shrink-0 items-center justify-center rounded-lg",
          "border text-[11px] font-bold",
          type === "goal"
            ? "border-cyan/20 bg-cyan/5 text-cyan"
            : "border-blue-400/20 bg-blue-400/5 text-blue-300",
        ].join(" ")}
      >
        {event.minute > 0 ? `${event.minute}'` : "-"}
      </div> */}

      {/* Connector */}
      <div
        className={[
          "h-1.5 w-1.5 shrink-0 rounded-full",
          type === "goal" || type === "own_goal" ? "bg-cyan" : "bg-blue-400",
        ].join(" ")}
      />

      {/* Player */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-line bg-raised">
          <img
            src={event.playerImageUrl || "/images/player-avatar.png"}
            alt=""
            aria-hidden="true"
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = "/images/player-avatar.png";
            }}
            className="h-full w-full object-cover object-top scale-[1.5] translate-y-2"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center rounded-lg border border-line bg-raised/70 px-2.5 py-1.5">
            <span className="truncate text-[12px] font-semibold text-ink">
              {event.playerName}
            </span>
          </div>
        </div>
      </div>

      {/* Club badge */}
      <img
        src={teamBadge}
        alt=""
        aria-hidden="true"
        className="h-6 w-6 shrink-0 object-contain"
      />
    </div>
  );
}

function EventSection({
  title,
  icon,
  events,
  fixture,
  type,
}: {
  title: string;
  icon: React.ReactNode;
  events: FixtureEvent[];
  fixture: Fixture;
  type: "goal" | "own_goal" | "assist";
}) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <span
          className={
            type === "goal" || type === "own_goal"
              ? "text-cyan"
              : "text-blue-300"
          }
        >
          {icon}
        </span>

        <h3 className="text-sm font-bold text-ink">{title}</h3>

        <span className="ml-auto rounded-full border border-line bg-raised px-2 py-0.5 text-[9px] font-bold text-ink-faint">
          {events.length}
        </span>
      </div>

      <div className="rounded-xl border border-line bg-bg/40 px-3">
        {events.length > 0 ? (
          events.map((event, index) => (
            <div
              key={`${event.type}-${event.playerId}-${index}`}
              className={
                index !== events.length - 1 ? "border-b border-line" : ""
              }
            >
              <EventRow event={event} fixture={fixture} type={type} />
            </div>
          ))
        ) : (
          <div className="py-6 text-center text-xs text-ink-faint">
            No {title.toLowerCase()} recorded.
          </div>
        )}
      </div>
    </section>
  );
}

export default function FixtureDetailsModal({
  fixture,
  open,
  onClose,
}: FixtureDetailsModalProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !fixture) {
    return null;
  }

  const status = getFixtureStatus(fixture);

  const goals = fixture.events.filter((event) => event.type === "goal");

  const ownGoals = fixture.events.filter((event) => event.type === "own_goal");

  const assists = fixture.events.filter((event) => event.type === "assist");

  const kickoff = formatKickoff(fixture.kickoffTime);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-bg shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-cyan">
              Gameweek {fixture.gameweek}
            </p>

            <h2 className="mt-1 text-base font-bold text-ink">Match Details</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-raised text-lg text-ink-muted transition hover:border-cyan/30 hover:text-ink"
          >
            ×
          </button>
        </div>

        {/* Match summary */}
        <div className="shrink-0 border-b border-line px-5 py-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            {/* Home */}
            <div className="flex min-w-0 flex-col items-center">
              <img
                src={fixture.homeTeamBadgeUrl}
                alt=""
                aria-hidden="true"
                className="h-12 w-12 object-contain sm:h-14 sm:w-14"
              />

              <span className="mt-2 max-w-full truncate text-center text-xs font-bold text-ink sm:text-sm">
                {getDisplayTeamName(fixture.homeTeamName)}
              </span>

              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-widest text-ink-faint">
                {fixture.homeTeamShortName}
              </span>
            </div>

            {/* Score */}
            <div className="text-center">
              <div className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
                {fixture.homeScore !== null && fixture.awayScore !== null ? (
                  <>
                    {fixture.homeScore}
                    <span className="mx-1.5 text-ink-faint">–</span>
                    {fixture.awayScore}
                  </>
                ) : (
                  <span className="text-base text-ink-faint">vs</span>
                )}
              </div>

              <span
                className={[
                  "mt-1 inline-flex rounded-full border px-2.5 py-1",
                  "text-[8px] font-bold uppercase tracking-[0.16em]",
                  status === "live"
                    ? "border-danger/30 bg-danger/10 text-danger"
                    : status === "finished"
                      ? "border-cyan/20 bg-cyan/5 text-cyan"
                      : "border-line bg-raised text-ink-faint",
                ].join(" ")}
              >
                {status === "live"
                  ? `Live ${fixture.minutes}'`
                  : status === "finished"
                    ? "Full Time"
                    : "Upcoming"}
              </span>

              {kickoff && (
                <p className="mt-2 text-[10px] font-medium text-ink-muted">
                  {kickoff}
                </p>
              )}
            </div>

            {/* Away */}
            <div className="flex min-w-0 flex-col items-center">
              <img
                src={fixture.awayTeamBadgeUrl}
                alt=""
                aria-hidden="true"
                className="h-12 w-12 object-contain sm:h-14 sm:w-14"
              />

              <span className="mt-2 max-w-full truncate text-center text-xs font-bold text-ink sm:text-sm">
                {getDisplayTeamName(fixture.awayTeamName)}
              </span>

              <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-widest text-ink-faint">
                {fixture.awayTeamShortName}
              </span>
            </div>
          </div>
        </div>

        {/* Events */}
        <div className="min-h-0 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
            <EventSection
              title="Goals"
              type="goal"
              events={goals}
              fixture={fixture}
              icon={<span className="text-base">⚽</span>}
            />

            <EventSection
              title="Assists"
              type="assist"
              events={assists}
              fixture={fixture}
              icon={<span className="text-base">◈</span>}
            />

            {ownGoals.length > 0 && (
              <EventSection
                title="Own Goals"
                type="own_goal"
                events={ownGoals}
                fixture={fixture}
                icon={<span className="text-base">↩</span>}
              />
            )}
          </div>

          {goals.length === 0 &&
            ownGoals.length === 0 &&
            assists.length === 0 && (
              <div className="mt-5 rounded-xl border border-dashed border-line bg-raised/40 px-4 py-6 text-center">
                <p className="text-xs font-medium text-ink-muted">
                  No match events recorded yet.
                </p>
              </div>
            )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-line bg-raised/30 px-5 py-3">
          <div className="flex items-center justify-center gap-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            <span>Sharks Pro Max</span>
            <span className="h-1 w-1 rounded-full bg-line" />
            <span>Match Centre</span>
          </div>
        </div>
      </div>
    </div>
  );
}
