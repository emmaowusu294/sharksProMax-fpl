"use client";

import { useCallback, useState } from "react";
import MonthFlyer from "@/components/flyers/MonthFlyer";
import WinnerFlyer from "@/components/flyers/WinnerFlyer";
import BoardNotice from "@/components/leaderboard/BoardNotice";
import ErrorState from "@/components/ui/ErrorState";
import {
  getGameweekLeaderboard,
  getMonthLeaderboard,
  getSeasonLeaderboard,
  getStoryHistory,
} from "@/lib/api";
import { whyNoWinnerFlyer } from "@/lib/flyers/facts";
import { explainScore, makeWhatsAppText } from "@/lib/scores";
import { pickStories } from "@/lib/stories/pick";
import { NO_HISTORY, getMoment, joinWeeks, type StoryHistory } from "@/lib/stories/weeks";
import type { GameweekLeaderboard } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import CopyButton from "../components/CopyButton";
import GameweekSelect from "../components/GameweekSelect";
import SaveResults from "./SaveResults";

export default function AdminResultsPage() {
  const [chosen, setChosen] = useState<number | null>(null);
  const [newest, setNewest] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [board, history] = await Promise.all([
      getGameweekLeaderboard(chosen ?? undefined),
      // The older gameweeks help to pick the story. We can copy without them.
      getStoryHistory().catch(() => NO_HISTORY),
    ]);

    if (chosen === null) {
      setNewest(board.gameweekId);
    }

    return { board, history };
  }, [chosen]);

  const { data, setData, error, loading, reload } = useLoad(load);

  const board = data?.board;

  return (
    <>
      <h1 className="text-[28px]">Results</h1>

      <SaveResults />
      <MonthWinner />

      <section className="mt-10">
        <h2 className="mb-3 text-xl">Score breakdowns</h2>

        {newest && (
          <GameweekSelect
            value={chosen ?? newest}
            max={newest}
            onChange={setChosen}
          />
        )}

        {loading && <p className="mt-6 text-purple-soft">Loading...</p>}

        {!loading && !board && (
          <div className="mt-6">
            <ErrorState description={error ?? undefined} onRetry={reload} />
          </div>
        )}

        {!loading && data && board && (
          <>
            {/* The key gives each gameweek a fresh copy button. */}
            <CopyForWhatsApp key={board.gameweekId} board={board} history={data.history} />

            {/* Without entries, the line above already says why. */}
            {board.hasEntries && (
              <div className="mt-3">
                {whyNoWinnerFlyer(board) === null ? (
                  <WinnerFlyer
                    gameweek={board.gameweekId}
                    className="btn-secondary w-full"
                    onNewer={(newest) => setData((now) => now && { ...now, board: newest })}
                    question="Are all the entries in? A late entry can change the winner."
                  />
                ) : (
                  <p className="text-[15px] text-purple-soft">{whyNoWinnerFlyer(board)}</p>
                )}
              </div>
            )}

            <ul className="my-4 divide-y divide-line">
              {board.entries.map((entry) => (
                <li key={entry.entryId} className="py-3">
                  <p className="font-bold">
                    {entry.rank ?? "–"}. {entry.managerName}
                    {entry.isIn && (
                      <span className="ml-2 rounded border border-purple px-1.5 text-sm">In</span>
                    )}
                  </p>
                  <p className="text-[15px] text-purple-soft">{entry.teamName}</p>
                  <p className="text-[15px] text-purple-soft">
                    {entry.note ?? explainScore(entry)}
                  </p>
                </li>
              ))}
            </ul>

            <BoardNotice {...board} />
          </>
        )}
      </section>
    </>
  );
}

// Starts with the newest month that is final.
async function findNewestMonth() {
  const { months } = await getSeasonLeaderboard();
  const [newest, before] = [...months].reverse();
  if (!newest) return null;

  const board = await getMonthLeaderboard(newest);
  return board.isMonthFinal || !before ? board : getMonthLeaderboard(before);
}

function MonthWinner() {
  const [month, setMonth] = useState<string | null>(null);
  const load = useCallback(() => (month ? getMonthLeaderboard(month) : findNewestMonth()), [month]);
  const { data, setData, error, loading } = useLoad(load);

  return (
    <section className="mt-4 rounded-xl bg-white p-5">
      <h2 className="text-xl">Manager of the month</h2>

      {loading && <p className="mt-2 text-[15px] text-purple-soft">Loading...</p>}
      {!loading && !data && <p className="mt-2 text-[15px] text-purple-soft">{error ?? "No month has started yet."}</p>}

      {!loading && data && (
        <div className="mt-3 flex flex-col gap-3">
          <select
            aria-label="Month"
            value={data.title}
            onChange={(event) => setMonth(event.target.value)}
            className="field font-semibold"
          >
            {[...data.months].reverse().map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <MonthFlyer board={data} onNewer={setData} />
        </div>
      )}
    </section>
  );
}

interface CopyForWhatsAppProps {
  board: GameweekLeaderboard;
  history: StoryHistory;
}

function CopyForWhatsApp({ board, history }: CopyForWhatsAppProps) {
  if (!board.hasEntries) {
    return (
      <p className="mt-4 text-[15px] font-semibold">
        Entries not confirmed yet. Mark who is in first, then you can copy the
        results.
      </p>
    );
  }

  const { main } = pickStories(joinWeeks(board, history), board.gameweekId, getMoment(board));
  const text = makeWhatsAppText(board, main);

  return <CopyButton label="Copy results for WhatsApp" text={text} className="btn-primary" />;
}
