import { getFormation, getLines, isOnBench } from "@/lib/pitch/team";
import { WATER } from "@/lib/shapes";
import type { Team, TeamPlayer } from "@/lib/types";
import PitchPlayer from "./PitchPlayer";
import styles from "./pitch.module.css";

interface PitchProps {
  team: Team;
  onOpen: (player: TeamPlayer) => void;
  // Home leaves the bench out.
  hasBench?: boolean;
  // Something small in the corner on the right.
  corner?: React.ReactNode;
}

// 11 players in their formation, and the bench below.
export default function Pitch({ team, onOpen, hasBench = true, corner }: PitchProps) {
  const lines = getLines(team);

  return (
    <>
      <div className={styles.pitch} role="group" aria-label={`The team, ${getFormation(team)}`}>
        <Water />
        {lines.map((line) => (
          <div key={line[0].role} className={styles.line}>
            {line.map((player) => (
              <PitchPlayer key={player.id} player={player} team={team} onOpen={onOpen} />
            ))}
          </div>
        ))}
        {corner}
      </div>

      {hasBench && <Bench team={team} onOpen={onOpen} />}
    </>
  );
}

function Bench({ team, onOpen }: PitchProps) {
  return (
    <div className={styles.bench} role="group" aria-label="Bench">
      <p className={styles.benchTitle}>
        Bench
        {team.chip === "bboost" && <b>does not count</b>}
      </p>
      <div className={styles.line}>
        {team.players.filter(isOnBench).map((player) => (
          <PitchPlayer key={player.id} player={player} team={team} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

// Our pitch is water: the stripes are waves. They stretch with the pitch.
function Water() {
  return (
    <svg className={styles.water} viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true">
      {WATER.waves.map((path) => (
        <path key={path} d={path} fill="#4a1fa8" />
      ))}
      <g fill="none" stroke="#b9a2ee" strokeWidth="2">
        {WATER.lines.map((path) => (
          <path key={path} vectorEffect="non-scaling-stroke" d={path} />
        ))}
      </g>
    </svg>
  );
}
