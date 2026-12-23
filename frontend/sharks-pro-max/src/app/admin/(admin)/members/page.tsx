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
    change(member, approveMember);
  }

  function remove(member: AdminMember) {
    const isSure = window.confirm(
      `Remove ${member.managerName}? Old results stay, and you can approve them again later.`,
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
              <li key={member.id} className="flex items-center gap-3 py-3">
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
                    Approve
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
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
