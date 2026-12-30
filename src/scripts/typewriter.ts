import { keystrokes, typedAt } from "../lib/greeting";

/** Lo que espera la primera tecla, en segundos: a que casi todo haya tocado el suelo. */
const FIRST_KEY = 1.1;

/**
 * Escribe las frases de cada `[data-typed]` cuando su momento se hace presente, con el mismo
 * ritmo que el saludo del inicio. Lo que falta por escribir ocupa ya su sitio, invisible: nada se
 * mueve mientras se escribe y un lector de pantalla siempre lee la frase entera.
 */
export function mountTypewriter() {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  for (const moment of document.querySelectorAll<HTMLElement>("[data-typed]")) {
    const lines = [...moment.querySelectorAll<HTMLElement>("[data-line]")].map((line) => ({
      line,
      text: line.textContent ?? "",
      written: line.querySelector<HTMLElement>("[data-written]")!,
      rest: line.querySelector<HTMLElement>("[data-rest]")!,
    }));
    const strokes = keystrokes([lines.map(({ text }) => text).join("\n")]);
    const finished = FIRST_KEY + (strokes.at(-1)?.at ?? 0);
    let frame = 0;
    let started = 0;

    const show = (typed: string) => {
      const shown = typed.split("\n");
      lines.forEach(({ line, text, written, rest }, index) => {
        const { length } = shown[index] ?? "";
        line.toggleAttribute("data-writing", index === shown.length - 1);
        if (written.textContent?.length === length) return;
        written.textContent = text.slice(0, length);
        rest.textContent = text.slice(length);
      });
    };
    const tick = (now: number) => {
      started ||= now;
      const seconds = (now - started) / 1000;
      show(typedAt(strokes, seconds - FIRST_KEY));
      frame = seconds < finished ? requestAnimationFrame(tick) : 0;
    };
    const update = () => {
      cancelAnimationFrame(frame);
      started = 0;
      // Al irse, la frase se retira como esté; la próxima vez se escribe de nuevo.
      if (reducedMotion.matches) show(strokes.at(-1)?.text ?? "");
      else if (moment.hasAttribute("data-present")) {
        show("");
        frame = requestAnimationFrame(tick);
      }
    };
    new MutationObserver(update).observe(moment, { attributeFilter: ["data-present"] });
    reducedMotion.addEventListener("change", update);
    update();
  }
}
