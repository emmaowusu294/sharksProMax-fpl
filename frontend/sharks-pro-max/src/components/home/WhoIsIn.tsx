"use client";

import { useState } from "react";
import { getListState, showsCard } from "@/lib/entries";
import { formatDeadline } from "@/lib/scores";
import type { GameweekLeaderboard, NextEntries } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

interface WhoIsInProps {
  next: NextEntries | null;
  board: GameweekLeaderboard;
  meId: number | null;
}

const FEW = 6;

// Who is in for the gameweek that has not started yet. After the deadline the
// list with the captains takes its place.
export default function WhoIsIn({ next, board, meId }: WhoIsInProps) {
  const now = useNow();

  if (!next?.deadline || !showsCard(next, board.isProvisional, now)) return null;

  return (
    <section data-keep="who-is-in" className="mb-8 rounded-[4px_28px_4px_4px] bg-white px-5 py-4">
      <TeamsIn next={next} meId={meId} limit={FEW} />
      {getListState(next, now) === "open" && (
        <p className="mt-2 text-[15px] text-purple-soft">Deadline: {formatDeadline(next.deadline)}</p>
      )}
    </section>
  );
}

interface TeamsInProps {
  next: NextEntries;
  meId: number | null;
  // Show only the first few, with a button for the rest.
  limit?: number;
}

// The list itself. The card above and the sheet of the deadline box share it.
export function TeamsIn({ next, meId, limit = Infinity }: TeamsInProps) {
  const [showAll, setShowAll] = useState(false);

  // My own team first, so I see it without opening the whole list.
  const teams = [...next.teams].sort((a, b) => Number(b.entryId === meId) - Number(a.entryId === meId));
  // "See all" for one or two more names would only be extra work.
  const isLong = teams.length > limit + 2;
  const shown = isLong && !showAll ? teams.slice(0, limit) : teams;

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
            {shown.map((team) => (
              <li
                key={team.entryId}
                className={cn(
                  "max-w-full rounded-lg px-2.5 py-1 text-[15px] font-bold [overflow-wrap:anywhere]",
                  // Cyan always means you.
                  team.entryId === meId ? "bg-cyan" : "bg-lilac",
                )}
              >
                <bdi>{team.teamName}</bdi>
                {team.entryId === meId && " (you)"}
              </li>
            ))}
          </ul>
          {isLong && (
            <button
              type="button"
              className="text-link mt-1"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer" : `See all ${teams.length}`}
            </button>
          )}
        </>
      )}
    </>
  );
}
