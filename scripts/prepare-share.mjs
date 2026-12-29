// Genera la imagen de las vistas previas (WhatsApp, LinkedIn, X, Slack): 1200x630, el
// logo escrito con sus propios caracteres, como en el cierre de la página, y un ruido
// tenue alrededor. La pintura no sale: es la sorpresa al entrar.
// Uso: node scripts/prepare-share.mjs [salida]
import sharp from "sharp";
import { LOGO, NOISE } from "../src/lib/ascii/glyphs.ts";

const [output = "src/assets/share.png"] = process.argv.slice(2);

const SIZE = { width: 1200, height: 630 };
/** Lado del cuadro del logo. Cabe en el recorte cuadrado que hacen algunas apps. */
const LOGO_SIZE = 640;
/** Caracteres más grandes que en la página: la vista previa se mira en pequeño. */
const CELL = { width: 11, height: 22 };
const FONT_SIZE = 21;
/** Dónde acaban la barra inclinada y la recta, como parte del ancho del logo. */
const SLASH_END = 0.42;
const BAR_END = 0.6;
const NOISE_COUNT = 150;
/** Lo que el ruido se aparta del logo, en píxeles. */
const QUIET = 50;

// Semilla fija: el mismo script da siempre la misma imagen.
let seed = 7;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const escape = (glyph) => glyph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Un píxel del logo por celda: donde hay trazo, va su carácter.
const cols = Math.round(LOGO_SIZE / CELL.width);
const rows = Math.round(LOGO_SIZE / CELL.height);
const { data } = await sharp("src/assets/logo.svg", { density: 300 })
  .resize(cols, rows, { fit: "fill" })
  .ensureAlpha()
  .extractChannel("alpha")
  .raw()
  .toBuffer({ resolveWithObject: true });

const cells = [];
for (let row = 0; row < rows; row++) {
  for (let col = 0; col < cols; col++) {
    if (data[row * cols + col] < 128) continue;
    const across = (col + 0.5) / cols;
    const glyph = LOGO[across < SLASH_END ? 0 : across < BAR_END ? 1 : 2];
    cells.push({ x: col * CELL.width, y: row * CELL.height, glyph });
  }
}

// El dibujo no llena su cuadro: se centra por lo que de verdad ocupa.
const bounds = {
  left: Math.min(...cells.map(({ x }) => x)),
  right: Math.max(...cells.map(({ x }) => x)) + CELL.width,
  top: Math.min(...cells.map(({ y }) => y)),
  bottom: Math.max(...cells.map(({ y }) => y)) + CELL.height,
};
const width = bounds.right - bounds.left;
const height = bounds.bottom - bounds.top;
const left = (SIZE.width - width) / 2;
const top = (SIZE.height - height) / 2;

const text = (x, y, glyph, opacity = 1) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill-opacity="${opacity.toFixed(2)}">${escape(glyph)}</text>`;

const texts = cells.map(({ x, y, glyph }) =>
  text(left + x - bounds.left, top + y - bounds.top + FONT_SIZE * 0.8, glyph),
);
for (let n = 0; n < NOISE_COUNT; n++) {
  const x = random() * SIZE.width;
  const y = random() * SIZE.height;
  const glyph = NOISE[Math.floor(random() * NOISE.length)];
  const opacity = 0.08 + random() * 0.3;
  const beside = x > left - QUIET && x < left + width + QUIET - CELL.width;
  const level = y > top - QUIET && y < top + height + QUIET;
  if (!(beside && level)) texts.push(text(x, y, glyph, opacity));
}

const field = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE.width}" height="${SIZE.height}">
  <g fill="#fff" font-family="JetBrains Mono, Consolas, monospace" font-size="${FONT_SIZE}" font-weight="700">${texts.join("")}</g>
</svg>`,
);

const info = await sharp({ create: { ...SIZE, channels: 3, background: "#000" } })
  .composite([{ input: field, top: 0, left: 0 }])
  .png({ compressionLevel: 9, palette: true, colours: 64, effort: 10 })
  .toFile(output);

console.log(`${output}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
