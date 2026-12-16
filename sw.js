// Offline app shell. Supabase API calls are cross-origin and always go to the network.
importScripts("version.js");                 // sets APP_VERSION: bump it there, not here
const CACHE = "habit-journal-v" + self.APP_VERSION;
const SHELL = ["./", "index.html", "version.js", "i18n.js", "app.js", "config.js", "manifest.webmanifest", "vendor/supabase.js", "fonts/nunito-latin-wght.woff2", "icons/icon-192.png", "icons/icon-512.png"];
const SLOW_MS = 3500; // on a slow or patchy connection, open from the saved copy after this long

self.addEventListener("install", e => {
  // "reload" skips the browser's own 10-minute file cache (GitHub Pages sets one), so a new version installs with its new files
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// an open page asks which version this is, to know whether it is running older code
self.addEventListener("message", e => { if (e.data === "version?" && e.source) e.source.postMessage({ version: self.APP_VERSION }); });
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const nav = r.mode === "navigate";
  // network first so updates arrive; only good responses are saved, so an error page never replaces the app
  // "no-cache" asks the server whether the file changed (a tiny check), instead of trusting a copy up to 10 minutes old
  const fresh = nav ? new Request(r.url, { cache: "no-cache", credentials: "same-origin" }) : new Request(r, { cache: "no-cache" });
  const net = fetch(fresh).then(res => {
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
