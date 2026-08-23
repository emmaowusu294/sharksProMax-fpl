import Link from "next/link";
import type { Gameweek } from "@/lib/types";

interface GameweekHeroProps {
  gameweek: Gameweek | null;
  participantCount: number;
  entryFeeLabel: string;
  onEnter: () => void;
}

export default function GameweekHero({
  gameweek,
  participantCount,
  entryFeeLabel,
  onEnter,
}: GameweekHeroProps) {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-line bg-bg-surface px-6 py-10 sm:px-10 sm:py-14">
      {/* subtle ambient glow, signature restrained */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-16 h-64 w-64 rounded-full bg-lavender/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <span className="eyebrow text-cyan">
            {gameweek ? gameweek.name.toUpperCase() : "GAMEWEEK"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            Payment open
          </span>
        </div>

        <h1 className="font-display max-w-lg text-4xl font-bold leading-[1.08] text-ink sm:text-5xl">
          The Sharks are back.
        </h1>

        <p className="max-w-sm text-[15px] leading-relaxed text-ink-muted">
          {participantCount > 0 ? (
            <>
              <span className="font-semibold text-ink">{participantCount}</span>{" "}
              {participantCount === 1 ? "manager has" : "managers have"} already entered
              this week&apos;s competition.
            </>
          ) : (
            "Be the first to enter this week's competition."
          )}
        </p>

        <div className="flex flex-wrap items-end gap-8">
          <div>
            <p className="scoreboard-digit text-2xl font-bold text-ink">{entryFeeLabel}</p>
            <p className="eyebrow mt-1 text-ink-faint">Entry fee</p>
          </div>

          <button type="button" onClick={onEnter} className="btn-primary">
            Enter Gameweek
            <ArrowIcon />
          </button>
        </div>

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
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
