import type { AdminParticipantPayment } from "@/lib/types";

interface ParticipantRowProps {
  participant: AdminParticipantPayment;
  selectedGameweekId: number | null;
  onClick: () => void;
}

export default function ParticipantRow({
  participant,
  selectedGameweekId,
  onClick,
}: ParticipantRowProps) {
  const paidThisGameweek =
    selectedGameweekId !== null &&
    participant.paidGameweeks.includes(selectedGameweekId);

  let statusLabel = "Unpaid";
  let statusClass = "border-white/10 bg-raised text-ink-muted";

  if (participant.isSuspensionCandidate) {
    statusLabel = "Suspension";
    statusClass = "border-danger/20 bg-danger/5 text-danger";
  } else if (participant.consecutiveMissedGameweeks === 1) {
    statusLabel = "Warning";
    statusClass = "border-amber-400/20 bg-amber-400/5 text-amber-300";
  } else if (paidThisGameweek) {
    statusLabel = "Paid";
    statusClass = "border-cyan/20 bg-cyan/5 text-cyan";
  }

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      className="cursor-pointer px-5 py-5 transition hover:bg-white/[0.02] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cyan/30 sm:px-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Participant identity */}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">
            {participant.name}
          </p>

          <p className="mt-1 truncate text-xs text-ink-muted">
            {participant.fplTeamName}
          </p>
        </div>

        {/* Status */}
        <div className="flex items-center gap-4">
          <span
            className={`rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] ${statusClass}`}
          >
            {statusLabel}
          </span>

          {participant.consecutiveMissedGameweeks > 0 && (
            <span className="text-xs text-ink-faint">
              {participant.consecutiveMissedGameweeks} missed
            </span>
          )}
        </div>
      </div>

      {/* Gameweek payment history */}
      <div className="mt-4 flex flex-wrap gap-2">
        {participant.paidGameweeks.map((gameweek) => (
          <span
            key={`paid-${gameweek}`}
            className="rounded-lg border border-cyan/15 bg-cyan/5 px-2.5 py-1 text-[10px] font-semibold text-cyan"
          >
            GW{gameweek} · Paid
          </span>
        ))}

        {participant.missedGameweeks.map((gameweek) => (
          <span
            key={`missed-${gameweek}`}
            className="rounded-lg border border-white/10 bg-raised px-2.5 py-1 text-[10px] font-semibold text-ink-faint"
          >
            GW{gameweek} · Missed
          </span>
        ))}
      </div>
    </div>
  );
}
