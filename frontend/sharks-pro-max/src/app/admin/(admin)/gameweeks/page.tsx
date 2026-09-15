"use client";

import { useEffect, useMemo, useState } from "react";

import ParticipantList from "@/components/participants/ParticipantList";
import { getGameweekSummary, getPayments } from "@/lib/api";
import {
  formatCurrency,
  getSuccessfulPayments,
  toPublicParticipant,
} from "@/lib/utils";

import type { GameweekSummary, Payment, PublicParticipant } from "@/lib/types";

export default function AdminGameweeksPage() {
  const [gameweeks, setGameweeks] = useState<GameweekSummary[]>([]);
  const [selectedGameweekId, setSelectedGameweekId] = useState<number | null>(
    null,
  );

  const [payments, setPayments] = useState<Payment[]>([]);

  const [gameweeksLoading, setGameweeksLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  /*
   * Load the gameweek summaries when the page opens.
   *
   * We use the existing summary endpoint instead of creating
   * another admin-specific endpoint.
   */
  useEffect(() => {
    async function loadGameweeks() {
      setGameweeksLoading(true);
      setError("");

      try {
        const data = await getGameweekSummary();

        setGameweeks(data);

        /*
         * Prefer the current gameweek when one exists.
         * Otherwise select the first available gameweek.
         */
        const currentGameweek = data.find((gameweek) => gameweek.isCurrent);

        if (currentGameweek) {
          setSelectedGameweekId(currentGameweek.id);
        } else if (data.length > 0) {
          setSelectedGameweekId(data[0].id);
        }
      } catch (error) {
        console.error("Failed to load gameweeks:", error);

        setError("Unable to load gameweeks.");
      } finally {
        setGameweeksLoading(false);
      }
    }

    loadGameweeks();
  }, []);

  /*
   * Load payments whenever the selected gameweek changes.
   */
  useEffect(() => {
    if (selectedGameweekId === null) {
      return;
    }

    const gameweekId = selectedGameweekId;

    async function loadPayments() {
      setPaymentsLoading(true);
      setError("");
      setCopied(false);

      try {
        const data = await getPayments(gameweekId);

        setPayments(data);
      } catch (error) {
        console.error("Failed to load gameweek payments:", error);

        setError("Unable to load this gameweek's participants.");
      } finally {
        setPaymentsLoading(false);
      }
    }

    loadPayments();
  }, [selectedGameweekId]);

  const selectedGameweek = gameweeks.find(
    (gameweek) => gameweek.id === selectedGameweekId,
  );

  /*
   * Only successful payments count as participants.
   *
   * This follows the same logic already used by the
   * public Gameweek Details page.
   */
  const successfulPayments = useMemo(
    () => getSuccessfulPayments(payments),
    [payments],
  );

  const participants: PublicParticipant[] = useMemo(
    () => successfulPayments.map(toPublicParticipant),
    [successfulPayments],
  );

  async function handleCopyParticipants() {
    if (participants.length === 0 || !selectedGameweek) {
      return;
    }

    const participantLines = participants.map(
      (participant, index) => `${index + 1}. ${participant.fplTeamName}`,
    );

    const text = [
      `SHARKS PRO MAX — ${selectedGameweek.name}`,
      "",
      "👥 Participants",
      "",
      ...participantLines,
      "",
      `${participants.length} manager${
        participants.length === 1 ? "" : "s"
      } paid for this gameweek.`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Failed to copy participants:", error);
    }
  }

  if (gameweeksLoading) {
    return (
      <div className="min-h-screen px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <div className="mx-auto w-full max-w-6xl">
          <GameweekPageSkeleton />
        </div>
      </div>
    );
  }

  if (error && gameweeks.length === 0) {
    return (
      <div className="min-h-screen px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <div className="mx-auto w-full max-w-6xl">
          <ErrorState
            message={error}
            onRetry={() => window.location.reload()}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
      <div className="mx-auto w-full max-w-6xl">
        {/* Header */}
        <header>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan">
            Gameweeks
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
            Gameweek management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-muted">
            Monitor entries, collections and participants across Sharks Pro Max
            gameweeks.
          </p>
        </header>

        {/* Gameweek selector */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-faint">
                Select gameweek
              </p>
            </div>

            {selectedGameweek?.isCurrent && (
              <span className="rounded-full border border-cyan/20 bg-cyan/5 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-cyan">
                Current
              </span>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {gameweeks.map((gameweek) => {
              const active = gameweek.id === selectedGameweekId;

              return (
                <button
                  key={gameweek.id}
                  type="button"
                  onClick={() => setSelectedGameweekId(gameweek.id)}
                  className={`shrink-0 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "border-cyan/30 bg-cyan/10 text-cyan"
                      : "border-white/10 bg-surface text-ink-muted hover:border-white/20 hover:text-ink"
                  }`}
                >
                  {gameweek.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected gameweek */}
        {selectedGameweek && (
          <>
            {/* Gameweek header */}
            <section className="mt-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">
                      Selected gameweek
                    </p>

                    {selectedGameweek.isCurrent && (
                      <span className="rounded-full border border-cyan/20 bg-cyan/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-cyan">
                        Current
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    {selectedGameweek.name}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleCopyParticipants}
                  disabled={paymentsLoading || participants.length === 0}
                  className="shrink-0 rounded-xl border border-line bg-bg-raised px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-cyan hover:text-cyan active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? "✓ Copied" : "Copy FPL Teams"}
                </button>
              </div>
            </section>

            {/* Stats */}
            <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-2">
              <StatCard
                label="Entries"
                value={
                  paymentsLoading
                    ? "—"
                    : String(selectedGameweek.entryCount).padStart(2, "0")
                }
                accent="cyan"
              />

              <StatCard
                label="Collected"
                value={
                  paymentsLoading
                    ? "—"
                    : formatCurrency(selectedGameweek.collectedMinorUnits)
                }
                accent="lavender"
              />
            </section>

            {/* Participants */}
            <section className="mt-10">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">
                    Participants
                  </p>

                  <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-ink sm:text-2xl">
                    Who&apos;s in?
                  </h2>

                  <p className="mt-1 text-sm text-ink-muted">
                    {paymentsLoading
                      ? "Loading participants..."
                      : `${participants.length} paid participant${
                          participants.length === 1 ? "" : "s"
                        }.`}
                  </p>
                </div>
              </div>

              {error ? (
                <div className="rounded-[24px] border border-danger/20 bg-danger/5 p-5">
                  <p className="text-sm font-semibold text-danger">
                    Unable to load participants
                  </p>

                  <p className="mt-1 text-sm text-ink-muted">{error}</p>
                </div>
              ) : (
                <ParticipantList
                  participants={participants}
                  loading={paymentsLoading}
                  showSearch
                />
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: "cyan" | "lavender";
}) {
  return (
    <div
      className={`rounded-[22px] border p-5 ${
        accent === "cyan"
          ? "border-cyan/20 bg-cyan/5"
          : "border-white/10 bg-surface"
      }`}
    >
      <p
        className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
          accent === "cyan" ? "text-cyan" : "text-ink-muted"
        }`}
      >
        {label}
      </p>

      <p className="mt-4 text-2xl font-bold tracking-[-0.04em] text-ink sm:text-3xl">
        {value}
      </p>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-[24px] border border-danger/20 bg-danger/5 p-6">
      <p className="text-sm font-semibold text-danger">Something went wrong</p>

      <p className="mt-1 text-sm leading-6 text-ink-muted">{message}</p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-xl border border-white/10 bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-white/20"
      >
        Try again
      </button>
    </div>
  );
}

function GameweekPageSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-3 w-20 rounded bg-raised" />

      <div className="mt-3 h-9 w-56 rounded bg-raised" />

      <div className="mt-8 flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-11 w-20 shrink-0 rounded-xl bg-raised"
          />
        ))}
      </div>

      <div className="mt-8 h-8 w-40 rounded bg-raised" />

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="h-24 rounded-[22px] bg-raised" />
        <div className="h-24 rounded-[22px] bg-raised" />
      </div>

      <div className="mt-10 h-6 w-32 rounded bg-raised" />

      <div className="mt-5 h-56 rounded-[24px] bg-raised" />
    </div>
  );
}
