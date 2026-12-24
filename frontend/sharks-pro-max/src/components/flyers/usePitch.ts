import { useEffect, useMemo, useRef, useState } from "react";
import { getTeams } from "@/lib/api";
import type { FlyerData } from "@/lib/flyers/choices";
import type { PitchData, PitchWish } from "@/lib/flyers/pitch";
import type { TeamsAnswer } from "@/lib/types";

interface Found {
  entryId: number;
  gameweek: number;
  // It belongs to this answer of the page. New scores need a new pitch too.
  data: FlyerData;
  answer: TeamsAnswer | null;
  why: string | null;
}

// The players for the design "Pitch". The page has the team of "About me"
// already. The team of another story is only asked for when somebody wants it.
// onOld: the pitch has newer scores than the page.
export function usePitch(wish: PitchWish | null, data: FlyerData | null, hasBench: boolean | null, onOld: () => void) {
  const entryId = wish?.entryId ?? null;
  const gameweek = wish?.gameweek ?? null;
  const [found, setFound] = useState<Found | null>(null);
  const asked = useRef("");
  const tell = useRef(onOld);
  tell.current = onOld;

  const team = data?.team ?? null;
  const own = team && team.gameweekId === gameweek && team.teams[0]?.entryId === entryId ? team : null;

  useEffect(() => {
    if (!data || own || entryId === null || gameweek === null) return;
    let isGone = false;

    const keep = (answer: TeamsAnswer | null, why: string | null) => {
      if (isGone) return;
      setFound({ entryId, gameweek, data, answer, why });

      // Once for each score, so it never goes round in circles.
      const score = answer?.teams[0]?.sharksPoints ?? null;
      const entry = data.board.gameweekId === gameweek ? data.board.entries.find((item) => item.entryId === entryId) : null;
      const key = `${entryId}/${gameweek}/${score}`;
      if (answer && entry && entry.sharksPoints !== score && asked.current !== key) {
        asked.current = key;
        tell.current();
      }
    };

    getTeams([entryId], gameweek).then(
      (answer) => keep(answer, answer ? null : "An admin turned off live FPL data, so we cannot show the players."),
      (problem) => keep(null, problem instanceof Error ? problem.message : "We can't show the players now."),
    );

    return () => {
      isGone = true;
    };
  }, [data, own, entryId, gameweek]);

  const isRight = found !== null && found.entryId === entryId && found.gameweek === gameweek && found.data === data;
  const answer = own ?? (isRight ? found.answer : null);

  const pitch = useMemo<PitchData | null>(
    () =>
      answer && data
        ? { answer, hasBench, entries: data.weeks.find((week) => week.gameweek === gameweek)?.entries ?? [] }
        : null,
    [answer, data, gameweek, hasBench],
  );

  return { pitch, why: !own && isRight && wish ? found.why : null };
}
