// What this phone and this browser can do.
export interface Device {
  // Also an iPad. They all have the same rules for notifications.
  isIphone: boolean;
  // Opened from the icon on the Home Screen.
  isInstalled: boolean;
  canPush: boolean;
}

// The question of Android "Install this app?". The browser gives it to us once,
// and we keep it until somebody taps our own button. See app/layout.tsx.
export interface InstallQuestion extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    sharksInstall?: InstallQuestion | null;
  }
}

export function readDevice(): Device {
  const { userAgent, maxTouchPoints } = navigator;

  return {
    // An iPad says that it is a Mac, but no Mac has a touch screen.
    isIphone: /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1),
    isInstalled:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true,
    canPush: "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  };
}

// true when the person said yes. The browser lets us ask only once.
export async function askToInstall(): Promise<boolean> {
  const question = window.sharksInstall;
  if (!question) return false;

  window.sharksInstall = null;
  return (await question.prompt()).outcome === "accepted";
}
