import type { Payment, PublicParticipant } from "./types";

/** Converts a Paystack minor-unit amount (e.g. 500) into a display value (5.00). */
export function toDisplayAmount(minorUnitAmount: number): number {
  return minorUnitAmount / 100;
}

export function formatCurrency(
  minorUnitAmount: number,
  currency = "GHS",
): string {
  const value = toDisplayAmount(minorUnitAmount);
  return `${currency} ${value.toFixed(2)}`;
}

export function isSuccessful(payment: Payment): boolean {
  return payment.status?.toLowerCase() === "success";
}

export function isPending(payment: Payment): boolean {
  return payment.status?.toLowerCase() === "pending";
}

export function isFailed(payment: Payment): boolean {
  return payment.status?.toLowerCase() === "failed";
}

export function getSuccessfulPayments(payments: Payment[]): Payment[] {
  return payments.filter(isSuccessful);
}

/** Sum of successful payments in minor units (pass to formatCurrency). */
export function getTotalCollectedMinorUnits(payments: Payment[]): number {
  return getSuccessfulPayments(payments).reduce(
    (total, payment) => total + payment.amount,
    0,
  );
}

/** Sum of successful payments as a display amount (e.g. 35.00). */
export function getTotalCollected(payments: Payment[]): number {
  return toDisplayAmount(getTotalCollectedMinorUnits(payments));
}

/** Strips a Payment down to only what is safe to show publicly. */
export function toPublicParticipant(payment: Payment): PublicParticipant {
  return {
    name: payment.name,
    fplTeamName: payment.fplTeamName,
    status: payment.status,
  };
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}

export function formatRelativeTime(date: string | Date): string {
  const timestamp = new Date(date).getTime();
  const now = Date.now();

  const differenceInSeconds = Math.floor((now - timestamp) / 1000);

  if (differenceInSeconds < 0) {
    return "just now";
  }

  if (differenceInSeconds < 60) {
    return `${differenceInSeconds}s ago`;
  }

  const differenceInMinutes = Math.floor(differenceInSeconds / 60);

  if (differenceInMinutes < 60) {
    return `${differenceInMinutes} ${
      differenceInMinutes === 1 ? "min" : "mins"
    } ago`;
  }

  const differenceInHours = Math.floor(differenceInMinutes / 60);

  if (differenceInHours < 24) {
    return `${differenceInHours} ${
      differenceInHours === 1 ? "hour" : "hours"
    } ago`;
  }

  const differenceInDays = Math.floor(differenceInHours / 24);

  return `${differenceInDays} ${differenceInDays === 1 ? "day" : "days"} ago`;
}
