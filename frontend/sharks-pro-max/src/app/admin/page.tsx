"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  ChevronDown,
  LoaderCircle,
  Users,
  Wallet,
} from "lucide-react";

import {
  getGameweeks,
  getPayments,
  type Gameweek,
  type Payment,
} from "@/lib/api";

export default function AdminPage() {
  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [selectedGameweek, setSelectedGameweek] = useState<number | null>(null);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGameweeksLoading, setIsGameweeksLoading] = useState(true);
  const [error, setError] = useState("");

  // Load gameweeks
  useEffect(() => {
    async function loadGameweeks() {
      try {
        const data = await getGameweeks();

        setGameweeks(data);

        if (data.length > 0) {
          setSelectedGameweek(data[0].id);
        }
      } catch (error) {
        console.error("Failed to load gameweeks:", error);
        setError("Failed to load gameweeks.");
      } finally {
        setIsGameweeksLoading(false);
      }
    }

    loadGameweeks();
  }, []);

  // Load payments for selected gameweek
  useEffect(() => {
    if (selectedGameweek === null) return;

    const gameweek = selectedGameweek;

    async function loadPayments() {
      setIsLoading(true);
      setError("");

      try {
        const data = await getPayments(gameweek);

        setPayments(data);
      } catch (error) {
        console.error("Failed to load payments:", error);
        setError("Failed to load payments.");
      } finally {
        setIsLoading(false);
      }
    }

    loadPayments();
  }, [selectedGameweek]);

  const successfulPayments = useMemo(() => {
    return payments.filter(
      (payment) => payment.status.toLowerCase() === "success",
    );
  }, [payments]);

  const totalRevenue = useMemo(() => {
    return (
      successfulPayments.reduce((total, payment) => total + payment.amount, 0) /
      100
    );
  }, [successfulPayments]);

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            Sharks Pro Max
          </p>

          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-sm text-text-muted">
            Track payments and entries by gameweek.
          </p>
        </header>

        {/* Gameweek selector */}
        <div className="mb-6">
          <label htmlFor="gameweek" className="mb-2 block text-sm font-bold">
            Gameweek
          </label>

          <div className="relative max-w-sm">
            <select
              id="gameweek"
              value={selectedGameweek ?? ""}
              onChange={(event) =>
                setSelectedGameweek(Number(event.target.value))
              }
              disabled={isGameweeksLoading}
              className="w-full appearance-none rounded-xl border border-border bg-surface px-4 py-3 pr-10 text-sm font-semibold outline-none transition focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGameweeksLoading ? (
                <option>Loading gameweeks...</option>
              ) : (
                gameweeks.map((gameweek) => (
                  <option key={gameweek.id} value={gameweek.id}>
                    {gameweek.name}
                  </option>
                ))
              )}
            </select>

            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2" />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        {/* Summary cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          {/* People Paid */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">People Paid</p>

              <Users className="h-5 w-5 text-primary" />
            </div>

            <p className="mt-3 text-3xl font-black">
              {successfulPayments.length}
            </p>
          </div>

          {/* Revenue */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Total Collected</p>

              <Wallet className="h-5 w-5 text-primary" />
            </div>

            <p className="mt-3 text-3xl font-black">
              GH₵{totalRevenue.toFixed(2)}
            </p>
          </div>

          {/* Gameweek */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Gameweek</p>

              <CheckCircle className="h-5 w-5 text-primary" />
            </div>

            <p className="mt-3 text-3xl font-black">
              {selectedGameweek ? `GW ${selectedGameweek}` : "—"}
            </p>
          </div>
        </div>

        {/* Payments */}
        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-xl font-black">Payments</h2>

            <p className="mt-1 text-sm text-text-muted">
              Successful payments for the selected gameweek.
            </p>
          </div>

          {isLoading ? (
            <div className="flex min-h-40 items-center justify-center rounded-2xl border border-border bg-surface">
              <LoaderCircle className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : successfulPayments.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center">
              <p className="font-bold">No successful payments yet.</p>

              <p className="mt-1 text-sm text-text-muted">
                No one has paid for this gameweek.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-background">
                    <tr>
                      <th className="px-5 py-4 font-bold">Name</th>

                      <th className="px-5 py-4 font-bold">FPL Team</th>

                      <th className="px-5 py-4 font-bold">Amount</th>

                      <th className="px-5 py-4 font-bold">Channel</th>

                      <th className="px-5 py-4 font-bold">Paid At</th>
                    </tr>
                  </thead>

                  <tbody>
                    {successfulPayments.map((payment) => (
                      <tr
                        key={payment.reference}
                        className="border-b border-border last:border-0"
                      >
                        <td className="px-5 py-4 font-semibold">
                          {payment.name}
                        </td>

                        <td className="px-5 py-4">{payment.fplTeamName}</td>

                        <td className="px-5 py-4 font-semibold">
                          GH₵
                          {(payment.amount / 100).toFixed(2)}
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {payment.paymentChannel?.replace("_", " ") ?? "—"}
                        </td>

                        <td className="px-5 py-4 text-text-muted">
                          {payment.paidAt
                            ? new Date(payment.paidAt).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="divide-y divide-border md:hidden">
                {successfulPayments.map((payment) => (
                  <div key={payment.reference} className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-bold">{payment.name}</p>

                        <p className="mt-1 text-sm text-text-muted">
                          {payment.fplTeamName}
                        </p>
                      </div>

                      <p className="font-black">
                        GH₵
                        {(payment.amount / 100).toFixed(2)}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-primary/10 px-3 py-1 font-bold capitalize">
                        {payment.paymentChannel?.replace("_", " ") ?? "Unknown"}
                      </span>

                      <span className="rounded-full bg-fpl-green/10 px-3 py-1 font-bold text-fpl-green">
                        Success
                      </span>
                    </div>

                    {payment.paidAt && (
                      <p className="mt-3 text-xs text-text-muted">
                        {new Date(payment.paidAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
