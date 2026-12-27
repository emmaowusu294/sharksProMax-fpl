import type { Device } from "./device";
import { dayOf, type PhoneMemory } from "./memory";

export type CardName = "notifications" | "install";

const WAIT = 7 * 86_400_000;
const MOST_TIMES = 3;

export interface Situation {
  device: Device;
  // Android gave us its install question.
  canInstall: boolean;
  // What the phone says about notifications: granted, denied or default.
  permission: string;
}

const mayAsk = (card: CardName, { no }: PhoneMemory, now: number) => {
  const last = no?.[card];
  return !last || (last.count < MOST_TIMES && now - last.at >= WAIT);
};

// The one card to show now, or null. An iPhone can only have notifications after
// it is installed. On all others notifications come first, and installing waits
// for another day.
export function chooseCard({ device, canInstall, permission }: Situation, memory: PhoneMemory, now: number): CardName | null {
  if (memory.shownOn === dayOf(now)) return null;

  const needsInstall = device.isIphone && !device.isInstalled;
  const isPossible: Record<CardName, boolean> = {
    notifications: !needsInstall && device.canPush && !memory.push && permission !== "denied",
    install: !device.isInstalled && (device.isIphone || canInstall),
  };

  return (["notifications", "install"] as const).find((card) => isPossible[card] && mayAsk(card, memory, now)) ?? null;
}
