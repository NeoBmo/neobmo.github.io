import type { ImageField } from "./image-field";
import { createGlyphAtlas, type GlyphAtlas } from "./glyph-atlas";
import { Heap } from "./heap";
import { GLYPH_STRIDE, createGlyphRenderer, type GlyphRenderer } from "./glyph-renderer";
import { Magnetism } from "./magnetism";
import { EMPTY, GLYPHS, LOGO_INDEX, NOISE_INDEX, glyphFor } from "./glyphs";
import { clamp, createRandom, easeInOutCubic, easeOutCubic, lerp, smoothstep } from "./math";

/**
 * Seconds. Characters appear one by one, few at first and then many; each
 * travels, lands, and only then do colour and life arrive.
 */
const TIMING = {
  revealStart: 0.05,
  reveal: 1.4,
  departure: 0.6,
  stagger: 0.8,
  travel: 1.1,
  colorStart: 1.6,
  colorDuration: 0.9,
  lifeStart: 2.2,
  lifeDuration: 1,
  escapeStart: 2.6,
  escapeStagger: 6,
};
/**
 * Cuánto crece el caos al empezar: los caracteres aparecen en curva exponencial,
 * y al final del tramo llegan unas e⁶ ≈ 400 veces más rápido que al principio.
 */
const GROWTH = 6;

/**
 * Los que se escapan del cuadro hacia el negro: cuántos, como parte de las celdas de ese
 * margen; segundos que tarda cada viaje; y hasta dónde, en celdas, conservan color.
 */
const ESCAPE_DENSITY = 0.1;
const ESCAPE_SECONDS = [9, 20] as const;
const ESCAPE_COLOR = 7;
/** Un momento en el que ya están repartidos, para la pintura quieta. */
const ESCAPED = 200;
/** Celdas del borde del cuadro que se deshilachan, y cuántas faltan en la última. */
const FRAY = 3;
const FRAY_SHARE = 0.55;

/** Points per journey: a random origin, then a stroke that ends at home. */
const STROKE_STEPS = 18;
const POINTS = STROKE_STEPS + 2;
/** Share of the journey spent flying from the noise into the stroke. */
const SWEEP = 0.3;

/**
 * Tamaño máximo del cuadro del logo y su altura, como proporción de la pantalla.
 * El dibujo ocupa unos tres cuartos del ancho del cuadro y la mitad de su alto,
 * así que el cuadro puede pasar del ancho de un teléfono sin que el logo se corte.
 */
const LOGO_WIDTH = 1.1;
const LOGO_HEIGHT = 0.8;
const LOGO_TOP = 0.42;
/**
 * El logo del cierre: más pequeño y en la parte de arriba, entre el ruido.
 * Su dibujo acaba a esta altura de la pantalla, justo encima del título.
 */
const CLOSING_WIDTH = 0.8;
const CLOSING_HEIGHT = 0.6;
const CLOSING_BOTTOM = 0.4;
/** En el cierre, el ruido solo queda por encima de esta franja; debajo, negro. */
const CLOSING_QUIET = [0.34, 0.44] as const;
/**
 * Al volver a la pintura, hasta qué punto del camino esperan los últimos en
 * empezar: con 0,6, cada carácter tarda el 40 % del recorrido en llegar.
 */
const GALLERY_SPREAD = 0.6;
/** Parte de la disolución que dura el viaje de cada carácter hasta el logo. */
const LOGO_TRAVEL = 0.6;
/** Lo mismo al trazar una figura: más corto, para que se vea el orden del trazo. */
const FORM_TRAVEL = 0.4;
/** Qué tan rápido se alcanza un cambio que empezó a mitad de otro, por segundo. */
const CARRY_FADE = 5;
/** Curvatura del viaje: sale siguiendo su pincelada antes de ir al logo. */
const LOGO_ARC = 0.25;
/**
 * El logo es «\|°». Hasta estas fracciones de su ancho llegan la barra inclinada
 * y la barra vertical; el resto es el círculo.
 */
const LOGO_SLASH_END = 0.42;
const LOGO_BAR_END = 0.6;
/** El círculo: su centro y sus dos radios, como fracción del cuadro del logo (`logo.svg`). */
const LOGO_RING = { x: 376.9 / 500, y: 185.8 / 500, outer: 41 / 500, inner: 24.5 / 500 };

/** Lo menos y lo más que mide la letra del dibujo de una escena, respecto a la normal. */
const SYMBOL_MIN_SCALE = 0.8;
const SYMBOL_MAX_SCALE = 2.2;
/**
 * Los caracteres se dibujan una vez al doble de tamaño: así los símbolos, que los
 * amplían, siguen nítidos.
 */
const ATLAS_DETAIL = 2;

/** Celdas que arrastra el scroll a máxima velocidad. */
const SWAY_CELLS = 1.6;

/**
 * Ruido de fondo: caracteres sueltos que llenan el negro y de los que salen las
 * figuras. Cuánto se aleja cada uno de su sitio al vagar, en alturas de celda.
 */
const AMBIENT_DRIFT = 1.4;
/**
 * Profundidad: cada carácter del ruido está a una distancia, y el scroll lo
 * desplaza más cuanto más cerca está. Los cercanos se ven mayores y más claros.
 * Parte del scroll que recorre el más lejano y el más cercano.
 */
const DEPTH_FAR = 0.12;
const DEPTH_NEAR = 0.7;
/** Tamaño del más lejano y del más cercano, respecto al normal. */
const DEPTH_SCALE = [0.8, 1.25] as const;
/**
 * Opacidad del más lejano y del más cercano, en horizontal y en vertical. En blanco
 * sobre negro, 0,25 da un contraste de 2:1, el mínimo para distinguirlo.
 */
const DEPTH_ALPHA_WIDE = [0.25, 0.62] as const;
const DEPTH_ALPHA_TALL = [0.28, 0.66] as const;
/** Solo unos pocos están muy cerca: si brillaran muchos, volverían a verse iguales. */
const DEPTH_ALPHA_CURVE = 2.4;
/** Ningún carácter del fondo baja de este tamaño de letra, en píxeles. */
const MIN_SIZE = 10;
/** Letra más pequeña de la rejilla: en un teléfono, mayor. */
const FONT_MIN_WIDE = 10.5;
const FONT_MIN_TALL = 11;
/**
 * Cuánto se corre cada capa, en alturas de celda, con el ratón en el borde de la
 * pantalla: lo cercano más que lo lejano y las figuras, entre medias.
 */
const LEAN_FAR = 0.25;
const LEAN_NEAR = 1.8;
const LEAN_SHAPE = 0.6;
/**
 * Junto al borde por el que un carácter da la vuelta, el ruido se apaga: así el
 * salto no se ve, tampoco si lo pilla de camino a una figura. En alturas de celda.
 */
const SEAM_BAND = 4;
/** Desde este punto del viaje a una figura, el carácter ya se ve aunque venga del borde. */
const SEAM_CLEAR = 0.8;
/** Distancia, en alturas de celda, a la que el ruido se apaga junto a una zona de calma. */
const CALM_MARGIN = 3;
/** Lo mismo junto a los caracteres de una figura: el ruido se le acerca más que al texto. */
const HALO_MARGIN = 2;
/** Valores por zona en la lista que recibe `calm`: izquierda, arriba, derecha, abajo y cuánto pesa (0–1). */
export const CALM_STRIDE = 5;

/**
 * Pulso de los símbolos con partes: cada parte se enciende a pleno blanco durante
 * este rato, una tras otra, como si la figura trabajara sola. En segundos.
 */
const PULSE_STEP = 0.9;
/** Parte del turno de cada parte que tarda en encenderse y en apagarse. */
const PULSE_FADE = 0.25;

/** En la caída: lo que tarda en soltarse el último y en verse todos por igual, en segundos. */
const FALL_STAGGER = 0.35;
const FALL_BRIGHTEN = 0.6;

/** El dibujo de una escena y, si las tiene, sus partes: fila, columna y ancho. */
export interface SymbolArt {
  art: readonly string[];
  parts?: readonly (readonly [number, number, number])[];
  /** Orden del trazo de cada celda; sin él, como se lee. */
  trace?: (row: number, col: number, rows: number, cols: number, char: string) => number;
  /** Dónde va cada celda, si no es en su sitio: `area` es el hueco, medido en celdas. */
  place?: (row: number, col: number, area: { rows: number; cols: number }) => readonly [number, number];
  /** Si flota mientras se mira, como el ruido. */
  floating?: boolean;
  /** Si no tiene dibujo: lo que haya en pantalla cae al suelo, y ahí se queda. */
  falling?: boolean;
  /** Hueco que le reserva la página, en píxeles y con su escena encajada: va en el centro. */
  slot: { left: number; top: number; width: number; height: number };
}

/** Una figura hecha de caracteres: el carácter `order[j]` va a la posición `j`. */
interface Formation {
  x: Float32Array;
  y: Float32Array;
  size: number;
  /** Carácter de cada posición. */
  glyph: Uint8Array;
  /** Tamaño de cada carácter respecto a su celda. */
  scale: number;
  /** Rectángulo que ocupa: izquierda, arriba, derecha y abajo. */
  box: readonly [number, number, number, number];
  /** Su silueta, para que el ruido la rodee de cerca. Sin ella, respeta el rectángulo entero. */
  halo?: Halo;
  /** Cuándo se traza cada posición: de 0, la primera, a 1. */
  turn: Float32Array;
  /** Parte a la que pertenece cada posición, desde 1; 0 si a ninguna. */
  part: Uint8Array;
  /** Cuántas partes tiene. */
  parts: number;
  /** Cuánto flota cada carácter alrededor de su posición, en píxeles. */
  drift: number;
  /** Si sus posiciones las decide la caída (`Heap`) y no un dibujo. */
  falls?: boolean;
}

