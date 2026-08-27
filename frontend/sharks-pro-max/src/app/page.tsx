"use client";

import { sendGAEvent } from "@next/third-parties/google";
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
import { getGameweeks, getPayments } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";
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
  const { currentGameweek } = useGameweek();

  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [gameweeksLoading, setGameweeksLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(true);

  const [error, setError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  async function loadData() {
    if (!currentGameweek) {
      setError(true);
      setGameweeksLoading(false);
      setPaymentsLoading(false);
      return;
    }

    setError(false);
    setGameweeksLoading(true);
    setPaymentsLoading(true);

    // Load gameweeks independently
    getGameweeks()
      .then((gws) => {
        setGameweeks(gws);
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setGameweeksLoading(false);
      });

    // Load payments independently
    getPayments(currentGameweek.id)
      .then((gwPayments) => {
        setPayments(gwPayments);
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setPaymentsLoading(false);
      });
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentGameweek]);

  const successfulPayments = getSuccessfulPayments(payments);

  const participants = successfulPayments.map(toPublicParticipant);

  const totalCollected = getTotalCollectedMinorUnits(payments);

  if (error && !gameweeksLoading && !paymentsLoading) {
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
        {/* Hero can render immediately because currentGameweek
            comes from GameweekContext */}
        {currentGameweek && (
          <GameweekHero
            gameweek={currentGameweek}
            participantCount={successfulPayments.length}
            entryFeeLabel={formatCurrency(ENTRY_FEE_MINOR_UNITS)}
            onEnter={() => {
              sendGAEvent("event", "enter_gameweek", {
                gameweek: currentGameweek?.name ?? "unknown",
              });

              setModalOpen(true);
            }}
          />
        )}

        {/* Stats only wait for payments */}
        <GameweekStats
          participantCount={successfulPayments.length}
          totalCollectedMinorUnits={totalCollected}
          status="open"
          loading={paymentsLoading}
        />

        {/* Participants only wait for payments */}
        <CurrentParticipants
          participants={participants}
          loading={paymentsLoading}
        />

        {/* Gameweeks load independently */}
        <GameweekPreview
          gameweeks={gameweeks}
          currentGameweekId={currentGameweek?.id ?? null}
          loading={gameweeksLoading}
        />

        {/* Recent activity only needs payments */}
        {!paymentsLoading && <RecentActivity payments={payments} />}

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
