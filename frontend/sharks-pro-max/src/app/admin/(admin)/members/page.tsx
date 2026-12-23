"use client";

import { useState } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { approveMember, getAdminMembers, removeMember } from "@/lib/api";
import { formatTime } from "@/lib/scores";
import type { AdminMember } from "@/lib/types";
import { useLoad } from "@/lib/useLoad";

export default function AdminMembersPage() {
  const { data: members, error, loading, reload } = useLoad(getAdminMembers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // The returning member whose choices are open.
  const [returningId, setReturningId] = useState<string | null>(null);

  async function change(
    member: AdminMember,
    action: (id: string) => Promise<void>,
  ) {
    setBusyId(member.id);
    setProblem(null);

    try {
      await action(member.id);
      await reload();
    } catch (failure) {
      setProblem(
        failure instanceof Error ? failure.message : "Something went wrong.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function approve(member: AdminMember) {
    // Someone who was a member before gets a choice first.
    if (member.joinedGameweek !== null) {
      setReturningId(member.id);
      return;
    }

    change(member, approveMember);
  }

  async function bringBack(member: AdminMember, startFresh: boolean) {
    await change(member, (id) => approveMember(id, startFresh));
    setReturningId(null);
  }

  function remove(member: AdminMember) {
    const isSure = window.confirm(
      `Remove ${member.managerName}? Old results stay, and you can bring them back later.`,
    );

    if (isSure) {
      change(member, removeMember);
    }
  }

  // Keep the list on screen while it reloads after a change.
  if (!members) {
    return loading ? (
      <p className="text-ink-muted">Loading members...</p>
    ) : (
      <ErrorState description={error ?? undefined} onRetry={reload} />
    );
  }

  const withStatus = (status: AdminMember["status"]) =>
    members.filter((member) => member.status === status);

  const groups = [
    { title: "Waiting for you", people: withStatus("pending") },
    { title: "Members", people: withStatus("approved") },
    { title: "Removed", people: withStatus("removed") },
  ];

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-ink">Members</h1>

      {problem && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {problem}
        </p>
      )}

      {groups.map(({ title, people }) => (
        <section key={title} className="mt-8">
          <h2 className="font-semibold text-ink">
            {title} ({people.length})
          </h2>

          {people.length === 0 && (
            <p className="mt-2 text-sm text-ink-muted">Nobody.</p>
          )}

          <ul className="mt-2 divide-y divide-line">
            {people.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">
                    {member.managerName || `FPL team ${member.entryId}`}
                  </p>
                  <p className="truncate text-sm text-ink-muted">
                    {member.teamName}
                  </p>
                  <p className="text-xs text-ink-faint">{describe(member)}</p>
                </div>

                {member.status === "approved" ? (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => remove(member)}
                    className="min-h-11 rounded-full border border-line px-4 text-sm text-danger disabled:opacity-50"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => approve(member)}
                    className="min-h-11 rounded-full bg-cyan px-4 text-sm font-semibold text-bg disabled:opacity-50"
                  >
                    {member.joinedGameweek === null ? "Approve" : "Bring back"}
                  </button>
                )}

                {returningId === member.id && (
                  <BringBackChoice
                    member={member}
                    busy={busyId !== null}
                    onConfirm={(startFresh) => bringBack(member, startFresh)}
                    onCancel={() => setReturningId(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

interface BringBackChoiceProps {
  member: AdminMember;
  busy: boolean;
  onConfirm: (startFresh: boolean) => void;
  onCancel: () => void;
}

function BringBackChoice({
  member,
  busy,
  onConfirm,
  onCancel,
}: BringBackChoiceProps) {
  // Restore is the default.
  const [startFresh, setStartFresh] = useState(false);

  const choices = [
    {
      value: false,
      title: "Restore",
      text: `Counts from gameweek ${member.joinedGameweek} again, with all their old scores.`,
    },
    {
      value: true,
      title: "Start fresh",
      text: "Counts from the next deadline. Earlier weeks become 0 in the month and season tables. Restore cannot bring them back later.",
    },
  ];

  return (
    <fieldset className="surface-card w-full p-4">
      <legend className="sr-only">Bring back {member.managerName}</legend>

      {choices.map((choice) => (
        <label
          key={choice.title}
          className="flex min-h-11 cursor-pointer items-start gap-3 py-2"
        >
          <input
            type="radio"
            name={`bring-back-${member.id}`}
            checked={startFresh === choice.value}
            disabled={busy}
            onChange={() => setStartFresh(choice.value)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-cyan"
          />
          <span>
            <span className="block font-semibold text-ink">{choice.title}</span>
            <span className="block text-sm text-ink-muted">{choice.text}</span>
          </span>
        </label>
      ))}

      <div className="mt-3 flex gap-3">
        <button
          type="button"
          className="btn-primary flex-1"
          disabled={busy}
          onClick={() => onConfirm(startFresh)}
        >
          {startFresh ? "Start fresh" : "Restore"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </fieldset>
  );
}

function describe(member: AdminMember): string {
  if (member.status === "pending") {
    return member.requestedAt ? `Asked ${formatTime(member.requestedAt)}` : "";
  }

  if (member.status === "removed") {
    return member.removedAt ? `Removed ${formatTime(member.removedAt)}` : "";
  }

  return `Counts from gameweek ${member.joinedGameweek}`;
}