/** Cuánto se apaga el ruido (0–1) alrededor de una figura, en una rejilla de puntos cada `step` píxeles. */
interface Halo {
  left: number;
  top: number;
  step: number;
  cols: number;
  rows: number;
  quiet: Float32Array;
}

export interface ConvergenceOptions {
  canvas: HTMLCanvasElement;
  fontFamily: string;
  seed?: number;
  /** Se llama cuando el navegador devuelve la tarjeta gráfica y hay que redibujar. */
  onRestore?: () => void;
  /** `false` fuerza Canvas 2D. */
  webgl?: boolean;
}

/** Lo que se ve en un fotograma. Las figuras van por su posición en `layout`: 0 es el logo. */
export type View =
  | { scene: "painting"; dissolve: number }
  | { scene: "gallery"; emerge: number }
  | { scene: "figures"; from: number; to: number; mix: number };

export interface Painting {
  field: ImageField;
  /** `contain` enseña el cuadro entero, con negro alrededor; `cover` llena la pantalla. */
  fit: "contain" | "cover";
}

/**
 * A field of characters that begins as noise and converges into an image,
 * each glyph following the image's own stroke directions on its way home.
 */
export class Convergence {
  private readonly renderer: GlyphRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly fontFamily: string;
  private readonly seed: number;
  private readonly colorLayer = document.createElement("canvas");

  private field!: ImageField;
  private fit: Painting["fit"] = "cover";
  private atlas!: GlyphAtlas;
  private width = 0;
  private height = 0;
  /** Lo que se ve con las barras del navegador: ahí se centran la pintura y el logo de la intro. */
  private safeHeight = 0;
  private gridX = 0;
  private gridY = 0;
  private cols = 0;
  private rows = 0;
  /** Cómo y dónde cae la pintura en la pantalla. */
  private cover = { scale: 1, x: 0, y: 0 };
  /** Las celdas que ocupa: primera columna y fila, y las siguientes a la última. */
  private frame = { left: 0, top: 0, right: 0, bottom: 0 };
  /** Desde este carácter, los que se escapan del cuadro; y lo lejos que llega cada uno. */
  private escaping = 0;
  private roam = new Float32Array(0);
  private restX = 0;
  private restY = 0;
  private restAlpha = 1;
  private restGlyph = EMPTY;

  private count = 0;
  private path = new Float32Array(0);
  private homeX = new Float32Array(0);
  private homeY = new Float32Array(0);
  private dirX = new Float32Array(0);
  private dirY = new Float32Array(0);
  private phase = new Float32Array(0);
  private appear = new Float32Array(0);
  private departure = new Float32Array(0);
  private noise = new Float32Array(0);
  private luminance = new Float32Array(0);
  private angle = new Float32Array(0);
  private coherence = new Float32Array(0);
  private inLogo = new Uint8Array(0);
  private logoX = new Float32Array(0);
  private logoY = new Float32Array(0);
  private logoGlyph = new Uint8Array(0);
  private logoDelay = new Float32Array(0);
  private fade = new Float32Array(0);
  private order = new Uint32Array(0);
  private formations: Formation[] = [];
  // Los primeros `alive` caracteres de `order` nunca desaparecen: cuando ninguna
  // figura los usa, vagan como ruido alrededor de su sitio.
  private alive = 0;
  private ambient = new Uint8Array(0);
  private ambientX = new Float32Array(0);
  private ambientY = new Float32Array(0);
  private zones: Float32Array = new Float32Array(0);
  private zoneCount = 0;
  // Cuánto ha bajado el visitante, y lo cerca (0–1) que está el último carácter
  // de ruido calculado.
  private travel = 0;
  private near = 0;
  // Mientras el logo se deshace, el ruido va apareciendo (0–1); en el cierre, la
  // parte de abajo se queda en negro (0–1). Fuera de esos tramos, -1 y 0.
  private emerging = -1;
  private closing = 0;
  // El reloj del fotograma y cuánto falta para el blanco pleno: el pulso los usa.
  private clock = 0;
  private boost = 1;
  private depthScales: readonly [number, number] = DEPTH_SCALE;
  private depthAlphas: readonly [number, number] = DEPTH_ALPHA_WIDE;
  private leanX = 0;
  private leanY = 0;
  private shapeLeanX = 0;
  private shapeLeanY = 0;
  private pixelRatio = 1;
  // Lo lejos (0–1) que está ese mismo carácter del borde por el que da la vuelta.
  private seam = 1;
  // La figura que sale y la que entra: también apartan el ruido, cada una con su peso.
  private leaving: Formation = emptyFormation();
  private leavingWeight = 0;
  private arriving: Formation = emptyFormation();
  /** Cuánto se ha corrido cada figura en vertical, y las dos que están en juego. */
  private lifts: number[] = [];
  private leavingLift = 0;
  private arrivingLift = 0;
  private arrivingWeight = 0;
  // Lo que hace el visitante: el imán guarda cuánto se ha apartado cada carácter.
  private readonly magnet = new Magnetism();
  // En el entreacto no hay imán que los devuelva a su sitio: caen, y ese es su sitio.
  private readonly heap = new Heap();
  private falling = false;
  /** El montón se ve, aunque sea de salida: solo entonces se mueve y pide dibujar. */
  private heapInPlay = false;
  private handX = 0;
  private handY = 0;
  private handForce = 0;
  private step = 0;
  private sway = 0;
  private pushX = 0;
  private pushY = 0;
  // Las posiciones se devuelven aquí y no en un array: un objeto por carácter y
  // fotograma obliga al navegador a limpiar memoria a mitad de la animación.
  private atX = 0;
  private atY = 0;
  // La pose del carácter que se está dibujando: dónde, cuál, cómo se ve, cuánto tiene de
  // ruido y cuánto se inclina con la escena (0–1).
  private poseX = 0;
  private poseY = 0;
  private poseGlyph = EMPTY;
  private poseScale = 1;
  private poseAlpha = 1;
  private poseWild = 0;
  private poseLean = 0;
  private poseTurn = 0;
  // Lo que comparte todo el fotograma: color de la pintura, su respiración y el parpadeo.
  private color = 0;
  private life = 0;
  private flicker = 0;
  // Lista de caracteres del fotograma: el dibujo la recibe entera, de una vez.
  private batch = new Float32Array(0);
  private opacity = 1;
  /** Caracteres del último dibujo. */
  drawn = 0;
  // El relevo: si un cambio empieza a mitad de otro, lo que separa a cada carácter de su
  // nuevo camino, que se cierra a medida que `carry` baja de 1 a 0.
  private grabbing = false;
  private opening = false;
  private carry = 0;
  private reach = 0;
  private sketch = 0;
  private lastX = new Float32Array(0);
  private lastY = new Float32Array(0);
  private lastAlpha = new Float32Array(0);
  private lastSeen = new Int32Array(0);
  private lastGlyph = new Uint8Array(0);
  private lastScale = new Float32Array(0);
  // Cómo se veía cada uno al empezar a caer.
  private dropAlpha = new Float32Array(0);
  private dropScale = new Float32Array(0);
  private carryX = new Float32Array(0);
  private carryY = new Float32Array(0);
  private carryAlpha = new Float32Array(0);
  // Cuánto se ha soltado la figura en el ruido (0–1), sin cambiar de escena.
  private loose = 0;

  constructor({ canvas, fontFamily, seed = 1890, onRestore = () => {}, webgl }: ConvergenceOptions) {
    this.renderer = createGlyphRenderer(canvas, onRestore, webgl);
    this.canvas = canvas;
    this.fontFamily = fontFamily;
    this.seed = seed;
  }

  /** Si dibuja la tarjeta gráfica. */
  get accelerated() {
    return this.renderer.accelerated;
  }

  layout(
    width: number,
    height: number,
    pixelRatio: number,
    painting: Painting,
    logo: HTMLImageElement,
    /** Agranda los caracteres: menos que dibujar en equipos que no llegan. */
    glyphScale = 1,
    /** Arte ASCII de cada escena que sigue al horizonte, en orden. */
    symbols: readonly SymbolArt[] = [],
    portrait = false,
    /** Altura que se ve con las barras del navegador a la vista. */
    safeHeight = height,
    /** Cuántos caracteres de ruido hay, como parte de las celdas de la pantalla. */
    density = 0.05,
  ) {
    this.field = painting.field;
    this.fit = painting.fit;
    this.width = width;
    this.height = height;
    this.safeHeight = safeHeight;
    this.pixelRatio = pixelRatio;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);

    // Más pequeña satura las pantallas pequeñas: más caracteres que dibujar y menos pintura.
    const smallest = portrait ? FONT_MIN_TALL : FONT_MIN_WIDE;
    const fontSize = Math.round(clamp(width / 120, smallest, 14) * glyphScale * 2) / 2;
    this.depthScales = [Math.max(DEPTH_SCALE[0], MIN_SIZE / fontSize), DEPTH_SCALE[1]];
    this.depthAlphas = portrait ? DEPTH_ALPHA_TALL : DEPTH_ALPHA_WIDE;
    this.atlas = createGlyphAtlas(fontSize, pixelRatio * ATLAS_DETAIL, this.fontFamily);
    const { cellWidth, cellHeight } = this.atlas;

    this.cols = Math.ceil(width / cellWidth);
    this.rows = Math.ceil(height / cellHeight);
    this.gridX = (width - this.cols * cellWidth) / 2;
    this.gridY = (height - this.rows * cellHeight) / 2;

