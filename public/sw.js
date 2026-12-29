/**
 * Guarda en el dispositivo lo que cada visita ya descargó, para que la siguiente no lo
 * pida otra vez y la portada abra sin conexión.
 *
 * - Lo de `_astro/` lleva un hash en el nombre: nunca cambia, así que manda lo guardado.
 * - Las páginas se piden siempre a la red; lo guardado solo se usa sin conexión. Una
 *   página nueva trae los nombres nuevos, así que las versiones no se mezclan.
 * - Junto a cada página se apunta qué archivos usó, y solo se borra lo que ya no usa
 *   ninguna: la última portada guardada siempre está completa.
 *
 * Para retirarlo no basta con borrar este archivo: quien ya lo tiene lo conserva. Hay que
 * publicar en su lugar uno que llame a `self.registration.unregister()`.
 */
const CACHE = "neobmo";
const HOME = new URL("./", self.location);
const ASSETS = `${HOME.pathname}_astro/`;
/** Con este final, lo guardado no es una página sino la lista de archivos que usó. */
const LIST = "?assets";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(ASSETS)) event.respondWith(asset(request));
  else if (request.mode === "navigate") event.respondWith(page(event));
});

// Al cargar, cada página dice qué archivos usó (`offline.ts`).
self.addEventListener("message", (event) => {
  const { page, assets } = event.data ?? {};
  if (typeof page === "string" && Array.isArray(assets)) event.waitUntil(remember(pageKey(page), assets));
});

async function asset(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request.url, response.clone());
  return response;
}

async function page(event) {
  const cache = await caches.open(CACHE);
  const key = pageKey(event.request.url);
  try {
    // `no-cache` pregunta siempre si hay una versión nueva; si no la hay, no la descarga.
    const response = await fetch(event.request, { cache: "no-cache" });
    if (response.ok) event.waitUntil(cache.put(key, response.clone()));
    return response;
  } catch (error) {
    const saved = (await cache.match(key)) ?? (await cache.match(HOME.href));
    if (saved) return saved;
    throw error;
  }
}

/** Apunta los archivos de una página, guarda los que falten y borra los que ya nadie usa. */
async function remember(key, assets) {
  const cache = await caches.open(CACHE);
  // La primera visita carga antes de que esto exista: lo que falta sale de la caché
  // del navegador, recién descargado.
  const keep = async (url) => {
    if (await cache.match(url)) return true;
    const response = await fetch(url);
    if (response.ok) await cache.put(url, response);
    return response.ok;
  };
  // Una página de error no se guarda.
  if (!(await keep(key))) return;
  await Promise.all(assets.map(keep));
  await cache.put(key + LIST, new Response(JSON.stringify(assets)));

  const saved = (await cache.keys()).map(({ url }) => url);
  const lists = await Promise.all(
    saved.filter((url) => url.endsWith(LIST)).map(async (url) => (await cache.match(url)).json()),
  );
  const used = new Set(lists.flat());
  const unused = saved.filter((url) => new URL(url).pathname.startsWith(ASSETS) && !used.has(url));
  await Promise.all(unused.map((url) => cache.delete(url)));
}

/** Una página es la misma con `?demo` o sin él. */
function pageKey(url) {
  const { origin, pathname } = new URL(url);
  return origin + pathname;
}
