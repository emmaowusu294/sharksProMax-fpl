import { useEffect, useRef, useState } from "react";
import { getSeasonStories } from "../api";
import { readMyTeam } from "../useMyTeam";
import type { SeasonAnswer } from "./answer";

// How long a page waits for the season stories when the rest is there already.
const SHORT_WAIT = 250;

// The season stories for this visitor. They are an extra: a page shows without
// them when they are late, switched off or broken.
//
// gameweek: the newest finished one on the page, or null while it is loading.
export function useSeason(meId: number | null, hasLooked: boolean, gameweek: number | null) {
  const [answer, setAnswer] = useState<SeasonAnswer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [round, setRound] = useState(0);

  // We ask as soon as the page opens, next to the other questions. The page
  // itself knows the team a moment later, and then we do not ask twice.
  const asked = useRef("");
  useEffect(() => {
    const me = hasLooked ? meId : readMyTeam();
    const question = `${me}/${round}`;
    if (asked.current === question) return;
    asked.current = question;

    getSeasonStories({ me }).catch(() => null).then((next) => {
      // Somebody else picked "This is me" while we were waiting.
      if (asked.current !== question) return;
      setAnswer(next);
      setIsReady(true);
    });
  }, [meId, hasLooked, round]);

  // A gameweek became final while the page was open: then all of it is new.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (gameweek === null) return;
    if (last.current !== null && last.current !== gameweek) setRound((before) => before + 1);
    last.current = gameweek;
  }, [gameweek]);

  const isWaiting = gameweek !== null && !isReady;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setIsReady(true), SHORT_WAIT);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  return { season: answer?.gameweek === gameweek ? answer : null, isReady };
}
