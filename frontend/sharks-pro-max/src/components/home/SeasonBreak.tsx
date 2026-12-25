import Link from "next/link";
import TeamName from "@/components/ui/TeamName";
import { formatDeadline } from "@/lib/scores";
import type { SeasonBreak as Break } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import { cn } from "@/lib/utils";

// Between two seasons: when it starts again, and who was best last time.
export default function SeasonBreak({ pause }: { pause: Break }) {
  const { myTeam } = useMyTeam();

  return (
    <>
      <p className="text-[19px] font-bold leading-snug">
        {pause.firstDeadline
          ? `Pick your FPL team for ${pause.newSeason} before ${formatDeadline(pause.firstDeadline)}.`
          : `Pick your FPL team for ${pause.newSeason}.`}{" "}
        The table comes back with the first match.
      </p>

      {pause.top.length > 0 && (
        <section>
          <h2 className="text-[28px]">Top 3 of {pause.lastSeason}</h2>
          <ol className="mt-4 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
            {pause.top.map((team) => (
              <li
                key={team.entryId}
                // Green is for the winner of the season.
                className={cn(
                  "flex items-center gap-4 px-5",
                  team.rank === 1 ? "bg-green py-5" : "border-t border-line py-3.5",
                )}
              >
                <span className={cn("w-7 shrink-0 font-black", team.rank === 1 ? "text-[44px] leading-none" : "text-2xl")}>
                  {team.rank}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-extrabold leading-tight [overflow-wrap:anywhere]", team.rank === 1 && "text-2xl font-black")}>
                    <TeamName name={team.teamName} />
                    {team.entryId === myTeam && <span className="ml-1.5 rounded bg-cyan px-1.5 text-sm font-bold">You</span>}
                  </span>
                  <span className={cn("block text-[15px]", team.rank !== 1 && "text-purple-soft")}>
                    <bdi>{team.managerName}</bdi>
                  </span>
                </span>
                <span className="text-right text-2xl font-black leading-none">
                  {team.points}
                  <small className="mt-1 block text-[13px] font-semibold">points</small>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/winners" className="text-link mt-2">
            All winners of {pause.lastSeason}
          </Link>
        </section>
      )}
    </>
  );
}
