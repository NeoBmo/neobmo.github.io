/**
 * Guarda en el dispositivo lo que cada visita ya descargó, para que la siguiente no lo
 * pida otra vez y la portada abra sin conexión.
 *
 * - Lo de `_astro/` lleva un hash en el nombre: nunca cambia, así que manda lo guardado.
 * - Las páginas se piden siempre a la red; lo guardado solo se usa sin conexión. Una
 *   página nueva trae los nombres nuevos, así que las versiones no se mezclan.
 * - Junto a cada página se apunta qué archivos usó. Una versión nueva solo sustituye a la
 *   guardada cuando están todos, y se borra lo que ya no usa ninguna: la portada guardada
 *   siempre está completa.
 * - Si el almacén falla (lleno, bloqueado), todo sale de la red como si esto no existiera.
 *
 * Para retirarlo no basta con borrar este archivo: quien ya lo tiene lo conserva. Hay que
 * publicar en su lugar uno que borre la caché y llame a `self.registration.unregister()`.
 */
const CACHE = "neobmo";
const HOME = new URL("./", self.location);
const ASSETS = `${HOME.pathname}_astro/`;
/** Con este final, lo guardado no es una página sino la lista de archivos que usó. */
const LIST = "?assets";
/** Y con este, una página recién descargada que aún no se sabe si está completa. */
const PENDING = "?pending";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(ASSETS)) event.respondWith(asset(event));
  else if (request.mode === "navigate") event.respondWith(page(event));
});

// Al cargar, cada página dice qué archivos usó (`offline.ts`).
self.addEventListener("message", (event) => {
  const { page, assets } = event.data ?? {};
  if (typeof page === "string" && Array.isArray(assets)) event.waitUntil(remember(pageKey(page), assets));
});

async function asset(event) {
  const { request } = event;
  const saved = await lookup(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.status === 200) event.waitUntil(store(request.url, response.clone()));
  return response;
}

async function page(event) {
  const key = pageKey(event.request.url);
  try {
    // `no-cache` pregunta siempre si hay una versión nueva; si no la hay, no la descarga.
    const response = await fetch(event.request, { cache: "no-cache" });
    if (response.status === 200) event.waitUntil(store(key + PENDING, response.clone()));
    return response;
  } catch (error) {
    const saved = (await lookup(key)) ?? (await lookup(HOME.href));
    if (saved) return saved;
    throw error;
  }
}

/** Lo guardado, si lo hay. Un almacén que falla equivale a uno vacío: responde la red. */
async function lookup(url) {
  try {
    return await (await caches.open(CACHE)).match(url);
  } catch {
    return undefined;
  }
}

/** Guarda una respuesta y dice si pudo. */
async function store(url, response) {
  try {
    await (await caches.open(CACHE)).put(url, response);
    return true;
  } catch {
    return false;
  }
}

/** Da por buena la página si están todos sus archivos, y borra los que ya nadie usa. */
async function remember(key, seen) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  // En la primera visita la página cargó antes de que esto existiera: sale de la caché
  // del navegador, recién descargada, igual que los archivos que falten.
  const latest = (await cache.match(key + PENDING)) ?? saved ?? (await fetch(key));
  // Una página de error no se guarda.
  if (latest.status !== 200) return;
  const html = await latest.text();

  let assets = new Set([...seen, ...codeOf(html, key)]);
  const kept = await Promise.all([...assets].map(keep));
  // Falta algo: sigue valiendo la página anterior, que sí está completa.
  if (kept.includes(false)) return;

  if (saved && (await saved.text()) === html) {
    // La misma versión: lo que otra visita cargó más tarde también es suyo.
    assets = new Set([...assets, ...(await listOf(cache, key + LIST))]);
  } else {
    await cache.put(key, new Response(html, { headers: latest.headers }));
  }
  await cache.put(key + LIST, new Response(JSON.stringify([...assets])));
  await cache.delete(key + PENDING);

  const urls = (await cache.keys()).map(({ url }) => url);
  const lists = await Promise.all(urls.filter((url) => url.endsWith(LIST)).map((url) => listOf(cache, url)));
  const used = new Set(lists.flat());
  const unused = urls.filter((url) => new URL(url).pathname.startsWith(ASSETS) && !used.has(url));
  await Promise.all(unused.map((url) => cache.delete(url)));
}

async function keep(url) {
  if (await lookup(url)) return true;
  try {
    const response = await fetch(url);
    return response.status === 200 && (await store(url, response));
  } catch {
    return false;
  }
}

async function listOf(cache, url) {
  return (await cache.match(url))?.json() ?? [];
}

/** El código y los estilos que pide una página: sin ellos no se ve entera. */
function codeOf(html, base) {
  const found = html.match(/[^"'\s=(]*\/_astro\/[^"'\s)]+\.(?:js|css)/g) ?? [];
  return found.map((path) => new URL(path, base).href);
}

/** Una página es la misma con `?demo` o sin él. */
function pageKey(url) {
  const { origin, pathname } = new URL(url);
  return origin + pathname;
}
