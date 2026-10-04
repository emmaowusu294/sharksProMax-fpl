"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { useCallback, useEffect, useMemo, useState } from "react";

import PageContainer from "@/components/layout/PageContainer";
import GameweekHero from "@/components/home/GameweekHero";
import GameweekStats from "@/components/home/GameweekStats";
import CurrentParticipants from "@/components/home/CurrentParticipants";
import GameweekPreview from "@/components/home/GameweekPreview";
import RecentActivity from "@/components/home/RecentActivity";
import CommunityCTA from "@/components/home/CommunityCTA";
import LeaderboardSection from "@/components/leaderboard/LeaderboardSection";
import PaymentModal from "@/components/payments/PaymentModal";
import ErrorState from "@/components/ui/ErrorState";
import FixturePreview from "@/components/fixtures/FixturePreview";

import {
  getCurrentGameweekLeaderboard,
  getGameweeks,
  getPayments,
  getGameweekEntryStatus,
} from "@/lib/api";

import { useGameweek } from "@/context/GameweekContext";

import {
  formatCurrency,
  getSuccessfulPayments,
  getTotalCollectedMinorUnits,
  toPublicParticipant,
} from "@/lib/utils";

import type {
  Gameweek,
  GameweekEntryStatus,
  GameweekLeaderboard,
  Payment,
} from "@/lib/types";

const ENTRY_FEE_MINOR_UNITS = 500;
const PROCESSING_FEE_MINOR_UNITS = 18;
const TOTAL_MINOR_UNITS = ENTRY_FEE_MINOR_UNITS + PROCESSING_FEE_MINOR_UNITS;

export default function HomePage() {
  const { currentGameweek } = useGameweek();

  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [entryStatus, setEntryStatus] = useState<GameweekEntryStatus | null>(
    null,
  );

  const [leaderboard, setLeaderboard] = useState<GameweekLeaderboard | null>(
    null,
  );

  const [gameweeksLoading, setGameweeksLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [entryStatusLoading, setEntryStatusLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);

  const [error, setError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!currentGameweek) {
      setError(true);
      setGameweeksLoading(false);
      setPaymentsLoading(false);
      setEntryStatusLoading(false);
      setLeaderboardLoading(false);
      return;
    }

    setError(false);

    setGameweeksLoading(true);
    setPaymentsLoading(true);
    setEntryStatusLoading(true);
    setLeaderboardLoading(true);

    const [
      gameweeksResult,
      paymentsResult,
      entryStatusResult,
      leaderboardResult,
    ] = await Promise.allSettled([
      getGameweeks(),
      getPayments(currentGameweek.id),
      getGameweekEntryStatus(),
      getCurrentGameweekLeaderboard(),
    ]);

    if (gameweeksResult.status === "fulfilled") {
      setGameweeks(gameweeksResult.value);
    } else {
      setError(true);
    }

    if (paymentsResult.status === "fulfilled") {
      setPayments(paymentsResult.value);
    } else {
      setError(true);
    }

    if (entryStatusResult.status === "fulfilled") {
      setEntryStatus(entryStatusResult.value);
    } else {
      setError(true);
    }

    if (leaderboardResult.status === "fulfilled") {
      setLeaderboard(leaderboardResult.value);
    }

    setGameweeksLoading(false);
    setPaymentsLoading(false);
    setEntryStatusLoading(false);
    setLeaderboardLoading(false);
  }, [currentGameweek]);

  const refreshEntryStatus = useCallback(async () => {
    try {
      setEntryStatusLoading(true);

      const status = await getGameweekEntryStatus();

      setEntryStatus(status);

      if (!status.isOpen) {
        setModalOpen(false);
      }
    } catch {
      setError(true);
    } finally {
      setEntryStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const successfulPayments = useMemo(
    () => getSuccessfulPayments(payments),
    [payments],
  );

  const participants = useMemo(
    () => successfulPayments.map(toPublicParticipant),
    [successfulPayments],
  );

  const totalCollected = useMemo(
    () => getTotalCollectedMinorUnits(payments),
    [payments],
  );

  if (
    error &&
    !gameweeksLoading &&
    !paymentsLoading &&
    !entryStatusLoading &&
    !leaderboardLoading &&
    !currentGameweek
  ) {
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
        {/* {currentGameweek && (
          <GameweekHero
            gameweek={currentGameweek}
            participantCount={successfulPayments.length}
            entryFeeLabel={formatCurrency(ENTRY_FEE_MINOR_UNITS)}
            entryStatus={entryStatus}
            entryStatusLoading={entryStatusLoading}
            onEnter={() => {
              if (!entryStatus?.isOpen) return;

              sendGAEvent("event", "enter_gameweek", {
                gameweek: currentGameweek.name,
              });

              setModalOpen(true);
            }}
            onDeadlineReached={refreshEntryStatus}
          />
        )} */}

        {/* <GameweekStats
          participantCount={successfulPayments.length}
          totalCollectedMinorUnits={totalCollected}
          status={entryStatus?.status ?? "closed"}
          loading={paymentsLoading || entryStatusLoading}
        /> */}

        {leaderboard && <LeaderboardSection leaderboard={leaderboard} />}

        {currentGameweek && <FixturePreview gameweek={currentGameweek.id} />}

        <CurrentParticipants
          participants={participants}
          loading={paymentsLoading}
        />

        <GameweekPreview
          gameweeks={gameweeks}
          currentGameweekId={currentGameweek?.id ?? null}
          loading={gameweeksLoading}
        />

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
