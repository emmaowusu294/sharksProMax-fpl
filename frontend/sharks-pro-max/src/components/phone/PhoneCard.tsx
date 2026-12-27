"use client";

import { useEffect, useState } from "react";
import Sheet from "@/components/ui/Sheet";
import { chooseCard, type CardName } from "@/lib/phone/cards";
import { askToInstall, readDevice, type Device } from "@/lib/phone/device";
import { changeMemory, dayOf, readMemory, sayNo } from "@/lib/phone/memory";
import { getPushStatus, PUSH_WORDS, turnOn } from "@/lib/phone/push";
import { readMyTeam } from "@/lib/useMyTeam";
import HowToUnblock from "./HowToUnblock";
import InstallSteps from "./InstallSteps";
import Welcome from "./Welcome";
import styles from "./phone.module.css";

type Shown = CardName | "welcome" | "steps" | "blocked" | "on" | "failed" | null;

const LONG_ENOUGH = 5_000;

// One small card above the menu, at most once a day. The real question of the
// phone only comes after a tap on our own button.
export default function PhoneCard({ isHomeLoaded }: { isHomeLoaded: boolean }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [shown, setShown] = useState<Shown>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let isHere = true;

    async function decide() {
      const found = readDevice();
      const memory = readMemory();
      const situation = {
        device: found,
        canInstall: Boolean(window.sharksInstall),
        permission: "Notification" in window ? Notification.permission : "default",
      };
      const isFirstOpen = found.isInstalled && !memory.isWelcomed;
      const card = chooseCard(situation, memory, Date.now());
      if (!card && !isFirstOpen) return;

      // Nobody gets a card before notifications are open for everyone. Until then
      // the Info page has all of it.
      const status = await getPushStatus().catch(() => null);
      if (!isHere || !status?.isForEveryone) return;
      const canTurnOn = found.canPush && !memory.push && situation.permission !== "denied";
      const key = canTurnOn ? status.publicKey : null;

      setDevice(found);
      setPublicKey(key);

      if (isFirstOpen) {
        // Nothing left to do: the team is known, and notifications are on or blocked.
        if (readMyTeam() && !key) changeMemory({ isWelcomed: true });
        else {
          setShown("welcome");
          return;
        }
      }
      if (card) changeMemory({ shownOn: dayOf(Date.now()) });
      setShown(card);
    }

    decide();
    return () => { isHere = false; };
  }, []);

  useEffect(() => {
    if (shown !== "on" && shown !== "failed") return;
    const timer = setTimeout(() => setShown(null), LONG_ENOUGH);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!device || !shown) return null;

  if (shown === "welcome") return <Welcome publicKey={publicKey} device={device} onDone={() => setShown(null)} />;

  const notNow = (card: CardName) => {
    sayNo(card, Date.now());
    setShown(null);
  };

  async function start() {
    const team = readMyTeam();
    if (!publicKey || !team) return;
    setIsBusy(true);

    try {
      const answer = await turnOn(publicKey, team);
      if (answer === "default") notNow("notifications");
      else setShown(answer === "on" ? "on" : "blocked");
    } catch {
      setShown("failed");
    } finally {
      setIsBusy(false);
    }
  }

  async function install() {
    if (device?.isIphone) return setShown("steps");
    if (await askToInstall()) setShown(null);
    else notNow("install");
  }

  if (shown === "steps") {
    return (
      <Sheet label="Install Sharks" open onClose={() => notNow("install")}>
        <h2 className="text-[26px]">Install Sharks</h2>
        <InstallSteps withNotifications />
      </Sheet>
    );
  }

  if (shown === "blocked") {
    return (
      <Sheet label="Notifications are blocked" open onClose={() => setShown(null)}>
        <h2 className="mb-3 text-[26px]">Notifications are blocked</h2>
        <HowToUnblock device={device} />
      </Sheet>
    );
  }

  if (shown === "on" || shown === "failed") {
    return (
      <div className={`${styles.card} on-purple`} role="status">
        <b>{shown === "on" ? "Notifications are on" : "That did not work"}</b>
        <p>{shown === "on" ? "You can choose what you get under Info." : "Please try again later under Info."}</p>
      </div>
    );
  }

  if (!isHomeLoaded) return null;

  const isPush = shown === "notifications";

  return (
    <section className={`${styles.card} on-purple`} aria-label={isPush ? "Notifications" : "Install Sharks"}>
      <b>{isPush ? "Never miss a deadline" : "Put Sharks on your phone"}</b>
      <p>
        {isPush
          ? PUSH_WORDS
          : device.isIphone
            ? "It opens like an app, and then you can get notifications too."
            : "It opens like an app, straight from your Home Screen."}
      </p>
      <div>
        <button type="button" className={styles.yes} disabled={isBusy} onClick={isPush ? start : install}>
          {isPush ? (isBusy ? "One moment..." : "Turn on") : device.isIphone ? "Show me how" : "Install"}
        </button>
        <button type="button" className={styles.no} disabled={isBusy} onClick={() => notNow(shown)}>
          Not now
        </button>
      </div>
    </section>
  );
}
