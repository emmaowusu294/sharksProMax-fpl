"use client";

import { useEffect, useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import ParticipantList from "@/components/participants/ParticipantList";
import ErrorState from "@/components/ui/ErrorState";
import { getPayments } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";
import { getSuccessfulPayments, toPublicParticipant } from "@/lib/utils";
import type { Payment } from "@/lib/types";

export default function ParticipantsPage() {
  const { currentGameweek } = useGameweek();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  async function loadData() {
    if (!currentGameweek) {
      setError(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);

    try {
      const gwPayments = await getPayments(currentGameweek.id);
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
  }, [currentGameweek]);

  const successfulPayments = getSuccessfulPayments(payments);

  const participants = successfulPayments.map(toPublicParticipant);

  async function handleCopyParticipants() {
    const text = participants
      .map((participant) => `${participant.fplTeamName} ✅`)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Failed to copy participants:", error);
    }
  }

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
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">Players</h1>

          <p className="mt-1.5 text-sm text-ink-muted">
            {loading
              ? "Loading entries…"
              : `${participants.length} manager${
                  participants.length === 1 ? "" : "s"
                } entered ${currentGameweek?.name ?? "this gameweek"}`}
          </p>
        </div>

        {!loading && participants.length > 0 && (
          <button
            type="button"
            onClick={handleCopyParticipants}
            className="shrink-0 rounded-xl border border-line bg-bg-raised px-3 py-2 text-xs font-semibold text-ink transition hover:border-cyan hover:text-cyan active:scale-[0.98] sm:px-4 sm:py-2.5 sm:text-sm"
          >
            {copied ? "✓ Copied" : "Copy FPL Teams"}
          </button>
        )}
      </div>

      <ParticipantList
        participants={participants}
        loading={loading}
        showSearch
      />
    </PageContainer>
  );
}
