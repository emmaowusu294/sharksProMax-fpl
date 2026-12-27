import type { CardName } from "./cards";

const KEY = "sharks-phone";

// What this phone remembers about the cards and notifications. Only here, and
// never on our server.
export interface PhoneMemory {
  // How often somebody said "Not now", and when the last time was.
  no?: Partial<Record<CardName, { count: number; at: number }>>;
  // The day of the last card, so there is never a second one on that day.
  shownOn?: string;
  // The first open of the installed app is done.
  isWelcomed?: boolean;
  // Notifications are on, with this team. Checked once a day.
  push?: { team: number | null; checkedOn: string };
}

export function readMemory(): PhoneMemory {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function changeMemory(change: Partial<PhoneMemory>): PhoneMemory {
  const next = { ...readMemory(), ...change };

  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Some private browsing modes block this. Then nothing is remembered.
  }

  return next;
}

export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);

export function sayNo(card: CardName, now: number) {
  const { no } = readMemory();
  changeMemory({ no: { ...no, [card]: { count: (no?.[card]?.count ?? 0) + 1, at: now } } });
}
