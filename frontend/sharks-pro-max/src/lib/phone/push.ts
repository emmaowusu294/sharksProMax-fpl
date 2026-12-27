import { ApiError, request } from "../api";
import { changeMemory, dayOf, readMemory } from "./memory";

// Turning notifications on and off on this phone. Every call sends the address
// and the secret of this phone, so nobody can change another one.

export interface PhoneSettings {
  entryId: number | null;
  isAdmin: boolean;
  deadline: boolean;
  youreIn: boolean;
  teamsOpen: boolean;
  firstPlace: boolean;
  winner: boolean;
  adminNews: boolean;
  stories: "all" | "best" | "off";
}

export interface PushStatus {
  // false: the switch on the API is not open for this phone.
  isOpen: boolean;
  // true: every member can use them, so the cards may come.
  isForEveryone: boolean;
  publicKey: string | null;
  // null: not turned on here.
  phone: PhoneSettings | null;
}

// The same words on the card, in the first open of the app, and under Info.
export const PUSH_WORDS = "Deadlines, the winner, and stories about your team. You choose what you get.";

const send = <T>(path: string, body: object) =>
  request<T>(`/api/${path}`, { method: "POST", body: JSON.stringify(body) });

const readBytes = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0));

async function findSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const worker = await navigator.serviceWorker.getRegistration("/");
  return (await worker?.pushManager?.getSubscription()) ?? null;
}

const idOf = (subscription: PushSubscription | null) => ({
  endpoint: subscription?.endpoint ?? null,
  secret: subscription?.toJSON().keys?.auth ?? null,
});

const rememberPush = (team: number | null) => changeMemory({ push: { team, checkedOn: dayOf(Date.now()) } });
const forgetPush = () => changeMemory({ push: undefined });

export async function getPushStatus(): Promise<PushStatus> {
  return send<PushStatus>("notifications/status", idOf(await findSubscription()));
}

// "denied": the phone blocks us. "default": the question was closed.
export type TurnOnAnswer = "on" | "denied" | "default";

// Call this right after a tap, because only then a phone lets us ask.
export async function turnOn(publicKey: string, team: number): Promise<TurnOnAnswer> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission;

  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const worker = await navigator.serviceWorker.ready;
  const key = readBytes(publicKey);

  let subscription = await worker.pushManager.getSubscription();
  // Made with an older key of ours. It would not work any more.
  if (subscription && `${new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0))}` !== `${key}`) {
    await send("notifications/off", idOf(subscription)).catch(() => null);
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  try {
    await send("notifications/on", { ...idOf(subscription), publicKey: subscription.toJSON().keys?.p256dh, entryId: team });
  } catch (problem) {
    // Never leave a phone half on.
    await subscription.unsubscribe().catch(() => null);
    throw problem;
  }

  rememberPush(team);
  return "on";
}

// Our server deletes what it has about this phone.
export async function turnOff(): Promise<void> {
  const subscription = await findSubscription();
  // Without an answer it is still off: this address stops working, and our
  // server deletes it after the next message.
  if (subscription) {
    await send("notifications/off", idOf(subscription)).catch(() => null);
    await subscription.unsubscribe().catch(() => null);
  }
  forgetPush();
}

export async function changeSettings(settings: PhoneSettings): Promise<PhoneSettings> {
  return send<PhoneSettings>("notifications/change", {
    ...idOf(await findSubscription()), entryId: settings.entryId, choices: settings,
  });
}

export const sendTest = async () => send<{ message: string }>("admin/notifications/test", idOf(await findSubscription()));

// Quietly, while a page is open: the team can be another one now, and once a day
// we check that this phone is still known.
export async function keepInStep(team: number | null): Promise<void> {
  const { push } = readMemory();
  if (!push || (push.team === team && push.checkedOn === dayOf(Date.now()))) return;

  try {
    const subscription = await findSubscription();
    // Turned off in the settings of the phone or the browser.
    if (!subscription || Notification.permission !== "granted") {
      forgetPush();
      return;
    }

    if (push.team !== team) {
      await send("notifications/change", { ...idOf(subscription), entryId: team });
    } else {
      const { isOpen, phone } = await getPushStatus();
      if (!isOpen) return;
      // They said yes, but we lost them. So we write them down again.
      if (!phone && team) {
        await send("notifications/on", { ...idOf(subscription), publicKey: subscription.toJSON().keys?.p256dh, entryId: team });
      }
    }
    rememberPush(team);
  } catch (problem) {
    if (problem instanceof ApiError && problem.status === 404) forgetPush();
    // Anything else: the next visit tries again.
  }
}
