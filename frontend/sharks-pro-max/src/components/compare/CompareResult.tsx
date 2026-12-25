import TeamName from "@/components/ui/TeamName";
import FlyerIcon from "@/components/flyers/FlyerIcon";
import Shirt from "@/components/pitch/Shirt";
import { CHIP_NAMES } from "@/lib/live/lineup";
import { compareTeams, type CompareRow } from "@/lib/pitch/compare";
import { formatKickOff, getNextMatch, getState, isOnBench, points } from "@/lib/pitch/team";
import { signed } from "@/lib/scores";
import type { Team, TeamPlayer, TeamsAnswer } from "@/lib/types";
import styles from "./compare.module.css";

interface CompareResultProps {
  data: TeamsAnswer;
  meId: number | null;
  busy: boolean;
}

// Both scores, and then the players who make the difference. Read it like a
// table: the first team on the left, the second one on the right.
export default function CompareResult({ data, meId, busy }: CompareResultProps) {
  const [a, b] = data.teams;
  const result = compareTeams(a, b);
  const sum = (side: "pointsA" | "pointsB") => result.different.reduce((total, row) => total + row[side], 0);

  return (
    <div className={styles.result} data-busy={busy} aria-busy={busy}>
      <Scores a={a} b={b} gap={result.gap} meId={meId} isFinal={data.isFinal} gameweek={data.gameweekId} />

      <section>
        <h2 className="text-[26px]">The difference</h2>
        <div className={styles.list}>
          {result.different.map((row) => (
            <Row key={row.player.id} row={row} />
          ))}
          {a.transferCost + b.transferCost > 0 && (
            <div className={styles.row}>
              <Points value={-a.transferCost} />
              <span className="font-bold">Transfers</span>
              <Points value={-b.transferCost} />
            </div>
          )}
          {result.different.length === 0 && a.transferCost === b.transferCost && (
            <p className="px-5 py-4">Both teams have the same players and the same captain.</p>
          )}

          {result.addsUp ? (
            <div className={styles.total}>
              <b>{signed(sum("pointsA") - a.transferCost)}</b>
              <span>{result.gap === 0 ? "Level" : `The gap: ${points(Math.abs(result.gap ?? 0))}`}</span>
              <b>{signed(sum("pointsB") - b.transferCost)}</b>
            </div>
          ) : (
            <p className="border-t border-line px-5 py-3 text-[15px] text-purple-soft">
              The scores come from the table. We cannot show the sum right now.
            </p>
          )}
        </div>
      </section>

      {result.same.length > 0 && (
        <section>
          <h2 className="text-[22px]">Both teams have</h2>
          <div className={`${styles.list} ${styles.faded}`}>
            {result.same.map((row) => (
              <Row key={row.player.id} row={row} />
            ))}
          </div>
        </section>
      )}

      {result.bench.length > 0 && (
        <section>
          <h2 className="text-[22px]">Only on the bench</h2>
          <p className="text-[15px] text-purple-soft">These players do not count.</p>
          <div className={`${styles.list} ${styles.faded}`}>
            {result.bench.map((row) => (
              <Row key={row.player.id} row={row} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface ScoresProps {
  a: Team;
  b: Team;
  gap: number | null;
  meId: number | null;
  isFinal: boolean;
  gameweek: number;
}

function Scores({ a, b, gap, meId, isFinal, gameweek }: ScoresProps) {
  const ahead = gap === null || gap === 0 ? null : gap > 0 ? a : b;

  return (
    <header className={styles.scores}>
      <Side team={a} isMe={a.entryId === meId} />
      <Side team={b} isMe={b.entryId === meId} />
      <p className={styles.gap}>
        {gap === null ? (
          "Waiting for FPL"
        ) : ahead ? (
          <>
            <TeamName name={ahead.teamName} /> {ahead.entryId === meId && "(you) "}
            {points(Math.abs(gap))} ahead
          </>
        ) : (
          "Level"
        )}
        {!isFinal && <span className={styles.tag}>Not final</span>}
      </p>
      {a.players.length > 0 && b.players.length > 0 && (
        <FlyerIcon
          isLight
          wish={{ story: "compare", team: a.entryId, other: b.entryId, gameweek }}
          label="Create a flyer of these two teams"
        />
      )}
    </header>
  );
}

function Side({ team, isMe }: { team: Team; isMe: boolean }) {
  const chip = CHIP_NAMES[team.chip ?? ""];

  return (
    // Cyan always means you.
    <div className={styles.side} data-me={isMe}>
      <h2>
        <TeamName name={team.teamName} />
      </h2>
      <p className="text-[15px] [overflow-wrap:anywhere]">
        <bdi>{team.managerName}</bdi>
      </p>
      <p className={styles.score}>{team.sharksPoints ?? "\u2013"}</p>
      {(chip || team.note) && <p className="text-[14px] font-bold">{team.note ?? chip}</p>}
    </div>
  );
}

function Row({ row }: { row: CompareRow }) {
  const { player, a, b } = row;
  const state = getState(player);

  return (
    <div className={styles.row}>
      <Points value={row.pointsA} player={a} />
      <span className={styles.who}>
        <Shirt clubCode={player.clubCode} className="w-8 shrink-0" />
        <span className="min-w-0">
          <span className="block font-bold leading-tight [overflow-wrap:anywhere]">{player.name}</span>
          {state === "waiting" && (
            <span className="block text-sm text-purple-soft">
              {formatKickOff(getNextMatch(player)?.kickoffTime ?? null)}
            </span>
          )}
          {state === "playing" && <span className={styles.live}>Live</span>}
        </span>
      </span>
      <Points value={row.pointsB} player={b} />
    </div>
  );
}

// player: undefined for a cost, null when this team does not have him.
function Points({ value, player }: { value: number; player?: TeamPlayer | null }) {
  if (player === null) {
    return (
      <span className={styles.none}>
        <span aria-hidden="true">{"\u2013"}</span>
        <span className="sr-only">Does not have him</span>
      </span>
    );
  }

  if (player && player.times === 0) {
    return (
      <span className={styles.points}>
        {isOnBench(player) ? <s className="font-bold text-purple-soft">{signed(player.points)}</s> : value}
        <small>bench</small>
      </span>
    );
  }

  return (
    <span className={styles.points}>
      <span className={value < 0 ? "text-pink-dark" : undefined}>{signed(value)}</span>
      {player?.times === 2 && <small>captain</small>}
    </span>
  );
}
