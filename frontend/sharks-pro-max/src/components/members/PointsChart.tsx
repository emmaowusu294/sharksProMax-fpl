"use client";

import { useState } from "react";
import type { MemberWeek } from "@/lib/types";

const HEIGHT = 120;

// One bar for each gameweek. Tap a bar to read it.
// The same numbers are in the list below the chart.
export default function PointsChart({ weeks }: { weeks: MemberWeek[] }) {
  const [selected, setSelected] = useState(weeks.length - 1);

  const highest = Math.max(1, ...weeks.map((week) => week.sharksPoints ?? 0));
  const week = weeks[selected] ?? weeks[weeks.length - 1];

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-sm">
        <span className="text-ink-muted">Points each gameweek</span>
        <span className="font-semibold text-ink">
          GW {week.gameweekId}: {week.sharksPoints ?? "–"}
        </span>
      </figcaption>

      <div
        className="mt-4 flex items-end gap-0.5 border-b border-line"
        style={{ height: HEIGHT }}
      >
        {weeks.map((item, index) => (
          <button
            key={item.gameweekId}
            type="button"
            aria-label={`Gameweek ${item.gameweekId}: ${item.sharksPoints ?? "no"} points`}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            onMouseEnter={() => setSelected(index)}
            className="flex h-full min-w-0 flex-1 items-end justify-center"
          >
            {/* A week below zero shows as an empty space. */}
            <span
              className={`block w-full max-w-5 rounded-t ${
                index === selected ? "bg-cyan" : "bg-cyan-dim/60"
              }`}
              style={{
                height: (Math.max(0, item.sharksPoints ?? 0) / highest) * HEIGHT,
              }}
            />
          </button>
        ))}
      </div>

      <div className="mt-1.5 flex justify-between text-xs text-ink-faint">
        <span>GW {weeks[0].gameweekId}</span>
        <span>GW {weeks[weeks.length - 1].gameweekId}</span>
      </div>
    </figure>
  );
}
