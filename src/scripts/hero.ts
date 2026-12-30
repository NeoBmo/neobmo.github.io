import logoUrl from "../assets/logo.svg?url";
import { loadImageField, type ImageField } from "../lib/ascii/image-field";
import { PAINTINGS, PHONE_QUERY, PORTRAIT_QUERY } from "../lib/painting";
import { CALM_STRIDE, Convergence, type Painting, type View } from "../lib/ascii/convergence";
import { clamp, easeInOutCubic, lerp, smoothstep } from "../lib/ascii/math";
import {
  AMBIENT_FRAME_MS,
  ARRIVAL_DURATION,
  CALM_FROM,
  CALM_REST_MS,
  CALM_TO,
  DISSOLVE_DURATION,
  DISSOLVE_START,
  FIGURE_FOLLOW,
  FIGURE_FOLLOW_TALL,
  FINALE_HOLD,
  FORM_SECONDS,
  FORM_SECONDS_TALL,
  GALLERY_ENTER,
  GALLERY_EXIT,
  GALLERY_EXIT_SECONDS,
  GALLERY_SECONDS,
  GALLERY_TURN,
  GREETING_DELAY,
  HORIZON_ALPHA,
  LEAN_RESPONSE,
  LOGO_AT,
  LOGO_HOLD,
  MAX_RATE,
  POINTER_HOLD_MS,
  POINTER_RESPONSE,
  PORTRAIT_HORIZON_ALPHA,
  RATE_RESPONSE,
  RELEASE_DURATION,
  REPEL_HOLD_MS,
  STAGE_RESPONSE,
  SWAY_FULL,
  SWAY_RESPONSE,
  TILT_FRAME_MS,
} from "../lib/choreography";
import { Cast } from "../lib/cast";
import { firstLevel, levelNamed, LEVELS, rememberedLevel, rememberLevel } from "../lib/levels";
import { Pace } from "../lib/pace";
import { firstTakeRead, keystrokes, typedAt } from "../lib/greeting";
import {
  FALLING,
  FLOATING,
  SYMBOLS,
  SYMBOL_PARTS,
  SYMBOL_PLACES,
  SYMBOL_TRACES,
  type SymbolName,
} from "../lib/symbols";
import type { Vitals } from "./demo";
import { mountTilt } from "./tilt";

const FONT_FAMILY = '"JetBrains Mono", monospace';
/** Los teléfonos reciben menos píxeles: su pantalla ya es densa. */
const MAX_PIXEL_RATIO = 2;
const PORTRAIT_MAX_PIXEL_RATIO = 1.5;
/** Segundos de intro: hasta aquí se toma la referencia y desde aquí se mide. */
const BASELINE_UNTIL = 0.5;
const MEASURE_FROM = 1.4;

/** Las figuras del lienzo, en orden: el logo, nada más que ruido y una por escena. */
const ONLY_NOISE = 1;
const FIRST_SYMBOL = 2;

/** Teclas y gestos que, durante la intro, la aceleran. */
const HURRY_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/** Zonas de texto que el ruido de fondo respeta a la vez: las escenas en pantalla. */
const MAX_CALM = 48;
/** Con la ventana de lectura más ancha que esto, el lienzo apenas asoma y descansa. */
const SHEET_FULL = 0.9;

/**
 * Texto que tiene sitio en la página pero aún no se ve, y no debe abrir hueco: la frase del
 * entreacto antes de su momento, y el título del recorrido hasta que el entreacto pasa.
 */
const UNSEEN =
  "[data-typed]:not([data-present]), [data-tour] :has(+ * [data-typed]:is([data-present], :not([data-passed])))";

/** Un clic aquí ya tiene su propio efecto: no aparta nada. */
const INTERACTIVE = "a, button, input, select, textarea, summary, label, dialog";

const fields = new Map<string, Promise<ImageField>>();

/** Each variant is fetched only when a screen of that shape needs it. */
async function paintingFor(phone: boolean): Promise<Painting> {
  const { url, fit } = PAINTINGS[phone ? "phone" : "whole"];
  if (!fields.has(url)) {
    const field = loadImageField(url);
    // Una descarga fallida no se guarda: el siguiente intento vuelve a pedirla.
    field.catch(() => fields.delete(url));
    fields.set(url, field);
  }
  return { field: await fields.get(url)!, fit };
}

/** La parada de un momento del recorrido, si se cuenta por paradas y no como una lista. */
function beatOf(text: HTMLElement) {
  const tour = text.closest("[data-tour]");
  const index = [...(tour?.querySelectorAll("[data-moment]") ?? [])].indexOf(text);
  const beat = tour?.querySelectorAll<HTMLElement>("[data-beat]")[index];
  return beat?.offsetHeight ? beat : undefined;
}

