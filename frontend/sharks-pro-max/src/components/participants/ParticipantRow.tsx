import StatusBadge from "@/components/ui/StatusBadge";
import type { PublicParticipant } from "@/lib/types";

export default function ParticipantRow({
  participant,
  index,
}: {
  participant: PublicParticipant;
  index: number;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
      <span className="scoreboard-digit w-6 shrink-0 text-xs text-ink-faint">
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink">{participant.name}</p>
        <p className="truncate text-sm text-ink-muted">{participant.fplTeamName}</p>
      </div>
      <StatusBadge status={participant.status} />
    </div>
  );
}
