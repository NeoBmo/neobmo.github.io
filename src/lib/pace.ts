/**
 * El equipo «no llega» si los fotogramas con trabajo duran de media más que esto y
 * bastante más que los fotogramas en los que no hay casi nada que dibujar. Comparar
 * evita castigar a quien tiene la pantalla limitada a 30 fps por ahorrar batería.
 */
const SLOW_FRAME_MS = 1000 / 50;
const SLOW_RATIO = 1.3;
/** Fotogramas por ventana de medida, y los que se guardan como referencia. */
const WINDOW = 30;
const REFERENCE = 30;
/** Los mínimos para fiarse de la referencia. */
const REFERENCE_MIN = 5;
/** Una ventana lenta puede ser casualidad (fuentes cargando); dos seguidas, no. */
const SLOW_WINDOWS = 2;
/** Un parón largo (cambio de pestaña) no cuenta entero como lentitud. */
const LONGEST_FRAME_MS = 200;

/**
 * Mide el tiempo entre fotogramas: el dibujo lo hace la tarjeta gráfica después de que
 * el código termina, así que cronometrar el código no dice nada.
 */
export class Pace {
  private reference: number[] = [];
  private total = 0;
  private frames = 0;
  private slow = 0;

  /** Un fotograma sin trabajo: enseña a qué ritmo va la pantalla. */
  idle(interval: number) {
    // El primero tras reanudar no mide nada.
    if (interval <= 0) return;
    this.reference.push(interval);
    if (this.reference.length > REFERENCE) this.reference.shift();
    // Solo cuentan los fotogramas de trabajo seguidos.
    this.total = 0;
    this.frames = 0;
  }

  /** Un fotograma con trabajo. Devuelve si el equipo lleva un rato sin llegar. */
  busy(interval: number): boolean {
    if (this.reference.length < REFERENCE_MIN) return false;
    this.total += Math.min(interval, LONGEST_FRAME_MS);
    if (++this.frames < WINDOW) return false;
    const average = this.total / this.frames;
    this.total = 0;
    this.frames = 0;
    // La mediana ignora los tirones sueltos.
    const usual = [...this.reference].sort((a, b) => a - b)[this.reference.length >> 1];
    this.slow = average > Math.max(SLOW_FRAME_MS, usual * SLOW_RATIO) ? this.slow + 1 : 0;
    if (this.slow < SLOW_WINDOWS) return false;
    this.slow = 0;
    return true;
  }
}
