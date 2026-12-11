// Offline app shell. Supabase API calls are cross-origin and always go to the network.
const CACHE = "habit-journal-v47";
const SHELL = ["./", "index.html", "app.js", "config.js", "manifest.webmanifest", "vendor/supabase.js", "fonts/nunito-latin-wght.woff2", "icons/icon-192.png", "icons/icon-512.png"];
const SLOW_MS = 3500; // on a slow or patchy connection, open from the saved copy after this long

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const nav = r.mode === "navigate";
  // network first so updates arrive; only good responses are saved, so an error page never replaces the app
  const net = fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(nav ? "index.html" : r, copy)); }
    return res;
  });
  const saved = () => caches.match(nav ? "index.html" : r).then(m => m || (nav ? caches.match("./") : undefined));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = res => { if (!done && res) { done = true; clearTimeout(t); resolve(res); } };
    const t = setTimeout(() => saved().then(finish), SLOW_MS);          // slow network: use the saved copy if there is one
    net.then(finish).catch(() => saved().then(m => finish(m || Response.error())));
  }));
  e.waitUntil(net.catch(() => {}));                                       // let a slow download finish and refresh the cache
});
