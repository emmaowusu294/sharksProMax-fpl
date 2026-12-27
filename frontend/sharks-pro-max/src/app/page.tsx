"use client";

import { useCallback, useEffect, useMemo } from "react";
import HomePitch from "@/components/home/HomePitch";
import HomeStories from "@/components/home/HomeStories";
import Loading from "@/components/home/Loading";
import MyWeek from "@/components/home/MyWeek";
import NoTable from "@/components/home/NoTable";
import Race from "@/components/home/Race";
import { useScoreSheet } from "@/components/leaderboard/ScoreSheet";
import LiveGuard from "@/components/live/LiveGuard";
import { getGameweeks } from "@/lib/api";
import { findShown } from "@/lib/home/pitch";
import { pickForHome } from "@/lib/home/stories";
import { tellHomeIsLoaded } from "@/lib/phone/home";
import { useWeek } from "@/lib/live/useWeek";
import { pickForToday } from "@/lib/season/tabs";
import { useSameScore } from "@/lib/pitch/useSameScore";
import { useTeams } from "@/lib/pitch/useTeams";
import { useLoad } from "@/lib/useLoad";
import styles from "@/components/home/home.module.css";

// The week comes first: my week, my pitch, the race and one story.
export default function HomePage() {
  const { home, moment, myTeam, saveMyTeam, me, meId, stories, feed, season, isReady } = useWeek();
  const { show, sheet } = useScoreSheet();

  // The deadline loads by itself. If FPL is down, the rest can still show
  // saved results.
  const gameweeks = useLoad(getGameweeks);

  const { data } = home;
  const other = useMemo(
    () => (data && !me ? findShown(data.board, data.weeks, moment) : null),
    [data, me, moment],
  );

  // My own pitch does not wait for the table. Both are asked at the same time.
  const shownId = data ? (meId ?? other?.entry.entryId ?? null) : myTeam;
  const teams = useTeams(shownId ? [shownId] : [], null);

  const shown = data?.board.entries.find((entry) => entry.entryId === shownId);
  const pitch = teams.data?.teams.find((team) => team.entryId === shownId);
  const { refresh: refreshHome, reload: reloadHome } = home;
  const { refresh: refreshTeams } = teams;
  useSameScore(
    data && shown ? { gameweek: data.board.gameweekId, score: shown.sharksPoints } : null,
    teams.data && pitch ? { gameweek: teams.data.gameweekId, score: pitch.sharksPoints } : null,
    useCallback(() => {
      refreshHome();
      refreshTeams();
    }, [refreshHome, refreshTeams]),
  );

  const phase = data?.live?.phase ?? null;
  const today = useMemo(
    () => (data ? pickForToday(season, phase ?? (moment === "final" ? null : "live"), data.loadedAt) : null),
    [data, season, phase, moment],
  );
  const picked = useMemo(
    () => stories && pickForHome(stories, feed, { phase, shownId, today }),
    [stories, feed, phase, shownId, today],
  );
  const calm = useMemo(
    () => stories && pickForHome(stories, null, { phase: null, shownId }),
    [stories, shownId],
  );

  // The page and the pitch. Only then a card may come up.
  const isLoaded = Boolean(data && picked && calm && isReady && (!shownId || teams.data || teams.problem));
  useEffect(() => {
    tellHomeIsLoaded(isLoaded);
    return () => tellHomeIsLoaded(false);
  }, [isLoaded]);

  if (!data || !picked || !calm || !isReady) {
    return home.loading || data ? (
      <Loading />
    ) : (
      <NoTable
        error={home.error}
        onRetry={() => {
          reloadHome();
          gameweeks.reload();
        }}
      />
    );
  }

  const week = data.weeks[data.weeks.length - 1];

  return (
    <main className={styles.page}>
      <MyWeek data={data} moment={moment} me={me} gameweeks={gameweeks.data} onPickMe={saveMyTeam} onShow={show} />

      <div className={styles.columns}>
        {shownId && (
          <HomePitch
            entryId={shownId}
            title={other ? other.entry.teamName : "My pitch"}
            reason={other?.reason ?? null}
            teams={teams}
            isFplDown={data.board.isSavedCopy || data.live?.isOld === true}
          />
        )}

        <div className={styles.side}>
          <Race board={data.board} moment={moment} meId={meId} onShow={show} />
          <LiveGuard fallback={<HomeStories picked={calm} week={week} moment={moment} onShow={show} />}>
            <HomeStories picked={picked} week={week} moment={moment} onShow={show} />
          </LiveGuard>
        </div>
      </div>

      {sheet}
    </main>
  );
}
