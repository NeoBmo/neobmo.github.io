/** Parte de la escena que debe verse para darla por presente. */
const PRESENT = 0.5;

/**
 * Entrada y salida de cada escena: marca con `data-present` la que está en
 * pantalla, y el CSS hace entrar su texto por partes y lo retira al irse.
 * En un recorrido el texto está quieto: lo enciende el momento por el que va la página.
 * Sin este script, o sin movimiento, el texto está siempre visible.
 */
export function mountScenes() {
  // Lo que se vigila y lo que se marca: en una escena, lo mismo.
  const marks = new Map<Element, Element>();
  for (const scene of document.querySelectorAll(".scene")) marks.set(scene, scene);
  for (const tour of document.querySelectorAll<HTMLElement>("[data-tour]")) mountTour(tour, marks);
  if (!marks.size) return;

  const watcher = new IntersectionObserver(
    (entries) => {
      const crossed = new Set(entries.map(({ target }) => target));
      // Las que ya se pasaron esperan arriba: al volver, su texto llega desde ese lado. Se
      // miran todas las que no se ven, porque un salto no avisa de las que deja en medio.
      for (const [scene, mark] of marks) {
        if (mark.hasAttribute("data-present") && !crossed.has(scene)) continue;
        mark.toggleAttribute("data-passed", scene.getBoundingClientRect().top < 0);
      }
      for (const { target, intersectionRatio } of entries) {
        marks.get(target)?.toggleAttribute("data-present", intersectionRatio >= PRESENT);
      }
    },
    { threshold: PRESENT },
  );

  for (const scene of marks.keys()) watcher.observe(scene);
  // Solo con el observador en marcha se esconde lo que aún no ha entrado.
  document.documentElement.toggleAttribute("data-reveal", true);
}

/** Une cada momento de un recorrido con su texto, y lleva la página a él si recibe el foco. */
function mountTour(tour: HTMLElement, marks: Map<Element, Element>) {
  const beats = [...tour.querySelectorAll<HTMLElement>("[data-beat]")];
  const moments = [...tour.querySelectorAll<HTMLElement>("[data-moment]")];
  beats.forEach((beat, index) => marks.set(beat, moments[index]));
  moments.forEach((moment, index) => {
    moment.addEventListener("focusin", () => {
      // Con el texto quieto, el navegador no sabe que el enlace enfocado aún no se ve.
      const beat = beats[index];
      if (beat.offsetHeight > 0 && !moment.hasAttribute("data-present")) beat.scrollIntoView();
    });
  });
}
