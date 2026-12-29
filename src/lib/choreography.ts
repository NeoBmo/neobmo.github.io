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
/** Qué tan rápido los caracteres alcanzan al scroll, por segundo. */
export const STAGE_RESPONSE = 8;

/** Milisegundos que el puntero sigue empujando después de su último movimiento. */
export const POINTER_HOLD_MS = 180;
/** Qué tan rápido crece y se apaga el empuje del puntero, por segundo. */
export const POINTER_RESPONSE = 6;
/** Pantallas por segundo de scroll que dan el arrastre máximo. */
export const SWAY_FULL = 3;
/** Qué tan rápido el arrastre sigue a la velocidad del scroll, por segundo. */
export const SWAY_RESPONSE = 7;

/** Lo que dura la onda de un clic y hasta dónde llega, como parte de la diagonal. */
export const WAVE_DURATION_MS = 1400;
export const WAVE_REACH = 0.3;
/** Ondas a la vez: una más sustituye a la más antigua. */
export const MAX_WAVES = 3;

/**
 * Parte del recorrido entre dos proyectos en la que el símbolo se queda quieto, a
 * cada lado: así se sostiene mientras el proyecto está en pantalla.
 */
export const SCENE_HOLD = 0.25;

/**
 * Parte de la última pantalla que el lienzo espera antes de empezar a armar el
 * logo del cierre. En ese tramo se apaga el texto de la escena anterior, para que
 * los caracteres que viajan no se dibujen encima de él.
 */
export const FINALE_HOLD = 0.3;

/**
 * Con la figura quieta solo se mueve el ruido de fondo: se dibuja a este ritmo, y
 * tras este rato sin gestos el lienzo se duerme hasta el siguiente. Es lo que
 * cuida la batería de un teléfono.
 */
export const AMBIENT_FRAME_MS = 1000 / 20;
export const AMBIENT_REST_MS = 20_000;

/** Opacidad del lienzo cuando hay texto encima. */
export const HORIZON_ALPHA = 0.4;
