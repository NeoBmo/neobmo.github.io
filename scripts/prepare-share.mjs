// Genera la imagen de las vistas previas (WhatsApp, LinkedIn, X, Slack): 1200x630, el
// logo escrito con sus propios caracteres, como en el cierre de la página, y un ruido
// tenue alrededor. La pintura no sale: es la sorpresa al entrar.
// Uso: node scripts/prepare-share.mjs [salida]
import sharp from "sharp";
import { NOISE } from "../src/lib/ascii/glyphs.ts";
import { createRandom, escapeXml, LOGO_BOX, logoStrokes, n } from "./logo-art.mjs";

const [output = "src/assets/share.png"] = process.argv.slice(2);

const SIZE = { width: 1200, height: 630 };
/** Con este alto, el logo cabe en el recorte cuadrado que hacen algunas apps. */
const LOGO_HEIGHT = 340;
const FONT_SIZE = 21;
const NOISE_COUNT = 150;
/** Lo que el ruido se aparta del logo, en píxeles. */
const QUIET = 50;

const random = createRandom(7);
const scale = LOGO_HEIGHT / LOGO_BOX.height;
const width = LOGO_BOX.width * scale;
const left = (SIZE.width - width) / 2;
const top = (SIZE.height - LOGO_HEIGHT) / 2;

const logo = logoStrokes().map(({ x, y, path }) => {
  const at = `translate(${n(left + (x - LOGO_BOX.left) * scale)} ${n(top + (y - LOGO_BOX.top) * scale)}) scale(${scale.toFixed(3)})`;
  return `<path transform="${at}" d="${path}"/>`;
});

const noise = [];
for (let k = 0; k < NOISE_COUNT; k++) {
  const x = random() * SIZE.width;
  const y = random() * SIZE.height;
  const glyph = NOISE[Math.floor(random() * NOISE.length)];
  const opacity = 0.08 + random() * 0.3;
  const beside = x > left - QUIET && x < left + width + QUIET;
  const level = y > top - QUIET && y < top + LOGO_HEIGHT + QUIET;
  if (beside && level) continue;
  noise.push(`<text x="${n(x)}" y="${n(y)}" fill-opacity="${opacity.toFixed(2)}">${escapeXml(glyph)}</text>`);
}

const field = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE.width}" height="${SIZE.height}">
  <g fill="#fff" font-family="JetBrains Mono, Consolas, monospace" font-size="${FONT_SIZE}" font-weight="700">${noise.join("")}</g>
  <g fill="none" stroke="#fff" stroke-width="2.4">${logo.join("")}</g>
</svg>`,
);

const info = await sharp({ create: { ...SIZE, channels: 3, background: "#000" } })
  .composite([{ input: field, top: 0, left: 0 }])
  .png({ compressionLevel: 9, palette: true, colours: 64, effort: 10 })
  .toFile(output);

console.log(`${output}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
