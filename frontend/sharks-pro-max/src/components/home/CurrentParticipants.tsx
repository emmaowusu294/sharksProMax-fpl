import Link from "next/link";
import ParticipantList from "@/components/participants/ParticipantList";
import type { PublicParticipant } from "@/lib/types";

interface CurrentParticipantsProps {
  participants: PublicParticipant[];
  loading?: boolean;
}

export default function CurrentParticipants({
  participants,
  loading,
}: CurrentParticipantsProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Who&apos;s in?</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {participants.length > 0
              ? `${participants.length} manager${participants.length === 1 ? "" : "s"} entered`
              : "No entries yet"}
          </p>
        </div>
      </div>

      <ParticipantList participants={participants} loading={loading} limit={5} />

      {participants.length > 5 && (
        <Link
          href="/participants"
          className="self-start text-sm font-medium text-cyan hover:underline underline-offset-4"
        >
          View all participants →
        </Link>
      )}
    </section>
  );
}
