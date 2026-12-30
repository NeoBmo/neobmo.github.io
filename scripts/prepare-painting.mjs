// Builds the two compact assets the hero samples at runtime from one
// reproduction of The Starry Night:
//   - whole: the painting as it is, downscaled.
//   - phone: a vertical reinterpretation assembled from its own pieces, so
//     phones still see the moon, the swirls, the cypress and the village.
// The village is lit in both: on a black screen, its windows, roofs and bell tower
// would not read otherwise. Both are also oversaturated:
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

/** Brightness of the land, the walls and the windows of the village on a phone. */
const LAND = 0.45;
const WALL = 1.8;
const WINDOW = 2.2;
/** What counts as a window or a wall, in the painting's own 0-255 values. */
const YELLOW = [30, 80];
const GREY = [0.2, 0.42];
const LIT = [55, 105];
/** Where that light reaches: the houses, and the steeple that rises into the sky. */
const HOUSES = [0.765, 0.79];
const STEEPLE = { center: 0.57, half: [0.009, 0.018], top: [0.65, 0.68] };
/** The land darkens gradually below the sky. */
const HILLS = [0.64, 0.72];
/** Outlines are thinner than a character: they are exaggerated so they survive. */
const OUTLINE = { sigma: 7, amount: 1.1 };

const PORTRAIT = { width: 480, height: 1040 };
const FEATHER = 80;

/**
 * Each piece maps an output rectangle (px) to a source region centred at
 * `center` (fractions of the painting) and `height` (fraction of its
 * height). The source width follows from the output aspect, so every piece
 * keeps its proportions. Later pieces with higher `weight` sit in front.
 */
const PIECES = [
  { name: "moon", out: [130, 0, 480, 330], center: [0.862, 0.178], height: 0.32 },
  { name: "swirls", out: [130, 235, 480, 525], center: [0.511, 0.337], height: 0.355 },
  { name: "village", out: [130, 430, 480, 1040], center: [0.544, 0.793], height: 0.341, lit: true },
  { name: "cypress", out: [0, 0, 190, 1040], center: [0.205, 0.5], height: 1, weight: 3 },
];

/** The reproduction, without its canvas edge. */
async function source() {
  const { width, height } = await sharp(input).metadata();
  const left = Math.round(width * CANVAS_EDGE.left);
  const top = Math.round(height * CANVAS_EDGE.top);
  return sharp(input)
    .extract({
      left,
      top,
      width: Math.round(width * (1 - CANVAS_EDGE.right)) - left,
      height: Math.round(height * (1 - CANVAS_EDGE.bottom)) - top,
    })
    .removeAlpha()
    .toBuffer();
}

const raw = (image) => image.raw().toBuffer({ resolveWithObject: true });
const ramp = ([from, to], value) => Math.min(1, Math.max(0, (value - from) / (to - from)));

/** The whole village lifted evenly: at full size, its own drawing does the rest. */
async function lift(painted) {
  const { data, info } = await raw(sharp(painted));
  const { data: lit } = await raw(sharp(painted).blur(2).clahe({ width: 110, height: 110, maxSlope: 6 }).linear(2.1, -75));
  for (let y = 0; y < info.height; y++) {
    const down = ramp(VILLAGE.top, y / info.height);
    if (down === 0) continue;
    for (let x = 0; x < info.width; x++) {
      const amount = down * ramp(VILLAGE.left, x / info.width);
      const i = (y * info.width + x) * 3;
      for (let c = 0; c < 3; c++) data[i + c] += Math.max(0, lit[i + c] - data[i + c]) * amount;
    }
  }
  return saturate(data, info);
}

/**
 * On a phone the village is a few dozen characters wide: only what is built gets
 * light. Walls are the painting's greys and windows its yellows; the blue land and
 * trees stay behind, darker, so the church stands out against them.
 */
async function lightBuildings(painted) {
  const { data, info } = await raw(sharp(painted).median(3));
  const { data: around } = await raw(sharp(painted).blur(OUTLINE.sigma));
  for (let i = 0; i < data.length; i += 3) {
    const pixel = i / 3;
    const x = (pixel % info.width) / info.width;
    const y = Math.floor(pixel / info.width) / info.height;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const light = luminance(r, g, b);
    const peak = Math.max(r, g, b, 1);

    const steeple = (1 - ramp(STEEPLE.half, Math.abs(x - STEEPLE.center))) * ramp(STEEPLE.top, y);
    const built = Math.max(steeple, ramp(HOUSES, y));
    const lit = built * ramp(LIT, light);
    const window = lit * ramp(YELLOW, Math.min(r, g) - b);
    const wall = lit * (1 - ramp(GREY, (peak - Math.min(r, g, b)) / peak)) * (1 - window);

    const land = 1 - (1 - LAND) * ramp(HILLS, y);
    const nearby = Math.max(1, luminance(around[i], around[i + 1], around[i + 2]));
    const outline = Math.max(0, 1 + built * OUTLINE.amount * Math.min(0, light / nearby - 1));
    const gain = (land + (WALL - land) * wall + (WINDOW - land) * window) * outline;
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, data[i + c] * gain);
  }
  return saturate(data, info);
}

const luminance = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const saturate = (data, { width, height }) =>
  sharp(data, { raw: { width, height, channels: 3 } }).modulate({ saturation: SATURATION }).png().toBuffer();

async function whole(painting) {
  const output = `${outputDir}/starry-night.webp`;
  const info = await sharp(painting)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 60, effort: 6 })
    .toFile(output);
  report(output, info);
}

async function phone(painting, village) {
  const { data, info } = await raw(sharp(painting).removeAlpha());
  const { data: litData } = await raw(sharp(village).removeAlpha());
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

  const sample = (data, x, y, channel) => {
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
        for (let c = 0; c < 3; c++) color[c] += sample(piece.lit ? litData : data, sx, sy, c) * weight;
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

const painted = await source();
const painting = await lift(painted);
await whole(painting);
await phone(painting, await lightBuildings(painted));
