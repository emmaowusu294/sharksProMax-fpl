"use client";

import { useCallback, useEffect, useState } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { useGameweek } from "@/context/GameweekContext";
import { ApiError, getEntries, saveEntries } from "@/lib/api";
import { makeEntriesText } from "@/lib/entries";
import { matchesSearch } from "@/lib/names";
import { formatTime } from "@/lib/scores";
import type { EntryList } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";
import CopyButton from "../components/CopyButton";
import GameweekSelect from "../components/GameweekSelect";

export default function AdminEntriesPage() {
  const { currentGameweek } = useGameweek();
  const [chosen, setChosen] = useState<number | null>(null);

  const gameweek = chosen ?? currentGameweek?.id ?? 1;

  const load = useCallback(() => getEntries(gameweek), [gameweek]);
  const { data, setData, error, loading, reload } = useLoad(load);

  // The ticks on screen. Nothing is saved until you press Save.
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // When a list arrives, start with the ticks that are already saved.
  useEffect(() => {
    setTicked(getSavedTicks(data));
  }, [data]);

  const savedTicks = getSavedTicks(data);
  const hasChanges =
    ticked.size !== savedTicks.size ||
    Array.from(ticked).some((id) => !savedTicks.has(id));

  function chooseGameweek(next: number) {
    if (
      hasChanges &&
      !window.confirm("You have changes that are not saved. Leave them?")
    ) {
      return;
    }

    setMessage(null);
    setChosen(next);
  }

  function toggle(id: string) {
    setMessage(null);
    setTicked((before) => {
      const after = new Set(before);

      if (!after.delete(id)) {
        after.add(id);
      }

      return after;
    });
  }

  async function copyLastWeek() {
    if (!data) {
      return;
    }

    setBusy(true);

    try {
      const lastWeek = await getEntries(gameweek - 1);

      // Someone may have left since then, so keep only people on this list.
      const available = new Set(data.people.map((person) => person.id));
      const ids = lastWeek.people
        .filter((person) => person.isIn && available.has(person.id))
        .map((person) => person.id);

      if (ids.length === 0) {
        setMessage(`Nobody was in for gameweek ${gameweek - 1}.`);
      } else {
        setTicked(new Set(ids));
        setMessage("Copied. Check the list, then press Save.");
      }
    } catch (problem) {
      setMessage(getMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function save(confirmLateChange: boolean) {
    setBusy(true);
    setMessage(null);

    try {
      setData(await saveEntries(gameweek, Array.from(ticked), confirmLateChange));
      setMessage("Saved.");
    } catch (problem) {
      // 409 means the deadline has passed, so the API wants a yes first.
      if (
        problem instanceof ApiError &&
        problem.status === 409 &&
        !confirmLateChange
      ) {
        if (
          window.confirm(
            `The deadline for gameweek ${gameweek} has passed. Change the list anyway? The time will be recorded.`,
          )
        ) {
          await save(true);
        } else {
          setMessage("Not saved.");
        }
        return;
      }

      setMessage(getMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  const people = (data?.people ?? []).filter((person) =>
    matchesSearch(search, person.managerName, person.teamName),
  );

  return (
    <>
      <h1 className="text-[28px]">
        Weekly entries
      </h1>

      <div className="mt-5">
        <GameweekSelect
          value={gameweek}
          max={38}
          onChange={chooseGameweek}
          disabled={busy}
        />
      </div>

      {loading && <p className="mt-6 text-purple-soft">Loading...</p>}

      {!loading && !data && (
        <div className="mt-6">
          <ErrorState description={error ?? undefined} onRetry={reload} />
        </div>
      )}

      {!loading && data && (
        <>
          <p className="mt-3 text-[15px] text-purple-soft">
            Deadline: {formatTime(data.deadline)}
            {data.isAfterDeadline && (
              <span className="font-semibold"> (passed)</span>
            )}
          </p>

          {data.lastLateChangeAt && (
            <p className="mt-1 text-[15px] font-semibold">
              Changed after the deadline: {formatTime(data.lastLateChangeAt)}
            </p>
          )}

          {gameweek > 1 && (
            <button
              type="button"
              className="btn-secondary mt-4 w-full"
              disabled={busy}
              onClick={copyLastWeek}
            >
              Copy last week&apos;s list
            </button>
          )}

          {/* Only what is saved, so the list in WhatsApp is always the real one. */}
          <CopyButton
            label="Copy entries list"
            text={makeEntriesText(data)}
            className="btn-secondary"
            disabled={busy || (savedTicks.size === 0 && !hasChanges)}
            stop={hasChanges ? "You have changes that are not saved. Press Save first, then copy." : null}
          />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search members..."
            aria-label="Search members"
            className="field mt-4"
          />

          {/* The space below the list keeps the last member clear of the Save
              bar. scroll-mb does the same when you move with the Tab key. */}
          <ul className="mb-32 mt-2 divide-y divide-line">
            {people.map((person) => (
              <li key={person.id} className="scroll-mb-40">
                <label className="flex min-h-14 cursor-pointer items-center gap-4 py-2">
                  <input
                    type="checkbox"
                    checked={ticked.has(person.id)}
                    disabled={busy}
                    onChange={() => toggle(person.id)}
                    className="h-6 w-6 shrink-0 scroll-mb-40 accent-purple"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">
                      {person.managerName}
                    </span>
                    <span className="block truncate text-[15px] text-purple-soft">
                      {person.teamName}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {people.length === 0 && (
            <p className="mt-4 text-[15px] text-purple-soft">No members found.</p>
          )}

          {/* Stays in view, so Save is always near. */}
          <div className="sticky bottom-3 mt-4 rounded-xl border border-line bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <p className="font-bold">
                {ticked.size} of {data.people.length} in
              </p>

              <button
                type="button"
                className="btn-primary"
                disabled={busy || !hasChanges}
                onClick={() => save(false)}
              >
                {busy ? "Please wait..." : "Save"}
              </button>
            </div>

            {(message || hasChanges) && (
              <p role="status" className="mt-2 text-[15px] text-purple-soft">
                {message ?? "Not saved yet."}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}

function getSavedTicks(list: EntryList | null): Set<string> {
  return new Set(
    (list?.people ?? [])
      .filter((person) => person.isIn)
      .map((person) => person.id),
  );
}

function getMessage(problem: unknown): string {
  return problem instanceof Error ? problem.message : "Something went wrong.";
}
