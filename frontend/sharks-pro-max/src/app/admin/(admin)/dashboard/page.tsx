"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ApiError,
  checkAdminAuth,
  getAdminPaymentOverview,
  getCurrentGameweek,
  getGameweeks,
} from "@/lib/api";

import type { AdminPaymentOverview, Gameweek } from "@/lib/types";

import StatCard from "./components/StatCard";
import ParticipantSection from "./components/ParticipantSection";

export default function AdminDashboardPage() {
  const router = useRouter();

  // Authentication state.
  // We verify the existing HttpOnly admin cookie before showing
  // any dashboard data.
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Available gameweeks and the gameweek currently being viewed.
  const [gameweeks, setGameweeks] = useState<Gameweek[]>([]);
  const [selectedGameweekId, setSelectedGameweekId] = useState<number | null>(
    null,
  );

  // Payment and participant overview for the selected gameweek.
  const [overview, setOverview] = useState<AdminPaymentOverview | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState("");

  /*
   * Verify the admin session before loading the dashboard.
   *
   * If the cookie is missing or expired, send the administrator
   * back to the login page.
   */
  useEffect(() => {
    async function verifyAdmin() {
      try {
        await checkAdminAuth();

        setIsCheckingAuth(false);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin");
          return;
        }

        // If the API is temporarily unavailable, allow the page
        // to continue so the dashboard can surface the relevant
        // loading/error state.
        setIsCheckingAuth(false);
      }
    }

    verifyAdmin();
  }, [router]);

  /*
   * Load the available gameweeks when the dashboard opens.
   *
   * The current gameweek becomes the initial selection so the
   * administrator immediately sees the most relevant information.
   */
  useEffect(() => {
    async function loadGameweeks() {
      setOverviewError("");

      try {
        const [allGameweeks, currentGameweek] = await Promise.all([
          getGameweeks(),
          getCurrentGameweek(),
        ]);

        setGameweeks(allGameweeks);
        setSelectedGameweekId(currentGameweek.id);
      } catch (error) {
        setOverviewError(
          error instanceof ApiError
            ? error.message
            : "Unable to load gameweeks.",
        );
      }
    }

    loadGameweeks();
  }, []);

  /*
   * Fetch the payment overview whenever the selected gameweek changes.
   *
   * Keeping this separate from the initial gameweek request means
   * changing the selector only reloads the data that actually changed.
   */
  useEffect(() => {
    if (selectedGameweekId === null) {
      return;
    }

    // Capture the narrowed value so the async function always receives
    // a concrete gameweek ID rather than number | null.
    const gameweekId = selectedGameweekId;

    async function loadOverview() {
      setIsLoadingOverview(true);
      setOverviewError("");

      try {
        const data = await getAdminPaymentOverview(gameweekId);

        setOverview(data);
      } catch (error) {
        setOverviewError(
          error instanceof ApiError
            ? error.message
            : "Unable to load payment overview.",
        );
      } finally {
        setIsLoadingOverview(false);
      }
    }

    loadOverview();
  }, [selectedGameweekId]);

  /*
   * Don't render dashboard content until authentication has been checked.
   */
  if (isCheckingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-5 text-ink">
        <p className="text-sm text-ink-muted">Loading admin dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg text-ink">
      {/* =========================================================
          PAGE HEADER
      ========================================================== */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan lg:hidden">
              Sharks Pro Max
            </p>

            <h1 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">
              Admin Dashboard
            </h1>

            <p className="mt-1 hidden text-sm text-ink-muted sm:block">
              Manage participants, payments and gameweeks.
            </p>
          </div>
        </div>
      </header>

      {/* =========================================================
          MAIN CONTENT
      ========================================================== */}
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* =======================================================
            PAGE INTRO + GAMEWEEK SELECTOR
        ======================================================== */}
        <section>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan">
            Control room
          </p>

          <div className="mt-2 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                Competition overview
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-ink-muted">
                Monitor participation and payment activity across Sharks Pro
                Max.
              </p>
            </div>

            {/* Gameweek selector */}
            <div className="w-full sm:w-auto">
              <label
                htmlFor="gameweek"
                className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-cyan"
              >
                Gameweek
              </label>

              <select
                id="gameweek"
                value={selectedGameweekId ?? ""}
                onChange={(event) => {
                  setSelectedGameweekId(Number(event.target.value));
                }}
                disabled={gameweeks.length === 0 || isLoadingOverview}
                style={{ colorScheme: "dark" }}
                className="h-12 w-full min-w-[180px] appearance-none rounded-xl border border-white/10 bg-[#100c1b] px-4 text-sm font-semibold text-white outline-none transition hover:border-white/20 focus:border-cyan/50 focus:ring-4 focus:ring-cyan/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {gameweeks.map((gameweek) => (
                  <option
                    key={gameweek.id}
                    value={gameweek.id}
                    className="bg-[#100c1b] text-white"
                  >
                    {gameweek.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* =======================================================
            OVERVIEW STATS
        ======================================================== */}
        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {isLoadingOverview ? (
            Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="rounded-[22px] border border-white/10 bg-surface p-5"
              >
                <div className="h-3 w-20 animate-pulse rounded bg-raised" />

                <div className="mt-5 h-8 w-14 animate-pulse rounded bg-raised" />
              </div>
            ))
          ) : overviewError ? (
            <div className="col-span-full rounded-[22px] border border-danger/20 bg-danger/5 p-5">
              <p className="text-sm font-medium text-danger">{overviewError}</p>
            </div>
          ) : overview ? (
            <>
              <StatCard
                label="Participants"
                value={overview.totalParticipants}
                description="FPL managers"
              />

              <StatCard
                label="Paid"
                value={overview.paidCount}
                description="This gameweek"
                variant="cyan"
              />

              <StatCard
                label="Unpaid"
                value={overview.unpaidCount}
                description="This gameweek"
              />

              <StatCard
                label="Warnings"
                value={overview.warningCount}
                description="One missed week"
                variant="warning"
              />

              <StatCard
                label="Suspension"
                value={overview.suspensionCandidateCount}
                description="Two+ missed weeks"
                variant="danger"
              />
            </>
          ) : (
            <div className="col-span-full rounded-[22px] border border-white/10 bg-surface p-6">
              <p className="text-sm text-ink-muted">
                Select a gameweek to view its overview.
              </p>
            </div>
          )}
        </section>

        {/* =======================================================
            PARTICIPANT MANAGEMENT
        ======================================================== */}
        {overview && (
          <ParticipantSection
            participants={overview.participants}
            totalParticipants={overview.totalParticipants}
            selectedGameweekId={selectedGameweekId}
            gameweek={overview.gameweek}
            isLoading={isLoadingOverview}
          />
        )}
      </div>
    </main>
  );
}
