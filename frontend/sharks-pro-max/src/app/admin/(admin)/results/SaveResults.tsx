"use client";

import { useState } from "react";
import { getCorrections, getSavedGameweeks, saveGameweek, saveGameweekAgain } from "@/lib/api";
import type { Correction } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";

const say = (problem: unknown) => (problem instanceof Error ? problem.message : "Something went wrong.");

interface Problem {
  gameweekId: number;
  reason: string;
}

// Our own copy of the scores and pitches of every finished gameweek.
export default function SaveResults() {
  const { data, error, loading, reload } = useLoad(getSavedGameweeks);
  const [progress, setProgress] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [saving, setSaving] = useState(false);

  // A missing score also counts as a missing pitch.
  const unfinished = (data ?? []).filter((gameweek) => gameweek.pitchesMissing > 0);
  const total = data?.length ?? 0;

  // One gameweek at a time, so no request takes too long.
  async function saveAll() {
    setSaving(true);
    setProblems([]);
    const found: Problem[] = [];

    for (const [index, { gameweekId }] of Array.from(unfinished.entries())) {
      setProgress(`Saving gameweek ${gameweekId} (${index + 1} of ${unfinished.length})...`);

      // One bad gameweek must not stop the others.
      try {
        const { pitchesMissing } = await saveGameweek(gameweekId);

        if (pitchesMissing > 0) {
          found.push({
            gameweekId,
            reason: `${pitchesMissing} ${pitchesMissing === 1 ? "team is" : "teams are"} missing. FPL did not answer for them, or changed a score later.`,
          });
        }
      } catch (problem) {
        found.push({ gameweekId, reason: say(problem) });
      }
    }

    setProblems(found);
    setProgress(
      found.length === 0
        ? "Done. Everything is saved."
        : `${unfinished.length - found.length} of ${unfinished.length} gameweeks saved. These were not:`,
    );
    await reload();
    setSaving(false);
  }

  return (
    <section className="mt-5 rounded-xl bg-white p-5">
      <h2 className="text-xl">Saved gameweeks</h2>

      {data ? (
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <Count name="Scores" saved={data.filter((gameweek) => gameweek.missing === 0).length} total={total} />
          <Count name="Pitches" saved={total - unfinished.length} total={total} />
        </dl>
      ) : (
        <p className="mt-2 text-[15px] text-purple-soft">{loading ? "Checking..." : (error ?? "We couldn't check.")}</p>
      )}

      <p className="mt-3 text-[15px] text-purple-soft">
        New gameweeks are saved by themselves when FPL marks them final. What is saved already does not change.
      </p>

      <button
        type="button"
        className="btn-secondary mt-4 w-full"
        disabled={saving || !data || unfinished.length === 0}
        onClick={saveAll}
      >
        {data && total > 0 && unfinished.length === 0 && !saving ? "All pitches are saved" : "Save all finished pitches"}
      </button>

      {progress && (
        <p role="status" className="mt-3 text-[15px] font-semibold">
          {progress}
        </p>
      )}

      {problems.length > 0 && (
        <ul role="alert" className="mt-2 text-[15px]">
          {problems.map(({ gameweekId, reason }) => (
            <li key={gameweekId} className="border-t border-line py-2">
              <b>Gameweek {gameweekId}:</b> {reason}
            </li>
          ))}
        </ul>
      )}

      <Corrections />
    </section>
  );
}

function Count({ name, saved, total }: { name: string; saved: number; total: number }) {
  return (
    <div className="flex flex-col-reverse rounded-lg bg-lilac px-4 py-3">
      <dt className="text-[15px]">{name}</dt>
      <dd className="text-xl font-black">
        {saved} of {total}
      </dd>
    </div>
  );
}

// FPL sometimes changes a gameweek after it was final. A winner can change with
// it, so a person decides.
function Corrections() {
  const { data, error, loading, reload } = useLoad(getCorrections);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveAgain(gameweek: number) {
    const isSure = window.confirm(
      `Save gameweek ${gameweek} again? The new FPL points replace the saved ones, and the winner can change.`,
    );
    if (!isSure) return;

    setBusy(true);

    try {
      setMessage((await saveGameweekAgain(gameweek)).message);
      await reload();
    } catch (problem) {
      setMessage(say(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="font-extrabold">Changed by FPL later</h3>

      {!data && (
        <p className="mt-1 text-[15px] text-purple-soft">
          {loading ? "Comparing with FPL. This can take half a minute..." : (error ?? "We couldn't check.")}
        </p>
      )}
      {data?.length === 0 && (
        <p className="mt-1 text-[15px] text-purple-soft">Nothing. The saved gameweeks are the same as at FPL.</p>
      )}

      {data?.map((correction) => (
        <div key={correction.gameweekId} className="mt-3 rounded-lg border-2 border-pink-dark p-4">
          <p className="font-bold">FPL changed gameweek {correction.gameweekId}</p>
          <Lines lines={correction.lines} />
          <button
            type="button"
            className="btn-secondary mt-3 w-full"
            disabled={busy}
            onClick={() => saveAgain(correction.gameweekId)}
          >
            {busy ? "Saving..." : `Save gameweek ${correction.gameweekId} again`}
          </button>
        </div>
      ))}

      {message && (
        <p role="status" className="mt-3 text-[15px] font-semibold">
          {message}
        </p>
      )}
    </div>
  );
}

const FEW = 6;

function Lines({ lines }: { lines: Correction["lines"] }) {
  return (
    <ul className="mt-2 text-[15px]">
      {lines.slice(0, FEW).map((line, index) => (
        <li key={index}>
          <bdi>{line.name}</bdi>: {line.saved} points saved, now {line.now}
        </li>
      ))}
      {lines.length > FEW && <li>and {lines.length - FEW} more</li>}
    </ul>
  );
}
