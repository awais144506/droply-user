// public/sw.js
self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

// Focus the open Droply Admin window (or open /app) when user taps the notification
self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || "/app";

    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if (client.url.includes(self.location.origin) && "focus" in client) {
                    client.navigate(targetUrl);
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});

self.addEventListener("push", (event) => {
    const payload = event.data ? event.data.json() : {};
    const title = payload.title || "Droply Alert";
    const options = {
        body: payload.body || "Tap to view details.",
        icon: "/icon.png",
        badge: "/notification-badge.png",
        tag: payload.tag || "droply-push",
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: payload.url || "/app" },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});