// El logo «\|°» escrito con sus propios caracteres, para las imágenes del repositorio. Son
// trazos y no letras: así se ve igual aunque quien lo mira no tenga la fuente.

/** Medidas de `src/assets/logo.svg`, en sus unidades. */
const TOP = 121;
const BOTTOM = 380;
const SLASH = { left: 59, right: 156 };
const BAR = 235;
const RING = { x: 376.8, y: 185.8 };
/** Dos vueltas de círculos, para que el anillo se lea como un anillo. */
const RING_TURNS = [
  { radius: 36.5, count: 20 },
  { radius: 24.5, count: 13 },
];

const ROWS = 13;
const COLUMNS = 4;
const GAP = 9.2;

/** Lo que ocupa el dibujo, en las mismas unidades. */
export const LOGO_BOX = { left: SLASH.left, top: TOP, width: RING.x + 41 - SLASH.left, height: BOTTOM - TOP };

/** Cada carácter: su centro y su trazo, dibujado alrededor de ese centro. */
export function logoStrokes() {
  const strokes = [];
  const height = (BOTTOM - TOP) / ROWS;
  const half = height * 0.41;
  const slope = (SLASH.right - SLASH.left) / (BOTTOM - TOP);
  for (let row = 0; row < ROWS; row++) {
    const y = TOP + (row + 0.5) * height;
    for (let col = 0; col < COLUMNS; col++) {
      const offset = (col + 0.5) * GAP - 2;
      const lean = half * slope;
      strokes.push({ x: SLASH.left + (y - TOP) * slope + offset, y, path: `M${n(-lean)} ${n(-half)}L${n(lean)} ${n(half)}` });
      strokes.push({ x: BAR + offset - 1, y, path: `M0 ${n(-half)}V${n(half)}` });
    }
  }
  for (const { radius, count } of RING_TURNS) {
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * 2 * Math.PI - Math.PI / 2;
      strokes.push({
        x: RING.x + Math.cos(angle) * radius,
        y: RING.y + Math.sin(angle) * radius,
        path: "M-3.3 0a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0",
      });
    }
  }
  return strokes;
}

/** Números cortos: el dibujo tiene cientos. */
export const n = (value) => String(Math.round(value * 10) / 10);

/** Azar con semilla fija: el mismo script da siempre la misma imagen. */
export function createRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
