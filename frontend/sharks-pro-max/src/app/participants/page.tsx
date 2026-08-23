"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import ParticipantList from "@/components/participants/ParticipantList";
import ErrorState from "@/components/ui/ErrorState";
import { getCurrentGameweek, getPayments } from "@/lib/api";
import { getSuccessfulPayments, toPublicParticipant } from "@/lib/utils";
import type { Gameweek, Payment } from "@/lib/types";

export default function ParticipantsPage() {
  const [gameweek, setGameweek] = useState<Gameweek | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(false);
    try {
      const gw = await getCurrentGameweek();
      setGameweek(gw);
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
  }, []);

  const participants = getSuccessfulPayments(payments).map(toPublicParticipant);

  if (error && !loading) {
    return (
      <PageContainer className="py-16">
        <ErrorState
          title="Something went wrong."
          description="We couldn't load the participants."
          onRetry={loadData}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-8 py-6 sm:py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Players</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {loading
            ? "Loading entries…"
            : `${participants.length} manager${participants.length === 1 ? "" : "s"} entered ${
                gameweek?.name ?? "this gameweek"
              }`}
        </p>
      </div>

      <ParticipantList
        participants={participants}
        loading={loading}
        showSearch
      />
    </PageContainer>
  );
}
