import { getFormation, getLines, isOnBench } from "@/lib/pitch/team";
import type { Team, TeamPlayer } from "@/lib/types";
import PitchPlayer from "./PitchPlayer";
import styles from "./pitch.module.css";

interface PitchProps {
  team: Team;
  onOpen: (player: TeamPlayer) => void;
  // Home leaves the bench out.
  hasBench?: boolean;
}

// 11 players in their formation, and the bench below.
export default function Pitch({ team, onOpen, hasBench = true }: PitchProps) {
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
      {[12, 42, 72, 102].map((y) => (
        <path
          key={y}
          d={`M0 ${y}c14-5 32-5 50 0s36 5 50 0v15c-14 5-32 5-50 0s-36-5-50 0Z`}
          fill="#4a1fa8"
        />
      ))}
      <g fill="none" stroke="#b9a2ee" strokeWidth="2" vectorEffect="non-scaling-stroke">
        <path vectorEffect="non-scaling-stroke" d="M24 0v17h52V0M38 0v7h24V0M40 17c3 5 17 5 20 0" />
        <path vectorEffect="non-scaling-stroke" d="M0 119.500h100M34 120c2-13 30-13 32 0" />
      </g>
    </svg>
  );
}