    const { width: iw, height: ih } = this.field;
    const whole = this.fit === "contain";
    const scale = whole ? Math.min(width / iw, safeHeight / ih) : Math.max(width / iw, height / ih);
    const middle = (safeHeight - ih * scale) / 2;
    this.cover = {
      scale,
      x: (width - iw * scale) / 2,
      // Centrada en lo que siempre se ve; si llena la pantalla, sin dejar hueco abajo.
      y: whole ? middle : Math.max(height - ih * scale, middle),
    };
    const column = (x: number) => clamp(Math.round((x - this.gridX) / cellWidth), 0, this.cols);
    const line = (y: number) => clamp(Math.round((y - this.gridY) / cellHeight), 0, this.rows);
    this.frame = {
      left: column(this.cover.x),
      top: line(this.cover.y),
      right: column(this.cover.x + iw * scale),
      bottom: line(this.cover.y + ih * scale),
    };

    this.populate(this.sampleCells());
    this.magnet.reset(this.noise, cellHeight);
    this.buildFormations(logo, symbols, pixelRatio, density);
    this.renderer.setup({
      width,
      height,
      pixelRatio,
      atlas: this.atlas,
      paint: this.colorLayer,
      grid: {
        x: this.gridX,
        y: this.gridY,
        width: this.cols * cellWidth,
        height: this.rows * cellHeight,
      },
    });
  }

  /**
   * Fija cómo altera el visitante el próximo dibujo, que llega `seconds` después del
   * anterior: `force` (0–1) atrae los caracteres hacia el puntero y `sway` (-1 a 1)
   * los arrastra con el scroll.
   */
  disturb(pointerX: number, pointerY: number, force: number, sway: number, seconds: number) {
    this.magnet.aim(pointerX, pointerY, force);
    this.handX = pointerX;
    this.handY = pointerY;
    this.handForce = force;
    this.sway = sway;
    this.step = seconds;
    this.carry *= Math.exp(-seconds * CARRY_FADE);
    if (this.carry < 0.004) this.carry = 0;
  }

  /** Expulsa a los caracteres que rodean a (x, y), como un imán al revés. */
  repel(x: number, y: number) {
    if (this.falling) this.heap.blast(x, y);
    else this.magnet.blast(x, y);
  }

  /** Sacude lo caído con un tirón en m/s, hacia la derecha y hacia abajo. El resto no se entera. */
  shake(x: number, y: number) {
    if (this.falling) this.heap.shake(x, y);
  }

  /** Fija dónde está el suelo: el borde de lo que se ve, aunque el lienzo siga por debajo. */
  ground(y: number) {
    this.heap.stand(Math.min(y, this.height));
  }

  /** Queda desorden por reconstruir: hay que seguir dibujando a pleno ritmo. */
  get restless() {
    return this.magnet.restless || (this.heapInPlay && this.heap.awake) || this.carry > 0;
  }

  /** Inclina la escena (-1 a 1 en cada eje): cada capa se corre según su distancia. */
  lean(x: number, y: number) {
    this.leanX = -x * this.atlas.cellHeight;
    this.leanY = -y * this.atlas.cellHeight;
    // En píxeles enteros de pantalla, como las figuras: si no, aparecen rayas.
    this.shapeLeanX = Math.round(this.leanX * LEAN_SHAPE * this.pixelRatio) / this.pixelRatio;
    this.shapeLeanY = Math.round(this.leanY * LEAN_SHAPE * this.pixelRatio) / this.pixelRatio;
  }

  /** Fija cuánto ha bajado el visitante, en píxeles: el ruido se desplaza con ello. */
  drift(scroll: number) {
    this.travel = scroll;
  }

  /**
   * Fija dónde se apaga el ruido de fondo: los rectángulos de texto de la página,
   * en píxeles del lienzo.
   */
  calm(zones: Float32Array, count: number) {
    this.zones = zones;
    this.zoneCount = count;
  }

  /**
   * Suelta la figura de la escena (0–1): sus caracteres vuelven a vagar con el
   * ruido, y al bajar a 0 se rearma donde estaba.
   */
  loosen(amount: number) {
    this.loose = amount;
  }

  /** Lo que ocupa a lo ancho la figura `index`, en píxeles. */
  spanOf(index: number) {
    const { box } = this.formations[index];
    return box[2] > box[0] ? box[2] - box[0] : 0;
  }

  /** Corre la figura `index` en vertical, en píxeles: así viaja con el texto de su escena. */
  lift(index: number, pixels: number) {
    this.lifts[index] = Math.round(pixels * this.pixelRatio) / this.pixelRatio;
  }

  /**
   * Dibuja un fotograma. Es el único bucle del motor: `poseIntro`, `poseGallery` y
   * `poseFigure` dicen dónde va cada carácter; lo demás (relevo, inclinación, imán) es
   * igual para todos.
   * `still` la deja quieta, con la pintura ya formada.
   */
  render(view: View, time: number, still = false) {
    const { batch, order, magnet } = this;
    const figures = view.scene === "figures";
    const stirred = !still && this.stir();
    const total = this.stage(view, time, still);
    let filled = 0;

    for (let k = 0; k < total; k++) {
      // Las figuras reparten sus posiciones en un orden barajado; la pintura, en el suyo.
      const n = figures ? order[k] : k;
      const seen =
        view.scene === "painting"
          ? this.poseIntro(n, view.dissolve, time, still)
          : view.scene === "gallery"
            ? this.poseGallery(n, view.emerge, time)
            : this.poseFigure(n, k, view.mix, time);
      if (!seen) continue;

      if (!still) this.carryOn(n);
      let alpha = this.poseAlpha;
      if (alpha < 0.01) continue;
      let x = this.poseX + this.shapeLeanX * this.poseLean;
      let y = this.poseY + this.shapeLeanY * this.poseLean;
      let glyph = this.poseGlyph;

      if (stirred && !this.falling) {
        // La pintura se corre a lo largo de su pincelada, como si el scroll moviera el
        // pincel. Las figuras no tienen: el scroll las arrastra en vertical.
        this.pushAt(x, y, n, figures ? 0 : this.dirX[n], figures ? -1 : this.dirY[n]);
        x += this.pushX;
        y += this.pushY;
        if (magnet.scrambled) {
          glyph = this.ambientGlyph(n, time);
          if (this.poseWild > 0) alpha = Math.min(alpha, lerp(1, this.clearAt(x, y), this.poseWild));
        }
      }

      if (glyph === EMPTY) continue;
      batch[filled++] = x;
      batch[filled++] = y;
      batch[filled++] = glyph;
      batch[filled++] = this.poseScale;
      batch[filled++] = alpha;
      batch[filled++] = this.poseTurn;
    }

    this.drawn = filled / GLYPH_STRIDE;
    this.renderer.draw(batch, this.drawn, this.color, this.opacity);
  }

  /** Prepara el fotograma y devuelve cuántos caracteres hay que recorrer. */
  private stage(view: View, time: number, still: boolean) {
    this.clock = time;
    this.flicker = Math.floor(time * 12);
    // Sin figuras de por medio, el ruido solo respeta el texto de la página.
    this.emerging = -1;
    this.closing = 0;
    this.leavingWeight = 0;
    this.arrivingWeight = 0;
    this.poseTurn = 0;

    if (view.scene !== "figures") {
      this.falling = false;
      this.heapInPlay = false;
      this.follow(this.count);
      if (view.scene === "gallery") {
        // El color llega con la figura: mientras es ruido, apenas se tiñe.
        this.color = view.emerge;
      } else {
        const tint = still ? 1 : easeInOutCubic(clamp((time - TIMING.colorStart) / TIMING.colorDuration));
        this.color = tint * (1 - view.dissolve);
        this.life = still ? 0 : smoothstep(TIMING.lifeStart, TIMING.lifeStart + TIMING.lifeDuration, time);
      }
      return this.count;
    }

    const last = this.formations.length - 1;
    const from = clamp(view.from, 0, last);
    const to = clamp(view.to, 0, last);
    const { mix } = view;
    this.color = 0;
    this.leaving = this.formations[from];
    // El suelo no se mueve con la página.
    this.leavingLift = this.leaving.falls ? 0 : (this.lifts[from] ?? 0);
    this.arriving = this.formations[to];
    this.arrivingLift = this.lifts[to] ?? 0;
    // Una figura suelta tampoco aparta el ruido: su hueco se llena.
    this.leavingWeight = (1 - mix) * (1 - this.loose);
    this.arrivingWeight = mix * (1 - this.loose);
    // Al salir del logo, el ruido aún no está: aparece mientras el logo se deshace.
    if (from === 0) this.emerging = mix;
    if (to === last) this.closing = from === last ? 1 : mix;
    else if (from === last) this.closing = 1 - mix;

    const size = Math.max(this.leaving.size, this.arriving.size, this.alive);
    const total = this.carry > 0 || this.grabbing ? Math.max(size, this.reach) : size;
    this.follow(size);
    if (this.arriving.falls && !this.falling) this.fall(total, time);
    this.falling = this.arriving.falls === true;
    // Al irse sigue cayendo lo que estuviera en el aire, pero ya sin mano que lo lleve.
    if (this.falling) this.heap.reach(this.handX, this.handY, this.handForce);
    this.heapInPlay = this.falling || this.leaving.falls === true;
    if (this.heapInPlay) this.heap.advance(this.step);
    return total;
  }

  /** Se va la gravedad que los sostenía: los `count` caracteres en juego caen desde donde estén. */
  private fall(count: number, time: number) {
    const { heap, magnet, arriving, leaving } = this;
    for (let j = 0; j < count; j++) {
      const n = this.order[j];
      const seen = this.lastSeen[n] === this.sketch - 1;
      magnet.drop(n);
      let x = this.lastX[n] + magnet.x;
      let y = this.lastY[n] + magnet.y;
      if (j < leaving.size) {
        x += this.shapeLeanX;
        y += this.shapeLeanY;
      }
      if (!seen) {
        // Al volver a medir la pantalla no hay un antes: caen desde el ruido o desde fuera.
        this.ambientAt(n, time);
        x = this.atX;
        y = j < this.alive ? this.atY : -this.fade[n] * this.height;
      }
      const glyph = seen ? this.lastGlyph[n] : EMPTY;
      arriving.glyph[j] = glyph === EMPTY ? this.tumbling(n) : glyph;
      this.dropAlpha[n] = seen ? this.lastAlpha[n] : 0;
      this.dropScale[n] = seen ? this.lastScale[n] : 1;
      // El sitio del que parten ya cuenta con el relevo que hubiera a medias.
      this.carryX[n] = this.carryY[n] = this.carryAlpha[n] = 0;
      heap.hang(j, x, y, this.fade[n] * FALL_STAGGER);
    }
    arriving.size = count;
    heap.drop(count);
  }

  /** Un carácter caído: está donde lo hayan dejado la gravedad, los golpes y el visitante. */
  private poseFallen(n: number, j: number) {
    const { heap, arriving } = this;
    if (j >= arriving.size) return false;
    const settled = smoothstep(0, FALL_BRIGHTEN, heap.age);
    this.poseX = heap.x[j];
    this.poseY = heap.y[j];
    this.poseGlyph = arriving.glyph[j];
    this.poseTurn = heap.turn[j];
    this.poseScale = lerp(this.dropScale[n], arriving.scale, settled);
    this.poseAlpha = lerp(this.dropAlpha[n], this.offText(this.poseX, this.poseY), settled);
    this.poseWild = 0;
    this.poseLean = 0;
    return true;
  }

  /**
   * La pintura: nace del ruido en la intro, respira y, con `dissolve` (0–1), pasa a ser
   * el logo. Funciona en ambos sentidos. Devuelve si el carácter `n` se ve.
   */
  private poseIntro(n: number, dissolve: number, time: number, still: boolean) {
    if (!still && time < this.appear[n]) return false;
    // Los caracteres que no forman el logo desaparecen uno a uno, sin
    // transparencia: el logo queda sobre negro.
    if (!this.inLogo[n] && dissolve > this.fade[n]) return false;
    this.poseScale = 1;
    this.poseAlpha = 1;
    this.poseWild = 0;
    this.poseLean = 0;

    const toLogo = this.inLogo[n] ? easeInOutCubic(clamp((dissolve - this.logoDelay[n]) / LOGO_TRAVEL)) : 0;
    if (toLogo > 0) {
      this.settle(n, still ? ESCAPED : time);
      this.logoPositionAt(n, toLogo);
      this.poseAlpha = lerp(this.restAlpha, 1, toLogo);
      this.poseGlyph = toLogo > 0.9 ? this.logoGlyph[n] : this.tumbling(n);
      // La pintura no se inclina y el logo sí: lo toma por el camino, sin salto al llegar.
      this.poseLean = toLogo;
      return true;
    }

    const progress = still ? 1 : easeInOutCubic(clamp((time - this.departure[n]) / TIMING.travel));
    if (progress < 1) {
      this.positionAt(n, progress);
      this.poseGlyph =
        progress > 0.9 ? glyphFor(this.luminance[n], this.angle[n], this.coherence[n]) : this.tumbling(n);
      return true;
    }
    this.settle(n, still ? ESCAPED : time);
    this.breathe(n, time, this.life);
    this.poseAlpha = this.restAlpha;
    return true;
  }

  /**
   * La pintura de vuelta, después de la intro: `emerge` (0–1) la forma desde el
   * ruido de fondo, sin pasar por el logo. Cada carácter del ruido viaja a su sitio
   * en la pintura; el resto aparece en el suyo, cada uno a su turno. En 0 se ve
   * exactamente el ruido de la primera parada, así que el paso no tiene costura.
   */
  private poseGallery(n: number, emerge: number, time: number) {
    const formed = easeInOutCubic(clamp((emerge - this.fade[n] * GALLERY_SPREAD) / (1 - GALLERY_SPREAD)));
    const wanders = this.ambient[n] === 1;
    if (!wanders && formed <= 0 && !(this.carry > 0 && this.lastSeen[n] === this.sketch - 1)) return false;

    this.settle(n, time);
    this.breathe(n, time, formed);
    this.poseScale = 1;
    this.poseAlpha = formed * this.restAlpha;
    this.poseWild = 0;
    this.poseLean = 0;
    if (wanders) {
      this.ambientAt(n, time);
      this.poseX = lerp(this.atX, this.poseX, formed);
      this.poseY = lerp(this.atY, this.poseY, formed);
      this.poseScale = lerp(this.depthScale(), 1, formed);
      this.poseAlpha =
        lerp(this.depthAlpha() * this.clearAt(this.poseX, this.poseY), this.restAlpha, formed) *
        lerp(this.seam, 1, smoothstep(SEAM_CLEAR, 1, formed));
    }
    if (formed <= 0.9) this.poseGlyph = wanders && formed < 0.1 ? this.ambientGlyph(n, time) : this.tumbling(n);
    return true;
  }

  /**
   * De la figura `leaving` a la `arriving`, con el ruido alrededor: `mix` (0–1) dice por dónde va
   * y puede ir en ambos sentidos. `j` es la posición que le toca al carácter `n`.
   */
  private poseFigure(n: number, j: number, mix: number, time: number) {
    const { leaving, arriving, leavingLift, arrivingLift } = this;
    if (arriving.falls) return this.poseFallen(n, j);
    const lives = j < this.alive;
    const leaves = j < leaving.size;
    const arrives = j < arriving.size;
    this.poseAlpha = 1;
    // Lo que no es figura no se deja ver sobre el texto.
    this.poseWild = 0;

    if (lives && leaves !== arrives) {
      // Entra en la figura desde el ruido, o vuelve a él al salir.
      const formed = leaves
        ? 1 - easeInOutCubic(clamp((mix - this.logoDelay[n]) / LOGO_TRAVEL))
        : drawn(arriving.turn[j], mix);
      const shape = leaves ? leaving : arriving;
      this.poseWild = 1 - formed;
      this.ambientAt(n, time);
      this.poseX = lerp(this.atX, shape.x[j], formed);
      this.poseY = lerp(this.atY, shape.y[j] + (leaves ? leavingLift : arrivingLift), formed);
      this.poseScale = lerp(this.depthScale(), shape.scale, formed);
      this.poseAlpha =
        lerp(this.depthAlpha() * this.clearAt(this.poseX, this.poseY), 1, formed) *
        lerp(this.seam, 1, smoothstep(SEAM_CLEAR, 1, formed));
      if (formed > 0.9) {
        this.poseGlyph = shape.glyph[j];
        this.poseAlpha *= this.glow(shape, j);
      } else this.poseGlyph = formed < 0.1 ? this.ambientGlyph(n, time) : this.tumbling(n);
    } else if (lives && !leaves) {
      this.poseWild = 1;
      this.ambientAt(n, time);
      this.poseX = this.atX;
      this.poseY = this.atY;
      this.poseAlpha = this.depthAlpha() * this.clearAt(this.atX, this.atY) * this.seam * this.presence(n);
      this.poseGlyph = this.ambientGlyph(n, time);
      this.poseScale = this.depthScale();
    } else if (leaves && arrives) {
      const local = drawn(arriving.turn[j], mix);
      this.poseX = lerp(leaving.x[j], arriving.x[j], local);
      this.poseY = lerp(leaving.y[j] + leavingLift, arriving.y[j] + arrivingLift, local);
      this.poseScale = lerp(leaving.scale, arriving.scale, local);
      if (local < 0.1) {
        this.poseGlyph = leaving.glyph[j];
        this.poseAlpha = this.glow(leaving, j);
      } else if (local > 0.9) {
        this.poseGlyph = arriving.glyph[j];
        this.poseAlpha = this.glow(arriving, j);
      } else this.poseGlyph = this.tumbling(n);
      // De camino pasa por detrás del texto, no por encima.
      if (local < 1) this.poseAlpha *= lerp(this.offText(this.poseX, this.poseY), 1, smoothstep(0.9, 1, local));
    } else if (leaves) {
      this.poseX = leaving.x[j];
      this.poseY = leaving.y[j] + leavingLift;
      this.poseGlyph = leaving.glyph[j];
      this.poseScale = leaving.scale;
      this.poseAlpha =
        mix > this.fade[n] ? 0 : this.glow(leaving, j) * (mix > 0 ? this.offText(this.poseX, this.poseY) : 1);
    } else if (arrives) {
      this.poseX = arriving.x[j];
      this.poseY = arriving.y[j] + arrivingLift;
      this.poseGlyph = arriving.glyph[j];
      this.poseScale = arriving.scale;
      this.poseAlpha = drawn(arriving.turn[j], mix) < 0.5 ? 0 : this.glow(arriving, j);
    } else {
      // Era de una figura que ya no está en juego: se apaga donde se quedó.
      // Ese sitio ya cuenta con el relevo: sumarlo otra vez lo sacaría de la pantalla.
      this.carryX[n] = this.carryY[n] = 0;
      this.poseX = this.lastX[n];
      this.poseY = this.lastY[n];
      this.poseGlyph = this.tumbling(n);
      this.poseScale = arriving.scale;
      this.poseAlpha = 0;
    }

    if (leaves || arrives) {
      this.float(n, lerp(leaves ? leaving.drift : 0, arrives ? arriving.drift : 0, mix), time);
      if (this.loose > 0) this.letGo(n, lives, time);
    }
    this.poseLean = 1 - this.poseWild;
    if (leaving.falls) {
      // Se levantan tumbados y se enderezan por el camino.
      this.poseLean *= mix;
      const turn = leaves ? this.heap.turn[j] : 0;
      this.poseTurn = Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - smoothstep(0, 0.7, mix));
    }
    return true;
  }

  /** Mece al carácter `n` de una figura que flota, hasta `reach` píxeles. */
  private float(n: number, reach: number, time: number) {
    if (reach <= 0) return;
    const seed = this.noise[n];
    this.poseX += Math.sin(time * (0.3 + seed * 0.5) + seed * 40) * reach;
    this.poseY += Math.cos(time * (0.25 + seed * 0.4) + seed * 71) * reach;
  }

  /** Suelta en el ruido al carácter `n` de una figura, según lo suelta que esté (`loosen`). */
  private letGo(n: number, lives: boolean, time: number) {
    const free = easeInOutCubic(clamp((this.loose - this.logoDelay[n]) / LOGO_TRAVEL));
    if (!lives) {
      this.poseAlpha *= 1 - free;
      return;
    }
    this.poseWild = lerp(this.poseWild, 1, free);
    this.ambientAt(n, time);
    this.poseX = lerp(this.poseX, this.atX, free);
    this.poseY = lerp(this.poseY, this.atY, free);
    this.poseScale = lerp(this.poseScale, this.depthScale(), free);
    this.poseAlpha = lerp(
      this.poseAlpha,
      this.depthAlpha() * this.clearAt(this.poseX, this.poseY) * this.seam,
      free,
    );
    if (free > 0.9) this.poseGlyph = this.ambientGlyph(n, time);
    else if (free > 0.1) this.poseGlyph = this.tumbling(n);
  }

  /** Mientras viaja, un carácter no para de cambiar. */
  private tumbling(n: number) {
    return NOISE_INDEX[(this.flicker + ((this.noise[n] * 997) | 0)) % NOISE_INDEX.length];
  }

  /**
   * El próximo dibujo no continúa al anterior: cada carácter partirá de donde está y
   * alcanzará su nuevo camino en un momento, sin salto.
   */
  carryOver() {
    this.grabbing = true;
  }

  /** Abre un fotograma en el que se apunta dónde queda cada uno de los `size` caracteres. */
  private follow(size: number) {
    this.sketch++;
    if (this.grabbing) this.carry = 1;
    // Mientras dura el relevo siguen contando los de la figura que se fue.
    this.reach = this.carry > 0 ? Math.max(this.reach, size) : size;
    this.opening = this.grabbing;
    this.grabbing = false;
  }

  /** Si hubo un relevo, deja al carácter `n` de camino entre donde estaba y su pose. */
  private carryOn(n: number) {
    if (this.opening) {
      const seen = this.lastSeen[n] === this.sketch - 1;
      this.carryX[n] = seen ? this.lastX[n] - this.poseX : 0;
      this.carryY[n] = seen ? this.lastY[n] - this.poseY : 0;
      this.carryAlpha[n] = (seen ? this.lastAlpha[n] : 0) - this.poseAlpha;
    }
    if (this.carry > 0) {
      this.poseX += this.carryX[n] * this.carry;
      this.poseY += this.carryY[n] * this.carry;
      this.poseAlpha += this.carryAlpha[n] * this.carry;
    }
    this.lastX[n] = this.poseX;
    this.lastY[n] = this.poseY;
    this.lastAlpha[n] = this.poseAlpha;
    this.lastSeen[n] = this.sketch;
    this.lastGlyph[n] = this.poseGlyph;
    this.lastScale[n] = this.poseScale;
  }

  /**
   * Deja en `restX`, `restY` y `restAlpha` el sitio del carácter `n` con la pintura
   * formada. Los que se escapan esperan su turno en el borde, se alejan y vuelven a
   * empezar. Pierden el color por dónde están: lo da `sampleCells`.
   */
  private settle(n: number, time: number) {
    this.restX = this.homeX[n];
    this.restY = this.homeY[n];
    this.restAlpha = 1;
    if (n < this.escaping) return;
    const seed = this.noise[n];
    const elapsed = Math.max(0, time - TIMING.escapeStart - this.phase[n] * TIMING.escapeStagger);
    const trips = elapsed / lerp(ESCAPE_SECONDS[0], ESCAPE_SECONDS[1], seed);
    const along = trips % 1;
    const far = along * this.roam[n];
    const sway = Math.sin(time * 0.5 + seed * 40) * this.atlas.cellWidth * along;
    this.restX += this.dirX[n] * far - this.dirY[n] * sway;
    this.restY += this.dirY[n] * far + this.dirX[n] * sway;
    // Acaban como el ruido de fondo: más tenues, y se apagan antes de volver al borde.
    const back = trips < 1 ? 1 : smoothstep(0, 0.06, along);
    this.restAlpha = back * (1 - smoothstep(0.7, 1, along)) * lerp(1, DEPTH_ALPHA_WIDE[1], along);
    this.restGlyph =
      far < this.atlas.cellHeight ? glyphFor(this.luminance[n], this.angle[n], this.coherence[n]) : EMPTY;
    if (this.restGlyph === EMPTY) this.restGlyph = this.ambientGlyph(n, time);
  }

  /**
   * La pintura respira a lo largo de su pincelada, tanto como diga `life` (0–1). Parte
   * del sitio que dejó `settle`.
   */
  private breathe(n: number, time: number, life: number) {
    const wave = life > 0 ? Math.sin(this.phase[n] - time * 1.4) * life : 0;
    const drift = wave * 0.2 * this.atlas.cellWidth;
    this.poseX = this.restX + this.dirX[n] * drift;
    this.poseY = this.restY + this.dirY[n] * drift;
    this.poseGlyph =
      n < this.escaping
        ? glyphFor(this.luminance[n] + wave * 0.09 * this.coherence[n], this.angle[n], this.coherence[n])
        : this.restGlyph;
  }

  /** Si el visitante altera este fotograma, lo abre en el imán. */
  private stir() {
    if (this.sway === 0 && !this.magnet.active) return false;
    this.magnet.begin(this.step);
    return true;
  }

  /**
   * Calcula en `pushX`/`pushY` cuánto se mueve el carácter `n`, cuyo sitio es (x, y):
   * el scroll lo arrastra sobre el eje dado y el imán lo atrae o lo expulsa.
   */
  private pushAt(x: number, y: number, n: number, axisX: number, axisY: number) {
    const drift = this.sway * (0.4 + this.noise[n]) * this.atlas.cellWidth * SWAY_CELLS;
    this.magnet.move(n, x, y);
    this.pushX = axisX * drift + this.magnet.x;
    this.pushY = axisY * drift + this.magnet.y;
  }

  /** Fija la opacidad del próximo dibujo, para que el texto de encima se lea. */
  dim(alpha: number) {
    this.opacity = alpha;
    // Lo que falta para el blanco pleno depende de cuánto esté atenuado el lienzo.
    this.boost = 1 / Math.max(alpha, 0.01);
  }

  /**
   * Cuánto más brilla la posición `j` de una figura: sus partes se encienden por
   * turnos y, mientras una está encendida, llega al blanco pleno.
   */
  private glow(shape: Formation, j: number) {
    const part = shape.part[j];
    if (!part) return 1;
    // En qué punto del turno de esta parte va el pulso: de 0 a 1 mientras le toca.
    const turn = (((this.clock / PULSE_STEP - (part - 1)) % shape.parts) + shape.parts) % shape.parts;
    if (turn >= 1) return 1;
    const lit = smoothstep(0, PULSE_FADE, turn) * (1 - smoothstep(1 - PULSE_FADE, 1, turn));
    return lerp(1, this.boost, lit);
  }

  /**
   * Deja en `atX`/`atY` dónde vaga ahora el carácter `n` cuando es ruido, y en
   * `near` lo cerca que está.
   */
  private ambientAt(n: number, time: number) {
    const reach = this.atlas.cellHeight * AMBIENT_DRIFT;
    const seed = this.noise[n];
    // El orden barajado reparte las distancias por toda la pantalla.
    this.near = this.logoDelay[n] / (1 - LOGO_TRAVEL);
    // El scroll lo sube según su distancia; al salir por arriba vuelve por abajo,
    // fuera de la vista, así que el viaje no se acaba.
    const margin = reach + this.atlas.cellHeight;
    const span = this.height + margin * 2;
    const risen = this.ambientY[n] - this.travel * lerp(DEPTH_FAR, DEPTH_NEAR, this.near);
    const along = (((risen + margin) % span) + span) % span;
    const wrapped = along - margin;
    this.seam = smoothstep(0, margin + this.atlas.cellHeight * SEAM_BAND, Math.min(along, span - along));
    // Dos ritmos distintos por eje: el vaivén no se repite a la vista.
    const layer = lerp(LEAN_FAR, LEAN_NEAR, this.near);
    this.atX = this.ambientX[n] + Math.sin(time * (0.2 + seed * 0.3) + seed * 40) * reach + this.leanX * layer;
    this.atY = wrapped + Math.cos(time * (0.15 + seed * 0.25) + seed * 71) * reach + this.leanY * layer;
  }

  /**
   * Cuánto se ve el carácter de ruido `n` mientras el logo se deshace: cada uno
   * aparece en su momento, así que el ruido llena la pantalla poco a poco.
   */
  private presence(n: number) {
    if (this.emerging < 0) return 1;
    const from = this.fade[n] * 0.7;
    return smoothstep(from, from + 0.3, this.emerging);
  }

  /**
   * Brillo del último carácter de ruido calculado, según lo cerca que está. Se ve
   * igual esté como esté atenuado el lienzo entero.
   */
  private depthAlpha() {
    return lerp(this.depthAlphas[0], this.depthAlphas[1], this.near ** DEPTH_ALPHA_CURVE) * this.boost;
  }

  /** Tamaño de ese mismo carácter, según lo cerca que está. */
  private depthScale() {
    return lerp(this.depthScales[0], this.depthScales[1], this.near);
  }

  /** Cada carácter del ruido cambia a su ritmo, de vez en cuando. */
  private ambientGlyph(n: number, time: number) {
    const seed = this.noise[n];
    return NOISE_INDEX[(Math.floor(time * (0.3 + seed) + seed * 13) + ((seed * 997) | 0)) % NOISE_INDEX.length];
  }

  /**
   * Cuánto ruido cabe en (x, y): 1 en campo abierto, 0 dentro de una zona de
   * calma (texto o figura) y un degradado en su borde.
   */
  private clearAt(x: number, y: number) {
    const margin = this.atlas.cellHeight * CALM_MARGIN;
    let quiet = Math.max(
      this.leavingWeight * around(this.leaving, x, y - this.leavingLift, margin),
      this.arrivingWeight * around(this.arriving, x, y - this.arrivingLift, margin),
    );
    // En el cierre, de la franja hacia abajo queda en negro: el ruido se queda arriba.
    quiet = Math.max(
      quiet,
      this.closing * smoothstep(this.height * CLOSING_QUIET[0], this.height * CLOSING_QUIET[1], y),
    );
    return Math.min(1 - quiet, this.offText(x, y));
  }

  /** Lo mismo, pero solo por el texto de la página: 0 encima de él. */
  private offText(x: number, y: number) {
    const { zones } = this;
    const margin = this.atlas.cellHeight * CALM_MARGIN;
    let quiet = 0;
    for (let z = 0; z < this.zoneCount * CALM_STRIDE && quiet < 1; z += CALM_STRIDE) {
      const aside = Math.max(zones[z] - x, x - zones[z + 2], 0);
      const apart = Math.max(zones[z + 1] - y, y - zones[z + 3], 0);
      if (aside >= margin || apart >= margin) continue;
      // En línea recta, y no por ejes: así las esquinas quedan redondas y no se ve una caja.
      quiet = Math.max(quiet, zones[z + 4] * (1 - smoothstep(0, margin, Math.hypot(aside, apart))));
    }
    return 1 - quiet;
  }

  /**
   * Averages the image over each cell; the browser does the filtering. Fuera del cuadro no
   * hay luz, y el color del borde se va al blanco: es el que toman los que se escapan.
   */
  private sampleCells() {
    const { cols, rows, cover, field } = this;
    const { cellWidth, cellHeight } = this.atlas;
    const layer = this.colorLayer;
    layer.width = cols;
    layer.height = rows;
    const context = layer.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("2D canvas is not available");

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      field.image,
      (this.gridX - cover.x) / cover.scale,
      (this.gridY - cover.y) / cover.scale,
      (cols * cellWidth) / cover.scale,
      (rows * cellHeight) / cover.scale,
      0, 0, cols, rows,
    );

    const pixels = context.getImageData(0, 0, cols, rows);
    const { data } = pixels;
    const luminance = new Float32Array(cols * rows).fill(NaN);
    const { left, top, right, bottom } = this.frame;
    for (let i = 0; i < luminance.length; i++) {
      const col = i % cols;
      const row = (i / cols) | 0;
      if (col < left || col >= right || row < top || row >= bottom) continue;
      const p = i * 4;
      luminance[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
      // Lift the palette so coloured glyphs keep their weight on pure black.
      const peak = Math.max(data[p], data[p + 1], data[p + 2], 1);
      const gain = Math.min(4, lerp(peak, 255, 0.9) / peak);
      data[p] = data[p] * gain;
      data[p + 1] = data[p + 1] * gain;
      data[p + 2] = data[p + 2] * gain;
    }
    for (let i = 0; i < luminance.length; i++) {
      if (!Number.isNaN(luminance[i])) continue;
      const col = i % cols;
      const row = (i / cols) | 0;
      const edgeCol = clamp(col, left, right - 1);
      const edgeRow = clamp(row, top, bottom - 1);
      const away = Math.hypot((col - edgeCol) * cellWidth, (row - edgeRow) * cellHeight);
      const pale = smoothstep(0, ESCAPE_COLOR * cellHeight, away);
      const edge = (edgeRow * cols + edgeCol) * 4;
      for (let c = 0; c < 3; c++) data[i * 4 + c] = lerp(data[edge + c], 255, pale);
      data[i * 4 + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);

    return normalize(luminance);
  }

  private populate(cells: Float32Array) {
    const { cols, rows } = this;
    const { cellWidth, cellHeight } = this.atlas;
    const random = createRandom(this.seed);
    const capacity = cols * rows;

    this.batch = new Float32Array(capacity * GLYPH_STRIDE);
    this.path = new Float32Array(capacity * POINTS * 2);
    this.homeX = new Float32Array(capacity);
    this.homeY = new Float32Array(capacity);
    this.dirX = new Float32Array(capacity);
    this.dirY = new Float32Array(capacity);
    this.phase = new Float32Array(capacity);
    this.appear = new Float32Array(capacity);
    this.departure = new Float32Array(capacity);
    this.noise = new Float32Array(capacity);
    this.luminance = new Float32Array(capacity);
    this.angle = new Float32Array(capacity);
    this.coherence = new Float32Array(capacity);
    this.roam = new Float32Array(capacity);

    const step = cellWidth * 1.4;
    const wavelength = cellWidth * 5;
    let n = 0;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const lum = cells[row * cols + col];
        if (Number.isNaN(lum) || random() < this.frayed(col, row)) continue;
        const hx = this.gridX + (col + 0.5) * cellWidth;
        const hy = this.gridY + (row + 0.5) * cellHeight;
        const fieldIndex = this.fieldIndex(hx, hy);
        const angle = this.field.angle[fieldIndex];
        const coherence = this.field.coherence[fieldIndex];
        if (glyphFor(lum, angle, coherence) === EMPTY) continue;

        this.homeX[n] = hx;
        this.homeY[n] = hy;
        this.luminance[n] = lum;
        this.angle[n] = angle;
        this.coherence[n] = coherence;
        this.dirX[n] = Math.cos(angle);
        this.dirY[n] = Math.sin(angle);
        this.phase[n] = (hx * this.dirX[n] + hy * this.dirY[n]) / wavelength;
        // Las llegadas siguen una curva exponencial: unos pocos caracteres y luego
        // una multitud.
        this.appear[n] =
          TIMING.revealStart + (Math.log1p(random() * Math.expm1(GROWTH)) / GROWTH) * TIMING.reveal;
        // Light leaves first: stars, then sky, then the village and cypress.
        this.departure[n] = Math.max(
          this.appear[n] + 0.2,
          TIMING.departure + ((1 - lum) * 0.7 + random() * 0.3) * TIMING.stagger,
        );
        this.noise[n] = random();
        this.trace(n, hx, hy, step, random);
        n++;
      }
    }

    this.escaping = n;
    this.count = this.release(n, cells, step, random);
  }

  /** Con qué probabilidad falta una celda del cuadro: solo en los bordes que dan al negro. */
  private frayed(col: number, row: number) {
    const { left, top, right, bottom } = this.frame;
    const depth = Math.min(
      left > 0 ? col - left : FRAY,
      right < this.cols ? right - 1 - col : FRAY,
      top > 0 ? row - top : FRAY,
      bottom < this.rows ? bottom - 1 - row : FRAY,
    );
    return depth < FRAY ? FRAY_SHARE * (1 - depth / FRAY) : 0;
  }

  /** Reparte por el borde del cuadro, desde el carácter `n`, los que se escapan al negro. */
  private release(n: number, cells: Float32Array, step: number, random: () => number) {
    const { cellWidth, cellHeight } = this.atlas;
    const { left, top, right, bottom } = this.frame;
    const sides = [
      { x: -1, y: 0, from: left, to: left, start: top, end: bottom, room: left * cellWidth },
      { x: 1, y: 0, from: right - 1, to: right - 1, start: top, end: bottom, room: (this.cols - right) * cellWidth },
      { x: 0, y: -1, from: left, to: right, start: top, end: top, room: top * cellHeight },
      { x: 0, y: 1, from: left, to: right, start: bottom - 1, end: bottom - 1, room: (this.rows - bottom) * cellHeight },
    ];
    for (const { x, y, from, to, start, end, room } of sides) {
      if (room < cellHeight * 2) continue;
      const edge = Math.max((to - from) * cellWidth, (end - start) * cellHeight);
      const amount = Math.round(((edge * room) / (cellWidth * cellHeight)) * ESCAPE_DENSITY);
      for (let k = 0; k < amount && n < this.homeX.length; k++, n++) {
        const col = Math.floor(lerp(from, to, random()));
        const row = Math.floor(lerp(start, end, random()));
        this.homeX[n] = this.gridX + (col + 0.5) * cellWidth;
        this.homeY[n] = this.gridY + (row + 0.5) * cellHeight;
        const field = this.fieldIndex(this.homeX[n], this.homeY[n]);
        this.angle[n] = this.field.angle[field];
        this.coherence[n] = this.field.coherence[field];
        this.luminance[n] = cells[row * this.cols + col];
        // Hacia fuera, cada uno algo desviado.
        const turn = Math.atan2(y, x) + (random() - 0.5) * 0.9;
        this.dirX[n] = Math.cos(turn);
        this.dirY[n] = Math.sin(turn);
        this.phase[n] = random();
        this.roam[n] = room * lerp(0.3, 1.1, random());
        this.appear[n] = TIMING.revealStart + (Math.log1p(random() * Math.expm1(GROWTH)) / GROWTH) * TIMING.reveal;
        this.departure[n] = Math.max(this.appear[n] + 0.2, TIMING.departure + random() * TIMING.stagger);
        this.noise[n] = random();
        this.trace(n, this.homeX[n], this.homeY[n], step, random);
      }
    }
    return n;
  }

  /** Walks the stroke field backwards from home to build the journey. */
  private trace(n: number, hx: number, hy: number, step: number, random: () => number) {
    const base = n * POINTS * 2;
    const path = this.path;
    path[base] = random() * this.width;
    path[base + 1] = random() * this.height;
    path[base + (POINTS - 1) * 2] = hx;
    path[base + (POINTS - 1) * 2 + 1] = hy;

    const sign = random() < 0.5 ? -1 : 1;
    let x = hx;
    let y = hy;
    let previousX = 0;
    let previousY = 0;

    for (let k = POINTS - 2; k >= 1; k--) {
      const angle = this.field.angle[this.fieldIndex(x, y)];
      let ux = Math.cos(angle) * sign;
      let uy = Math.sin(angle) * sign;
      if (ux * previousX + uy * previousY < 0) {
        ux = -ux;
        uy = -uy;
      }
      previousX = ux;
      previousY = uy;
      x -= ux * step;
      y -= uy * step;
      path[base + k * 2] = x;
      path[base + k * 2 + 1] = y;
    }
  }

  /**
   * Prepara las figuras en orden: el logo, ninguna (solo ruido), un símbolo por
   * escena y el logo del cierre.
   */
  private buildFormations(
    logo: HTMLImageElement,
    symbols: readonly SymbolArt[],
    pixelRatio: number,
    density: number,
  ) {
    const { count } = this;
    const random = createRandom(this.seed + 1);

    this.lastX = new Float32Array(count);
    this.lastY = new Float32Array(count);
    this.lastAlpha = new Float32Array(count);
    this.lastSeen = new Int32Array(count);
    this.lastGlyph = new Uint8Array(count);
    this.lastScale = new Float32Array(count);
    this.dropAlpha = new Float32Array(count);
    this.dropScale = new Float32Array(count);
    this.carryX = new Float32Array(count);
    this.carryY = new Float32Array(count);
    this.carryAlpha = new Float32Array(count);
    this.sketch = 1;
    this.carry = 0;
    this.reach = 0;
    this.grabbing = false;

    this.inLogo = new Uint8Array(count);
    this.logoX = new Float32Array(count);
    this.logoY = new Float32Array(count);
    this.logoGlyph = new Uint8Array(count);
    this.logoDelay = new Float32Array(count);
    this.fade = new Float32Array(count);

    for (let n = 0; n < count; n++) {
      this.logoDelay[n] = random() * (1 - LOGO_TRAVEL);
      this.fade[n] = 0.1 + random() * 0.8;
    }

    // El mismo orden en todas: los caracteres compartidos viajan de una figura a otra.
    this.order = Uint32Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
    }

    // El ruido de fondo: una parte de los caracteres, repartida por toda la pantalla.
    this.alive = Math.min(count, Math.round(this.cols * this.rows * density));
    this.ambient = new Uint8Array(count);
    this.ambientX = new Float32Array(count);
    this.ambientY = new Float32Array(count);
    // Algo más ancho que la pantalla: al correrse las capas, el borde no se vacía.
    const spill = this.atlas.cellHeight * LEAN_NEAR;
    for (let j = 0; j < this.alive; j++) {
      const n = this.order[j];
      this.ambient[n] = 1;
      this.ambientX[n] = random() * (this.width + spill * 2) - spill;
      this.ambientY[n] = random() * this.height;
    }

    const seeds = Float32Array.from(this.order, (n) => this.noise[n]);
    this.heap.reset(seeds, this.atlas.cellHeight, this.width, this.height);
    this.falling = false;
    this.heapInPlay = false;

    this.formations = [
      this.logoFormation(logo, this.safeHeight, LOGO_WIDTH, LOGO_HEIGHT, LOGO_TOP),
      emptyFormation(),
      ...symbols.map((symbol) =>
        symbol.falling ? this.heapFormation() : this.artFormation(symbol, pixelRatio),
      ),
      this.logoFormation(logo, this.height, CLOSING_WIDTH, CLOSING_HEIGHT, LOGO_TOP, CLOSING_BOTTOM),
    ];

    const [logoShape] = this.formations;
    for (let j = 0; j < logoShape.size; j++) {
      const n = this.order[j];
      this.inLogo[n] = 1;
      this.logoX[n] = logoShape.x[j];
      this.logoY[n] = logoShape.y[j];
      this.logoGlyph[n] = logoShape.glyph[j];
    }
  }

  /**
   * El logo en un cuadro de hasta `wide` × `tall` de una pantalla que mide `height`, a la altura `top`.
   * Con `bottom`, se coloca de modo que su dibujo acabe a esa altura.
   */
  private logoFormation(
    logo: HTMLImageElement,
    height: number,
    wide: number,
    tall: number,
    top: number,
    bottom?: number,
  ): Formation {
    const { width } = this;
    const { cellWidth, cellHeight } = this.atlas;
    const size = Math.min(width * wide, height * tall);
    const cols = Math.round(size / cellWidth);
    const rows = Math.round(size / cellHeight);
    // Sin logo cargado o sin espacio, la pintura se disuelve igual y llega la consola.
    if (!logo.naturalWidth || cols < 1 || rows < 1) return emptyFormation();

    const shape = this.maskFormation(cols, rows, 1, height, top, (context) => {
      context.drawImage(logo, 0, 0, cols, rows);
      // Con pocas celdas, el círculo de la imagen sale torcido o abierto: se traza aparte.
      const left = Math.floor(LOGO_BAR_END * cols);
      context.clearRect(left, 0, cols - left, rows);
      traceRing(cols, rows, (col, row) => context.fillRect(col, row, 1, 1));
    });
    if (bottom === undefined || shape.size < 1) return shape;
    // El dibujo no llena su cuadro: se mide dónde acaba de verdad y se desplaza.
    const shift = height * bottom - (shape.box[3] + this.atlas.cellHeight / 2);
    for (let j = 0; j < shape.size; j++) shape.y[j] += shift;
    return { ...shape, box: boxOf(shape.x, shape.y, shape.size) };
  }

  /** Convierte un dibujo de arte ASCII en figura: cada carácter ocupa su celda. */
  private artFormation(
    { art, slot, parts = [], trace = (row, col) => row * 1000 + col, place, floating }: SymbolArt,
    pixelRatio: number,
  ): Formation {
    const { count } = this;
    const rows = art.length;
    const cols = Math.max(0, ...art.map((line) => line.length));
    if (rows < 1 || cols < 1) return emptyFormation();

    // Crece o encoge hasta llenar su hueco, sin que sus caracteres dejen de leerse.
    const scale = clamp(
      Math.min(
        slot.width / (cols * this.atlas.cellWidth),
        slot.height / (rows * this.atlas.cellHeight),
      ),
      SYMBOL_MIN_SCALE,
      SYMBOL_MAX_SCALE,
    );
    const cellWidth = this.atlas.cellWidth * scale;
    const cellHeight = this.atlas.cellHeight * scale;
    // En píxeles enteros de pantalla: a medio píxel, dos caracteres vecinos pintan
    // la misma columna y aparece una raya entre ellos.
    const snap = (value: number) => Math.round(value * pixelRatio) / pixelRatio;
    const left = snap(slot.left + (slot.width - cols * cellWidth) / 2);
    const top = snap(slot.top + (slot.height - rows * cellHeight) / 2);

    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const glyph = new Uint8Array(count);
    const part = new Uint8Array(count);
    const keys = new Float32Array(count);
    const area = { rows: slot.height / cellHeight, cols: slot.width / cellWidth };
    let size = 0;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < art[row].length && size < count; col++) {
        const index = GLYPHS.indexOf(art[row][col]);
        if (index < 0) continue;
        const [atRow, atCol] = place?.(row, col, area) ?? [row, col];
        x[size] = left + (atCol + 0.5) * cellWidth;
        y[size] = top + (atRow + 0.5) * cellHeight;
        glyph[size] = index;
        keys[size] = trace(row, col, rows, cols, art[row][col]);
        part[size] =
          parts.findIndex(([at, from, wide]) => at === row && col >= from && col < from + wide) + 1;
        size++;
      }
    }

    const turn = turnsOf(keys, size);
    const drift = floating ? this.atlas.cellHeight * AMBIENT_DRIFT : 0;
    const shape = { x, y, size, glyph, turn, scale, part, parts: parts.length, drift };
    const box = boxOf(x, y, size);
    return { ...shape, box, halo: haloOf(shape, box, this.atlas.cellHeight) };
  }

  /** Una figura sin dibujo: sus posiciones son, en cada momento, las de los caracteres caídos. */
  private heapFormation(): Formation {
    return {
      ...emptyFormation(),
      x: this.heap.x,
      y: this.heap.y,
      glyph: new Uint8Array(this.count),
      turn: new Float32Array(this.count),
      part: new Uint8Array(this.count),
      falls: true,
    };
  }

  /** Convierte en celdas lo que `draw` pinta en una capa del tamaño de la figura. */
  private maskFormation(
    cols: number,
    rows: number,
    scale: number,
    height: number,
    topRatio: number,
    draw: (context: CanvasRenderingContext2D) => void,
  ): Formation {
    const { width, count } = this;
    const cellWidth = this.atlas.cellWidth * scale;
    const cellHeight = this.atlas.cellHeight * scale;
    const layer = document.createElement("canvas");
    layer.width = cols;
    layer.height = rows;
    const context = layer.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("2D canvas is not available");
    context.fillStyle = "#fff";
    draw(context);
    const { data } = context.getImageData(0, 0, cols, rows);

    const left = (width - cols * cellWidth) / 2;
    const top = (height - rows * cellHeight) * topRatio;
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const glyph = new Uint8Array(count);
    const keys = new Float32Array(count);
    let size = 0;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols && size < count; col++) {
        if (data[(row * cols + col) * 4 + 3] < 128) continue;
        x[size] = left + (col + 0.5) * cellWidth;
        y[size] = top + (row + 0.5) * cellHeight;
        // Cada trazo del logo se escribe con el carácter que representa.
        const across = (col + 0.5) / cols;
        const stroke = across < LOGO_SLASH_END ? 0 : across < LOGO_BAR_END ? 1 : 2;
        glyph[size] = LOGO_INDEX[stroke];
        // Y se traza en ese orden, cada uno de arriba abajo.
        keys[size] = stroke * 1e6 + row * 1000 + col;
        size++;
      }
    }

    const turn = turnsOf(keys, size);
    return { x, y, size, glyph, turn, scale, box: boxOf(x, y, size), part: new Uint8Array(count), parts: 0, drift: 0 };
  }

  /** Deja en `poseX`/`poseY` el punto del viaje de la pintura al logo. */
  private logoPositionAt(n: number, progress: number) {
    const startX = this.restX;
    const startY = this.restY;
    const endX = this.logoX[n];
    const endY = this.logoY[n];
    const distance = Math.sqrt((endX - startX) ** 2 + (endY - startY) ** 2);
    const controlX = (startX + endX) / 2 + this.dirX[n] * distance * LOGO_ARC;
    const controlY = (startY + endY) / 2 + this.dirY[n] * distance * LOGO_ARC;
    this.poseX = lerp(lerp(startX, controlX, progress), lerp(controlX, endX, progress), progress);
    this.poseY = lerp(lerp(startY, controlY, progress), lerp(controlY, endY, progress), progress);
  }

  /** Deja en `poseX`/`poseY` el punto del viaje del ruido a la pintura. */
  private positionAt(n: number, progress: number) {
    const base = n * POINTS * 2;
    const path = this.path;

    if (progress < SWEEP) {
      const t = easeOutCubic(progress / SWEEP);
      this.poseX = lerp(path[base], path[base + 2], t);
      this.poseY = lerp(path[base + 1], path[base + 3], t);
      return;
    }

    const along = ((progress - SWEEP) / (1 - SWEEP)) * (POINTS - 2);
    const segment = Math.min(Math.floor(along), POINTS - 3);
    const t = along - segment;
    const a = base + (segment + 1) * 2;
    this.poseX = lerp(path[a], path[a + 2], t);
    this.poseY = lerp(path[a + 1], path[a + 3], t);
  }

  private fieldIndex(x: number, y: number) {
    const { width, height } = this.field;
    const ix = clamp(Math.floor((x - this.cover.x) / this.cover.scale), 0, width - 1);
    const iy = clamp(Math.floor((y - this.cover.y) / this.cover.scale), 0, height - 1);
    return iy * width + ix;
  }
}

