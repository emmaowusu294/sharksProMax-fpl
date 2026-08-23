"use client";

import { useMemo, useState } from "react";
import ParticipantRow from "./ParticipantRow";
import ParticipantSearch from "./ParticipantSearch";
import EmptyState from "@/components/ui/EmptyState";
import { ParticipantRowSkeleton } from "@/components/ui/LoadingSkeleton";
import type { PublicParticipant } from "@/lib/types";

interface ParticipantListProps {
  participants: PublicParticipant[];
  loading?: boolean;
  showSearch?: boolean;
  limit?: number;
}

export default function ParticipantList({
  participants,
  loading,
  showSearch = false,
  limit,
}: ParticipantListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return participants;
    const q = query.trim().toLowerCase();
    return participants.filter(
      (p) => p.name.toLowerCase().includes(q) || p.fplTeamName.toLowerCase().includes(q)
    );
  }, [participants, query]);

  const visible = limit ? filtered.slice(0, limit) : filtered;

  if (loading) {
    return (
      <div className="surface-card divide-y divide-line px-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <ParticipantRowSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {showSearch && <ParticipantSearch value={query} onChange={setQuery} />}

      {participants.length === 0 ? (
        <EmptyState
          title="No participants yet."
          description="Once managers complete payment, they'll show up here."
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No participant found."
          description="Try searching by name or FPL team name."
        />
      ) : (
        <div className="surface-card px-5">
          {visible.map((participant, i) => (
            <ParticipantRow key={`${participant.name}-${i}`} participant={participant} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
