/** Lo que el lienzo cuenta de sí mismo. */
export interface Vitals {
  level: string;
  glyphs: number;
  /** Dibujos hechos desde que se abrió la página. */
  draws: number;
  /** Milisegundos de código del último dibujo. */
  cost: number;
}

/** Modo demostración (`?demo`): el pulso del lienzo, en una esquina. */
export function mountDemo(vitals: Readonly<Vitals>) {
  const panel = document.createElement("pre");
  panel.style.cssText =
    "position:fixed;top:0;left:0;z-index:9;margin:0;padding:.6em .8em;font-family:var(--font-mono);font-size:var(--text-sm);line-height:1.5;color:var(--color-signal);background:var(--color-void);pointer-events:none";
  // Cambia dos veces por segundo: leerlo en voz alta taparía la página.
  panel.setAttribute("aria-hidden", "true");
  document.body.append(panel);

  let frames = 0;
  let since = performance.now();
  let drawn = vitals.draws;
  const count = (now: number) => {
    requestAnimationFrame(count);
    frames++;
    const seconds = (now - since) / 1000;
    if (seconds < 0.5) return;
    panel.textContent = [
      `nivel       ${vitals.level}`,
      `caracteres  ${vitals.glyphs}`,
      `pantalla    ${Math.round(frames / seconds)} fps`,
      `dibujos     ${Math.round((vitals.draws - drawn) / seconds)}/s`,
      `por dibujo  ${vitals.cost.toFixed(1)} ms`,
    ].join("\n");
    frames = 0;
    since = now;
    drawn = vitals.draws;
  };
  requestAnimationFrame(count);
}
