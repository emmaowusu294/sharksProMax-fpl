import { countPoints, formatKickOff, getBadge, getNextMatch, getState, isOnBench } from "@/lib/pitch/team";
import type { Team, TeamPlayer } from "@/lib/types";
import Shirt from "./Shirt";
import styles from "./pitch.module.css";

interface PitchPlayerProps {
  player: TeamPlayer;
  team: Team;
  onOpen: (player: TeamPlayer) => void;
}

// A shirt with a name and points. A tap shows where the points came from.
export default function PitchPlayer({ player, team, onOpen }: PitchPlayerProps) {
  const state = getState(player);
  const badge = getBadge(player, team);
  const isTripled = team.chip === "3xc" && player.times === 2;
  const isStruck = team.chip === "bboost" && isOnBench(player);
  const cameIn = team.subs.some((sub) => sub.inId === player.id);
  const wentOut = team.subs.some((sub) => sub.outId === player.id);
  const points = isOnBench(player) ? player.points : countPoints(player);

  return (
    <button type="button" className={styles.player} data-state={state} onClick={() => onOpen(player)}>
      <span className={styles.shirtBox}>
        <Shirt clubCode={player.clubCode} className={styles.shirt} />
        {badge && (
          <span className={styles.badge}>
            <span aria-hidden="true">{badge}</span>
            <span className="sr-only">{badge === "C" ? "Captain, counts twice" : "Vice-captain"}</span>
          </span>
        )}
        {isTripled && <span className={styles.triple}>TC</span>}
        {cameIn && <Swap direction="in" />}
        {wentOut && <Swap direction="out" />}
      </span>

      <span className={styles.name} data-long={hasLongWord(player.name)}>
        {player.name}
      </span>

      {state === "waiting" ? (
        <span className={styles.kickOff}>{formatKickOff(getNextMatch(player)?.kickoffTime ?? null)}</span>
      ) : state === "none" ? (
        <span className={styles.kickOff}>No match</span>
      ) : (
        <span className={styles.points}>
          {state === "playing" && (
            <>
              <i className={styles.dot} />
              <span className="sr-only">Playing now</span>
            </>
          )}
          {isStruck ? (
            <s>
              {points}
              <span className="sr-only"> does not count</span>
            </s>
          ) : (
            points
          )}
        </span>
      )}
    </button>
  );
}

// "Latibeaudiere" is one word, so it cannot go on two lines. It gets narrower
// letters. A hyphen or a space is a place to break.
const hasLongWord = (name: string) => name.split(/[\s-]/).some((word) => word.length >= 12);

// An automatic substitution: a green arrow up for in, a pink one down for out.
function Swap({ direction }: { direction: "in" | "out" }) {
  return (
    <span className={`${styles.swap} ${direction === "in" ? styles.swapIn : styles.swapOut}`}>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <path
          d={direction === "in" ? "M6 10V2M2.500 5.500 6 2l3.500 3.500" : "M6 2v8M2.500 6.500 6 10l3.500-3.500"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="sr-only">{direction === "in" ? "Came in" : "Went out"}</span>
    </span>
  );
}
