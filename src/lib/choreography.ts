/**
 * Segundos de la intro, que corre sola: el caos forma la pintura (0–1,5), se
 * contempla (hasta 5,5), se disuelve en el logo (5,5–6,2) y el logo se deshace en
 * el ruido (6,3–7) mientras la terminal empieza a escribir. La página se abre
 * cuando su primera toma se ha podido leer (`firstTakeRead`).
 */
export const DISSOLVE_START = 5.5;
export const DISSOLVE_DURATION = 0.7;
export const LOGO_AT = DISSOLVE_START + DISSOLVE_DURATION;

/** Lo que el logo se sostiene antes de deshacerse, y lo que tarda en hacerlo. */
export const LOGO_HOLD = 0.1;
export const RELEASE_DURATION = 0.7;
/** Con el logo formado, lo que espera la terminal antes de escribir. */
export const GREETING_DELAY = 0.3;
/**
 * Al abrirse la página, la vista baja sola de la pintura a «Sobre mí»: es el
 * primer tramo del viaje. Lo que tarda, en segundos.
 */
export const ARRIVAL_DURATION = 1.2;

/** Un gesto durante la intro la acelera de forma gradual hasta este ritmo. */
export const MAX_RATE = 8;
/** Qué tan rápido el ritmo alcanza su objetivo, por segundo. */
export const RATE_RESPONSE = 2.5;
/** Segundos que tarda una figura en convertirse en otra, se llegue como se llegue. */
export const FORM_SECONDS = 1.1;
/** En vertical, menos: el camino es corto y el dedo tiene prisa. */
export const FORM_SECONDS_TALL = 0.8;
/** Cuánto acompaña una figura al texto de su escena al desplazarse (1, igual), y en vertical. */
export const FIGURE_FOLLOW = 0.55;
export const FIGURE_FOLLOW_TALL = 0.9;
/** Parte de la pantalla que ocupa una escena cuando el ruido empieza a abrirle sitio, y cuando acaba. */
export const CALM_FROM = 0.3;
export const CALM_TO = 0.85;
/** Segundos que tarda la pintura en volver a formarse, y en deshacerse al irse. */
export const GALLERY_SECONDS = 1.4;
export const GALLERY_EXIT_SECONDS = 0.7;
/** Parte de la pintura que debe verse para formarla, y con la que ya empieza a deshacerse. */
export const GALLERY_ENTER = 0.5;
export const GALLERY_EXIT = 0.85;
/** Lo que hay que recorrer para que cuente como cambio de sentido y no como un rebote. */
export const GALLERY_TURN = 0.05;
/** Qué tan rápido el lienzo cambia de brillo y suelta una figura, por segundo. */
export const STAGE_RESPONSE = 8;

/** Milisegundos que el puntero sigue atrayendo después de su último movimiento. */
export const POINTER_HOLD_MS = 180;
/** Qué tan rápido crece y se apaga la atracción del puntero, por segundo. */
export const POINTER_RESPONSE = 12;
/** Con el teléfono en la mano, la inclinación nunca para: se dibuja a este ritmo. */
export const TILT_FRAME_MS = 1000 / 30;
/** En el nivel más bajo, sin nadie que lo toque, el lienzo se detiene tras este rato. */
export const CALM_REST_MS = 20000;
/** Qué tan rápido siguen las capas al ratón, por segundo. */
export const LEAN_RESPONSE = 4;
/** Pantallas por segundo de scroll que dan el arrastre máximo. */
export const SWAY_FULL = 3;
/** Qué tan rápido el arrastre sigue a la velocidad del scroll, por segundo. */
export const SWAY_RESPONSE = 7;

/**
 * Milisegundos que el puntero no atrae después de un clic: si no, el temblor de la
 * mano cerraría el hueco nada más abrirse.
 */
export const REPEL_HOLD_MS = 700;

/**
 * Parte de la última pantalla que el lienzo espera antes de empezar a armar el
 * logo del cierre. En ese tramo se apaga el texto de la escena anterior, para que
 * los caracteres que viajan no se dibujen encima de él.
 */
export const FINALE_HOLD = 0.3;

/** En reposo solo se mueven el ruido y la respiración de la pintura: a este ritmo. */
export const AMBIENT_FRAME_MS = 1000 / 20;

/**
 * Opacidad del lienzo cuando hay texto encima. En blanco sobre negro, 0,46 da un
 * contraste de 4,5:1 a las figuras; en un teléfono, algo más: se mira a pleno sol.
 */
export const HORIZON_ALPHA = 0.46;
export const PORTRAIT_HORIZON_ALPHA = 0.5;
