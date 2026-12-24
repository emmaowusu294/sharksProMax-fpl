"use client";

import { useEffect, useState } from "react";
import FlyerIcon from "@/components/flyers/FlyerIcon";
import { MY_PITCH } from "@/lib/flyers/address";
import { CHIP_NAMES } from "@/lib/live/lineup";
import { explainTeam, sumPitch } from "@/lib/pitch/team";
import { useTeams } from "@/lib/pitch/useTeams";
import type { Team, TeamsAnswer } from "@/lib/types";
import GameweekSteps from "./GameweekSteps";
import Pitch from "./Pitch";
import { usePlayerSheet } from "./PlayerSheet";
import TeamsMessage from "./TeamsMessage";
import styles from "./pitch.module.css";

interface TeamViewProps {
  entryId: number;
  // Tells the page the newest score, so the rest of the page can follow.
  onScore: (gameweek: number, score: number | null) => void;
}

// The team of one member, for any gameweek that has started.
export default function TeamView({ entryId, onScore }: TeamViewProps) {
  const [gameweek, setGameweek] = useState<number | null>(null);
  const { data, problem, loading, reload } = useTeams([entryId], gameweek);
  const team = data?.teams[0];
  const { show, sheet } = usePlayerSheet(team);

  useEffect(() => {
    if (data && team && !data.isFinal) onScore(data.gameweekId, team.sharksPoints);
  }, [data, team, onScore]);

  if (!data || !team) {
    return (
      <section aria-label="Team">
        {loading ? <div className="skeleton h-[640px]" /> : <TeamsMessage problem={problem} onRetry={reload} />}
      </section>
    );
  }

  return (
    <section aria-label="Team">
      <GameweekSteps
        value={gameweek ?? data.gameweekId}
        latest={data.latestGameweekId}
        nextDeadline={data.nextDeadline}
        onChange={setGameweek}
      />

      <div className={styles.stage} data-busy={loading} aria-busy={loading}>
        <Score team={team} data={data} />
        {team.players.length > 0 ? (
          <>
            <Pitch
              team={team}
              onOpen={show}
              corner={
                <FlyerIcon
                  isLight
                  wish={{ story: MY_PITCH, team: entryId, gameweek: data.gameweekId }}
                  label="Create a flyer of this pitch"
                />
              }
            />
            <Notes team={team} isFinal={data.isFinal} />
          </>
        ) : (
          <p className="rounded-xl bg-white px-5 py-4">{team.note}</p>
        )}
      </div>
      {sheet}
    </section>
  );
}

// The score of the table, with the sum below it.
function Score({ team, data }: { team: Team; data: TeamsAnswer }) {
  const chip = CHIP_NAMES[team.chip ?? ""];

  return (
    <div className="mb-3.5 mt-3">
      <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[44px] leading-none">{team.sharksPoints ?? "\u2013"}</span>
        <span className="text-xl font-extrabold">
          {Math.abs(team.sharksPoints ?? 0) === 1 ? "point" : "points"}
        </span>
        {!data.isFinal && <Tag className="bg-purple text-white">Not final</Tag>}
        {chip && <Tag className="bg-lilac-deep">{chip}</Tag>}
      </h2>
      {team.players.length > 0 && (
        <p className="mt-1.5 text-[15px] text-purple-soft">
          {!team.addsUp
            ? "This is the score in the table. We cannot show the sum right now."
            : team.transferCost
              ? `${sumPitch(team)} from the players \u2212 ${team.transferCost} for transfers = ${team.sharksPoints}`
              : `${sumPitch(team)} from the players, no transfer costs`}
        </p>
      )}
    </div>
  );
}

function Tag({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`rounded-md px-2 py-1 text-[15px] font-bold leading-none tracking-normal [font-stretch:100%] ${className}`}>
      {children}
    </span>
  );
}

function Notes({ team, isFinal }: { team: Team; isFinal: boolean }) {
  const lines = explainTeam(team, isFinal);
  if (lines.length === 0) return null;

  return (
    <ul className="mt-4 flex flex-col gap-2 text-[15px]">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
