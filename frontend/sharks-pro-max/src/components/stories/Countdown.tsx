"use client";

import { useEffect, useState } from "react";
import { formatTime } from "@/lib/scores";
import { findNextDeadline } from "@/lib/stories/weeks";
import type { Gameweek } from "@/lib/types";

interface CountdownProps {
  gameweeks: Gameweek[] | null;
  // On the page of one gameweek: only show it if that one is next.
  only?: number;
}

// Counts down to the next deadline. Shows nothing when there is none, or when
// FPL did not tell us.
export default function Countdown({ gameweeks, only }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  const next = findNextDeadline(gameweeks, now);

  if (!next || (only !== undefined && next.id !== only)) return null;

  return (
    // A solid strip, so the words never sit on the curves.
    <div className="flex max-w-[440px] items-center justify-between gap-3 rounded-xl bg-purple-dark px-3.5 py-2.5 text-sm">
      <p>
        GW{next.id} deadline
        <span className="block text-[#d5c8f5]">{formatTime(next.deadlineTime)}</span>
      </p>
      <p role="timer" className="whitespace-nowrap text-right text-lg font-extrabold">
        {describeTimeLeft(new Date(next.deadlineTime).getTime() - now)}
      </p>
    </div>
  );
}

function describeTimeLeft(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const count = (value: number, word: string) => `${value} ${word}${value === 1 ? "" : "s"}`;

  // Minutes only matter on the last day.
  if (days > 0) return `${count(days, "day")}, ${count(hours, "hour")}`;
  if (hours > 0) return `${count(hours, "hour")}, ${count(minutes % 60, "min")}`;
  return minutes > 0 ? count(minutes, "minute") : "Any second now";
}
