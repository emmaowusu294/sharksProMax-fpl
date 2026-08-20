"use client";

import Image from "next/image";
import { useState } from "react";
import { CreditCard, Trophy, ShieldCheck, ArrowRight } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { initializePayment } from "@/lib/api";
import { useGameweek } from "@/context/GameweekContext";

export default function Home() {
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    fplTeamName: "",
    customerPhone: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handlePaymentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setIsSubmitting(true);

    try {
      const result = await initializePayment(formData);

      window.location.href = result.authorizationUrl;
    } catch (error) {
      console.error(error);

      setError("We couldn't start your payment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const { gameweek: currentGameweek, isLoading } = useGameweek();

  const entryFee = "5.00";

  const whatsappGroupLink =
    "https://chat.whatsapp.com/Eu1EsWI2x7dLkwTtnzFmVS?mode=gi_t";

  function handleMakePayment() {
    setShowPaymentForm(true);

    setTimeout(() => {
      document.getElementById("payment-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  if (isLoading || !currentGameweek) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-text-muted">Loading gameweek...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:h-24 sm:px-6 lg:px-8">
          {/* Logo */}
          <div className="relative h-12 w-12 overflow-hidden rounded-xl sm:h-14 sm:w-14">
            <Image
              src="/logo.jpg"
              alt="Sharks Pro Max"
              fill
              priority
              sizes="(min-width: 640px) 56px, 48px"
              className="object-contain"
            />
          </div>

          {/* Gameweek */}
          <div className="rounded-full bg-primary-light px-3 py-2 text-[10px] font-bold tracking-wide text-primary-dark sm:px-4 sm:text-xs">
            GW {currentGameweek.id}
          </div>
        </div>
      </header>

      {/* Main */}
      <section className="px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 lg:px-8">
        <div className="mx-auto max-w-5xl">
          {/* Hero */}
          <div className="overflow-hidden rounded-3xl bg-linear-to-r from-primary to-primary-dark shadow-xl">
            <div className="relative px-5 py-9 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
              {/* Decorative shapes */}
              <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/10" />

              <div className="absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-primary-dark/25" />

              <div className="relative">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/75 sm:text-sm">
                  Sharks Pro Max
                </p>

                <h1 className="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
                  {currentGameweek.name}
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-6 text-white/85 sm:text-base sm:leading-7 lg:text-lg">
                  Your entry payment for {currentGameweek.name} is now open.
                  Secure your spot and get ready for another week of Premier
                  League action.
                </p>

                {/* Payment CTA */}
                <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:gap-4">
                  {/* Entry Fee */}
                  <div className="rounded-2xl bg-surface px-5 py-4 shadow-lg sm:px-6">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-text-muted sm:text-xs">
                      Gameweek Entry
                    </p>

                    <p className="mt-1 text-2xl font-black text-foreground sm:text-3xl">
                      GH₵{entryFee}
                    </p>
                  </div>

                  {/* Make Payment */}
                  <button
                    type="button"
                    onClick={handleMakePayment}
                    className="group flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy px-6 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-navy-hover active:scale-[0.98] sm:w-auto sm:px-7"
                  >
                    Make Payment
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Information Cards */}
          <div className="mt-5 grid gap-4 sm:mt-8 sm:grid-cols-3">
            {/* Gameweek */}
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light">
                <Trophy className="h-5 w-5 text-primary" />
              </div>

              <h2 className="font-bold">Gameweek Entry</h2>

              <p className="mt-2 text-sm leading-6 text-text-muted">
                Pay your entry fee for the current FPL gameweek.
              </p>
            </div>

            {/* Secure Payment */}
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light">
                <CreditCard className="h-5 w-5 text-primary" />
              </div>

              <h2 className="font-bold">Secure Payment</h2>

              <p className="mt-2 text-sm leading-6 text-text-muted">
                Payments are securely processed through Paystack.
              </p>
            </div>

            {/* Ready */}
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light">
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>

              <h2 className="font-bold">Ready for Gameweek</h2>

              <p className="mt-2 text-sm leading-6 text-text-muted">
                Get your payment sorted and focus on your gameweek.
              </p>
            </div>
          </div>

          {/* Payment Form */}
          {showPaymentForm && (
            <section
              id="payment-form"
              className="mt-8 scroll-mt-6 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-8"
            >
              <div className="mb-6">
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">
                  Gameweek {currentGameweek.id}
                </p>

                <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                  Complete your payment
                </h2>

                <p className="mt-2 text-sm leading-6 text-text-muted">
                  Enter your details below to continue to secure payment.
                </p>
              </div>
              <form onSubmit={handlePaymentSubmit}>
                <div className="grid gap-5 sm:grid-cols-2">
                  {/* Name */}
                  <div>
                    <label
                      htmlFor="name"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Full Name
                    </label>

                    <input
                      id="name"
                      name="name"
                      type="text"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="Enter your full name"
                      required
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>

                  {/* FPL Team */}
                  <div>
                    <label
                      htmlFor="team"
                      className="mb-2 block text-sm font-semibold"
                    >
                      FPL Team Name
                    </label>

                    <input
                      id="team"
                      name="fplTeamName"
                      type="text"
                      value={formData.fplTeamName}
                      onChange={handleInputChange}
                      placeholder="Enter your FPL team name"
                      required
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label
                      htmlFor="email"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Email Address
                    </label>

                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="you@example.com"
                      required
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Phone Number
                    </label>

                    <input
                      id="phone"
                      name="customerPhone"
                      type="tel"
                      value={formData.customerPhone}
                      onChange={handleInputChange}
                      placeholder="024 XXX XXXX"
                      required
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                  </div>
                </div>

                {error && (
                  <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                    {error}
                  </p>
                )}
                {/* Payment Summary */}
                <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-text-muted">
                      Gameweek {currentGameweek.id} Entry
                    </p>

                    <p className="mt-1 text-xl font-black">GH₵{entryFee}</p>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-navy transition hover:bg-primary-dark hover:text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {isSubmitting
                      ? "Preparing Payment..."
                      : "Continue to Payment"}

                    {!isSubmitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* WhatsApp */}
          <div className="mt-5 overflow-hidden rounded-3xl bg-surface sm:mt-8">
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-whatsapp sm:h-12 sm:w-12">
                  <FaWhatsapp className="h-6 w-6 text-white" />
                </div>

                <div>
                  <h2 className="text-base font-bold sm:text-lg">
                    Join the Sharks community
                  </h2>

                  <p className="mt-1 max-w-lg text-sm leading-6 text-text-muted">
                    Join our WhatsApp group for gameweek updates, announcements,
                    discussions and banter.
                  </p>
                </div>
              </div>

              <a
                href={whatsappGroupLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp px-5 py-3 text-sm font-bold text-white transition hover:bg-whatsapp-hover active:scale-[0.98] sm:w-auto"
              >
                <FaWhatsapp className="h-5 w-5" />
                Join WhatsApp Group
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-6 text-center text-xs text-text-muted sm:px-6 sm:text-sm lg:px-8">
          Sharks Pro Max FPL © 2026
        </div>
      </footer>
    </main>
  );
}
