/* Background Web Push. Payloads contain generic text only. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  let data;
  try { data = event.data.json(); } catch { data = {}; }
  const url = typeof data.url === "string" && /^\/messages\/[0-9a-f-]{36}$/i.test(data.url) ? data.url : "/notifications";
  const tag = typeof data.tag === "string" && /^[a-z0-9-]{1,100}$/i.test(data.tag) ? data.tag : "bidblitz";
  event.waitUntil(self.registration.showNotification("BidBlitz", {
    body: url.startsWith("/messages/") ? "You have a new marketplace message." : "You have a BidBlitz update.",
    icon: "/brand/bidblitz-logo-512.png", tag, data: { url },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const relative = event.notification.data && event.notification.data.url;
  if (typeof relative !== "string" || relative !== "/notifications" && !/^\/messages\/[0-9a-f-]{36}$/i.test(relative)) return;
  const target = new URL(relative, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        await existing.navigate(target);
        await existing.focus();
        return;
      }
      await self.clients.openWindow(target);
    })
  );
});
