// Genera el banner del README: el logo escrito con caracteres sobre un ruido que vaga. De
// vez en cuando una ola de ruido lo cruza y el logo se rehace, como en la página.
// GitHub no ejecuta scripts en un SVG, pero sí su CSS: todo el movimiento va ahí.
// Uso: node scripts/prepare-banner.mjs [salida]
import { writeFileSync } from "node:fs";
import { NOISE } from "../src/lib/ascii/glyphs.ts";
import { createRandom, escapeXml, LOGO_BOX, logoStrokes, n } from "./logo-art.mjs";

const [output = "assets/banner.svg"] = process.argv.slice(2);

const SIZE = { width: 1280, height: 420 };
const FONT_SIZE = 18;
const LOGO_HEIGHT = 270;
/** Lo que el ruido se aparta del logo, en píxeles. */
const QUIET = 34;
/** Capas de ruido, de la lejana a la cercana: cuántos, opacidad y cuánto vagan. */
const LAYERS = [
  { count: 90, alpha: [0.12, 0.24], drift: [10, -6], seconds: 17 },
  { count: 70, alpha: [0.24, 0.38], drift: [-20, 9], seconds: 13 },
  { count: 34, alpha: [0.4, 0.6], drift: [32, 14], seconds: 19 },
];
/** Turnos en los que se reparten los caracteres que cambian. */
const TURNS = 9;
const BLINK_SECONDS = 9;
/** Segundos entre una ola y la siguiente, y lo que tarda en cruzar el logo. */
const WAVE_SECONDS = 11;
const WAVE_TRAVEL = 1.6;
const WAVE_STEPS = 16;

const random = createRandom(11);
const pick = () => escapeXml(NOISE[Math.floor(random() * NOISE.length)]);

const scale = LOGO_HEIGHT / LOGO_BOX.height;
const left = (SIZE.width - LOGO_BOX.width * scale) / 2;
const top = (SIZE.height - LOGO_HEIGHT) / 2;

const noise = LAYERS.map(({ count, alpha }, layer) => {
  const texts = [];
  while (texts.length < count) {
    const x = random() * (SIZE.width + 80) - 40;
    const y = random() * (SIZE.height + 40) - 10;
    const near =
      x > left - QUIET && x < left + LOGO_BOX.width * scale + QUIET && y > top - QUIET && y < top + LOGO_HEIGHT + QUIET;
    if (near) continue;
    const opacity = n((alpha[0] + random() * (alpha[1] - alpha[0])) * 100) / 100;
    const turn = Math.floor(random() * TURNS);
    // Dos caracteres en el mismo sitio, que se relevan.
    texts.push(
      `<g opacity="${opacity.toFixed(2)}"><text class="a t${turn}" x="${n(x)}" y="${n(y)}">${pick()}</text><text class="b t${turn}" x="${n(x)}" y="${n(y)}">${pick()}</text></g>`,
    );
  }
  return `<g class="l${layer}">${texts.join("")}</g>`;
});

const logo = logoStrokes().map(({ x, y, path }) => {
  const px = left + (x - LOGO_BOX.left) * scale;
  const py = top + (y - LOGO_BOX.top) * scale;
  // La ola cruza en diagonal, con el borde algo roto.
  const at = ((x - LOGO_BOX.left) / LOGO_BOX.width) * 0.8 + ((y - LOGO_BOX.top) / LOGO_BOX.height) * 0.15 + random() * 0.05;
  const step = Math.min(WAVE_STEPS - 1, Math.floor(at * WAVE_STEPS));
  return `<g class="w${step}" transform="translate(${n(px)} ${n(py)})"><path class="s" d="${path}"/><text class="c" y="${n(FONT_SIZE * 0.32)}">${pick()}</text></g>`;
});

const rules = [
  ...LAYERS.map(({ seconds }, layer) => `.l${layer}{animation:d${layer} ${seconds}s ease-in-out infinite alternate}`),
  ...LAYERS.map(({ drift: [x, y] }, layer) => `@keyframes d${layer}{from{transform:translate(${-x / 2}px,${-y / 2}px)}to{transform:translate(${x / 2}px,${y / 2}px)}}`),
  `.a{animation:a ${BLINK_SECONDS}s linear infinite}.b{animation:b ${BLINK_SECONDS}s linear infinite}`,
  "@keyframes a{0%,44%{opacity:1}50%,94%{opacity:0}to{opacity:1}}",
  "@keyframes b{0%,44%{opacity:0}50%,94%{opacity:1}to{opacity:0}}",
  ...Array.from({ length: TURNS }, (_, k) => `.t${k}{animation-delay:-${n((k * BLINK_SECONDS) / TURNS)}s}`),
  `.s{animation:s ${WAVE_SECONDS}s linear infinite}.c{animation:c ${WAVE_SECONDS}s linear infinite}`,
  "@keyframes s{0%{opacity:1}2%,5%{opacity:0}8%,to{opacity:1}}",
  "@keyframes c{0%{opacity:0}2%,5%{opacity:.6}8%,to{opacity:0}}",
  ...Array.from({ length: WAVE_STEPS }, (_, k) => `.w${k}>*{animation-delay:${(3 + (k * WAVE_TRAVEL) / WAVE_STEPS).toFixed(2)}s}`),
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE.width} ${SIZE.height}" role="img" aria-label="Logo de NeoBmo escrito con caracteres">
<style>
text{font:700 ${FONT_SIZE}px "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:#fff;text-anchor:middle}
.s{fill:none;stroke:#fff;stroke-width:2.6}
.b,.c{opacity:0}
@media (prefers-reduced-motion:no-preference){
${rules.join("\n")}
}
</style>
<rect width="100%" height="100%"/>
${noise.join("\n")}
${logo.join("\n")}
</svg>
`;

writeFileSync(output, svg);
console.log(`${output}  ${SIZE.width}x${SIZE.height}  ${(svg.length / 1024).toFixed(1)} KB`);
