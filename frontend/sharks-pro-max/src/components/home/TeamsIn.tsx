import TeamName from "@/components/ui/TeamName";
import type { NextEntries } from "@/lib/types";
import { cn } from "@/lib/utils";

// Everybody who is in for the next gameweek.
export default function TeamsIn({ next, meId }: { next: NextEntries; meId: number | null }) {
  // My own team first, so I see it at once.
  const teams = [...next.teams].sort((a, b) => Number(b.entryId === meId) - Number(a.entryId === meId));

  return (
    <>
      <h2 className="text-[24px]">In for gameweek {next.gameweekId}</h2>

      {teams.length === 0 ? (
        <p className="mt-1.5 font-bold">The list opens soon.</p>
      ) : (
        <>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[44px] font-black leading-none tracking-tight">{teams.length}</span>
            <span className="font-bold">{teams.length === 1 ? "team" : "teams"}</span>
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {teams.map((team) => (
              <li
                key={team.entryId}
                className={cn(
                  "max-w-full rounded-lg px-2.5 py-1 text-[15px] font-bold [overflow-wrap:anywhere]",
                  // Cyan always means you.
                  team.entryId === meId ? "bg-cyan" : "bg-lilac",
                )}
              >
                <TeamName name={team.teamName} />
                {team.entryId === meId && " (you)"}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
