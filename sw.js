"use strict";
/* Service worker : l'application fonctionne hors ligne après une première visite.
   Stratégie « réseau d'abord » pour le code : chaque lancement en ligne récupère la dernière version publiée
   (revalidation HTTP, donc peu coûteuse) ; hors ligne ou si le réseau ne répond pas en 4 s, la copie en cache sert.
   Les échantillons audio, eux, ne changent jamais : cache d'abord.
   Seules les requêtes GET de la même origine passent par ici : rien de tiers n'est mis en cache. */
const CACHE = "gammes-v4";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./fonts/music.woff2",
  "./js/main.js", "./js/util.js", "./js/dom.js", "./js/theory.js", "./js/state.js", "./js/audio.js", "./js/player.js",
  "./js/quiz.js", "./js/keyboard.js", "./js/input.js", "./js/ui.js", "./js/pwa.js", "./js/settings.js",
  "./js/analysis.js", "./js/calib.js", "./js/backup.js", "./js/stage.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png",
];
const TIMEOUT_MS = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isSample = (url) => url.pathname.includes("/samples/");

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(isSample(url) ? cacheFirst(e) : networkFirst(e));
});

async function cacheFirst(e) {
  const cache = await caches.open(CACHE), hit = await cache.match(e.request);
  if (hit) return hit;
  const res = await fetch(e.request);
  if (res.ok && res.type === "basic") e.waitUntil(cache.put(e.request, res.clone()));
  return res;
}

async function networkFirst(e) {
  const req = e.request, cache = await caches.open(CACHE);
  // no-cache : revalidation auprès du serveur (304 si rien n'a changé) plutôt qu'une copie HTTP périmée.
  const net = fetch(req, { cache: "no-cache" }).then((res) => {
    if (res.ok && res.type === "basic") e.waitUntil(cache.put(req, res.clone()));
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(resolve, TIMEOUT_MS, null); });
  const res = await Promise.race([net.catch(() => null), late]);
  clearTimeout(timer);
  if (res) return res;
  const hit = await cache.match(req, { ignoreSearch: true })
    || (req.mode === "navigate" && await cache.match("./index.html"));
  return hit || net; // rien en cache : on attend le réseau malgré tout (ou son erreur)
}