/** Cuánto ha llegado (0–1) a su sitio la celda a la que le toca trazarse en `turn`. */
const drawn = (turn: number, mix: number) =>
  easeInOutCubic(clamp((mix - turn * (1 - FORM_TRAVEL)) / FORM_TRAVEL));

/**
 * Las celdas del círculo del logo en un cuadro de `cols` × `rows`: ocupa un número entero de
 * ellas, así que sale simétrico, y su contorno siempre se cierra.
 */
function traceRing(cols: number, rows: number, fill: (col: number, row: number) => void) {
  const wide = Math.round(LOGO_RING.outer * 2 * cols);
  const tall = Math.round(LOGO_RING.outer * 2 * rows);
  const left = Math.round(LOGO_RING.x * cols - wide / 2);
  const top = Math.round(LOGO_RING.y * rows - tall / 2);
  /** Si la celda queda dentro de un círculo que mide `part` (0–1) del exterior. */
  const within = (col: number, row: number, part = 1) =>
    Math.hypot((col * 2 + 1) / wide - 1, (row * 2 + 1) / tall - 1) <= part;

  for (let row = 0; row < tall; row++) {
    for (let col = 0; col < wide; col++) {
      if (!within(col, row)) continue;
      const enclosed =
        within(col - 1, row) && within(col + 1, row) && within(col, row - 1) && within(col, row + 1);
      if (!enclosed || !within(col, row, LOGO_RING.inner / LOGO_RING.outer)) fill(left + col, top + row);
    }
  }
}

