"use client";

import { useEffect, useRef } from "react";
import PaymentForm from "./PaymentForm";

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  gameweekLabel: string;
  entryFeeLabel: string;
  processingFeeLabel: string;
  totalLabel: string;
}

export default function PaymentModal({
  open,
  onClose,
  gameweekLabel,
  entryFeeLabel,
  processingFeeLabel,
  totalLabel,
}: PaymentModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Enter ${gameweekLabel}`}
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain animate-fin-rise rounded-t-[28px] border border-line bg-bg-surface px-6 pb-8 pt-6 sm:max-h-[90dvh] sm:rounded-[28px] sm:px-8 sm:py-8">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 rounded-full p-1.5 text-ink-muted hover:bg-bg-raised hover:text-ink"
        >
          <CloseIcon />
        </button>

        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-bg-raised sm:hidden" />

        <PaymentForm
          gameweekLabel={gameweekLabel}
          entryFeeLabel={entryFeeLabel}
          processingFeeLabel={processingFeeLabel}
          totalLabel={totalLabel}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 4l10 10M14 4 4 14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
