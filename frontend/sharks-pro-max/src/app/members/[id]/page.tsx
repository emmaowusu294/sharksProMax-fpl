"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";
import PageContainer from "@/components/layout/PageContainer";
import BoardNotice from "@/components/leaderboard/BoardNotice";
import ScoreBadges from "@/components/leaderboard/ScoreBadges";
import PointsChart from "@/components/members/PointsChart";
import ErrorState from "@/components/ui/ErrorState";
import { LeaderboardSkeleton } from "@/components/ui/LoadingSkeleton";
import { getMember } from "@/lib/api";
import { explainScore } from "@/lib/scores";
import type { MemberWeek } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";

export default function MemberPage() {
  const entryId = Number(useParams<{ id: string }>().id);
  const { myTeam, saveMyTeam } = useMyTeam();

  const load = useCallback(() => getMember(entryId), [entryId]);
  const { data: member, error, loading, reload } = useLoad(load);

  if (loading) {
    return (
      <PageContainer className="py-6">
        <LeaderboardSkeleton />
      </PageContainer>
    );
  }

  if (!member) {
    return (
      <PageContainer className="py-16">
        <ErrorState description={error ?? undefined} onRetry={reload} />
      </PageContainer>
    );
  }

  const isMe = myTeam === member.entryId;

  return (
    <PageContainer className="flex flex-col gap-8 py-6 sm:py-10">
      <div>
        <h1 className="font-display break-words text-3xl font-bold text-ink">
          {member.teamName}
        </h1>
        <p className="mt-1 text-ink-muted">{member.managerName}</p>

        <button
          type="button"
          className="btn-secondary mt-4"
          onClick={() => saveMyTeam(isMe ? null : member.entryId)}
        >
          {isMe ? "✓ This is me (tap to undo)" : "This is me"}
        </button>
      </div>

      {member.weeks.length === 0 ? (
        <p className="text-ink-muted">No gameweeks yet.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Season points" value={member.seasonPoints ?? "–"} />
            <Stat
              label="Season rank"
              value={`${member.seasonRank ?? "–"} of ${member.memberCount}`}
            />
          </dl>

          <PointsChart weeks={member.weeks} />

          <section>
            <h2 className="font-display text-xl font-bold text-ink">
              Week by week
            </h2>
            <ol className="mt-2 divide-y divide-line">
              {[...member.weeks].reverse().map((week) => (
                <WeekRow key={week.gameweekId} week={week} />
              ))}
            </ol>
          </section>
        </>
      )}

      <BoardNotice
        isSavedCopy={member.isSavedCopy}
        isProvisional={member.weeks.some((week) => week.isProvisional)}
        lastUpdated={member.lastUpdated}
      />
    </PageContainer>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="surface-card px-4 py-3">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold text-ink">{value}</dd>
    </div>
  );
}

function WeekRow({ week }: { week: MemberWeek }) {
  return (
    <li className="flex items-start gap-3 py-3.5">
      <span className="w-12 shrink-0 pt-0.5 text-sm font-semibold text-ink-muted">
        GW {week.gameweekId}
      </span>

      <div className="min-w-0 flex-1 text-sm text-ink-muted">
        <p>{week.note ?? explainScore(week)}</p>

        <p className="mt-1 flex flex-wrap items-center gap-1.5">
          {week.captainName && <span>Captain: {week.captainName}</span>}
          <ScoreBadges chipUsed={week.chipUsed} transferCost={null} />
        </p>

        <p className="mt-1">
          Season rank {week.seasonRank ?? "–"} <RankChange places={week.rankChange} />
        </p>
      </div>

      <span className="scoreboard-digit text-xl font-bold text-ink">
        {week.sharksPoints ?? "–"}
      </span>
    </li>
  );
}

function RankChange({ places }: { places: number | null }) {
  if (places === null) {
    return null;
  }

  if (places === 0) {
    return <span aria-label="no change">=</span>;
  }

  return places > 0 ? (
    <span className="text-success" aria-label={`up ${places}`}>
      ▲ {places}
    </span>
  ) : (
    <span className="text-danger" aria-label={`down ${-places}`}>
      ▼ {-places}
    </span>
  );
}
