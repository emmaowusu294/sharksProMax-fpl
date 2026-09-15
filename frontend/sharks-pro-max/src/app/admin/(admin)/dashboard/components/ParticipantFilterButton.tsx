import type { ReactNode } from "react";

interface ParticipantFilterButtonProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}

export default function ParticipantFilterButton({
  active,
  onClick,
  children,
}: ParticipantFilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
        active
          ? "bg-cyan text-bg"
          : "border border-white/10 bg-raised text-ink-muted hover:border-white/20 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
