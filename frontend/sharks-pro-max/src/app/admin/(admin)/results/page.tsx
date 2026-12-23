"use client";

import { useCallback, useState } from "react";
import BoardNotice from "@/components/leaderboard/BoardNotice";
import ErrorState from "@/components/ui/ErrorState";
import {
  getGameweekLeaderboard,
  getSavedGameweeks,
  getStoryHistory,
  saveGameweek,
} from "@/lib/api";
import { explainScore, makeWhatsAppText } from "@/lib/scores";
import { pickStories } from "@/lib/stories/pick";
import { NO_HISTORY, getMoment, joinWeeks, type StoryHistory } from "@/lib/stories/weeks";
import type { GameweekLeaderboard } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import GameweekSelect from "../components/GameweekSelect";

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

  const { data, error, loading, reload } = useLoad(load);

  const board = data?.board;

  return (
    <>
      <h1 className="text-[28px]">Results</h1>

      <SaveResults />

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

            <ul className="my-4 divide-y divide-line">
              {board.entries.map((entry) => (
                <li key={entry.entryId} className="py-3">
                  <p className="font-bold">
                    {entry.rank ?? "–"}. {entry.managerName}
                    {entry.isIn && (
                      <span className="ml-2 rounded border border-purple px-1.5 text-sm">In</span>
                    )}
                  </p>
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

interface CopyForWhatsAppProps {
  board: GameweekLeaderboard;
  history: StoryHistory;
}

function CopyForWhatsApp({ board, history }: CopyForWhatsAppProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "blocked">("idle");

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

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      // Some browsers block copying, so show the text to copy by hand.
      setStatus("blocked");
    }
  }

  return (
    <div className="mt-4">
      <button type="button" className="btn-primary w-full" onClick={copy}>
        {status === "copied" ? "Copied ✓" : "Copy results for WhatsApp"}
      </button>

      {status === "blocked" && (
        <textarea
          readOnly
          value={text}
          rows={10}
          aria-label="Results to copy"
          onFocus={(event) => event.target.select()}
          className="mt-3 w-full rounded-xl border border-purple-soft bg-white p-3 text-base"
        />
      )}
    </div>
  );
}

function SaveResults() {
  const { data, error, loading, reload } = useLoad(getSavedGameweeks);
  const [progress, setProgress] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const unfinished = (data ?? []).filter((gameweek) => gameweek.missing > 0);

  // One gameweek at a time, so no request takes too long.
  async function saveAll() {
    setSaving(true);

    let stillMissing = 0;

    try {
      for (let i = 0; i < unfinished.length; i++) {
        setProgress(
          `Saving gameweek ${unfinished[i].gameweekId} (${i + 1} of ${unfinished.length})...`,
        );

        const result = await saveGameweek(unfinished[i].gameweekId);
        stillMissing += result.missing;
      }

      setProgress(
        stillMissing === 0
          ? "All saved."
          : `FPL did not answer for ${stillMissing} scores. Please try again.`,
      );
    } catch (problem) {
      setProgress(
        problem instanceof Error ? problem.message : "Something went wrong.",
      );
    } finally {
      await reload();
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl bg-white mt-5 p-5">
      <h2 className="text-xl">Saved results</h2>

      <p className="mt-1 text-[15px] text-purple-soft">
        {data
          ? `${data.length - unfinished.length} of ${data.length} finished gameweeks are saved.`
          : loading
            ? "Checking..."
            : (error ?? "We couldn't check.")}{" "}
        New gameweeks are saved automatically.
      </p>

      {(saving || unfinished.length > 0) && (
        <button
          type="button"
          className="btn-secondary mt-4 w-full"
          disabled={saving}
          onClick={saveAll}
        >
          Save all finished gameweeks
        </button>
      )}

      {progress && (
        <p role="status" className="mt-3 text-[15px] text-purple-soft">
          {progress}
        </p>
      )}
    </section>
  );
}
