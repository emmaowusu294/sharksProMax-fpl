import HasLeft from "@/components/ui/HasLeft";
import TeamName from "@/components/ui/TeamName";
import type { WinnerTeam } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WinnerNamesProps {
  teams: WinnerTeam[];
  meId: number | null;
  isBig?: boolean;
}

// The team, with the person small below it. A shared win has more of them.
export default function WinnerNames({ teams, meId, isBig = false }: WinnerNamesProps) {
  return (
    <>
      {teams.map((team) => (
        <span key={team.entryId} className="block [&+&]:mt-1.5">
          <span
            className={cn(
              "block leading-tight [overflow-wrap:anywhere]",
              isBig ? "text-2xl font-black" : "text-[18px] font-extrabold",
            )}
          >
            <TeamName name={team.teamName} />
            {/* Cyan always means you. */}
            {team.entryId === meId && (
              <span className="ml-1.5 inline-block rounded bg-cyan px-1.5 align-middle text-sm font-bold leading-normal">
                You
              </span>
            )}
          </span>
          <span className={cn("block text-[15px]", !isBig && "text-purple-soft")}>
            <bdi>{team.managerName}</bdi> {team.hasLeft && <HasLeft />}
          </span>
        </span>
      ))}
    </>
  );
}
