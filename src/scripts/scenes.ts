/** Parte de la escena que debe verse para darla por presente. */
const PRESENT = 0.5;

/**
 * Entrada y salida de cada escena: marca con `data-present` la que está en
 * pantalla, y el CSS hace entrar su texto por partes y lo retira al irse.
 * Sin este script, o sin movimiento, el texto está siempre visible.
 */
export function mountScenes() {
  const scenes = document.querySelectorAll<HTMLElement>(".scene");
  if (!scenes.length) return;

  const watcher = new IntersectionObserver(
    (entries) => {
      const crossed = new Set(entries.map(({ target }) => target));
      // Las que ya se pasaron esperan arriba: al volver, su texto llega desde ese lado. Se
      // miran todas las que no se ven, porque un salto no avisa de las que deja en medio.
      for (const scene of scenes) {
        if (scene.hasAttribute("data-present") && !crossed.has(scene)) continue;
        scene.toggleAttribute("data-passed", scene.getBoundingClientRect().top < 0);
      }
      for (const { target, intersectionRatio } of entries) {
        target.toggleAttribute("data-present", intersectionRatio >= PRESENT);
      }
    },
    { threshold: PRESENT },
  );

  for (const scene of scenes) watcher.observe(scene);
  // Solo con el observador en marcha se esconde lo que aún no ha entrado.
  document.documentElement.toggleAttribute("data-reveal", true);
}
