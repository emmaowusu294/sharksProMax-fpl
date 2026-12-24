"use client";

import { useState } from "react";
import { describeTimeLeft } from "@/components/stories/Countdown";
import Sheet from "@/components/ui/Sheet";
import { getListState } from "@/lib/entries";
import { formatDeadline, formatTime } from "@/lib/scores";
import { findNextDeadline } from "@/lib/stories/weeks";
import type { Gameweek, NextEntries } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { TeamsIn } from "./WhoIsIn";
import styles from "./home.module.css";

interface DeadlineBoxProps {
  // Who is in for the next gameweek. null when we could not ask.
  next: NextEntries | null;
  gameweeks: Gameweek[] | null;
  meId: number | null;
}

// One box for the next gameweek: when it closes, and am I in? Tap it to see
// everybody who is in. My own answer is worked out on this phone.
export default function DeadlineBox({ next, gameweeks, meId }: DeadlineBoxProps) {
  const now = useNow();
  const [open, setOpen] = useState(false);

  // Without the list there is still a deadline to show, but nothing to open.
  if (!next) {
    const gameweek = findNextDeadline(gameweeks, now);

    return (
      gameweek && (
        <div className={styles.deadline}>
          <Deadline gameweek={gameweek.id} time={gameweek.deadlineTime} now={now} />
        </div>
      )
    );
  }

  // There is no next gameweek after the last one.
  if (!next.deadline || !next.gameweekId) return null;

  const count = next.teams.length;
  const isOpen = getListState(next, now) === "open";
  const isIn = meId !== null && next.teams.some((team) => team.entryId === meId);

  const status =
    count === 0
      ? isOpen
        ? "The list opens soon"
        : "No list for this gameweek"
      : isIn
        ? "You're in ✅"
        : meId !== null && isOpen
          ? "You're not on the list yet"
          : null;
  const teams = `${count} ${count === 1 ? "team" : "teams"} in`;

  return (
    <>
      <button
        type="button"
        className={styles.deadline}
        aria-haspopup="dialog"
        // A change by an admin is read out by screen readers.
        aria-live="polite"
        onClick={() => setOpen(true)}
      >
        <Deadline gameweek={next.gameweekId} time={next.deadline} now={now} />
        <span className={styles.status} data-in={isIn || undefined}>
          <b>{status ?? teams}</b>
          <span>
            {status && count > 0 && teams}
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
              <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </span>
      </button>

      <Sheet label={`Who is in for gameweek ${next.gameweekId}`} open={open} onClose={() => setOpen(false)}>
        <TeamsIn next={next} meId={meId} />
        {isOpen && (
          <p className="mt-3 text-[15px] text-purple-soft">
            {meId !== null && !isIn && count > 0
              ? `You're not on the list yet. Message the leader before ${formatDeadline(next.deadline)}.`
              : `Deadline: ${formatDeadline(next.deadline)}`}
          </p>
        )}
      </Sheet>
    </>
  );
}

function Deadline({ gameweek, time, now }: { gameweek: number; time: string; now: number }) {
  const left = Date.parse(time) - now;

  return (
    <span className={styles.when}>
      <span>
        GW{gameweek} deadline
        <small>{formatTime(time)}</small>
      </span>
      <b>{left > 0 ? describeTimeLeft(left) : "Closed"}</b>
    </span>
  );
}
