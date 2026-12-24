"use client";

import { useCallback, useState } from "react";
import Sheet from "@/components/ui/Sheet";
import { countPoints, formatKickOff, getBadge, isOnBench, nameReason, points } from "@/lib/pitch/team";
import { signed } from "@/lib/scores";
import type { Team, TeamPlayer, TeamPlayerMatch } from "@/lib/types";
import Shirt from "./Shirt";

// Gives you a function that opens the sheet, and the sheet itself. It keeps the
// player's number, so an open sheet also shows new points.
export function usePlayerSheet(team: Team | undefined) {
  const [id, setId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const player = team?.players.find((item) => item.id === id);

  const show = useCallback((next: TeamPlayer) => {
    setId(next.id);
    setOpen(true);
  }, []);

  const sheet = (
    <Sheet label="Where the points came from" open={open && player !== undefined} onClose={() => setOpen(false)}>
      {team && player && <PlayerDetails player={player} team={team} />}
    </Sheet>
  );

  return { show, sheet };
}

function PlayerDetails({ player, team }: { player: TeamPlayer; team: Team }) {
  const badge = getBadge(player, team);
  const isDouble = player.times === 2;

  return (
    <>
      <div className="flex items-center gap-4">
        <Shirt clubCode={player.clubCode} className="w-14 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-[28px]">{player.name}</h2>
          <p className="text-purple-soft">
            {player.club || "Club not known"}
            {badge && (badge === "C" ? ", captain" : ", vice-captain")}
          </p>
        </div>
      </div>

      {player.matches.length === 0 && <p className="mt-4">No match in this gameweek.</p>}
      {player.matches.map((match) => (
        <Match key={match.matchId} match={match} />
      ))}

      <dl className="mt-4 border-t-[3px] border-purple pt-3 font-extrabold">
        {isDouble && <Row label="Points" value={player.points} />}
        <div className="flex items-center justify-between gap-4">
          <dt>{isDouble ? "Captain, counts twice" : isOnBench(player) ? "Points on the bench" : "Points"}</dt>
          <dd className="text-[40px] font-black leading-none">
            {signed(isOnBench(player) ? player.points : countPoints(player))}
          </dd>
        </div>
      </dl>
      {isOnBench(player) && <p className="mt-2 text-purple-soft">The bench does not count.</p>}
    </>
  );
}

function Match({ match }: { match: TeamPlayerMatch }) {
  const total = match.reasons.reduce((sum, reason) => sum + reason.points, 0);
  const hasScore = match.homeScore !== null && match.awayScore !== null;

  return (
    <section className="mt-4">
      <h3 className="flex justify-between gap-3 rounded-lg bg-lilac px-3 py-2 text-[15px] font-bold">
        <span>
          {match.home} {hasScore ? `${match.homeScore}\u2013${match.awayScore}` : "v"} {match.away}
        </span>
        <span className="shrink-0">
          {match.state === "playing" ? "Live" : match.state === "waiting" ? formatKickOff(match.kickoffTime) : ""}
        </span>
      </h3>

      {match.reasons.length > 0 ? (
        <dl className="px-3 pt-1">
          {match.reasons.map((reason) => (
            <Row key={reason.name} label={nameReason(reason)} value={reason.points} />
          ))}
        </dl>
      ) : (
        <p className="px-3 pt-2 text-purple-soft">
          {match.state === "waiting" ? "Still to play." : match.state === "playing" ? "Not on the pitch yet." : "Did not play."}
        </p>
      )}
      {/* Only said once when there is one match. */}
      <span className="sr-only">{points(total)} in this match</span>
    </section>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4">
      <dt>{label}</dt>
      <dd className={`text-xl font-extrabold ${value < 0 ? "text-pink-dark" : ""}`}>{signed(value)}</dd>
    </div>
  );
}
