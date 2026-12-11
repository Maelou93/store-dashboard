// Service worker du tableau de bord (scope /).
// Rend le dashboard installable et affiche une page « hors ligne » si le réseau coupe.
// Les pages et les données (/api/*) ne sont jamais mises en cache : commandes, produits
// et stock affichés viennent toujours de la base. Couvre aussi la page /stock.

const CACHE = "dashboard-v2"; // v2 : nouvelle icône « IW »
const OFFLINE_URL = "/offline.html";
const SHELL = [
  OFFLINE_URL,
  "/dashboard.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // Ne supprime que les anciens caches du dashboard, pas celui de l'app Stock.
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("dashboard-") && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Page : toujours le réseau ; page hors ligne si le réseau est absent.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Fichiers statiques Next (hachés, donc immuables) et icônes : cache d'abord.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
