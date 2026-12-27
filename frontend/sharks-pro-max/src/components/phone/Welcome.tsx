"use client";

import { useCallback, useState } from "react";
import Sheet from "@/components/ui/Sheet";
import TeamPicker from "@/components/ui/TeamPicker";
import { getGameweekLeaderboard } from "@/lib/api";
import type { Device } from "@/lib/phone/device";
import { changeMemory, dayOf, sayNo } from "@/lib/phone/memory";
import { PUSH_WORDS, turnOn } from "@/lib/phone/push";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";
import HowToUnblock from "./HowToUnblock";
import styles from "./phone.module.css";

interface WelcomeProps {
  // null: this phone cannot turn them on, so there is only the team.
  publicKey: string | null;
  device: Device;
  onDone: () => void;
}

// The first open of the installed app: pick your team, turn on notifications,
// done. An iPhone does not take the team along from Safari.
export default function Welcome({ publicKey, device, onDone }: WelcomeProps) {
  const { myTeam, hasLooked, saveMyTeam } = useMyTeam();
  const [state, setState] = useState<"open" | "busy" | "blocked" | "failed">("open");
  const load = useCallback(() => getGameweekLeaderboard(), []);
  const board = useLoad(load);

  function finish() {
    // No other card on the same day.
    changeMemory({ isWelcomed: true, shownOn: dayOf(Date.now()) });
    onDone();
  }

  async function start() {
    if (!publicKey || !myTeam) return;
    setState("busy");

    try {
      const answer = await turnOn(publicKey, myTeam);
      if (answer === "denied") return setState("blocked");
      if (answer === "default") sayNo("notifications", Date.now());
      finish();
    } catch {
      setState("failed");
    }
  }

  if (!hasLooked) return null;

  if (!myTeam) {
    return (
      <Sheet label="Welcome" open quietClose onClose={onDone}>
        {publicKey && <p className={styles.count}>Step 1 of 2</p>}
        <h2 className="text-[26px]">Which team is yours?</h2>
        <p className="mt-2">Then Sharks shows your week first.</p>
        {board.error ? (
          <p role="alert" className="mt-3 font-semibold text-pink-dark">{board.error}</p>
        ) : (
          <TeamPicker
            label="Pick your team"
            people={(board.data?.entries ?? []).filter((entry) => !entry.hasLeft)}
            value={null}
            onPick={(team) => {
              saveMyTeam(team);
              if (!publicKey) finish();
            }}
            className="mt-4"
          />
        )}
      </Sheet>
    );
  }

  // The team was known already, and there is nothing else to ask.
  if (!publicKey) return null;

  return (
    <Sheet
      label="Notifications"
      open
      quietClose={state !== "blocked"}
      onClose={() => {
        if (state !== "blocked") sayNo("notifications", Date.now());
        finish();
      }}
    >
      {state === "blocked" ? (
        <>
          <h2 className="mb-3 text-[26px]">Notifications are blocked</h2>
          <HowToUnblock device={device} />
        </>
      ) : (
        <>
          <p className={styles.count}>Last step</p>
          <h2 className="text-[26px]">Never miss a deadline</h2>
          <p className="mt-2">{PUSH_WORDS}</p>
          {state === "failed" && (
            <p role="alert" className="mt-3 font-semibold text-pink-dark">That did not work. Please try again.</p>
          )}
          <button type="button" className="btn-primary mt-5 w-full" disabled={state === "busy"} onClick={start}>
            {state === "busy" ? "One moment..." : "Turn on notifications"}
          </button>
        </>
      )}
    </Sheet>
  );
}
