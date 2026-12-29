/**
 * Niveles del lienzo. La obra y el contenido son los mismos en los tres; cambia
 * cuántos caracteres hay y cuántos píxeles tiene cada uno.
 */
export interface Level {
  name: "calma" | "normal" | "pleno";
  /** Agranda los caracteres: son menos y se distinguen mejor. */
  glyphScale: number;
  maxPixelRatio: number;
  /** Caracteres de ruido, como parte de las celdas de la pantalla. */
  noise: number;
  /** Si, sin nadie que lo toque, el lienzo se detiene. */
  rests: boolean;
}

export const LEVELS: readonly Level[] = [
  { name: "calma", glyphScale: 1.4, maxPixelRatio: 1, noise: 0.05, rests: true },
  { name: "normal", glyphScale: 1, maxPixelRatio: Infinity, noise: 0.05, rests: false },
  { name: "pleno", glyphScale: 1, maxPixelRatio: Infinity, noise: 0.075, rests: false },
];

const KEY = "backdrop-level";
/** Un nivel más bajo se recuerda esta temporada: el equipo pudo tener un mal día. */
const REMEMBERED_MS = 7 * 24 * 60 * 60 * 1000;
/** Procesadores a partir de los que se empieza por el nivel más alto. */
const STRONG_CORES = 8;

/** El nivel con ese nombre, o ninguno. */
export function levelNamed(name: string | null | undefined): number | undefined {
  const index = LEVELS.findIndex((level) => level.name === name);
  return index < 0 ? undefined : index;
}

/** Por dónde empezar en este equipo. Si no llega, se baja midiendo. */
export function firstLevel(screen: { touch: boolean; accelerated: boolean; cores: number }): number {
  if (!screen.accelerated) return 0;
  return !screen.touch && screen.cores >= STRONG_CORES ? 2 : 1;
}

/** El nivel al que se tuvo que bajar en una visita reciente. */
export function rememberedLevel(now: number): number | undefined {
  try {
    const { name, at } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return now - at < REMEMBERED_MS ? levelNamed(name) : undefined;
  } catch {
    return undefined;
  }
}

export function rememberLevel(level: number, now: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name: LEVELS[level].name, at: now }));
  } catch {
    // Sin almacenamiento (modo privado), cada visita vuelve a medir.
  }
}
