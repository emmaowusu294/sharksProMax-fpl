"use client";

import { useEffect, useState } from "react";

import { ApiError, getAdminParticipantDetails } from "@/lib/api";

import type { AdminParticipantDetails } from "@/lib/types";

interface ParticipantDetailsDrawerProps {
  fplEntryId: number;
  onClose: () => void;
}

export default function ParticipantDetailsDrawer({
  fplEntryId,
  onClose,
}: ParticipantDetailsDrawerProps) {
  const [participant, setParticipant] =
    useState<AdminParticipantDetails | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  /*
   * Fetch the selected participant's complete payment history
   * when the drawer opens or the selected participant changes.
   */
  useEffect(() => {
    let isMounted = true;

    async function loadParticipantDetails() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getAdminParticipantDetails(fplEntryId);

        if (isMounted) {
          setParticipant(data);
        }
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setError(
          error instanceof ApiError
            ? error.message
            : "Unable to load participant details.",
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadParticipantDetails();

    return () => {
      isMounted = false;
    };
  }, [fplEntryId]);

  /*
   * Allow the drawer to be closed with the Escape key.
   */
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  /*
   * Prevent the page behind the drawer from scrolling while
   * the drawer is open.
   */
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="participant-details-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close participant details"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-[2px]"
      />

      {/* Drawer */}
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-white/10 bg-bg shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-5 sm:px-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan">
              Participant
            </p>

            <h2
              id="participant-details-title"
              className="mt-1 text-lg font-bold tracking-[-0.02em] text-ink"
            >
              Details
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-surface text-ink-muted transition hover:border-white/20 hover:text-ink focus:outline-none focus:ring-4 focus:ring-cyan/10"
          >
            <CloseIcon />
          </button>
        </header>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <ParticipantDetailsSkeleton />
          ) : error ? (
            <div className="p-5 sm:p-7">
              <div className="rounded-2xl border border-danger/20 bg-danger/5 p-5">
                <p className="text-sm font-semibold text-danger">
                  Unable to load participant
                </p>

                <p className="mt-2 text-sm leading-6 text-ink-muted">{error}</p>

                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 rounded-xl border border-white/10 bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-white/20"
                >
                  Close
                </button>
              </div>
            </div>
          ) : participant ? (
            <ParticipantDetails participant={participant} />
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function ParticipantDetails({
  participant,
}: {
  participant: AdminParticipantDetails;
}) {
  const paidCount = participant.gameweeks.filter(
    (gameweek) => gameweek.paid,
  ).length;

  const missedCount = participant.gameweeks.length - paidCount;

  let statusLabel = "Active";
  let statusClass = "border-cyan/20 bg-cyan/5 text-cyan";

  if (participant.isSuspensionCandidate) {
    statusLabel = "Suspension candidate";
    statusClass = "border-danger/20 bg-danger/5 text-danger";
  } else if (participant.consecutiveMissedGameweeks === 1) {
    statusLabel = "Payment warning";
    statusClass = "border-amber-400/20 bg-amber-400/5 text-amber-300";
  }

  return (
    <div className="p-5 sm:p-7">
      {/* Identity */}
      <section>
        <div className="min-w-0">
          <h3 className="truncate text-2xl font-bold tracking-[-0.03em] text-ink">
            {participant.name}
          </h3>

          <p className="mt-1 truncate text-sm text-ink-muted">
            {participant.fplTeamName}
          </p>

          <p className="mt-2 text-xs text-ink-faint">
            FPL Entry #{participant.fplEntryId}
          </p>
        </div>

        <div className="mt-5">
          <span
            className={`inline-flex rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] ${statusClass}`}
          >
            {statusLabel}
          </span>
        </div>
      </section>

      {/* Summary */}
      <section className="mt-7 grid grid-cols-3 gap-2">
        <SummaryCard label="Gameweeks" value={participant.gameweeks.length} />

        <SummaryCard label="Paid" value={paidCount} />

        <SummaryCard label="Missed" value={missedCount} />
      </section>

      {/* Warning / suspension */}
      {participant.consecutiveMissedGameweeks > 0 && (
        <section className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
            Payment streak
          </p>

          <p className="mt-2 text-sm font-semibold text-ink">
            {participant.consecutiveMissedGameweeks} consecutive gameweek
            {participant.consecutiveMissedGameweeks === 1 ? "" : "s"} missed
          </p>

          {participant.isSuspensionCandidate && (
            <p className="mt-1 text-xs leading-5 text-amber-300/80">
              This participant meets the suspension threshold.
            </p>
          )}
        </section>
      )}

      {/* Payment history */}
      <section className="mt-8">
        <div className="mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">
            History
          </p>

          <h3 className="mt-1 text-lg font-bold tracking-[-0.02em] text-ink">
            Gameweek payments
          </h3>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
          {participant.gameweeks.map((gameweek) => (
            <GameweekPaymentRow key={gameweek.gameweek} gameweek={gameweek} />
          ))}
        </div>
      </section>
    </div>
  );
}

function GameweekPaymentRow({
  gameweek,
}: {
  gameweek: AdminParticipantDetails["gameweeks"][number];
}) {
  return (
    <div className="border-b border-white/10 px-4 py-4 last:border-b-0 sm:px-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-ink">
            Gameweek {gameweek.gameweek}
          </p>

          {gameweek.paid ? (
            <div className="mt-2 space-y-1">
              <p className="text-xs font-medium text-cyan">
                {formatAmount(gameweek.amount / 100, gameweek.currency)} ·{" "}
                {formatPaymentChannel(gameweek.paymentChannel)}
              </p>

              {gameweek.paidAt && (
                <p className="text-[11px] text-ink-faint">
                  {formatDate(gameweek.paidAt)}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">
              No successful payment recorded
            </p>
          )}
        </div>

        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] ${
            gameweek.paid
              ? "border-cyan/20 bg-cyan/5 text-cyan"
              : "border-white/10 bg-raised text-ink-faint"
          }`}
        >
          {gameweek.paid ? "Paid" : "Missed"}
        </span>
      </div>

      {gameweek.paid && gameweek.reference && (
        <p className="mt-3 truncate rounded-lg bg-raised px-3 py-2 font-mono text-[10px] text-ink-faint">
          {gameweek.reference}
        </p>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-4">
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-faint">
        {label}
      </p>

      <p className="mt-2 text-2xl font-bold tracking-[-0.03em] text-ink">
        {value}
      </p>
    </div>
  );
}

function ParticipantDetailsSkeleton() {
  return (
    <div className="animate-pulse p-5 sm:p-7">
      <div className="h-7 w-48 rounded bg-raised" />
      <div className="mt-2 h-4 w-36 rounded bg-raised" />
      <div className="mt-2 h-3 w-28 rounded bg-raised" />

      <div className="mt-6 h-7 w-32 rounded-full bg-raised" />

      <div className="mt-7 grid grid-cols-3 gap-2">
        <div className="h-20 rounded-2xl bg-raised" />
        <div className="h-20 rounded-2xl bg-raised" />
        <div className="h-20 rounded-2xl bg-raised" />
      </div>

      <div className="mt-8 h-5 w-40 rounded bg-raised" />

      <div className="mt-4 overflow-hidden rounded-2xl border border-white/10">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="border-b border-white/10 p-5 last:border-b-0"
          >
            <div className="h-4 w-24 rounded bg-raised" />
            <div className="mt-2 h-3 w-40 rounded bg-raised" />
          </div>
        ))}
      </div>
    </div>
  );
}

function formatAmount(amount: number, currency: string) {
  return `${currency} ${amount.toFixed(2)}`;
}

function formatPaymentChannel(channel: string) {
  if (!channel) {
    return "Payment";
  }

  return channel
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
