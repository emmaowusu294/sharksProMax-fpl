"use client";

import { useState } from "react";
import { describeTimeLeft } from "@/components/stories/Countdown";
import Sheet from "@/components/ui/Sheet";
import { getListState } from "@/lib/entries";
import { formatDeadline } from "@/lib/scores";
import { findNextDeadline } from "@/lib/stories/weeks";
import type { Gameweek, NextEntries } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import TeamsIn from "./TeamsIn";
import styles from "./home.module.css";

interface DeadlineRowProps {
  // Who is in for the next gameweek. null when we could not ask.
  next: NextEntries | null;
  gameweeks: Gameweek[] | null;
  meId: number | null;
}

// One row for the next gameweek: am I in, and when does it close? Tap it to see
// everybody who is in. My own answer is worked out on this phone.
export default function DeadlineRow({ next, gameweeks, meId }: DeadlineRowProps) {
  const now = useNow();
  const [open, setOpen] = useState(false);

  // Without the list there is still a deadline to show, but nothing to open.
  if (!next) {
    const gameweek = findNextDeadline(gameweeks, now);

    return (
      gameweek && (
        <div className={styles.deadline}>
          <span>
            <b>GW{gameweek.id} deadline</b>
          </span>
          <TimeLeft time={gameweek.deadlineTime} now={now} />
        </div>
      )
    );
  }

  // There is no next gameweek after the last one.
  if (!next.deadline || !next.gameweekId) return null;

  const count = next.teams.length;
  const isOpen = getListState(next, now) === "open";
  const isIn = meId !== null && next.teams.some((team) => team.entryId === meId);
  const teams = `${count} ${count === 1 ? "team" : "teams"} in`;

  const status =
    count === 0
      ? isOpen ? "The list opens soon" : "No list this week"
      : isIn
        ? "You're in ✅"
        : meId !== null && isOpen ? "Not on the list yet" : teams;

  return (
    <>
      <button
        type="button"
        className={styles.deadline}
        data-in={isIn || undefined}
        aria-haspopup="dialog"
        // A change by an admin is read out by screen readers.
        aria-live="polite"
        onClick={() => setOpen(true)}
      >
        <span>
          <b>{status}</b>
          {count > 0 && <small>{status === teams ? "See who is in" : teams}</small>}
        </span>
        <span>
          <small>GW{next.gameweekId} deadline</small>
          <TimeLeft time={next.deadline} now={now} />
        </span>
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
          <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <Sheet label={`Who is in for gameweek ${next.gameweekId}`} open={open} onClose={() => setOpen(false)}>
        <TeamsIn next={next} meId={meId} />
        <p className="mt-3 text-[15px] text-purple-soft">
          {meId !== null && isOpen && !isIn && count > 0
            ? `You're not on the list yet. Message the leader before ${formatDeadline(next.deadline)}.`
            : `Deadline: ${formatDeadline(next.deadline)}`}
        </p>
      </Sheet>
    </>
  );
}

function TimeLeft({ time, now }: { time: string; now: number }) {
  const left = Date.parse(time) - now;
  return <b>{left > 0 ? describeTimeLeft(left) : "Closed"}</b>;
}
