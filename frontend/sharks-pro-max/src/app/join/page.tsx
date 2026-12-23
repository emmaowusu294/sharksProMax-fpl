"use client";

import { useState } from "react";
import PageContainer from "@/components/layout/PageContainer";
import FplManagerSelect from "@/components/members/FplManagerSelect";
import { askToJoin } from "@/lib/api";
import { useMyTeam } from "@/lib/useMyTeam";

export default function JoinPage() {
  const [entryId, setEntryId] = useState(0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { saveMyTeam } = useMyTeam();

  async function sendRequest() {
    setSending(true);
    setError(null);

    try {
      const answer = await askToJoin(entryId);

      // They picked their own team, so remember it on this phone.
      saveMyTeam(entryId);
      setMessage(answer.message);
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Something went wrong.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <PageContainer className="flex max-w-xl flex-col gap-6 py-6 sm:py-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Join</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
          First join our league in the official FPL game. Then find your team
          here and send a request. An admin will approve you.
        </p>
      </div>

      {message ? (
        <p
          role="status"
          className="rounded-2xl border border-success/30 bg-success/10 px-5 py-4 text-success"
        >
          {message}
        </p>
      ) : (
        <>
          <FplManagerSelect value={entryId} onChange={setEntryId} />

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            className="btn-primary"
            disabled={!entryId || sending}
            onClick={sendRequest}
          >
            {sending ? "Sending..." : "Send request"}
          </button>
        </>
      )}
    </PageContainer>
  );
}
