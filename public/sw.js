const CACHE = "stronger-me-v1";
const SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(SHELL);
      // Vite emits hashed modules and styles. Precache their whole dependency graph.
      const html = await (await cache.match("/index.html")).text();
      const paths = [
        ...html.matchAll(/(?:src|href)="(\/assets\/[^\"]+)"/g),
      ].map((m) => m[1]);
      await cache.addAll(paths);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("stronger-me-") && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put("/index.html", response.clone());
          }
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
  } else {
    event.respondWith(
      caches.match(event.request, { ignoreVary: true }).then(async (cached) => {
        const range = event.request.headers.get("range");
        if (
          cached &&
          range &&
          new URL(event.request.url).pathname.endsWith(".mp4")
        ) {
          const bytes = await cached.arrayBuffer();
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match || (!match[1] && !match[2]))
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": `bytes */${bytes.byteLength}` },
            });
          const start = match[1]
            ? Number(match[1])
            : Math.max(0, bytes.byteLength - Number(match[2]));
          const end =
            match[1] && match[2]
              ? Math.min(Number(match[2]), bytes.byteLength - 1)
              : bytes.byteLength - 1;
          if (start > end || start >= bytes.byteLength)
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": `bytes */${bytes.byteLength}` },
            });
          return new Response(bytes.slice(start, end + 1), {
            status: 206,
            headers: {
              "Content-Type": "video/mp4",
              "Accept-Ranges": "bytes",
              "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`,
              "Content-Length": String(end - start + 1),
            },
          });
        }
        return (
          cached ||
          fetch(event.request).then((response) => {
            if (response.ok && response.status !== 206) {
              const copy = response.clone();
              caches
                .open(CACHE)
                .then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
        );
      }),
    );
  }
});
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() || {};
  } catch {
    /* Use the default nudge for plain payloads. */
  }
  event.waitUntil(
    self.registration.showNotification(
      message.title || "A little stronger, every day.",
      {
        body: message.body || "Make time for your personal session.",
        icon: "/icon-192.png",
        tag: "training",
        data: { url: "/#My%20workouts" },
      },
    ),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      if (tabs.length) {
        await tabs[0].navigate("/#My%20workouts");
        await tabs[0].focus();
      } else await self.clients.openWindow("/#My%20workouts");
    })(),
  );
});
