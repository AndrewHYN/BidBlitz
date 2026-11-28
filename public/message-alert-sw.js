/* BidBlitz background push. Only explicitly allowed same-origin actions. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
const safePath = value => typeof value === "string" && (
  value === "/notifications" || value === "/admin/listings" ||
  /^\/(messages|listing|sell)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
) ? value : "/notifications";
const shortText = (value, fallback, max) => typeof value === "string" && value.trim() ? value.slice(0, max) : fallback;
self.addEventListener("push", event => {
  let data;
  try { data = event.data.json() || {}; } catch { data = {}; }
  const url = safePath(data.url);
  const tag = typeof data.tag === "string" && /^[a-z0-9-]{1,100}$/i.test(data.tag) ? data.tag : "bidblitz";
  event.waitUntil(self.registration.showNotification("BidBlitz · " + shortText(data.title, "New update", 80), {
    body: shortText(data.body, "Open BidBlitz to see your notification.", 180),
    icon: "/brand/bidblitz-logo-512.png",
    tag,
    data: { url },
    actions: [{ action: "open", title: shortText(data.actionLabel, "Open BidBlitz", 30) }],
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = safePath(event.notification.data?.url);
  const target = new URL(path, self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const matching = windows.find(client => client.url === target);
    if (matching) { await matching.focus(); return; }
    const sameOrigin = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (sameOrigin) {
      try { const navigated = await sameOrigin.navigate(target); if (navigated) { await navigated.focus(); return; } } catch { /* open new window below */ }
    }
    await self.clients.openWindow(target);
  })());
});
