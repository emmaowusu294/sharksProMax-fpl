"use client";

import { useState } from "react";
import type { MemberWeek } from "@/lib/types";

const HEIGHT = 130;

// One bar for each gameweek. Slide a finger over the bars to read them.
// The same numbers are in the list below the chart.
export default function PointsChart({ weeks }: { weeks: MemberWeek[] }) {
  const [selected, setSelected] = useState(weeks.length - 1);

  const highest = Math.max(1, ...weeks.map((week) => week.sharksPoints ?? 0));
  const week = weeks[selected] ?? weeks[weeks.length - 1];

  return (
    <figure>
      <figcaption className="flex items-end justify-between gap-4">
        <span className="font-extrabold">Points each gameweek</span>
        <span className="text-right text-[15px] text-purple-soft">
          Gameweek {week.gameweekId}
          <b className="block text-3xl font-black leading-none text-purple">{week.sharksPoints ?? "–"}</b>
        </span>
      </figcaption>

      <div className="relative mt-4">
        <div className="flex items-end gap-[3px] border-b-2 border-purple" style={{ height: HEIGHT }} aria-hidden="true">
          {weeks.map((item, index) => (
            <span key={item.gameweekId} className="flex min-w-0 flex-1 justify-center">
              {/* A week below zero shows as an empty space. */}
              <span
                className={`block w-full max-w-8 rounded-t-[4px] ${index === selected ? "bg-purple" : "bg-[#b9a3e8]"}`}
                style={{ height: (Math.max(0, item.sharksPoints ?? 0) / highest) * HEIGHT }}
              />
            </span>
          ))}
        </div>

        {/* 38 bars are too thin to tap one by one. An invisible slider covers
            them all, and it also works with the arrow keys. */}
        <input
          type="range"
          min={0}
          max={weeks.length - 1}
          value={selected}
          aria-label="Choose a gameweek"
          aria-valuetext={`Gameweek ${week.gameweekId}: ${week.sharksPoints ?? "no"} points`}
          onChange={(event) => setSelected(Number(event.target.value))}
          className="peer absolute inset-0 h-full w-full cursor-pointer touch-pan-y opacity-0"
        />
        <div className="pointer-events-none absolute -inset-1.5 rounded-lg peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-purple" />
      </div>

      <div className="mt-1.5 flex justify-between text-sm text-purple-soft">
        <span>GW{weeks[0].gameweekId}</span>
        <span>GW{weeks[weeks.length - 1].gameweekId}</span>
      </div>
    </figure>
  );
}
