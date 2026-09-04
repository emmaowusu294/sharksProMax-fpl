import type { Fixture } from "@/lib/types";

interface FixtureCardProps {
  fixture: Fixture;
  onClick: () => void;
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

function getFixtureStatus(fixture: Fixture) {
  if (fixture.started && !fixture.finished && !fixture.finishedProvisional) {
    return "live";
  }

  if (fixture.finished || fixture.finishedProvisional) {
    return "finished";
  }

  return "upcoming";
}

export default function FixtureCard({ fixture, onClick }: FixtureCardProps) {
  const status = getFixtureStatus(fixture);

  const homeTeamName = getDisplayTeamName(fixture.homeTeamName);

  const awayTeamName = getDisplayTeamName(fixture.awayTeamName);

  const kickoffTime = fixture.kickoffTime
    ? new Date(fixture.kickoffTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <article className="py-3 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-xl px-2 py-1 text-left transition-colors hover:bg-raised/40 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan/50"
      >
        {/* Match status */}
        <div className="mb-2 flex items-center justify-between">
          {status === "live" ? (
            <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-danger">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" />
              Live
            </span>
          ) : status === "finished" ? (
            <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              Full Time
            </span>
          ) : (
            <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              Upcoming
            </span>
          )}

          {status === "live" ? (
            <span className="text-[10px] font-semibold text-danger">
              {fixture.minutes}'
            </span>
          ) : status === "upcoming" && kickoffTime ? (
            <span className="text-[11px] font-medium text-ink-muted">
              {kickoffTime}
            </span>
          ) : null}
        </div>

        {/* Teams + score */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Home */}
          <div className="flex min-w-0 items-center justify-end gap-2">
            <span className="truncate text-right text-[13px] font-semibold text-ink">
              {homeTeamName}
            </span>

            <img
              src={fixture.homeTeamBadgeUrl}
              alt=""
              aria-hidden="true"
              className="h-6 w-6 shrink-0 object-contain"
            />
          </div>

          {/* Score */}
          <div className="min-w-[58px] text-center">
            {fixture.homeScore !== null && fixture.awayScore !== null ? (
              <span
                className={
                  status === "live"
                    ? "text-lg font-bold tracking-tight text-danger"
                    : "text-lg font-bold tracking-tight text-ink"
                }
              >
                {fixture.homeScore}

                <span className="mx-1 text-ink-faint">–</span>

                {fixture.awayScore}
              </span>
            ) : (
              <span className="text-xs font-semibold text-ink-faint">vs</span>
            )}
          </div>

          {/* Away */}
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={fixture.awayTeamBadgeUrl}
              alt=""
              aria-hidden="true"
              className="h-6 w-6 shrink-0 object-contain"
            />

            <span className="truncate text-[13px] font-semibold text-ink">
              {awayTeamName}
            </span>
          </div>
        </div>

        {/* Short names */}
        <div className="mt-0.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="text-right text-[8px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
            {fixture.homeTeamShortName}
          </span>

          <span className="min-w-[58px]" />

          <span className="text-[8px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
            {fixture.awayTeamShortName}
          </span>
        </div>
      </button>
    </article>
  );
}
