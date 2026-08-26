"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sendGAEvent } from "@next/third-parties/google";
import PageContainer from "@/components/layout/PageContainer";

function PaymentFailedContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") ?? searchParams.get("trxref");

  useEffect(() => {
    sendGAEvent("event", "payment_failed");
  }, []);

  return (
    <div className="surface-card flex flex-col items-center gap-4 px-8 py-14 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/15 text-danger">
        <CloseIcon />
      </div>

      <h1 className="font-display text-2xl font-bold text-ink">
        Payment unsuccessful
      </h1>

      <p className="max-w-xs text-sm text-ink-muted">
        We couldn&apos;t complete your payment. Please try again when
        you&apos;re ready.
      </p>

      {reference && (
        <p className="font-mono text-xs text-ink-faint">
          Reference: {reference}
        </p>
      )}

      <Link href="/" className="btn-primary mt-6 w-full">
        Back to Sharks Pro Max
      </Link>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 7l12 12M19 7 7 19"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function PaymentFailedPage() {
  return (
    <PageContainer className="flex items-center justify-center py-16">
      <div className="w-full max-w-sm">
        <Suspense fallback={<div className="skeleton h-72 rounded-2xl" />}>
          <PaymentFailedContent />
        </Suspense>
      </div>
    </PageContainer>
  );
}
