import wholeUrl from "../assets/starry-night.webp?url";
import phoneUrl from "../assets/starry-night-portrait.webp?url";

/**
 * Por debajo de esta proporción la composición vertical encaja mejor. La usan
 * el hero, que elige la pintura, y la portada, que la precarga; el CSS repite
 * el valor en `global.css` porque no puede importarlo.
 */
export const PORTRAIT_QUERY = "(max-aspect-ratio: 6/7)";

/**
 * En un teléfono el cuadro entero quedaría diminuto: lleva una composición propia, que
 * llena la pantalla. En el resto, tabletas verticales incluidas, se ve el cuadro entero.
 */
export const PHONE_QUERY = `${PORTRAIT_QUERY} and (max-width: 37.5rem)`;

/** Lo contrario exacto de `PHONE_QUERY`, para precargar sólo una de las dos. */
export const WHOLE_QUERY = `not all and ${PHONE_QUERY}`;

/** `contain` la enseña entera, con negro alrededor; `cover` llena la pantalla. */
export const PAINTINGS = {
  whole: { url: wholeUrl, fit: "contain" },
  phone: { url: phoneUrl, fit: "cover" },
} as const;
