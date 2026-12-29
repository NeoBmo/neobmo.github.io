/** Instala `sw.js`, que guarda en el dispositivo lo que la visita ya descargó. */
export async function mountOffline(base: string) {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${base.replace(/\/?$/, "/")}sw.js`);
    const { active } = await navigator.serviceWorker.ready;
    const report = () => {
      const assets = performance
        .getEntriesByType("resource")
        .map(({ name }) => name)
        .filter((name) => name.startsWith(location.origin) && name.includes("/_astro/"));
      active?.postMessage({ page: location.href, assets: [...new Set(assets)] });
    };
    report();
    // Al irse, otra vez: algunas imágenes solo se cargan durante la visita.
    document.addEventListener("visibilitychange", () => document.hidden && report());
  } catch {
    // Sin él (modo privado, almacenamiento lleno) la página funciona igual, con descargas.
  }
}
