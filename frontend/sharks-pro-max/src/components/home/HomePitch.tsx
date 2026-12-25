import Link from "next/link";
import TeamName from "@/components/ui/TeamName";
import FlyerIcon from "@/components/flyers/FlyerIcon";
import Pitch from "@/components/pitch/Pitch";
import { usePlayerSheet } from "@/components/pitch/PlayerSheet";
import TeamsMessage from "@/components/pitch/TeamsMessage";
import { MY_PITCH } from "@/lib/flyers/address";
import type { useTeams } from "@/lib/pitch/useTeams";
import styles from "./home.module.css";

interface HomePitchProps {
  entryId: number;
  title: string;
  // Why this team is here, when it is not mine.
  reason: string | null;
  teams: ReturnType<typeof useTeams>;
  // The top of the page already says so.
  isFplDown: boolean;
}

// The same pitch as on the page of the team, without the bench.
export default function HomePitch({ entryId, title, reason, teams, isFplDown }: HomePitchProps) {
  // The answer can still be about the team that was picked before.
  const team = teams.data?.teams.find((item) => item.entryId === entryId);
  const { show, sheet } = usePlayerSheet(team);

  return (
    <section aria-label={reason ? `The pitch of ${title}` : title} data-keep="pitch" className={styles.pitch}>
      {reason && <p className="pt-1 text-[15px] font-bold text-purple-soft">{reason}</p>}
      <div className={styles.head} data-other={reason !== null || undefined}>
        <h2>
          <TeamName name={title} />
        </h2>
        <Link href={`/members/${entryId}`} className="text-link shrink-0">
          {reason ? "Open this team" : "Open my team"}
        </Link>
      </div>

      {team && team.players.length > 0 ? (
        <Pitch
          team={team}
          onOpen={show}
          hasBench={false}
          corner={
            <FlyerIcon
              isLight
              wish={{ story: MY_PITCH, team: entryId, gameweek: teams.data?.gameweekId }}
              label="Create a flyer of this pitch"
            />
          }
        />
      ) : team ? (
        <p className="rounded-xl bg-white px-5 py-4">{team.note}</p>
      ) : teams.problem && !teams.loading ? (
        <TeamsMessage problem={teams.problem} onRetry={teams.reload} isKnown={isFplDown && teams.problem.kind === "error"} />
      ) : (
        // Exactly as high as the pitch, so nothing jumps when it comes in.
        <div className={styles.waiting} role="status" aria-label="Loading the pitch" />
      )}
      {sheet}
    </section>
  );
}
