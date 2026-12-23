"use client";

import { useState } from "react";
import LeagueCodeHelp from "@/components/home/LeagueCodeHelp";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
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
    <main>
      <PagePanel title="Join us">
        <p className="max-w-[40ch]">
          First join our league in the official FPL game. Then find your team here and send a
          request. An admin will approve you.
        </p>
      </PagePanel>

      <PageContainer className="flex max-w-xl flex-col gap-5">
        {message ? (
          <p role="status" className="rounded-xl bg-purple px-5 py-4 font-bold text-white">
            {message}
          </p>
        ) : (
          <>
            <FplManagerSelect value={entryId} onChange={setEntryId} />

            {error && (
              <p role="alert" className="font-semibold text-pink-dark">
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

            <LeagueCodeHelp />
          </>
        )}
      </PageContainer>
    </main>
  );
}
