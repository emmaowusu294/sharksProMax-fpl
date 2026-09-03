"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import PageContainer from "@/components/layout/PageContainer";
import StatCard from "@/components/ui/StatCard";
import ParticipantList from "@/components/participants/ParticipantList";
import FixturePreview from "@/components/fixtures/FixturePreview";
import ErrorState from "@/components/ui/ErrorState";
import { getGameweeks, getPayments } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";
import { StatCardSkeleton } from "@/components/ui/LoadingSkeleton";

import {
  formatCurrency,
  getSuccessfulPayments,
  getTotalCollectedMinorUnits,
  toPublicParticipant,
} from "@/lib/utils";

import type { Gameweek, Payment } from "@/lib/types";

export default function GameweekDetailsPage() {
  const params = useParams<{ id: string }>();
  const gameweekId = Number(params.id);

  const { currentGameweek } = useGameweek();

  const [gameweek, setGameweek] = useState<Gameweek | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [gameweekLoading, setGameweekLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(true);

  const [error, setError] = useState(false);
  const [gameweekError, setGameweekError] = useState(false);
  const [paymentsError, setPaymentsError] = useState(false);

  async function loadData() {
    setGameweekLoading(true);
    setPaymentsLoading(true);

    setError(false);
    setGameweekError(false);
    setPaymentsError(false);

    getGameweeks()
      .then((gws) => {
        const foundGameweek = gws.find((g) => g.id === gameweekId) ?? null;

        setGameweek(foundGameweek);
      })
      .catch(() => {
        setGameweekError(true);
        setError(true);
      })
      .finally(() => {
        setGameweekLoading(false);
      });

    getPayments(gameweekId)
      .then((gwPayments) => {
        setPayments(gwPayments);
      })
      .catch(() => {
        setPaymentsError(true);
        setError(true);
      })
      .finally(() => {
        setPaymentsLoading(false);
      });
  }

  useEffect(() => {
    loadData();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameweekId]);

  const successfulPayments = getSuccessfulPayments(payments);

  const participants = successfulPayments.map(toPublicParticipant);

  const totalCollected = getTotalCollectedMinorUnits(payments);

  const loading = gameweekLoading || paymentsLoading;

  if (error && !gameweekLoading && !paymentsLoading) {
    return (
      <PageContainer className="py-16">
        <ErrorState
          title="Something went wrong."
          description="We couldn't load this gameweek's information."
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-10 py-6 sm:py-10">
      {/* Gameweek Header */}
      <div>
        <div className="flex items-center gap-3">
          <span className="eyebrow text-cyan">
            {gameweekLoading
              ? "Gameweek"
              : (gameweek?.name ?? `Gameweek ${gameweekId}`)}
          </span>

          {!gameweekLoading &&
            currentGameweek &&
            gameweekId === currentGameweek.id && (
              <span className="rounded-full bg-cyan/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-cyan">
                Current
              </span>
            )}
        </div>

        <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
          {gameweekLoading
            ? "Loading…"
            : (gameweek?.name ?? `Gameweek ${gameweekId}`)}
        </h1>
      </div>

      {/* Gameweek Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        {paymentsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Entries"
              value={String(successfulPayments.length).padStart(2, "0")}
              accent="cyan"
            />

            <StatCard
              label="Collected"
              value={formatCurrency(totalCollected)}
              accent="lavender"
            />
          </>
        )}
      </section>

      {/* Fixtures */}
      <FixturePreview gameweek={gameweekId} />

      {/* Participants */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-ink">
          Who&apos;s in?
        </h2>

        <ParticipantList
          participants={participants}
          loading={paymentsLoading}
          showSearch
        />
      </section>
    </PageContainer>
  );
}
