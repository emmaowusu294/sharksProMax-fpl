"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import GameweekHero from "@/components/home/GameweekHero";
import GameweekStats from "@/components/home/GameweekStats";
import CurrentParticipants from "@/components/home/CurrentParticipants";
import GameweekPreview from "@/components/home/GameweekPreview";
import RecentActivity from "@/components/home/RecentActivity";
import CommunityCTA from "@/components/home/CommunityCTA";
import PaymentModal from "@/components/payments/PaymentModal";
import ErrorState from "@/components/ui/ErrorState";
import { HeroSkeleton } from "@/components/ui/LoadingSkeleton";
import { getCurrentGameweek, getGameweeks, getPayments } from "@/lib/api";
import {
  formatCurrency,
  getSuccessfulPayments,
  getTotalCollectedMinorUnits,
  toPublicParticipant,
} from "@/lib/utils";
import type { Gameweek, Payment } from "@/lib/types";

const ENTRY_FEE_MINOR_UNITS = 500;
const PROCESSING_FEE_MINOR_UNITS = 18;
const TOTAL_MINOR_UNITS = ENTRY_FEE_MINOR_UNITS + PROCESSING_FEE_MINOR_UNITS;

export default function HomePage() {
  const [currentGameweek, setCurrentGameweek] = useState<Gameweek | null>(null);
  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);
    try {
      const [gw, gws] = await Promise.all([
        getCurrentGameweek(),
        getGameweeks(),
      ]);
      setCurrentGameweek(gw);
      setGameweeks(gws);
      const gwPayments = await getPayments(gw.id);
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
  }, []);

  const successfulPayments = getSuccessfulPayments(payments);
  const participants = successfulPayments.map(toPublicParticipant);
  const totalCollected = getTotalCollectedMinorUnits(payments);

  if (error && !loading) {
    return (
      <PageContainer className="py-16">
        <ErrorState
          title="Something went wrong."
          description="We couldn't load the gameweek information."
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  return (
    <>
      <PageContainer className="flex flex-col gap-12 py-6 sm:gap-16 sm:py-10">
        {loading ? (
          <HeroSkeleton />
        ) : (
          <GameweekHero
            gameweek={currentGameweek}
            participantCount={successfulPayments.length}
            entryFeeLabel={formatCurrency(ENTRY_FEE_MINOR_UNITS)}
            onEnter={() => setModalOpen(true)}
          />
        )}

        <GameweekStats
          participantCount={successfulPayments.length}
          totalCollectedMinorUnits={totalCollected}
          status="open"
          loading={loading}
        />

        <CurrentParticipants participants={participants} loading={loading} />

        <GameweekPreview
          gameweeks={gameweeks}
          currentGameweekId={currentGameweek?.id ?? null}
          loading={loading}
        />

        {!loading && <RecentActivity payments={payments} />}

        <CommunityCTA />
      </PageContainer>

      <PaymentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        gameweekLabel={currentGameweek?.name ?? "Gameweek"}
        entryFeeLabel={formatCurrency(ENTRY_FEE_MINOR_UNITS)}
        processingFeeLabel={formatCurrency(PROCESSING_FEE_MINOR_UNITS)}
        totalLabel={formatCurrency(TOTAL_MINOR_UNITS)}
      />
    </>
  );
}
