// El logo «\|°» escrito con sus propios caracteres, para las imágenes del repositorio: la
// misma rejilla que en la página, con el anillo irregular que sale de ella. Son trazos y no
// letras: así se ve igual aunque quien lo mira no tenga la fuente.
import sharp from "sharp";

/** Celda de un carácter, con las proporciones de la letra de la página. */
const CELL = { width: 11, height: 22 };
/** Lado del cuadro del logo, en las mismas unidades. */
const BOX = 640;
/** Dónde acaban la barra inclinada y la recta, como parte del ancho: igual que en la página. */
const SLASH_END = 0.42;
const BAR_END = 0.6;

const SLASH = "M-4.4-9.6L4.4 9.6";
const BAR = "M0-10V10";
/** El «°» va arriba en su celda, como en la letra. */
const RING = "M-3-5a3 3 0 1 0 6 0a3 3 0 1 0-6 0";

/** Cada carácter, con su centro y su trazo alrededor de él, y lo que mide el conjunto. */
export async function drawLogo() {
  const cols = Math.round(BOX / CELL.width);
  const rows = Math.round(BOX / CELL.height);
  const mask = await sharp("src/assets/logo.svg", { density: 300 })
    .resize(cols, rows, { fit: "fill" })
    .ensureAlpha()
    .extractChannel("alpha")
    .raw()
    .toBuffer();

  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (mask[row * cols + col] < 128) continue;
      const across = (col + 0.5) / cols;
      cells.push({ col, row, path: across < SLASH_END ? SLASH : across < BAR_END ? BAR : RING });
    }
  }

  // El dibujo no llena su cuadro: se mide lo que de verdad ocupa.
  const left = Math.min(...cells.map(({ col }) => col));
  const top = Math.min(...cells.map(({ row }) => row));
  return {
    width: (Math.max(...cells.map(({ col }) => col)) + 1 - left) * CELL.width,
    height: (Math.max(...cells.map(({ row }) => row)) + 1 - top) * CELL.height,
    strokes: cells.map(({ col, row, path }) => ({
      x: (col - left + 0.5) * CELL.width,
      y: (row - top + 0.5) * CELL.height,
      path,
    })),
  };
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
