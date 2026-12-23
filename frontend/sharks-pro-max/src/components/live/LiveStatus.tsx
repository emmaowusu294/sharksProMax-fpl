"use client";

import { useEffect, useState } from "react";
import { formatTime } from "@/lib/scores";
import type { LiveSnapshot } from "@/lib/types";

const NOTES: Partial<Record<LiveSnapshot["phase"], string>> = {
  live: "Bonus points and automatic substitutions can still change the scores.",
  between: "Bonus points and automatic substitutions can still change the scores.",
  done: "FPL still has to check the points.",
};

// "Not final yet. Updated 1 minute ago."
export default function LiveStatus({ live }: { live: LiveSnapshot }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const note = NOTES[live.phase];

  return (
    <div className="mx-5 mt-4 rounded-xl border border-line px-4 py-3 text-[15px] min-[900px]:mx-0">
      <p className="font-bold">
        {note && "Not final yet. "}
        {live.isOld
          ? `FPL is not answering. These scores are from ${formatTime(live.updatedAt)}.`
          : `Updated ${tellAge(new Date(live.updatedAt).getTime(), now)}.`}
      </p>
      {note && <p className="text-purple-soft">{note}</p>}
    </div>
  );
}

function tellAge(time: number, now: number): string {
  const minutes = Math.floor((now - time) / 60_000);

  if (minutes < 1) return "less than a minute ago";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  return formatTime(new Date(time).toISOString());
}