const line = document.createRange();

/**
 * Los renglones que ocupa el texto de una escena, sin contar su ventana de lectura. Entra
 * deslizándose: se mide dónde acabará cada pieza, y no dónde va en ese momento.
 */
function* linesOf(text: HTMLElement) {
  const block = text.querySelector(".scene__body, .panel") ?? text;
  for (const piece of block.children) {
    if (piece instanceof HTMLDialogElement) continue;
    // El saludo es la excepción: durante la intro espera de verdad en otro sitio.
    const slide = piece.matches("[data-opening]") ? 0 : new DOMMatrix(getComputedStyle(piece).transform).m42;
    const words = document.createTreeWalker(piece, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      // Lo que aún no se ha escrito no abre hueco: sería un cuadro negro esperando la frase.
      if (words.currentNode.parentElement?.matches("[data-rest]")) continue;
      line.selectNodeContents(words.currentNode);
      for (const { left, top, right, bottom } of line.getClientRects()) {
        // Los espacios entre etiquetas y el texto solo para lectores de pantalla no ocupan sitio.
        if (right - left > 1 && bottom - top > 1) yield [left, top - slide, right, bottom - slide];
      }
    }
  }
}

export async function mountHero() {
  // El lienzo vive fuera del hero: es el fondo fijo de toda la página.
  const backdrop = document.querySelector<HTMLCanvasElement>("[data-backdrop]");
  if (!backdrop) return;
  let canvas = backdrop;

  // Cada carga empieza arriba: la coreografía no puede arrancar a mitad del scroll.
  history.scrollRestoration = "manual";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const portrait = window.matchMedia(PORTRAIT_QUERY);
  const phone = window.matchMedia(PHONE_QUERY);
  const onRestore = () => {
    if (ready) draw();
  };
  let scene: Convergence;
  try {
    scene = new Convergence({ canvas, fontFamily: FONT_FAMILY, onRestore });
  } catch {
    // La tarjeta gráfica rechazó el dibujo. Un lienzo que ya pidió WebGL no puede
    // dar Canvas 2D, así que se sustituye por una copia limpia.
    canvas = canvas.cloneNode() as HTMLCanvasElement;
    backdrop.replaceWith(canvas);
    scene = new Convergence({ canvas, fontFamily: FONT_FAMILY, onRestore, webgl: false });
  }

  let elapsed = 0;
  let lastFrame = 0;
  let frame = 0;
  let rate = 1;
  // La intro corre sola: pintura, logo que se deshace en ruido y una terminal que
  // escribe. En qué tramo va lo sabe la página por `data-stage`, y el CSS decide
  // qué se ve.
  const root = document.documentElement;
  const opening = document.querySelector<HTMLElement>("[data-opening]");
  const terminal = document.querySelector<HTMLElement>("[data-greeting]");
  const typing = terminal?.querySelector<HTMLElement>("[data-greeting-text]");
  const takes: string[] = JSON.parse(terminal?.dataset.greeting ?? "[]");
  const strokes = keystrokes(takes);
  const greetingAt = LOGO_AT + GREETING_DELAY;
  const releaseAt = LOGO_AT + LOGO_HOLD;
  // La página se abre con el logo deshecho y la primera toma leída: la vista no baja
  // mientras «NeoBmo» está en pantalla. La terminal acaba después.
  const introEnd = Math.max(releaseAt + RELEASE_DURATION, greetingAt + firstTakeRead(strokes, takes));
  const typedBy = greetingAt + (strokes.at(-1)?.at ?? 0);
  // Después, la vista baja sola de la pintura a «Sobre mí». La pintura se queda
  // arriba, en su propia parada: subir la vuelve a formar.
  const hero = document.querySelector<HTMLElement>(".hero");
  const about = opening?.closest<HTMLElement>(".scene");
  const arrivalEnd = introEnd + ARRIVAL_DURATION;
  let arrivalTop = 0;
  let introShift = 0;
  // De 0 a 1: cuánto se ve la parada de la pintura, y cuánto está formada. Se forma o se
  // deshace (`painted`) con su propio reloj, según hacia dónde va el visitante.
  let gallery = 0;
  let painted = false;
  let farthest = 0;
  let shown = 0;
  let drawnShown = -1;
  let typed = false;
  let stage = root.dataset.stage ?? "";
  // Un gesto durante la intro no desplaza la página: la acelera.
  let hurry = false;
  // Las escenas con símbolo: cada una lo anuncia en la página.
  const scenes = [...document.querySelectorAll<HTMLElement>("[data-symbol]")];
  const symbols = scenes.map((scene) => {
    const name = scene.dataset.symbol as SymbolName;
    const figure = scene.querySelector<HTMLElement>(".scene__figure");
    return {
      scene,
      figure,
      art: SYMBOLS[name] ?? [],
      parts: SYMBOL_PARTS[name],
      trace: SYMBOL_TRACES[name],
      place: SYMBOL_PLACES[name],
      floating: FLOATING.has(name),
      falling: FALLING.has(name),
    };
  });
  // Lo que se desplaza con cada figura: su escena o, en un recorrido, el recorrido entero, que
  // se queda quieto mientras cambian sus momentos.
  const holders = scenes.map((scene) => scene.closest<HTMLElement>("[data-tour]") ?? scene);
  // Tras la intro el scroll solo elige la figura; el cambio corre con su propio reloj.
  const falls = symbols.flatMap(({ falling }, index) => (falling ? [FIRST_SYMBOL + index] : []));
  const cast = new Cast(ONLY_NOISE, portrait.matches ? FORM_SECONDS_TALL : FORM_SECONDS, new Set(falls));
  const lastFigure = FIRST_SYMBOL + scenes.length;
  let figure = ONLY_NOISE;
  let drawnMix = 1;
  // El texto de cada escena: donde está, el ruido de fondo se apaga.
  const texts = [...document.querySelectorAll<HTMLElement>(".scene, [data-calm]")].map((text) => ({
    text,
    // De qué depende que se esté viendo: en el recorrido, del momento al que pertenece.
    anchor: beatOf(text) ?? text.closest<HTMLElement>("[data-tour]") ?? text,
  }));
  const zones = new Float32Array(MAX_CALM * CALM_STRIDE);
  // El ruido se mueve solo: si nadie hace nada, se dibuja despacio.
  let lastDraw = 0;
  // La ventana de lectura abierta, si la hay: el dibujo se suelta (0–1) a su alrededor.
  let sheet: HTMLElement | null = null;
  let loose = 0;
  let drawnLoose = 0;
  // El final de la página: el lienzo arma el logo del cierre.
  const ending = document.querySelector<HTMLElement>("[data-finale]");
  const leaving = ending?.previousElementSibling;
  // Un solo número recorre la intro: 0–1 pintura → logo, 1–2 el logo se deshace en ruido.
  let position = 0;
  let drawnPosition = -1;
  // El velo atenúa el lienzo cuando hay texto encima: desde que el logo se deshace.
  let veil = 0;
  let drawnVeil = -1;
  // El visitante altera el lienzo: `force` crece mientras mueve el puntero o toca,
  // y `sway` sigue a la velocidad del scroll. Ambos vuelven solos a cero.
  let pointerX = 0;
  let pointerY = 0;
  let targetX = 0;
  let targetY = 0;
  let lastPointer = -Infinity;
  // Un dedo apoyado atrae aunque no se mueva; tras un clic, nada atrae por un momento.
  let touching = false;
  let lastRepel = -Infinity;
  let force = 0;
  let sway = 0;
  // El ratón inclina la escena: de -1 a 1 en cada eje, y vuelve a seguirlo con calma.
  let leanX = 0;
  let leanY = 0;
  let leanTargetX = 0;
  let leanTargetY = 0;
  let drawnLeanX = 0;
  let drawnLeanY = 0;
  // La mano nunca está quieta del todo: con el teléfono inclinándose se dibuja menos.
  let tilting = false;
  const tiltButton = document.querySelector<HTMLElement>("[data-tilt]");
  let lastScrollY = 0;
  let drawnStirred = false;
  // Hasta que el lienzo tiene tamaño no hay nada que dibujar.
  let ready = false;
  let laidOut = "";
  let layoutRun = 0;
  // `?demo` enseña el pulso del lienzo; `?demo=calma` fija además el nivel.
  const demo = new URLSearchParams(location.search).get("demo");
  const forced = levelNamed(demo);
  const highest = firstLevel({
    touch: matchMedia("(pointer: coarse)").matches,
    accelerated: scene.accelerated,
    cores: navigator.hardwareConcurrency ?? 0,
  });
  // Lo recordado solo puede bajar: el equipo pudo perder la tarjeta gráfica desde entonces.
  let level = forced ?? Math.min(rememberedLevel(Date.now()) ?? highest, highest);
  const pace = new Pace();
  // Un nivel nuevo que espera al reposo para notarse menos.
  let relayout = false;
  let lastBusy = 0;
  const vitals: Vitals = { level: LEVELS[level].name, glyphs: 0, draws: 0, cost: 0 };

  const logo = new Image();
  logo.src = logoUrl;

  // Reduced motion siempre muestra la pintura fija, sin importar dónde iba la coreografía.
  const draw = (seconds = 0) => {
    const started = performance.now();
    paint(seconds);
    vitals.cost = performance.now() - started;
    vitals.glyphs = scene.drawn;
    vitals.draws++;
  };

  const paint = (seconds: number) => {
    drawnPosition = position;
    drawnVeil = veil;
    drawnShown = shown;
    drawnMix = cast.mix;
    drawnLoose = loose;
    drawnLeanX = leanX;
    drawnLeanY = leanY;
    drawnStirred = force > 0 || sway !== 0 || scene.restless;
    scene.dim(reducedMotion.matches ? 1 : lerp(1, portrait.matches ? PORTRAIT_HORIZON_ALPHA : HORIZON_ALPHA, veil));
    if (reducedMotion.matches) return scene.render({ scene: "painting", dissolve: 0 }, elapsed, true);
    scene.disturb(pointerX, pointerY, force, sway, seconds);
    scene.drift(window.scrollY);
    scene.ground(window.innerHeight);
    scene.loosen(loose);
    scene.lean(leanX, leanY);
    scene.render(view(), elapsed);
  };

  /** Qué se ve ahora: tras la intro mandan las figuras, salvo en la parada de la pintura. */
  const view = (): View => {
    if (position < 1) return { scene: "painting", dissolve: position };
    if (shown > 0) return { scene: "gallery", emerge: shown };
    if (position < 2) return { scene: "figures", from: 0, to: ONLY_NOISE, mix: position - 1 };
    return { scene: "figures", from: cast.from, to: cast.to, mix: cast.mix };
  };

  const layout = async () => {
    const { width, height } = canvas.getBoundingClientRect();
    // Una pestaña sin tamaño todavía (oculta, en segundo plano) espera al ResizeObserver.
    if (width < 1 || height < 1) return;

    // Todo se lee antes de esperar: tras la descarga la pantalla puede haber cambiado.
    const isPortrait = portrait.matches;
    const { glyphScale, maxPixelRatio, noise } = LEVELS[level];
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      isPortrait ? PORTRAIT_MAX_PIXEL_RATIO : MAX_PIXEL_RATIO,
      maxPixelRatio,
    );
    // Los estilos del lienzo la dan en píxeles: es la altura con las barras a la vista.
    const safeHeight = parseFloat(getComputedStyle(canvas).minHeight) || height;
    const key = `${width}x${height}/${safeHeight}@${pixelRatio}/${level}`;
    if (key === laidOut) return;

    const slots = symbols.map(({ scene, figure, ...symbol }) => {
      // Se mide el hueco entero: el ancho de la figura anterior ya no vale.
      figure?.style.removeProperty("--figure-width");
      const box = figure?.getBoundingClientRect() ?? new DOMRect();
      const top = box.top - scene.getBoundingClientRect().top;
      return { ...symbol, slot: { left: box.left, top, width: box.width, height: box.height } };
    });

    const run = ++layoutRun;
    let painting: Painting;
    try {
      painting = await paintingFor(phone.matches);
    } catch {
      // Sin pintura queda el prompt de carga; el próximo cambio de tamaño reintenta.
      return;
    }
    // Si llegó una petición más nueva mientras se descargaba, esta ya no vale.
    if (run !== layoutRun) return;
    laidOut = key;

    scene.layout(width, height, pixelRatio, painting, logo, glyphScale, slots, isPortrait, safeHeight, noise);
    // El hueco se ajusta a su figura: así texto y dibujo quedan centrados como un bloque.
    symbols.forEach(({ figure }, index) => {
      figure?.style.setProperty("--figure-width", `${scene.spanOf(FIRST_SYMBOL + index)}px`);
    });
    vitals.level = LEVELS[level].name;
    // Con otro tamaño de pantalla el texto cambia de sitio: se vuelve a medir.
    place();
    calm();
    draw();

    if (ready) return;
    ready = true;
    // Solo ahora la intro puede arrancar: hasta aquí, el seguro del script en línea
    // sigue vigente y abre la página si la pintura no llega o algo falla.
    root.dataset.hero = "";
    // Si el seguro ya la abrió, la intro no vuelve a cerrarla: se da por vista.
    if (!reducedMotion.matches && !root.dataset.stage) {
      // Sin `data-stage` el hero no ocupa sitio: no hay parada ni bajada.
      stage = "open";
      elapsed = arrivalEnd;
      finishTyping();
    }
    canvas.dataset.ready = "";
    play();
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const interval = now - (lastFrame || now);
    const delta = Math.min(interval / 1000, 0.1);
    lastFrame = now;

    const introRunning = elapsed < introEnd;
    const targetRate = introRunning && hurry ? MAX_RATE : 1;
    rate += (targetRate - rate) * Math.min(delta * RATE_RESPONSE, 1);
    elapsed += delta * rate;

    // La terminal escribe sola, también un poco después de abrirse la página.
    if (!typed && typing) {
      const text = typedAt(strokes, elapsed - greetingAt);
      if (typing.textContent !== text) typing.textContent = text;
      typed = elapsed >= typedBy;
    }
    if (stage !== "open") {
      setStage(
        elapsed < greetingAt
          ? "intro"
          : elapsed < introEnd
            ? "greeting"
            : elapsed < arrivalEnd && (hero?.offsetHeight ?? 0) > 0
              ? "arrival"
              : "open",
      );
    }
    if (stage === "arrival") arrive();

    const dissolve = clamp((elapsed - DISSOLVE_START) / DISSOLVE_DURATION);
    const release = clamp((elapsed - releaseAt) / RELEASE_DURATION);
    position = dissolve + release;
    // En la parada de la pintura no hay texto encima: se ve con todo su brillo.
    const veilTarget = release * (figure === lastFigure ? 0 : 1) * (1 - gallery);
    if (!introRunning) perform(delta);
    veil += (veilTarget - veil) * Math.min(delta * STAGE_RESPONSE, 1);
    if (Math.abs(veilTarget - veil) < 0.001) veil = veilTarget;

    const looseTarget = sheet ? 1 : 0;
    loose += (looseTarget - loose) * Math.min(delta * STAGE_RESPONSE, 1);
    if (Math.abs(looseTarget - loose) < 0.001) loose = looseTarget;

    leanX += (leanTargetX - leanX) * Math.min(delta * LEAN_RESPONSE, 1);
    leanY += (leanTargetY - leanY) * Math.min(delta * LEAN_RESPONSE, 1);
    if (Math.abs(leanTargetX - leanX) < 0.002) leanX = leanTargetX;
    if (Math.abs(leanTargetY - leanY) < 0.002) leanY = leanTargetY;

    const stirring = (touching || now - lastPointer < POINTER_HOLD_MS) && now - lastRepel > REPEL_HOLD_MS;
    force += ((stirring ? 1 : 0) - force) * Math.min(delta * POINTER_RESPONSE, 1);
    if (!stirring && force < 0.001) force = 0;
    // El imán persigue al puntero en vez de saltar con él.
    pointerX += (targetX - pointerX) * Math.min(delta * STAGE_RESPONSE * 2, 1);
    pointerY += (targetY - pointerY) * Math.min(delta * STAGE_RESPONSE * 2, 1);

    // Velocidad del scroll en pantallas por segundo, con signo.
    // Una ventana sin altura (minimizada, iframe oculto) no puede medir velocidad.
    const screen = window.innerHeight;
    const speed = delta > 0 && screen > 0 ? (window.scrollY - lastScrollY) / delta / screen : 0;
    lastScrollY = window.scrollY;
    sway += (clamp(speed / SWAY_FULL, -1, 1) - sway) * Math.min(delta * SWAY_RESPONSE, 1);
    if (speed === 0 && Math.abs(sway) < 0.001) sway = 0;

    const stirred = force > 0 || sway !== 0 || scene.restless;

    // Mientras el visitante lo altera, o justo después, hay que redibujar aunque
    // la figura no haya cambiado.
    const still =
      position === drawnPosition &&
      veil === drawnVeil &&
      shown === drawnShown &&
      cast.mix === drawnMix &&
      loose === drawnLoose &&
      !stirred &&
      !drawnStirred;
    const upright = leanX === drawnLeanX && leanY === drawnLeanY;
    if (still && !upright && tilting && now - lastDraw < TILT_FRAME_MS) return pace.idle(interval);
    if (still && upright) {
      if (position >= 1) {
        // Figura quieta y en su destino: solo quedan el ruido de fondo o la respiración
        // de la pintura, que se dibujan despacio. Si la ventana de lectura lo tapa casi
        // entero, se detiene. El primer fotograma tras reanudar no mide tiempo: se espera
        // al siguiente para que el gesto que lo despertó llegue a notarse.
        const settled =
          !introRunning &&
          veil === veilTarget &&
          !cast.moving &&
          shown === (painted ? 1 : 0) &&
          loose === looseTarget &&
          delta > 0 &&
          !stirring;
        const covered = sheet !== null && sheet.offsetWidth >= window.innerWidth * SHEET_FULL;
        if (settled && covered) return pause();
        if (settled && relayout) {
          relayout = false;
          return void layout();
        }
        if (settled && LEVELS[level].rests && now - lastBusy > CALM_REST_MS) return pause();
        if (now - lastDraw < AMBIENT_FRAME_MS) return pace.idle(interval);
      }
    } else lastBusy = now;

    draw((now - lastDraw) / 1000);
    lastDraw = now;
    // Con un cambio pendiente se sigue dibujando el nivel anterior: medirlo bajaría dos veces.
    if (forced !== undefined || level === 0 || relayout || interval <= 0) return;
    // En la intro, la referencia es el principio, cuando casi no hay nada que dibujar.
    if (elapsed < BASELINE_UNTIL) pace.idle(interval);
    else if (elapsed >= MEASURE_FROM && pace.busy(interval)) lower();
  };

  /** Avanza el cambio de escena: la pintura si es su parada y, si no, la figura que toque. */
  const perform = (seconds: number) => {
    if (painted && shown === 0 && (cast.moving || cast.current !== ONLY_NOISE)) {
      // La pintura se forma desde donde estén los caracteres, sin esperar al ruido.
      cast.place(ONLY_NOISE);
      scene.carryOver();
    }
    shown = painted
      ? Math.min(shown + seconds / GALLERY_SECONDS, 1)
      : Math.max(shown - seconds / GALLERY_EXIT_SECONDS, 0);
    if (shown > 0) return;
    const midway = cast.aim(figure);
    // En vertical la figura que se va ya ha salido con su texto: la nueva nace del ruido.
    // El cierre, en cambio, siempre se arma con los caracteres de la última figura, y en un
    // recorrido cada figura sale de la anterior.
    const reborn =
      portrait.matches &&
      cast.mix === 0 &&
      cast.from >= FIRST_SYMBOL &&
      cast.from !== lastFigure &&
      cast.to !== lastFigure &&
      holders[cast.from - FIRST_SYMBOL] !== holders[cast.to - FIRST_SYMBOL];
    if (reborn) cast.from = ONLY_NOISE;
    if (midway || reborn) scene.carryOver();
    travel();
    cast.advance(seconds);
  };

  /** Las figuras en juego acompañan al texto de su escena al desplazarse. */
  const travel = () => {
    const follow = portrait.matches ? FIGURE_FOLLOW_TALL : FIGURE_FOLLOW;
    for (const each of [cast.from, cast.to]) {
      const box = holders[each - FIRST_SYMBOL]?.getBoundingClientRect();
      if (!box) continue;
      // Una escena más alta que la pantalla no se lleva su figura mientras se lee.
      const away = box.top > 0 ? box.top : Math.min(box.bottom - window.innerHeight, 0);
      // La última espera en su sitio: de ella sale el logo del cierre.
      const waits = each === lastFigure - 1 && away < 0;
      scene.lift(each, waits ? 0 : away * follow);
    }
  };

  /** El equipo no llega: baja un nivel. En plena visita espera al reposo, para que el salto no se vea. */
  const lower = () => {
    level--;
    rememberLevel(level, Date.now());
    if (level === 0) settleTilt();
    if (elapsed < introEnd) layout();
    else relayout = true;
  };

  /** En calma el teléfono deja de inclinar la escena, y ya no se ofrece. */
  const settleTilt = () => {
    tiltButton?.remove();
    if (tilting) leanTargetX = leanTargetY = 0;
  };

  const play = () => {
    if (frame || !ready || reducedMotion.matches || document.hidden) return;
    lastFrame = 0;
    // El scroll hecho con el bucle parado no cuenta como velocidad.
    lastScrollY = window.scrollY;
    frame = requestAnimationFrame(tick);
  };

  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  /** Dónde está el texto de las escenas en pantalla, para que el ruido lo respete. */
  const calm = () => {
    if (sheet) {
      // El texto de detrás se ha retirado: solo cuenta la ventana. Su sitio final, y
      // no el del momento, porque se abre con una transición.
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = sheet;
      zones.set([offsetLeft, offsetTop, offsetLeft + offsetWidth, offsetTop + offsetHeight, 1]);
      return scene.calm(zones, 1);
    }
    let count = 0;
    for (const { text, anchor } of texts) {
      if (text.matches(UNSEEN)) continue;
      const box = text.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= window.innerHeight) continue;
      // El caos solo le abre sitio al texto cuando está llegando.
      const whole = anchor.getBoundingClientRect();
      const seen = Math.min(whole.bottom, window.innerHeight) - Math.max(whole.top, 0);
      const weight = smoothstep(CALM_FROM, CALM_TO, seen / window.innerHeight);
      if (weight <= 0) continue;
      // Línea a línea: la caja de un párrafo puede ir de lado a lado y dejaría una franja negra.
      for (const rect of linesOf(text)) {
        if (count === MAX_CALM) return scene.calm(zones, count);
        zones.set([...rect, weight], count * CALM_STRIDE);
        count++;
      }
    }
    scene.calm(zones, count);
  };

  /** Qué figura toca: la de la escena más cercana al centro, o solo ruido antes de la primera. */
  const figureAt = () => {
    const middle = window.innerHeight / 2;
    // La primera se forma cuando está a media pantalla del centro.
    let span = window.innerHeight;
    let above: number | undefined;
    let found = ONLY_NOISE;
    for (let index = 0; index < scenes.length; index++) {
      const rect = scenes[index].getBoundingClientRect();
      // Un momento que la página no muestra (navegador sin `scripting`) no tiene figura.
      if (rect.height === 0) continue;
      const below = rect.top + rect.height / 2 - middle;
      if (above !== undefined) span = below - above;
      if (below > span / 2) return found;
      above = below;
      found = FIRST_SYMBOL + index;
    }
    return found;
  };

  /** Cambia de tramo de la intro. Al abrirse la página, el texto ya ocupa su sitio. */
  function setStage(next: string) {
    if (next === stage) return;
    const was = stage;
    stage = next;
    // Hasta dónde baja la vista: el principio de «Sobre mí».
    if (next === "arrival") {
      arrivalTop = about ? Math.round(about.getBoundingClientRect().top + window.scrollY) : 0;
    }
    // El último fotograma de la bajada puede saltarse: se termina exacta.
    if (was === "arrival") {
      window.scrollTo(0, arrivalTop);
      opening?.style.setProperty("--intro-shift", "0px");
    }
    if (next) root.dataset.stage = next;
    else delete root.dataset.stage;
    if (next !== "open") return;
    calm();
    // El saludo sube a su sitio con una transición: al acabar, se vuelve a medir.
    setTimeout(calm, 1100);
  }

  /** Durante la intro, la terminal escribe en el centro de la pantalla. */
  function place() {
    if (!opening || !terminal) return;
    // Se descuenta el desplazamiento que ya tenga: así sale el sitio que tendrá al abrirse.
    const box = terminal.getBoundingClientRect();
    const applied = new DOMMatrix(getComputedStyle(opening).transform).m42;
    const middle = box.top - applied + box.height / 2;
    introShift = Math.round(window.innerHeight / 2 - middle);
    opening.style.setProperty("--intro-shift", `${introShift}px`);
  }

  /**
   * La bajada: el scroll y la terminal se mueven con la misma curva, así que la
   * línea viaja sin saltos desde el centro de la pantalla hasta su sitio.
   */
  function arrive() {
    if (!opening) return;
    const progress = easeInOutCubic(clamp((elapsed - introEnd) / ARRIVAL_DURATION));
    window.scrollTo(0, arrivalTop * progress);
    opening.style.setProperty("--intro-shift", `${Math.round(introShift * (1 - progress))}px`);
  }

  /** La terminal muestra ya su última toma, sin escribirla. */
  function finishTyping() {
    typed = true;
    if (typing) typing.textContent = takes.at(-1) ?? "";
  }

  // Lo que depende del scroll se lee una vez por fotograma.
  let following = 0;
  const follow = () => {
    following = 0;
    // La parada de la pintura cuenta desde que la vista llegó a «Sobre mí».
    const top = hero?.offsetHeight ?? 0;
    gallery = stage === "open" && top > 0 ? 1 - clamp(window.scrollY / top) : 0;
    // El punto más lejano en el sentido actual: solo alejarse de él es cambiar de sentido.
    farthest = painted ? Math.max(farthest, gallery) : Math.min(farthest, gallery);
    const turned = Math.abs(gallery - farthest) >= GALLERY_TURN;
    const paint = painted
      ? gallery > 0 && !(turned && gallery <= GALLERY_EXIT)
      : gallery === 1 || (turned && gallery >= GALLERY_ENTER);
    if (paint !== painted) farthest = gallery;
    painted = paint;
    const screen = window.innerHeight;
    const entered = ending && screen > 0 ? 1 - ending.getBoundingClientRect().top / screen : 0;
    figure = entered >= 0.5 ? lastFigure : figureAt();
    // Sin movimiento no hay rebobinado: el texto anterior se queda como está.
    if (leaving instanceof HTMLElement) {
      leaving.style.opacity = reducedMotion.matches
        ? ""
        : String(1 - smoothstep(0, FINALE_HOLD, entered));
    }
    calm();
    play();
  };
  const onScroll = () => {
    following ||= requestAnimationFrame(follow);
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  follow();

  // El hueco de una frase que se escribe sola crece con ella.
  const writing = new MutationObserver(() => calm());
  for (const written of document.querySelectorAll("[data-written]")) writing.observe(written, { childList: true });
  for (const typed of document.querySelectorAll("[data-typed]")) {
    writing.observe(typed, { attributeFilter: ["data-present", "data-passed"] });
  }

  // `sheets.ts` anuncia en la página que hay una ventana de lectura abierta.
  new MutationObserver(() => {
    sheet = document.querySelector<HTMLElement>("dialog[open]");
    calm();
    play();
  }).observe(root, { attributeFilter: ["data-reading"] });

  for (const type of HURRY_EVENTS) {
    addEventListener(
      type,
      () => {
        if (elapsed < introEnd) hurry = true;
      },
      { passive: true },
    );
  }

  // El lienzo dormido despierta también con gestos que no mueven nada en pantalla.
  const wake = () => {
    lastBusy = performance.now();
    play();
  };
  for (const type of ["wheel", "keydown"] as const) addEventListener(type, wake, { passive: true });

  // Atrae el movimiento, no la presencia: un ratón quieto deja que todo se recomponga.
  const stir = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    if (reducedMotion.matches) return;
    targetX = clientX;
    targetY = clientY;
    if (force === 0) {
      pointerX = targetX;
      pointerY = targetY;
    }
    lastPointer = performance.now();
    play();
  };
  const point = (event: PointerEvent) => {
    // Solo el ratón: el dedo ya mueve las capas al deslizar.
    if (event.pointerType === "mouse") {
      leanTargetX = clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
      leanTargetY = clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);
    }
    stir(event);
  };
  addEventListener("pointermove", point, { passive: true });
  // El dedo va por `touch`: al empezar un scroll, el navegador cancela su puntero, pero
  // `touchmove` sigue llegando y el rastro no se corta al cambiar de escena.
  const touch = (event: TouchEvent) => {
    touching = !reducedMotion.matches && event.touches.length > 0;
    if (!touching) return;
    const [finger] = event.touches;
    // Un dedo que vuelve a apoyarse empieza ahí: no barre desde donde se levantó.
    if (event.type === "touchstart") {
      force = 0;
      scene.disturb(finger.clientX, finger.clientY, 0, sway, 0);
    }
    stir(finger);
  };
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) {
    addEventListener(type, touch, { passive: true });
  }

  // `click` y no `pointerdown`: en un teléfono, el dedo que empieza un scroll
  // también dispara `pointerdown`; `click` solo llega con un toque de verdad.
  addEventListener("click", (event) => {
    if (reducedMotion.matches || !ready) return;
    // Un clic hecho con el teclado no tiene punto de origen: llegaría en la esquina.
    if (event.detail === 0) return;
    if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
    lastRepel = performance.now();
    force = 0;
    scene.repel(event.clientX, event.clientY);
    play();
  });

  // Los observadores van antes del primer dibujo: si el lienzo aún no tiene tamaño,
  // serán ellos quienes lo dibujen cuando lo tenga.
  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 120);
  }).observe(canvas);

  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
  reducedMotion.addEventListener("change", () => {
    pause();
    force = 0;
    sway = 0;
    touching = false;
    // Sin movimiento no hay intro: el saludo completo y la página abierta.
    if (reducedMotion.matches) {
      finishTyping();
      setStage("");
    }
    if (ready) draw();
    // El hueco de las figuras solo existe con movimiento: hay que medirlo otra vez.
    laidOut = "";
    layout();
    play();
  });

  // La calma no se inclina: con la mano siempre en movimiento, el lienzo no descansaría.
  if (!reducedMotion.matches && level > 0) {
    mountTilt(tiltButton, (x, y) => {
      if (level === 0) return;
      tilting = true;
      leanTargetX = x;
      leanTargetY = y;
    });
  }
  if (demo !== null) import("./demo").then(({ mountDemo }) => mountDemo(vitals));

  await Promise.all([document.fonts.load(`600 12px ${FONT_FAMILY}`), logo.decode().catch(() => {})]);
  await layout();
}