/** Un rectángulo que no contiene nada: el de una figura vacía. */
const NO_BOX = [Infinity, Infinity, -Infinity, -Infinity] as const;

const emptyFormation = (): Formation => ({
  x: new Float32Array(0),
  y: new Float32Array(0),
  size: 0,
  glyph: new Uint8Array(0),
  turn: new Float32Array(0),
  scale: 1,
  box: NO_BOX,
  part: new Uint8Array(0),
  parts: 0,
  drift: 0,
});

/** Rectángulo que ocupan las primeras `size` posiciones. */
function boxOf(x: Float32Array, y: Float32Array, size: number): Formation["box"] {
  if (size < 1) return NO_BOX;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (let j = 0; j < size; j++) {
    left = Math.min(left, x[j]);
    right = Math.max(right, x[j]);
    top = Math.min(top, y[j]);
    bottom = Math.max(bottom, y[j]);
  }
  return [left, top, right, bottom];
}

/** Silueta de una figura: cada carácter apaga un círculo, y entre todos la cubren sin huecos. */
function haloOf(
  { x, y, size, scale }: Pick<Formation, "x" | "y" | "size" | "scale">,
  box: Formation["box"],
  cellHeight: number,
): Halo | undefined {
  if (size < 1) return undefined;
  // Hasta aquí llega el carácter siguiente: entre dos vecinos no puede colarse el ruido.
  const core = cellHeight * scale * 0.75;
  const reach = core + cellHeight * HALO_MARGIN;
  const step = cellHeight / 2;
  const left = box[0] - reach;
  const top = box[1] - reach;
  const cols = Math.ceil((box[2] + reach - left) / step) + 1;
  const rows = Math.ceil((box[3] + reach - top) / step) + 1;
  const quiet = new Float32Array(cols * rows);
  for (let j = 0; j < size; j++) {
    const fromCol = Math.max(0, Math.floor((x[j] - reach - left) / step));
    const toCol = Math.min(cols - 1, Math.ceil((x[j] + reach - left) / step));
    const fromRow = Math.max(0, Math.floor((y[j] - reach - top) / step));
    const toRow = Math.min(rows - 1, Math.ceil((y[j] + reach - top) / step));
    for (let row = fromRow; row <= toRow; row++) {
      for (let col = fromCol; col <= toCol; col++) {
        const distance = Math.hypot(left + col * step - x[j], top + row * step - y[j]);
        const at = row * cols + col;
        quiet[at] = Math.max(quiet[at], 1 - smoothstep(core, reach, distance));
      }
    }
  }
  return { left, top, step, cols, rows, quiet };
}

