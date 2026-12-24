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
  const [showAll, setShowAll] = useState(false);

  if (!next?.deadline || !showsCard(next, board.isProvisional, now)) return null;

  // My own team first, so I see it without opening the whole list.
  const teams = [...next.teams].sort((a, b) => Number(b.entryId === meId) - Number(a.entryId === meId));
  // "See all" for one or two more names would only be extra work.
  const isLong = teams.length > FEW + 2;
  const shown = isLong && !showAll ? teams.slice(0, FEW) : teams;

  return (
    <section
      id="who-is-in"
      data-keep="who-is-in"
      className="mb-8 scroll-mt-20 rounded-[4px_28px_4px_4px] bg-white px-5 py-4"
    >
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

      {getListState(next, now) === "open" && (
        <p className="mt-2 text-[15px] text-purple-soft">Deadline: {formatDeadline(next.deadline)}</p>
      )}
    </section>
  );
}

// One line at the top of Home, about my own team. It is worked out on this
// phone, so nobody else can see it.
export function AmIIn({ next, board, meId }: WhoIsInProps) {
  const now = useNow();

  if (!next?.deadline || !showsCard(next, board.isProvisional, now)) return null;

  const count = next.teams.length;
  const isIn = next.teams.some((team) => team.entryId === meId);
  const isOpen = getListState(next, now) === "open";

  return (
    <div className="mb-2 max-w-[440px]">
      {meId !== null && count > 0 && (isIn || isOpen) && (
        <p
          role="status"
          className={cn("rounded-xl px-3.5 py-2.5 font-bold text-purple", isIn ? "bg-cyan" : "bg-white")}
        >
          {isIn
            ? "You're in ✅"
            : `You're not on the list yet. Message the leader before ${formatDeadline(next.deadline)}.`}
        </p>
      )}
      <a href="#who-is-in" className="text-link">
        {count === 0
          ? `Gameweek ${next.gameweekId}: the list opens soon`
          : `${count} ${count === 1 ? "team is" : "teams are"} in for gameweek ${next.gameweekId}`}
      </a>
    </div>
  );
}
