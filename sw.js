/* L — service worker (PWA only). Desktop/Tauri unregisters this on startup. */
const CACHE = "los-v27";

const SHELL = [
  "./",
  "./index.html",
  "./widget.html",
  "./styles.css",
  "./manifest.json",
  "./assets/logo.svg",
];

const SCRIPTS = [
  "./js/utils.js", "./js/data.js", "./js/storage.js", "./js/store.js",
  "./js/blob-store.js", "./js/presets.js", "./js/reminder-bridge.js",
  "./js/components.js", "./js/charts.js", "./js/ics.js",
  "./js/audit.js", "./js/sync-crypto.js", "./js/sync.js", "./js/desktop.js",
  "./js/views.js", "./js/views.more.js", "./js/views.academics.js",
  "./js/views.finance.js", "./js/views.fitness.js", "./js/views.phases.js",
  "./js/views.resources.js", "./js/views.life.js", "./js/views.pages.js",
  "./js/canvas.js", "./js/widget-mini.js", "./js/app.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.concat(SCRIPTS)).catch(() => c.addAll(SHELL)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  /* JS/CSS/HTML — network first so updates always land */
  if (/\.(js|css|html?)$/.test(url.pathname) || url.pathname.endsWith("/")) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  /* Static assets — cache first */
  e.respondWith(
    caches.match(e.request).then((cached) =>
      cached || fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
    )
  );
});
