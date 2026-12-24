// Minimal service worker: lets phones install the app. Always uses the network for fresh data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", () => self.clients.claim());
self.addEventListener("fetch", () => {});
