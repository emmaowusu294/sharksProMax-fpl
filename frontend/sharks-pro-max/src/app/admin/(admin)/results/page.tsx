"use client";

import { useCallback, useState } from "react";
import BoardNotice from "@/components/leaderboard/BoardNotice";
import ErrorState from "@/components/ui/ErrorState";
import {
  getGameweekLeaderboard,
  getSavedGameweeks,
  saveGameweek,
} from "@/lib/api";
import { explainScore, makeWhatsAppText } from "@/lib/scores";
import type { GameweekLeaderboard } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import GameweekSelect from "../components/GameweekSelect";

export default function AdminResultsPage() {
  const [chosen, setChosen] = useState<number | null>(null);
  const [newest, setNewest] = useState<number | null>(null);

  const load = useCallback(async () => {
    const board = await getGameweekLeaderboard(chosen ?? undefined);

    if (chosen === null) {
      setNewest(board.gameweekId);
    }

    return board;
  }, [chosen]);

  const { data: board, error, loading, reload } = useLoad(load);

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-ink">Results</h1>

      <SaveResults />

      <section className="mt-10">
        <h2 className="mb-3 font-semibold text-ink">Score breakdowns</h2>

        {newest && (
          <GameweekSelect
            value={chosen ?? newest}
            max={newest}
            onChange={setChosen}
          />
        )}

        {loading && <p className="mt-6 text-ink-muted">Loading...</p>}

        {!loading && !board && (
          <div className="mt-6">
            <ErrorState description={error ?? undefined} onRetry={reload} />
          </div>
        )}

        {!loading && board && (
          <>
            {/* The key gives each gameweek a fresh copy button. */}
            <CopyForWhatsApp key={board.gameweekId} board={board} />

            <ul className="my-4 divide-y divide-line">
              {board.entries.map((entry) => (
                <li key={entry.entryId} className="py-3">
                  <p className="font-semibold text-ink">
                    {entry.rank ?? "–"}. {entry.managerName}
                    {entry.isIn && (
                      <span className="ml-2 text-sm text-success">In</span>
                    )}
                  </p>
                  <p className="text-sm text-ink-muted">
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

function CopyForWhatsApp({ board }: { board: GameweekLeaderboard }) {
  const [status, setStatus] = useState<"idle" | "copied" | "blocked">("idle");

  if (!board.hasEntries) {
    return (
      <p className="mt-4 text-sm text-pending">
        Entries not confirmed yet. Mark who is in first, then you can copy the
        results.
      </p>
    );
  }

  const text = makeWhatsAppText(board);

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
          className="mt-3 w-full rounded-xl border border-line bg-bg-raised p-3 text-base text-ink"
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
    <section className="surface-card mt-5 p-5">
      <h2 className="font-semibold text-ink">Saved results</h2>

      <p className="mt-1 text-sm text-ink-muted">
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
        <p role="status" className="mt-3 text-sm text-ink-muted">
          {progress}
        </p>
      )}
    </section>
  );
}