/** Cuánto apaga una figura el ruido en un punto: por su silueta si la tiene, o por su rectángulo. */
function around({ box, halo }: Formation, x: number, y: number, margin: number) {
  if (!halo) return inside(box, x, y, margin);
  const col = Math.round((x - halo.left) / halo.step);
  const row = Math.round((y - halo.top) / halo.step);
  if (col < 0 || row < 0 || col >= halo.cols || row >= halo.rows) return 0;
  return halo.quiet[row * halo.cols + col];
}

/** De las claves de cada celda a su turno, de 0 a 1. */
function turnsOf(keys: Float32Array, size: number) {
  const turn = new Float32Array(keys.length);
  const sorted = Array.from({ length: size }, (_, j) => j).sort((a, b) => keys[a] - keys[b]);
  sorted.forEach((j, rank) => (turn[j] = rank / Math.max(size - 1, 1)));
  return turn;
}

/** 1 dentro del rectángulo, 0 a más de `margin` de él y un degradado entre medias. */
function inside(box: Formation["box"], x: number, y: number, margin: number) {
  const outside = Math.max(box[0] - x, x - box[2], box[1] - y, y - box[3], 0);
  return 1 - smoothstep(0, margin, outside);
}

/**
 * Stretches luminance between its 2nd and 98th percentiles, then lifts the
 * shadows: on pure black, dark blues need denser glyphs to stay visible.
 */
function normalize(values: Float32Array) {
  const sorted = values.filter((value) => !Number.isNaN(value)).sort();
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const range = Math.max(high - low, 1e-3);
  return values.map((value) => clamp((value - low) / range) ** 0.7);
}
