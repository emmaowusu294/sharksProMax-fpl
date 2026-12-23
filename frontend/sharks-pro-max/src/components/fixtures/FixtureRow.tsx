import { getClubName, getStatus } from "@/lib/fixtures";
import type { Fixture } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FixtureRowProps {
  fixture: Fixture;
  onSelect: () => void;
}

export default function FixtureRow({ fixture, onSelect }: FixtureRowProps) {
  const status = getStatus(fixture);

  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        onClick={onSelect}
        className="grid min-h-16 w-full grid-cols-[1fr_84px_1fr] items-center gap-2 px-3 py-2 font-bold"
      >
        <span className="text-right leading-tight">{getClubName(fixture.homeTeamName)}</span>
        <MatchScore fixture={fixture} />
        <span className="text-left leading-tight">{getClubName(fixture.awayTeamName)}</span>
        {status === "live" && (
          <span className="col-span-3 text-sm font-semibold">Live, {fixture.minutes} minutes</span>
        )}
      </button>
    </li>
  );
}

// The score in a box, or the kick-off time when there is none yet.
export function MatchScore({ fixture, large = false }: { fixture: Fixture; large?: boolean }) {
  const hasScore = fixture.homeScore !== null && fixture.awayScore !== null;

  return (
    <span
      className={cn(
        "rounded-lg px-2 py-1.5 text-center font-black",
        large ? "text-3xl" : "text-lg",
        getStatus(fixture) === "live" ? "bg-purple text-white" : "bg-lilac",
      )}
    >
      {hasScore
        ? `${fixture.homeScore}\u2013${fixture.awayScore}`
        : fixture.kickoffTime
          ? new Date(fixture.kickoffTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
          : "TBC"}
    </span>
  );
}
