"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import PageContainer from "@/components/layout/PageContainer";
import StatCard from "@/components/ui/StatCard";
import { StatCardSkeleton } from "@/components/ui/LoadingSkeleton";
import ParticipantList from "@/components/participants/ParticipantList";
import ErrorState from "@/components/ui/ErrorState";
import { getCurrentGameweek, getGameweeks, getPayments } from "@/lib/api";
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

  const [gameweek, setGameweek] = useState<Gameweek | null>(null);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);
    try {
      const [gws, current, gwPayments] = await Promise.all([
        getGameweeks(),
        getCurrentGameweek(),
        getPayments(gameweekId),
      ]);
      setGameweek(gws.find((g) => g.id === gameweekId) ?? null);
      setCurrentId(current.id);
      setPayments(gwPayments);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameweekId]);

  const successfulPayments = getSuccessfulPayments(payments);
  const participants = successfulPayments.map(toPublicParticipant);
  const totalCollected = getTotalCollectedMinorUnits(payments);

  if (error && !loading) {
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
      <div className="flex items-center gap-3">
        <span className="eyebrow text-cyan">
          {loading ? "Gameweek" : gameweek?.name ?? `Gameweek ${gameweekId}`}
        </span>
        {!loading && gameweekId === currentId && (
          <span className="rounded-full bg-cyan/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-cyan">
            Current
          </span>
        )}
      </div>

      <h1 className="font-display -mt-4 text-3xl font-bold text-ink sm:text-4xl">
        {loading ? "Loading…" : gameweek?.name ?? `Gameweek ${gameweekId}`}
      </h1>

      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        {loading ? (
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
            <StatCard label="Collected" value={formatCurrency(totalCollected)} accent="lavender" />
          </>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-ink">Who&apos;s in?</h2>
        <ParticipantList participants={participants} loading={loading} showSearch />
      </section>
    </PageContainer>
  );
}
