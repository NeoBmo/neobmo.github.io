// Builds the two compact assets the hero samples at runtime from one
// reproduction of The Starry Night:
//   - whole: the painting as it is, downscaled.
//   - phone: a vertical reinterpretation assembled from its own pieces, so
//     phones still see the moon, the swirls, the cypress and the village.
// Both get the village lifted out of the dark: on a black screen, its windows,
// roofs and bell tower would not read otherwise. Both are also oversaturated:
// each character averages a patch of brushstrokes, and averaging dulls colour.
// Usage: node scripts/prepare-painting.mjs <input> [outputDir]
import sharp from "sharp";

const [input, outputDir = "src/assets"] = process.argv.slice(2);

if (!input) {
  console.error("Usage: node scripts/prepare-painting.mjs <input> [outputDir]");
  process.exit(1);
}

/** Unpainted canvas around the edges of the reproduction, as fractions of its size. */
const CANVAS_EDGE = { left: 0.011, top: 0.004, right: 0.007, bottom: 0.006 };
const SATURATION = 1.5;
/** Where the village starts, with a soft edge: from the hills down, right of the cypress. */
const VILLAGE = { top: [0.66, 0.76], left: [0.4, 0.47] };

const PORTRAIT = { width: 480, height: 1040 };
const FEATHER = 80;

/**
 * Each piece maps an output rectangle (px) to a source region centred at
 * `center` (fractions of the painting) and `height` (fraction of its
 * height). The source width follows from the output aspect, so every piece
 * keeps its proportions. Later pieces with higher `weight` sit in front.
 */
const PIECES = [
  { name: "moon", out: [150, 0, 480, 400], center: [0.876, 0.178], height: 0.36 },
  { name: "swirls", out: [150, 320, 480, 690], center: [0.511, 0.337], height: 0.42 },
  { name: "village", out: [150, 610, 480, 1040], center: [0.567, 0.8], height: 0.4 },
  { name: "cypress", out: [0, 0, 230, 1040], center: [0.188, 0.5], height: 1, weight: 3 },
];

/** The reproduction without its canvas edge and with the village lit. */
async function source() {
  const { width, height } = await sharp(input).metadata();
  const left = Math.round(width * CANVAS_EDGE.left);
  const top = Math.round(height * CANVAS_EDGE.top);
  const painted = await sharp(input)
    .extract({
      left,
      top,
      width: Math.round(width * (1 - CANVAS_EDGE.right)) - left,
      height: Math.round(height * (1 - CANVAS_EDGE.bottom)) - top,
    })
    .removeAlpha()
    .toBuffer();
  const raw = (image) => image.raw().toBuffer({ resolveWithObject: true });
  const { data, info } = await raw(sharp(painted));
  const { data: lit } = await raw(sharp(painted).blur(2).clahe({ width: 110, height: 110, maxSlope: 6 }).linear(2.1, -75));
  const ramp = ([from, to], value) => Math.min(1, Math.max(0, (value - from) / (to - from)));
  for (let y = 0; y < info.height; y++) {
    const down = ramp(VILLAGE.top, y / info.height);
    if (down === 0) continue;
    for (let x = 0; x < info.width; x++) {
      const amount = down * ramp(VILLAGE.left, x / info.width);
      const i = (y * info.width + x) * 3;
      for (let c = 0; c < 3; c++) data[i + c] += Math.max(0, lit[i + c] - data[i + c]) * amount;
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } })
    .modulate({ saturation: SATURATION })
    .png()
    .toBuffer();
}

async function whole(painting) {
  const output = `${outputDir}/starry-night.webp`;
  const info = await sharp(painting)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 60, effort: 6 })
    .toFile(output);
  report(output, info);
}

async function phone(painting) {
  const { data, info } = await sharp(painting).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: sw, height: sh } = info;
  const { width: W, height: H } = PORTRAIT;

  const pieces = PIECES.map((piece) => {
    const [x0, y0, x1, y1] = piece.out;
    const sourceHeight = piece.height * sh;
    const sourceWidth = sourceHeight * ((x1 - x0) / (y1 - y0));
    return {
      ...piece,
      weight: piece.weight ?? 1,
      sx: piece.center[0] * sw - sourceWidth / 2,
      sy: piece.center[1] * sh - sourceHeight / 2,
      scale: sourceHeight / (y1 - y0),
    };
  });

  const sample = (x, y, channel) => {
    const cx = Math.min(sw - 1, Math.max(0, Math.round(x)));
    const cy = Math.min(sh - 1, Math.max(0, Math.round(y)));
    return data[(cy * sw + cx) * 3 + channel];
  };

  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const color = [0, 0, 0];
      let total = 0;

      for (const piece of pieces) {
        const [x0, y0, x1, y1] = piece.out;
        if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
        // Fade towards inner edges only; edges on the canvas border stay hard.
        const fade = Math.min(
          x0 > 0 ? (x - x0) / FEATHER : 1,
          x1 < W ? (x1 - x) / FEATHER : 1,
          y0 > 0 ? (y - y0) / FEATHER : 1,
          y1 < H ? (y1 - y) / FEATHER : 1,
          1,
        );
        const weight = Math.max(fade, 0.001) ** 2 * piece.weight;
        const sx = piece.sx + (x - x0) * piece.scale;
        const sy = piece.sy + (y - y0) * piece.scale;
        for (let c = 0; c < 3; c++) color[c] += sample(sx, sy, c) * weight;
        total += weight;
      }

      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) out[i + c] = color[c] / total;
    }
  }

  const output = `${outputDir}/starry-night-portrait.webp`;
  const result = await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .resize({ width: 300 })
    .webp({ quality: 60, effort: 6 })
    .toFile(output);
  report(output, result);
}

function report(output, info) {
  console.log(`${output} · ${info.width}×${info.height} · ${(info.size / 1024).toFixed(1)} KB`);
}

const painting = await source();
await whole(painting);
await phone(painting);
