// Shows notifications, and opens the right page after a tap. Nothing else.
//
// There is no "fetch" listener here on purpose. Without it this file never sees
// a page or a score, so it can never keep an old one.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};

  try {
    message = event.data.json();
  } catch {
    // A phone must always show something for a message.
  }

  event.waitUntil(
    self.registration.showNotification(message.title || "Sharks FPL", {
      body: message.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      // The same tag replaces an older one, so it never stands there twice.
      tag: message.tag,
      data: { url: message.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // Only ever a page of our own website.
  const wanted = new URL(event.notification.data?.url || "/", self.location.origin);
  const url = wanted.origin === self.location.origin ? wanted.href : self.location.origin;

  event.waitUntil(open(url));
});

async function open(url) {
  const [page] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });

  try {
    if (page) {
      await page.focus();
      await page.navigate(url);
      return;
    }
  } catch {
    // Some browsers do not let us move an open page.
  }

  await self.clients.openWindow(url);
}
