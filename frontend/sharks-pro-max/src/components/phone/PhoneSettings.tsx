"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Sheet from "@/components/ui/Sheet";
import Tabs from "@/components/ui/Tabs";
import { askToInstall, readDevice, type Device } from "@/lib/phone/device";
import { changeSettings, getPushStatus, PUSH_WORDS, turnOff, turnOn, type PhoneSettings as Settings, type PushStatus } from "@/lib/phone/push";
import { useMyTeam } from "@/lib/useMyTeam";
import HowToUnblock from "./HowToUnblock";
import InstallSteps from "./InstallSteps";
import styles from "./phone.module.css";

// "Install Sharks" and "Notifications" on the Info page. They are always here,
// also for somebody who said "Not now" to a card.
export default function PhoneSettings() {
  const [device, setDevice] = useState<Device | null>(null);
  // null: the switch is not open for this phone, or we could not ask.
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [open, setOpen] = useState<"install" | "push" | null>(null);

  const load = useCallback(async () => {
    const next = await getPushStatus().catch(() => null);
    setStatus(next?.isOpen ? next : null);
  }, []);

  useEffect(() => {
    setDevice(readDevice());
    load();
  }, [load]);

  async function install() {
    if (window.sharksInstall) await askToInstall();
    else setOpen("install");
  }

  return (
    <section>
      <h2 className="text-[28px]">On your phone</h2>
      <div className={styles.rows}>
        <button type="button" disabled={!device || device.isInstalled} onClick={install}>
          <b>Install Sharks</b>
          <span>{device?.isInstalled ? "Installed" : "Install"}</span>
        </button>
        {device && status && (
          <button type="button" onClick={() => setOpen("push")}>
            <b>Notifications</b>
            <span>{status.phone ? "On" : isBlocked(device) ? "Blocked" : "Off"}</span>
          </button>
        )}
      </div>

      {device && (
        <Sheet label="Install Sharks" open={open === "install"} onClose={() => setOpen(null)}>
          <h2 className="text-[26px]">Install Sharks</h2>
          {device.isIphone ? (
            <InstallSteps withNotifications={status !== null} />
          ) : (
            <p className="mt-3">
              Open the menu of your browser and tap <b>Install app</b> or <b>Add to Home screen</b>. If you do not see
              it, Sharks is on your phone already, or this browser cannot install it. Chrome can.
            </p>
          )}
        </Sheet>
      )}

      {device && status && (
        <Sheet label="Notifications" open={open === "push"} onClose={() => setOpen(null)} quietClose={!status.phone}>
          <h2 className="mb-3 text-[26px]">Notifications</h2>
          <PushSheet device={device} status={status} onChange={load} />
        </Sheet>
      )}
    </section>
  );
}

const isBlocked = ({ canPush }: Device) => canPush && Notification.permission === "denied";

function PushSheet({ device, status, onChange }: { device: Device; status: PushStatus; onChange: () => Promise<void> }) {
  const { myTeam } = useMyTeam();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(work: () => Promise<unknown>) {
    setIsBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That did not work. Please try again.");
    } finally {
      // The page shows what is really saved, also after a problem.
      await onChange();
      setIsBusy(false);
    }
  }

  const warning = problem && <p role="alert" className="mt-3 font-semibold text-pink-dark">{problem}</p>;

  if (device.isIphone && !device.isInstalled) {
    return (
      <>
        <p>An iPhone only allows notifications for apps on the Home Screen. So first:</p>
        <InstallSteps withNotifications />
      </>
    );
  }

  if (!device.canPush) {
    return <p>Sorry, this browser cannot show notifications. Everything else works here. On Android, Chrome can do it.</p>;
  }

  if (isBlocked(device)) return <HowToUnblock device={device} />;

  if (!status.phone) {
    return (
      <>
        <p>{PUSH_WORDS}</p>
        {warning}
        {myTeam ? (
          <button
            type="button"
            className="btn-primary mt-5 w-full"
            disabled={isBusy}
            onClick={() => run(() => turnOn(status.publicKey!, myTeam))}
          >
            {isBusy ? "One moment..." : "Turn on"}
          </button>
        ) : (
          <Link href="/" className="btn-primary mt-5 w-full">Pick your team first</Link>
        )}
      </>
    );
  }

  return (
    <>
      <Choices settings={status.phone} isBusy={isBusy} onSave={(next) => run(() => changeSettings(next))} />
      {warning}
      <button type="button" className="btn-secondary mt-5 w-full" disabled={isBusy} onClick={() => run(turnOff)}>
        Turn off on this phone
      </button>
    </>
  );
}

type Switch = "deadline" | "youreIn" | "teamsOpen" | "firstPlace" | "winner" | "adminNews";

const SWITCHES: { name: Switch; title: string }[] = [
  { name: "deadline", title: "3 hours to the deadline" },
  { name: "youreIn", title: "You're in" },
  { name: "teamsOpen", title: "The teams are open" },
  { name: "firstPlace", title: "You take or lose first place" },
  { name: "winner", title: "We have a winner" },
];

interface ChoicesProps {
  settings: Settings;
  isBusy: boolean;
  onSave: (next: Settings) => void;
}

function Choices({ settings, isBusy, onSave }: ChoicesProps) {
  const switches = settings.isAdmin ? [...SWITCHES, { name: "adminNews" as const, title: "News for admins" }] : SWITCHES;

  return (
    <>
      {settings.isAdmin && <p className={styles.admin}>Admin phone</p>}
      <div className={styles.switches}>
        {switches.map(({ name, title }) => (
          <label key={name}>
            {title}
            <input
              type="checkbox"
              role="switch"
              checked={settings[name]}
              disabled={isBusy}
              onChange={(event) => onSave({ ...settings, [name]: event.target.checked })}
            />
          </label>
        ))}
      </div>
      <h3 className="mb-2 mt-4 font-extrabold">Stories</h3>
      <Tabs<Settings["stories"]>
        label="Stories"
        tabs={[
          { value: "all", label: "All the drama" },
          { value: "best", label: "Just the best" },
          { value: "off", label: "Off" },
        ]}
        selected={settings.stories}
        onSelect={(stories) => !isBusy && onSave({ ...settings, stories })}
      />
      <p className="mt-2 text-[15px] text-purple-soft">Just the best is one story a day. Nothing comes from 22:00 to 07:00.</p>
    </>
  );
}
