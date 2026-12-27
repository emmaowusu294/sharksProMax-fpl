"use client";

import { useCallback, useState } from "react";
import { request } from "@/lib/api";
import { getPushStatus, sendTest, turnOn } from "@/lib/phone/push";
import { readMyTeam } from "@/lib/useMyTeam";
import { useLoad } from "@/lib/useLoad";

interface AdminNotifications {
  mode: "Off" | "Admin" | "Everyone";
  problem: string | null;
  phones: number;
  adminPhones: number;
}

const MODES = {
  Off: "Switched off. Nothing is sent.",
  Admin: "Only admin phones get messages.",
  Everyone: "Every phone that said yes gets messages.",
};

// How notifications are doing, and a test for this phone only.
export default function NotificationTest() {
  const load = useCallback(async () => ({
    all: await request<AdminNotifications>("/api/admin/notifications"),
    mine: await getPushStatus().catch(() => null),
  }), []);
  const { data, reload } = useLoad(load);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // An older API does not know this. Then the page is as it was.
  if (!data) return null;
  const { all, mine } = data;
  const isAdminPhone = mine?.phone?.isAdmin === true;

  async function run(work: () => Promise<string>) {
    setIsBusy(true);
    setMessage(null);

    try {
      setMessage(await work());
    } catch (problem) {
      setMessage(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setIsBusy(false);
    }
  }

  // Turning on while logged in makes this an admin phone.
  async function start() {
    const team = readMyTeam();
    if (!("PushManager" in window)) return "This browser cannot show notifications. On an iPhone, open Sharks from the Home Screen.";
    if (!team) return "Pick your team on Home first.";
    if ((await turnOn(mine!.publicKey!, team)) !== "on") return "This phone does not allow notifications. Info shows how to change that.";
    await reload();
    return "This is an admin phone now.";
  }

  return (
    <section className="rounded-xl bg-white p-5">
      <h2 className="text-lg">Notifications</h2>
      <p className="mt-1 text-[15px] text-purple-soft">
        {all.problem ?? MODES[all.mode]}
        {all.mode !== "Off" && !all.problem && ` ${all.phones} ${all.phones === 1 ? "phone" : "phones"} so far, ${all.adminPhones} for admins.`}
      </p>
      {mine?.isOpen && (
        <div className="mt-4 flex flex-col gap-3">
          {!isAdminPhone && (
            <button type="button" className="btn-primary" disabled={isBusy} onClick={() => run(start)}>
              Turn on for this phone
            </button>
          )}
          <button
            type="button"
            className={isAdminPhone ? "btn-primary" : "btn-secondary"}
            disabled={isBusy || !isAdminPhone}
            onClick={() => run(async () => (await sendTest()).message)}
          >
            Send a test to my phone
          </button>
        </div>
      )}
      {message && <p role="status" className="mt-3 font-semibold">{message}</p>}
    </section>
  );
}
