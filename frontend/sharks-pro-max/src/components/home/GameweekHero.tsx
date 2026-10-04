"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Gameweek, GameweekEntryStatus } from "@/lib/types";

interface GameweekHeroProps {
  gameweek: Gameweek | null;
  participantCount: number;
  entryFeeLabel: string;
  entryStatus: GameweekEntryStatus | null;
  entryStatusLoading: boolean;
  onEnter: () => void;
  onDeadlineReached: () => void;
}

export default function GameweekHero({
  gameweek,
  participantCount,
  entryFeeLabel,
  entryStatus,
  entryStatusLoading,
  onEnter,
  onDeadlineReached,
}: GameweekHeroProps) {
  const status = entryStatus?.status;

  const entriesOpen = status === "open";
  const entriesUpcoming = status === "upcoming";
  const entriesClosed = status === "closed";

  const [timeLeft, setTimeLeft] = useState("");

  // Prevents onDeadlineReached from being called repeatedly
  const deadlineReachedRef = useRef(false);

  useEffect(() => {
    const deadlineTime = entryStatus?.deadlineTime;

    // Reset whenever the gameweek/deadline changes
    deadlineReachedRef.current = false;

    // Countdown only runs while entries are open
    if (!deadlineTime || !entriesOpen) {
      setTimeLeft("");
      return;
    }

    const deadline = new Date(deadlineTime).getTime();

    function updateCountdown() {
      const difference = deadline - Date.now();

      if (difference <= 0) {
        setTimeLeft("00:00:00:00");

        // Only trigger once
        if (!deadlineReachedRef.current) {
          deadlineReachedRef.current = true;
          onDeadlineReached();
        }

        return;
      }

      const totalSeconds = Math.floor(difference / 1000);

      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      setTimeLeft(
        `${String(days).padStart(2, "0")}:${String(hours).padStart(
          2,
          "0",
        )}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
          2,
          "0",
        )}`,
      );
    }

    // Run immediately
    updateCountdown();

    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [entryStatus?.deadlineTime, entriesOpen, onDeadlineReached]);

  const statusText = entryStatusLoading
    ? "Checking..."
    : entriesOpen
      ? "Payment open"
      : entriesUpcoming
        ? "Entries not yet open"
        : "Entries closed";

  const statusClasses = entryStatusLoading
    ? "bg-ink-muted/10 text-ink-muted"
    : entriesOpen
      ? "bg-success/10 text-success"
      : entriesUpcoming
        ? "bg-cyan/10 text-cyan"
        : "bg-danger/10 text-danger";

  const statusDotClasses = entryStatusLoading
    ? "bg-ink-muted"
    : entriesOpen
      ? "bg-success"
      : entriesUpcoming
        ? "bg-cyan"
        : "bg-danger";

  const buttonText = entryStatusLoading
    ? "Checking entries..."
    : entriesOpen
      ? "Enter Gameweek"
      : entriesUpcoming
        ? "Entries not yet open"
        : "Entries closed";

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-line bg-bg-surface px-6 py-10 sm:px-10 sm:py-14">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan/10 blur-3xl"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute -bottom-32 -left-16 h-64 w-64 rounded-full bg-lavender/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-6">
        {/* Gameweek + entry status */}
        <div className="flex items-center gap-3">
          <span className="eyebrow text-cyan">
            {gameweek ? gameweek.name.toUpperCase() : "GAMEWEEK"}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${statusClasses}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${statusDotClasses}`}
              aria-hidden="true"
            />

            {statusText}
          </span>
        </div>

        <h1 className="font-display max-w-lg text-4xl font-bold leading-[1.08] text-ink sm:text-5xl">
          {entryStatusLoading
            ? "Getting the gameweek ready..."
            : entriesOpen
              ? "The Sharks are back!"
              : entriesUpcoming
                ? "Entries will open soon."
                : "All the best to the managers!"}
        </h1>

        <p className="max-w-sm text-[15px] leading-relaxed text-ink-muted">
          {entryStatusLoading ? (
            "Checking the gameweek status..."
          ) : entriesOpen ? (
            participantCount > 0 ? (
              <>
                <span className="font-semibold text-ink">
                  {participantCount}
                </span>{" "}
                {participantCount === 1 ? "manager has" : "managers have"}{" "}
                already entered this week&apos;s competition.
              </>
            ) : (
              "Be the first to enter this week's competition."
            )
          ) : entriesUpcoming ? (
            "Entries for this gameweek will open soon. Stay ready."
          ) : (
            <>
              Entries are closed.{" "}
              {participantCount > 0 && (
                <>
                  <span className="font-semibold text-ink">
                    {participantCount}
                  </span>{" "}
                  {participantCount === 1 ? "manager is" : "managers are"}{" "}
                  competing this gameweek.
                </>
              )}
            </>
          )}
        </p>

        {/* Countdown only appears while entries are open */}
        {entriesOpen && timeLeft && (
          <div>
            <p className="eyebrow mb-2 text-ink-faint">Entries close in</p>

            <p className="scoreboard-digit text-2xl font-bold text-ink sm:text-3xl">
              {timeLeft}
            </p>
          </div>
        )}

        {/* Entry fee + button */}
        <div className="flex flex-wrap items-end gap-8">
          <div>
            <p className="scoreboard-digit text-2xl font-bold text-ink">
              {entryFeeLabel}
            </p>

            <p className="eyebrow mt-1 text-ink-faint">Entry fee</p>
          </div>

          <button
            type="button"
            onClick={onEnter}
            // disabled={!entriesOpen || entryStatusLoading}
            disabled
            className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {buttonText}

            {entriesOpen && !entryStatusLoading && <ArrowIcon />}
          </button>
        </div>

        {/* Gameweek details */}
        {gameweek && (
          <Link
            href={`/gameweeks/${gameweek.id}`}
            className="text-xs font-medium text-lavender-soft underline-offset-4 hover:underline"
          >
            View gameweek details →
          </Link>
        )}
      </div>
    </section>
  );
}

function ArrowIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8h9M8.5 3.5 13 8l-4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
