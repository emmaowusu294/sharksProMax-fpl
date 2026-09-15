"use client";

import { useState } from "react";

import type { AdminParticipantPayment } from "@/lib/types";

import ParticipantDetailsDrawer from "./ParticipantDetailsDrawer";
import ParticipantFilterButton from "./ParticipantFilterButton";
import ParticipantRow from "./ParticipantRow";
import ParticipantSkeletonList from "./ParticipantSkeletonList";

export type ParticipantFilter =
  | "all"
  | "paid"
  | "unpaid"
  | "warning"
  | "suspension";

interface ParticipantSectionProps {
  participants: AdminParticipantPayment[];
  totalParticipants: number;
  selectedGameweekId: number | null;
  gameweek: number;
  isLoading: boolean;
}

export default function ParticipantSection({
  participants,
  totalParticipants,
  selectedGameweekId,
  gameweek,
  isLoading,
}: ParticipantSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [participantFilter, setParticipantFilter] =
    useState<ParticipantFilter>("all");

  const [copied, setCopied] = useState(false);

  /*
   * Stores the FPL entry ID of the participant whose
   * details drawer is currently open.
   *
   * null means that no participant is selected.
   */
  const [selectedParticipantId, setSelectedParticipantId] = useState<
    number | null
  >(null);

  const filteredParticipants = participants.filter((participant) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      query.length === 0 ||
      participant.name.toLowerCase().includes(query) ||
      participant.fplTeamName.toLowerCase().includes(query);

    if (!matchesSearch) {
      return false;
    }

    switch (participantFilter) {
      case "paid":
        return (
          selectedGameweekId !== null &&
          participant.paidGameweeks.includes(selectedGameweekId)
        );

      case "unpaid":
        return (
          selectedGameweekId === null ||
          !participant.paidGameweeks.includes(selectedGameweekId)
        );

      case "warning":
        return (
          !participant.isSuspensionCandidate &&
          participant.consecutiveMissedGameweeks === 1
        );

      case "suspension":
        return participant.isSuspensionCandidate;

      case "all":
      default:
        return true;
    }
  });

  //   console.log("PARTICIPANTS:", participants);
  //   console.log("FIRST PARTICIPANT:", participants[0]);
  //   console.log("FIRST FPL ENTRY ID:", participants[0]?.fplEntryId);

  async function handleCopyParticipants() {
    if (filteredParticipants.length === 0) {
      return;
    }

    const filterInfo: Record<
      ParticipantFilter,
      {
        title: string;
        emoji: string;
        description: string;
      }
    > = {
      all: {
        title: "Participants",
        emoji: "👥",
        description: `${filteredParticipants.length} manager${
          filteredParticipants.length === 1 ? "" : "s"
        } in total.`,
      },

      paid: {
        title: "Paid Participants",
        emoji: "🏆",
        description: `${filteredParticipants.length} manager${
          filteredParticipants.length === 1 ? "" : "s"
        } have paid for this gameweek.`,
      },

      unpaid: {
        title: "Unpaid Participants",
        emoji: "⏳",
        description: `${filteredParticipants.length} manager${
          filteredParticipants.length === 1 ? "" : "s"
        } haven't paid yet.`,
      },

      warning: {
        title: "Payment Warning",
        emoji: "⚠️",
        description: `${filteredParticipants.length} manager${
          filteredParticipants.length === 1 ? "" : "s"
        } have missed one gameweek.`,
      },

      suspension: {
        title: "Suspension Candidates",
        emoji: "🚨",
        description: `${filteredParticipants.length} manager${
          filteredParticipants.length === 1 ? "" : "s"
        } have missed two or more consecutive gameweeks.`,
      },
    };

    const currentFilter = filterInfo[participantFilter];

    const participantLines = filteredParticipants.map((participant, index) => {
      const paidThisGameweek =
        selectedGameweekId !== null &&
        participant.paidGameweeks.includes(selectedGameweekId);

      let statusEmoji = "";

      if (participantFilter === "all") {
        statusEmoji = paidThisGameweek ? " ✅" : " ⏳";
      } else if (participantFilter === "paid") {
        statusEmoji = " ✅";
      } else if (participantFilter === "unpaid") {
        statusEmoji = " ⏳";
      } else if (participantFilter === "warning") {
        statusEmoji = " ⚠️";
      } else {
        statusEmoji = " 🚨";
      }

      return `${index + 1}. ${participant.fplTeamName}${statusEmoji}`;
    });

    const text = [
      `🦈 SHARKS PRO MAX — GAMEWEEK ${gameweek}`,
      "",
      `${currentFilter.emoji} ${currentFilter.title}`,
      "",
      ...participantLines,
      "",
      currentFilter.description,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Failed to copy participants:", error);
    }
  }

  return (
    <>
      <section id="participants" className="mt-10">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan">
              Participants
            </p>

            <h2 className="mt-2 text-xl font-bold tracking-[-0.02em] sm:text-2xl">
              Payment activity
            </h2>

            <p className="mt-1 text-sm text-ink-muted">
              {filteredParticipants.length} of {totalParticipants} participants
              shown.
            </p>
          </div>

          {!isLoading && filteredParticipants.length > 0 && (
            <button
              type="button"
              onClick={handleCopyParticipants}
              className="shrink-0 rounded-xl border border-line bg-bg-raised px-3 py-2 text-xs font-semibold text-ink transition hover:border-cyan hover:text-cyan active:scale-[0.98] sm:px-4 sm:py-2.5 sm:text-sm"
            >
              {copied ? "✓ Copied" : "Copy FPL Teams"}
            </button>
          )}
        </div>

        <div className="overflow-hidden rounded-[28px] border border-white/10 bg-surface">
          {/* Search + filters */}
          <div className="border-b border-white/10 p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row">
              {/* Search */}
              <div className="flex-1">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />

                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search manager or team"
                    aria-label="Search manager or team"
                    className="h-12 w-full rounded-full border border-line bg-bg-raised py-3 pl-11 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-faint focus:border-cyan/50 focus:ring-4 focus:ring-cyan/10"
                  />
                </div>
              </div>

              {/* Filters */}
              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0">
                <ParticipantFilterButton
                  active={participantFilter === "all"}
                  onClick={() => setParticipantFilter("all")}
                >
                  All
                </ParticipantFilterButton>

                <ParticipantFilterButton
                  active={participantFilter === "paid"}
                  onClick={() => setParticipantFilter("paid")}
                >
                  Paid
                </ParticipantFilterButton>

                <ParticipantFilterButton
                  active={participantFilter === "unpaid"}
                  onClick={() => setParticipantFilter("unpaid")}
                >
                  Unpaid
                </ParticipantFilterButton>

                <ParticipantFilterButton
                  active={participantFilter === "warning"}
                  onClick={() => setParticipantFilter("warning")}
                >
                  Warning
                </ParticipantFilterButton>

                <ParticipantFilterButton
                  active={participantFilter === "suspension"}
                  onClick={() => setParticipantFilter("suspension")}
                >
                  Suspension
                </ParticipantFilterButton>
              </div>
            </div>
          </div>

          {/* Participant list */}
          <div className="divide-y divide-white/10">
            {isLoading ? (
              <ParticipantSkeletonList />
            ) : filteredParticipants.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="text-sm font-semibold text-ink">
                  No participants found
                </p>

                <p className="mt-1 text-sm text-ink-muted">
                  Try changing your search or filter.
                </p>
              </div>
            ) : (
              filteredParticipants.map((participant) => (
                <ParticipantRow
                  key={`${participant.name}-${participant.fplTeamName}`}
                  participant={participant}
                  selectedGameweekId={selectedGameweekId}
                  onClick={() =>
                    setSelectedParticipantId(participant.fplEntryId)
                  }
                />
              ))
            )}
          </div>
        </div>
      </section>

      {/* Participant details */}
      {selectedParticipantId !== null && (
        <ParticipantDetailsDrawer
          fplEntryId={selectedParticipantId}
          onClose={() => setSelectedParticipantId(null)}
        />
      )}
    </>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />

      <path
        d="M20 20l-4.3-4.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
