// PokéBuilder hors ligne : la page et ses fichiers sont gardés après la première visite.
// Pages : réseau d'abord (pour avoir la dernière version), sinon la copie gardée.
// Fichiers du site, données et images : la copie gardée d'abord, mise à jour en arrière-plan.
const VERSION = "pb-v2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./favicon.svg", "./icons/icon-192.png", "./data/games.json"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const keepable = url =>
  url.origin === self.location.origin ||
  url.hostname === "raw.githubusercontent.com" ||
  url.hostname === "fonts.googleapis.com" ||
  url.hostname === "fonts.gstatic.com";

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!keepable(url)) return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); return res; })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }
  // Les images des autres sites sont toujours demandées en mode CORS : la même copie sert alors
  // à l'affichage et au dessin de l'image exportée (sinon le dessin reçoit une copie illisible).
  const cross = url.origin !== self.location.origin;
  const get = () => (cross ? fetch(new Request(req.url, { mode: "cors", credentials: "omit" })).catch(() => fetch(req)) : fetch(req));
  event.respondWith(
    caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req.url);
      const fresh = get().then(res => { if (res.ok) cache.put(req.url, res.clone()); return res; });
      if (hit) { fresh.catch(() => {}); return hit; }
      return fresh;
    }),
  );
});
