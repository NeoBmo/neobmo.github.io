/**
 * Qué figura está en escena y cuál entra. El cambio va con su propio reloj: dura lo
 * mismo se llegue con la rueda, las teclas, el dedo o el índice.
 */
export class Cast {
  /** Figura que sale, figura que entra y cuánto ha entrado (0–1). */
  from: number;
  to: number;
  mix = 1;
  private goal: 0 | 1 = 1;
  private readonly seconds: number;
  private readonly oneWay: ReadonlySet<number>;

  /** `seconds` es lo que tarda un cambio completo. Los de `oneWay` no se pueden desandar: no hay caída hacia arriba. */
  constructor(first: number, seconds: number, oneWay: ReadonlySet<number> = new Set()) {
    this.seconds = seconds;
    this.oneWay = oneWay;
    this.from = first;
    this.to = first;
  }

  get moving() {
    return this.mix !== this.goal;
  }

  /** La figura a la que va, o en la que ya está. */
  get current() {
    return this.goal ? this.to : this.from;
  }

  /**
   * Pide una figura. Devuelve si el cambio empieza a mitad de otro: entonces los
   * caracteres no están en ninguna de las dos y quien dibuja debe partir de donde estén.
   */
  aim(figure: number): boolean {
    if (figure === this.current) return false;
    // Volver a la que salía es desandar el camino.
    const reversible = !this.oneWay.has(this.from) && !this.oneWay.has(this.to);
    if (this.moving && reversible && figure === (this.goal ? this.from : this.to)) {
      this.goal = this.goal ? 0 : 1;
      return false;
    }
    const midway = this.moving;
    this.from = this.mix >= 0.5 ? this.to : this.from;
    this.to = figure;
    this.mix = 0;
    this.goal = 1;
    return midway;
  }

  /** Pone una figura sin transición. */
  place(figure: number) {
    this.from = figure;
    this.to = figure;
    this.mix = 1;
    this.goal = 1;
  }

  advance(seconds: number) {
    const step = seconds / this.seconds;
    this.mix = this.goal ? Math.min(this.mix + step, 1) : Math.max(this.mix - step, 0);
  }
}
