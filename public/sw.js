// Sports Draw service worker: shows game and practice alarms sent by the server.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || "Sports Draw", {
    body: data.body || "",
    icon: "/icon.svg",
    badge: "/icon.svg",
    tag: data.url,
    data: { url: data.url || "/dashboard" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/dashboard";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => "focus" in c);
    // navigate() fails on a tab this worker doesn't control yet: open a new one then.
    return open ? open.navigate(url).then((c) => c && c.focus()).catch(() => self.clients.openWindow(url)) : self.clients.openWindow(url);
  }));
});
