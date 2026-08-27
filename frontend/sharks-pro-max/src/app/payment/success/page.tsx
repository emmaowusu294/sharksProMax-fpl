"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sendGAEvent } from "@next/third-parties/google";
import PageContainer from "@/components/layout/PageContainer";
import ErrorState from "@/components/ui/ErrorState";
import { getPaymentByReference, ApiError } from "@/lib/api";
import { formatCurrency, isSuccessful } from "@/lib/utils";
import type { Payment } from "@/lib/types";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") ?? searchParams.get("trxref");

  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadPayment(ref: string) {
    setLoading(true);
    setError(null);
    setPayment(null);

    try {
      const result = await getPaymentByReference(ref);
      setPayment(result);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't confirm your payment.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!reference) {
      setLoading(false);
      setError("Missing payment reference.");
      return;
    }

    loadPayment(reference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  useEffect(() => {
    if (!payment || !reference || !isSuccessful(payment)) return;

    const storageKey = `ga_payment_success_${reference}`;
    const alreadyTracked = sessionStorage.getItem(storageKey);

    if (alreadyTracked) return;

    sendGAEvent("event", "payment_success", {
      gameweek: payment.gameweek,
    });

    sessionStorage.setItem(storageKey, "true");
  }, [payment, reference]);

  if (loading) {
    return (
      <div className="surface-card px-8 py-16 text-center">
        <div className="skeleton mx-auto h-14 w-14 rounded-full" />
        <div className="skeleton mx-auto mt-6 h-6 w-48 rounded" />
        <div className="skeleton mx-auto mt-3 h-4 w-64 rounded" />
      </div>
    );
  }

  if (error || !payment) {
    return (
      <ErrorState
        title="We couldn't confirm this payment."
        description={
          error ?? "Please check the payment reference and try again."
        }
        onRetry={reference ? () => loadPayment(reference) : undefined}
      />
    );
  }

  const successful = isSuccessful(payment);

  return (
    <div className="surface-card flex flex-col items-center gap-4 px-8 py-14 text-center">
      <div
        className={`flex h-16 w-16 items-center justify-center rounded-full ${
          successful
            ? "bg-success/15 text-success"
            : "bg-pending/15 text-pending"
        }`}
      >
        {successful ? <CheckIcon /> : <ClockIcon />}
      </div>

      <h1 className="font-display text-2xl font-bold text-ink">
        {successful ? "Payment successful" : "Payment pending"}
      </h1>

      <p className="max-w-xs text-sm text-ink-muted">
        {successful
          ? `You're officially in Gameweek ${payment.gameweek}.`
          : "We're still confirming your payment. This page will update once it's verified."}
      </p>

      <div className="mt-4 flex w-full flex-col gap-3 border-t border-line pt-6 text-left">
        <Row label="FPL team" value={payment.fplTeamName} />

        <Row
          label="Amount"
          value={formatCurrency(payment.amount, payment.currency)}
        />
      </div>

      {successful && (
        <p className="mt-2 text-xs text-ink-faint">
          Your entry has been confirmed successfully.
        </p>
      )}

      <Link href="/" className="btn-primary mt-6 w-full">
        Back to Sharks Pro Max
      </Link>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="text-sm font-semibold text-ink">{value}</span>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 14.5 11.5 20 22 8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M14 8.5V14l4 2.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function PaymentSuccessPage() {
  return (
    <PageContainer className="flex items-center justify-center py-16">
      <div className="w-full max-w-sm">
        <Suspense fallback={<div className="skeleton h-80 rounded-2xl" />}>
          <PaymentSuccessContent />
        </Suspense>
      </div>
    </PageContainer>
  );
}
