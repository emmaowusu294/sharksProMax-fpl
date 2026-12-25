"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import TeamName from "@/components/ui/TeamName";
import Sheet from "@/components/ui/Sheet";
import { getScoreSteps, signed } from "@/lib/scores";
import type { LeaderboardEntry } from "@/lib/types";

// Gives you a function that opens the sheet, and the sheet itself.
export function useScoreSheet() {
  // The entry stays while the sheet slides away, so it never goes blank.
  const [entry, setEntry] = useState<LeaderboardEntry | null>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback((next: LeaderboardEntry) => {
    setEntry(next);
    setOpen(true);
  }, []);

  const sheet = (
    <Sheet label="How the score was worked out" open={open} onClose={() => setOpen(false)}>
      {entry && <Sum entry={entry} />}
    </Sheet>
  );

  return { show, sheet };
}

// Written like a sum on paper.
function Sum({ entry }: { entry: LeaderboardEntry }) {
  return (
    <>
      <h2 className="pr-6 text-[28px]">
        <TeamName name={entry.teamName} />
      </h2>
      <p className="text-purple-soft [overflow-wrap:anywhere]">{entry.managerName}</p>

      <dl className="mb-3 mt-4">
        {getScoreSteps(entry).map((step) => (
          <div key={step.label} className="flex min-h-[46px] items-center justify-between">
            <dt>{step.label}</dt>
            <dd className={`text-[28px] font-extrabold leading-none ${step.value < 0 ? "text-pink-dark" : ""}`}>
              {signed(step.value)}
            </dd>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t-[3px] border-purple pt-3.5 font-extrabold">
          <dt>Sharks points</dt>
          <dd className="text-5xl font-black leading-none tracking-tight">{entry.sharksPoints}</dd>
        </div>
      </dl>

      {entry.isProvisional && (
        <p className="text-purple-soft">Not final yet. FPL can still change these.</p>
      )}
      {!entry.hasLeft && (
        <Link href={`/members/${entry.entryId}`} className="text-link">
          See this team
        </Link>
      )}
    </>
  );
}
