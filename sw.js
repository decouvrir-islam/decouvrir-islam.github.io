/* ==========================================================================
   Découvrir l'islam — Service worker (lecture hors connexion)

   Stratégie :
   - Pages, scripts, styles et texte : réseau d'abord (le lecteur a toujours
     la dernière version quand il est connecté), copie locale sinon.
   - Polices et icônes : copie locale d'abord (elles ne changent pas).

   Il n'est PAS nécessaire de modifier ce fichier quand on corrige le texte
   ou le style du site. Augmenter VERSION seulement si on modifie ce fichier
   ou la liste des fichiers ci-dessous.
   ========================================================================== */

const VERSION = "v4";
const CACHE = `decouvrir-islam-${VERSION}`;
const NETWORK_TIMEOUT_MS = 4000;

const CORE_FILES = [
  "./",
  "index.html",
  "styles.css",
  "script.js",
  "data/content.js",
  "manifest.webmanifest",
  "fonts/plus-jakarta-sans.woff2",
  "fonts/cormorant-garamond.woff2",
  "fonts/cormorant-garamond-italic.woff2"
];

// Les icônes sont facultatives : leur absence ne doit pas bloquer l'installation.
const OPTIONAL_FILES = [
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(CORE_FILES);
      await Promise.all(OPTIONAL_FILES.map((url) => cache.add(url).catch(() => {})));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("decouvrir-islam-") && k !== CACHE).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

async function networkFirst(request, fallbackKey) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });

  const cached =
    (await cache.match(request, { ignoreSearch: true })) ||
    (fallbackKey ? await cache.match(fallbackKey) : undefined);

  if (!cached) return network;

  // Réseau lent ou absent : on sert la copie locale.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), timeout]);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Le PDF n'est jamais enregistré dans l'application : il se consulte en ligne uniquement.
  if (url.pathname.toLowerCase().endsWith(".pdf")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "./"));
  } else if (url.pathname.includes("/fonts/") || url.pathname.includes("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
