"use client";

import { useState } from "react";
import { sendGAEvent } from "@next/third-parties/google";
import { initializePayment, ApiError } from "@/lib/api";

import type { InitializePaymentPayload } from "@/lib/types";

interface PaymentFormProps {
  gameweekLabel: string;
  entryFeeLabel: string;
  processingFeeLabel: string;
  totalLabel: string;
  onCancel: () => void;
}

type FormState = InitializePaymentPayload;

type FormErrors = Partial<Record<keyof FormState, string>>;

const GH_PHONE_REGEX = /^(?:(0)(2|3|5)\d{8}|\+233(2|3|5)\d{8})$/;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};

  if (!form.name.trim()) {
    errors.name = "Enter your full name.";
  }

  if (!form.fplTeamName.trim()) {
    errors.fplTeamName = "Enter your FPL team name.";
  }

  if (!form.email.trim()) {
    errors.email = "Enter your email.";
  } else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const phone = form.customerPhone.trim();

  if (!phone) {
    errors.customerPhone = "Enter your phone number.";
  } else if (!GH_PHONE_REGEX.test(phone)) {
    errors.customerPhone =
      "Enter a valid Ghanaian phone number, e.g. 024XXXXXXX or +233XXXXXXXXX.";
  }

  return errors;
}

export default function PaymentForm({
  gameweekLabel,
  entryFeeLabel,
  processingFeeLabel,
  totalLabel,
  onCancel,
}: PaymentFormProps) {
  console.log("PAYMENT FORM PROPS:", {
    gameweekLabel,
    entryFeeLabel,
    processingFeeLabel,
    totalLabel,
  });

  const [form, setForm] = useState<FormState>({
    name: "",
    fplTeamName: "",
    email: "",
    customerPhone: "",
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));

    if (errors[key]) {
      setErrors((prev) => ({
        ...prev,
        [key]: undefined,
      }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setSubmitError(null);

    const validationErrors = validate(form);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);

    sendGAEvent("event", "payment_started", {
      gameweek: gameweekLabel,
    });

    try {
      const response = await initializePayment(form);

      const url = response.authorizationUrl ?? response.authorization_url;

      if (url) {
        window.location.href = url;
      } else {
        setSubmitError("We couldn't start your payment. Please try again.");
        setSubmitting(false);
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "We couldn't start your payment. Please try again.";

      setSubmitError(message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <div>
        <h2 className="font-display text-xl font-bold text-ink">
          Enter {gameweekLabel}
        </h2>

        <p className="mt-1 text-sm text-ink-muted">Your details</p>
      </div>

      <Field
        label="Full name"
        id="name"
        value={form.name}
        onChange={(v) => update("name", v)}
        error={errors.name}
        autoComplete="name"
      />

      <Field
        label="FPL team name"
        id="fplTeamName"
        value={form.fplTeamName}
        onChange={(v) => update("fplTeamName", v)}
        error={errors.fplTeamName}
      />

      <Field
        label="Email"
        id="email"
        type="email"
        value={form.email}
        onChange={(v) => update("email", v)}
        error={errors.email}
        autoComplete="email"
      />

      <Field
        label="Phone number"
        id="customerPhone"
        type="tel"
        value={form.customerPhone}
        onChange={(v) => update("customerPhone", v)}
        error={errors.customerPhone}
        placeholder="024XXXXXXX"
        autoComplete="tel"
      />

      {/* Payment breakdown */}
      <div className="border-t border-line pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-muted">Entry</span>

          <span className="scoreboard-digit text-base font-semibold text-ink">
            {entryFeeLabel}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-ink-muted">Processing fee</span>

          <span className="scoreboard-digit text-base font-semibold text-ink">
            {processingFeeLabel}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <span className="text-sm font-semibold text-ink">Total</span>

          <span className="scoreboard-digit text-xl font-bold text-cyan">
            {totalLabel}
          </span>
        </div>
      </div>

      {submitError && (
        <p
          role="alert"
          className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {submitError}
        </p>
      )}

      <div className="flex flex-col gap-2.5">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full"
        >
          {submitting ? "Preparing payment…" : "Pay"}
        </button>

        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="btn-secondary w-full"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  id,
  value,
  onChange,
  error,
  type = "text",
  placeholder,
  autoComplete,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>

      <input
        id={id}
        name={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="rounded-xl border border-line bg-bg-raised px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:border-cyan/50"
      />

      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
