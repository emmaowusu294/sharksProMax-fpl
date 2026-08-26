"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Gameweek } from "@/lib/types";
import { GameweekCardSkeleton } from "@/components/ui/LoadingSkeleton";
import EmptyState from "@/components/ui/EmptyState";

interface GameweekPreviewProps {
  gameweeks: Gameweek[];
  currentGameweekId: number | null;
  loading?: boolean;
}

export default function GameweekPreview({
  gameweeks,
  currentGameweekId,
  loading,
}: GameweekPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const currentGameweekRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (loading || currentGameweekId === null) return;

    const container = containerRef.current;
    const currentGameweek = currentGameweekRef.current;

    if (!container || !currentGameweek) return;

    const containerRect = container.getBoundingClientRect();
    const currentRect = currentGameweek.getBoundingClientRect();

    const currentCenter = currentRect.left + currentRect.width / 2;

    const containerCenter = containerRect.left + containerRect.width / 2;

    const scrollAmount = currentCenter - containerCenter;

    container.scrollBy({
      left: scrollAmount,
      behavior: "smooth",
    });
  }, [loading, currentGameweekId, gameweeks]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-ink">Gameweeks</h2>

        <Link
          href="/gameweeks"
          className="text-sm font-medium text-cyan hover:underline underline-offset-4"
        >
          See all →
        </Link>
      </div>

      {loading ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-28 shrink-0">
              <GameweekCardSkeleton />
            </div>
          ))}
        </div>
      ) : gameweeks.length === 0 ? (
        <EmptyState title="No gameweeks available." />
      ) : (
        <div
          ref={containerRef}
          className="flex gap-3 overflow-x-auto pb-1"
          role="list"
        >
          {gameweeks.map((gw) => {
            const isCurrent = gw.id === currentGameweekId;

            return (
              <Link
                key={gw.id}
                ref={isCurrent ? currentGameweekRef : null}
                href={`/gameweeks/${gw.id}`}
                role="listitem"
                className={cn(
                  "flex w-28 shrink-0 flex-col gap-2 rounded-2xl border px-4 py-4 transition-colors",
                  isCurrent
                    ? "border-cyan/40 bg-cyan/5"
                    : "border-line bg-bg-surface hover:border-lavender-dim",
                )}
              >
                <span className="scoreboard-digit text-lg font-bold text-ink">
                  GW {gw.id}
                </span>

                <span className="line-clamp-1 text-xs text-ink-muted">
                  {gw.name}
                </span>

                {isCurrent && (
                  <span className="mt-1 w-fit rounded-full bg-cyan/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan">
                    Current
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
