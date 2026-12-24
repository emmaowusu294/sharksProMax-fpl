"use client";

import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import WeekFlyer from "@/components/flyers/WeekFlyer";
import BoardNotice from "@/components/leaderboard/BoardNotice";
import ScoreBadges from "@/components/leaderboard/ScoreBadges";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import PointsChart from "@/components/members/PointsChart";
import TeamView from "@/components/pitch/TeamView";
import { Figure } from "@/components/stories/MainStory";
import StoryText from "@/components/stories/StoryText";
import styles from "@/components/stories/stories.module.css";
import ErrorState from "@/components/ui/ErrorState";
import { ListSkeleton } from "@/components/ui/LoadingSkeleton";
import { getMember, getStoryHistory } from "@/lib/api";
import { loadWeek } from "@/lib/flyers/week";
import { explainScore } from "@/lib/scores";
import { writeMemberStory } from "@/lib/stories/member";
import { gatherFacts } from "@/lib/stories/week";
import type { MemberWeek } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";

export default function MemberPage() {
  const entryId = Number(useParams<{ id: string }>().id);
  const { myTeam, saveMyTeam } = useMyTeam();

  const load = useCallback(async () => {
    const [member, history] = await Promise.all([
      getMember(entryId),
      // Only for the wins.
      getStoryHistory().catch(() => null),
    ]);

    return { member, weeks: history?.weeks ?? [] };
  }, [entryId]);

  const { data, setData, error, loading, reload } = useLoad(load);

  // The pitch is live. When its score is newer than the one in "Week by week",
  // we ask for the member again, so one page never shows two scores.
  const member = data?.member;
  const askedFor = useRef("");
  const followScore = useCallback(
    async (gameweek: number, score: number | null) => {
      const week = member?.weeks.find((item) => item.gameweekId === gameweek);
      const question = `${gameweek}/${score}`;
      // Once for each new score, also when the answer is still the old one.
      if (!week || week.sharksPoints === score || askedFor.current === question) return;
      askedFor.current = question;

      const newer = await getMember(entryId).catch(() => null);
      if (newer) setData((now) => now && { ...now, member: newer });
    },
    [member, entryId, setData],
  );

  // "My season" on Home jumps to a part that was not there yet.
  const hasData = data !== null;
  useEffect(() => {
    if (hasData && window.location.hash === "#season") document.getElementById("season")?.scrollIntoView();
  }, [hasData]);

  // The page then shows the same scores as the card.
  async function loadCard() {
    const week = await loadWeek(entryId);
    setData((now) => now && { ...now, member: week.member });

    return week;
  }

  if (!data || !member) {
    return (
      <main>
        <PagePanel title={loading ? "One moment..." : "Member"} />
        <PageContainer>
          {loading ? <ListSkeleton /> : <ErrorState description={error ?? undefined} onRetry={reload} />}
        </PageContainer>
      </main>
    );
  }

  const { weeks } = data;
  const isMe = myTeam === member.entryId;
  const story = writeMemberStory(member, isMe, getWins(member.entryId, weeks));

  return (
    <main>
      <PagePanel title={member.teamName}>
        <p className="[overflow-wrap:anywhere]">{member.managerName}</p>
        <button
          type="button"
          // Cyan always means you.
          className={`mt-4 min-h-12 rounded-xl px-5 font-bold text-purple ${isMe ? "bg-cyan" : "bg-white"}`}
          onClick={() => saveMyTeam(isMe ? null : member.entryId)}
        >
          {isMe ? "✓ This is me (tap to undo)" : "This is me"}
        </button>
        {member.weeks.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            <Link
              href="/compare"
              className="inline-flex min-h-12 items-center rounded-xl border-2 border-white px-5 font-bold"
            >
              Compare
            </Link>
            <WeekFlyer
              entryId={member.entryId}
              isMe={isMe}
              className="min-h-12 rounded-xl border-2 border-white px-5 font-bold"
              load={loadCard}
            />
          </div>
        )}
      </PagePanel>

      <PageContainer className="flex max-w-3xl flex-col gap-9">
        {member.weeks.length > 0 && <TeamView key={entryId} entryId={entryId} onScore={followScore} />}

        <section id="season" className="scroll-mt-16">
          <h2 className="text-[30px]">
            <StoryText text={story.opening} />
          </h2>
          {story.lines.length > 0 && (
            <div className={`${styles.shorts} -mx-5`}>
              {story.lines.map((line) => (
                <div key={line.headline}>
                  <Figure text={line.figure} unit={line.unit} />
                  <span className={styles.words}>
                    <b>{line.headline}</b>
                    {line.detail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {member.weeks.length > 0 && (
          <>
            <PointsChart weeks={member.weeks} />

            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Season points" value={member.seasonPoints ?? "–"} />
              <Stat label="Season place" value={`${member.seasonRank ?? "–"} of ${member.memberCount}`} />
            </dl>

            <section>
              <h2 className="text-[28px]">Week by week</h2>
              <ol className="mt-3 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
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
    </main>
  );
}

type Weeks = Parameters<typeof gatherFacts>[0];

function getWins(entryId: number, weeks: Weeks): number[] {
  return weeks
    .filter((week) => gatherFacts([week], week.gameweek).winners.some((entry) => entry.entryId === entryId))
    .map((week) => week.gameweek);
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-white px-4 py-3">
      <dt className="text-[15px] text-purple-soft">{label}</dt>
      <dd className="mt-0.5 text-[26px] font-black leading-tight">{value}</dd>
    </div>
  );
}

function WeekRow({ week }: { week: MemberWeek }) {
  return (
    <li className="flex items-start gap-3 border-t border-line px-5 py-3.5 first:border-t-0">
      <span className="w-12 shrink-0 font-extrabold">GW{week.gameweekId}</span>

      <div className="min-w-0 flex-1 text-[15px] text-purple-soft">
        <p>{week.note ?? explainScore(week)}</p>

        <p className="mt-1 flex flex-wrap items-center gap-1.5">
          {week.captainName && <span>Captain: {week.captainName}</span>}
          <span className="text-purple">
            <ScoreBadges chipUsed={week.chipUsed} transferCost={null} />
          </span>
        </p>

        <p className="mt-1">
          Season place {week.seasonRank ?? "–"} <RankChange places={week.rankChange} />
        </p>
      </div>

      <span className="text-2xl font-black leading-none">{week.sharksPoints ?? "–"}</span>
    </li>
  );
}

function RankChange({ places }: { places: number | null }) {
  if (!places) {
    return places === 0 ? <span aria-label="no change">=</span> : null;
  }

  return (
    <span
      role="img"
      className="font-bold text-purple"
      aria-label={places > 0 ? `up ${places}` : `down ${-places}`}
    >
      {places > 0 ? `▲ ${places}` : `▼ ${-places}`}
    </span>
  );
}
