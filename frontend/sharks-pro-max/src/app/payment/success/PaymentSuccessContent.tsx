"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle,
  ArrowRight,
  MessageCircle,
  XCircle,
  LoaderCircle,
} from "lucide-react";

import { getPaymentByReference, type Payment } from "@/lib/api";

export default function PaymentSuccessContent() {
  const searchParams = useSearchParams();

  const reference = searchParams.get("reference");

  const [payment, setPayment] = useState<Payment | null>(null);
  const [isPaymentLoading, setIsPaymentLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function verifyPayment() {
      if (!reference) {
        setError("Payment reference was not provided.");
        setIsPaymentLoading(false);
        return;
      }

      try {
        const result = await getPaymentByReference(reference);

        setPayment(result);
      } catch (error) {
        console.error("Failed to verify payment:", error);

        setError("We couldn't verify your payment.");
      } finally {
        setIsPaymentLoading(false);
      }
    }

    verifyPayment();
  }, [reference]);

  if (isPaymentLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="text-center">
          <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-primary" />

          <p className="mt-4 text-sm text-text-muted">
            Verifying your payment...
          </p>
        </div>
      </main>
    );
  }

  if (error || !payment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 text-center shadow-2xl sm:p-8">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
            <XCircle className="h-10 w-10 text-red-600" />
          </div>

          <h1 className="mt-6 text-2xl font-black">Unable to verify payment</h1>

          <p className="mt-3 text-sm leading-6 text-text-muted">
            {error || "We couldn't find your payment record."}
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-navy transition hover:bg-primary-dark hover:text-white"
          >
            Back to Sharks Pro Max
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    );
  }

  const isSuccessful = payment.status.toLowerCase() === "success";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-border bg-surface p-6 text-center shadow-2xl sm:p-8">
          {/* Status Icon */}
          <div
            className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${
              isSuccessful ? "bg-primary" : "bg-yellow-100"
            }`}
          >
            {isSuccessful ? (
              <CheckCircle className="h-10 w-10 text-navy" />
            ) : (
              <LoaderCircle className="h-10 w-10 text-yellow-600" />
            )}
          </div>

          {/* Heading */}
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-primary">
            Sharks Pro Max
          </p>

          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            {isSuccessful ? "Payment Successful" : "Payment Pending"}
          </h1>

          <p className="mt-4 text-sm leading-6 text-text-muted">
            {isSuccessful
              ? `Your payment for Gameweek ${payment.gameweek} has been received successfully.`
              : "Your payment is still being processed. Please check again shortly."}
          </p>

          {/* Payment Details */}
          <div className="mt-6 rounded-2xl bg-background p-4 text-left">
            {/* Status */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-text-muted">Status</span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  isSuccessful
                    ? "bg-fpl-green/10 text-fpl-green"
                    : "bg-yellow-100 text-yellow-700"
                }`}
              >
                {payment.status}
              </span>
            </div>

            {/* Gameweek */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-text-muted">Gameweek</span>

              <span className="text-sm font-bold">
                Gameweek {payment.gameweek}
              </span>
            </div>

            {/* Amount */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-text-muted">Amount</span>

              <span className="text-sm font-bold">
                {payment.currency === "GHS" ? "GH₵" : payment.currency}{" "}
                {(payment.amount / 100).toFixed(2)}
              </span>
            </div>

            {/* Reference */}
            <div className="mt-4">
              <p className="text-sm text-text-muted">Reference</p>

              <p className="mt-1 break-all text-xs font-medium">
                {payment.reference}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 space-y-3">
            <Link
              href="/"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-navy transition hover:bg-primary-dark hover:text-white"
            >
              Back to Sharks Pro Max
              <ArrowRight className="h-4 w-4" />
            </Link>

            <a
              href="https://chat.whatsapp.com/Eu1EsWI2x7dLkwTtnzFmVS?mode=gi_t/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border px-6 py-3 text-sm font-bold transition hover:bg-background"
            >
              <MessageCircle className="h-4 w-4" />
              Join WhatsApp Group
            </a>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-text-muted">
          Thank you for joining Sharks Pro Max. 🦈
        </p>
      </div>
    </main>
  );
}
