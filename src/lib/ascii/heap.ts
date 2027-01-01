import { clamp, smoothstep } from "./math";

/** Todas las distancias van en alturas de celda; los tiempos, en segundos. */

/** Tamaño de un carácter al chocar: menos que su celda, que no llena entera. */
const RADIUS = 0.36;
const GRAVITY = 150;
/** Los choques se calculan a este ritmo, dibuje como dibuje el equipo. */
const STEP = 1 / 120;
const LONGEST_FRAME = 1 / 20;
const PASSES = 2;
/** Al chocar, nadie sale más deprisa de lo que venía, salvo por este margen. */
const PUSH_OUT = 2;
/** Parte de la velocidad que devuelve el suelo, del que menos bota al que más. */
const BOUNCE = [0.15, 0.45] as const;
const BOUNCE_FROM = 12;
/** Cuánto se agarran entre ellos y al suelo: sin esto, el montón se extendería como agua. */
const GRIP = 0.3;
const FLOOR_GRIP = 0.12;
/** Vueltas por segundo, en radianes, del que más gira en el aire. */
const SPIN = 9;

/** El puntero: hasta dónde alcanza, a qué distancia los deja y con qué decisión los lleva. */
const HAND_RADIUS = 8;
const HAND_CORE = 1;
const HAND_PULL = 12;
const HAND_FIRMNESS = 22;
/** El clic: hasta dónde se nota y la velocidad con la que salen los más cercanos. */
const BLAST_RADIUS = 14;
const BLAST_SPEED = 95;
/**
 * Agitar: cuánto corre cada uno por cada m/s del tirón. Con la escala de `GRAVITY` serían 15;
 * más, para que se note sin forzar la muñeca. Y el tope, para que no se pierdan de vista.
 */
const SHAKE_GAIN = 25;
const SHAKE_SPEED = 65;

/** Con menos velocidad que esta durante un momento, el montón se da por quieto. */
const STILL_SPEED = 1.2;
const STILL_FOR = 0.3;
/** Si nadie lo toca, a los tantos segundos se detiene aunque alguno siga acomodándose. */
const SETTLE_LIMIT = 5;

/**
 * Los caracteres como objetos: pesan, chocan, botan, ruedan y se amontonan en el suelo. No es
 * una animación con un final decidido: cada caída acaba donde la lleven los golpes.
 * Quien dibuja lee `x`, `y` y `turn`.
 */
export class Heap {
  x = new Float32Array(0);
  y = new Float32Array(0);
  /** Cuánto ha girado cada uno, en radianes. */
  turn = new Float32Array(0);
  /** Segundos desde que empezó la caída. */
  age = 0;
  /** Queda algo moviéndose: hay que seguir calculando y dibujando. */
  awake = false;

  private size = 0;
  private unit = 1;
  private radius = 1;
  private width = 0;
  private floor = 0;
  private speedX = new Float32Array(0);
  private speedY = new Float32Array(0);
  private spin = new Float32Array(0);
  /** Dónde estaba al empezar el paso. */
  private fromX = new Float32Array(0);
  private fromY = new Float32Array(0);
  /** Cuándo se suelta cada uno. */
  private release = new Float32Array(0);
  private seeds: Float32Array = new Float32Array(0);
  /** Si en este paso ha tocado algo, y si ha sido el suelo. */
  private touched = new Uint8Array(0);
  // Una rejilla con quién hay en cada casilla: solo chocan los que están cerca.
  private cols = 1;
  private rows = 1;
  private first = new Int32Array(0);
  private next = new Int32Array(0);

  private owed = 0;
  private quiet = 0;
  private untouched = 0;
  private force = 0;
  private handFromX = 0;
  private handFromY = 0;
  private handX = 0;
  private handY = 0;

  /** Prepara sitio para un carácter por semilla (0–1), en una pantalla de `width` × `height`. */
  reset(seeds: Float32Array, unit: number, width: number, height: number) {
    const size = seeds.length;
    this.size = 0;
    this.seeds = seeds;
    this.unit = unit;
    this.radius = unit * RADIUS;
    this.width = width;
    this.floor = height;
    this.x = new Float32Array(size);
    this.y = new Float32Array(size);
    this.turn = new Float32Array(size);
    this.speedX = new Float32Array(size);
    this.speedY = new Float32Array(size);
    this.spin = new Float32Array(size);
    this.fromX = new Float32Array(size);
    this.fromY = new Float32Array(size);
    this.release = new Float32Array(size);
    this.touched = new Uint8Array(size);
    this.next = new Int32Array(size);
    this.cols = Math.ceil(width / (this.radius * 2)) + 1;
    this.rows = Math.ceil(height / (this.radius * 2)) + 1;
    this.first = new Int32Array(this.cols * this.rows);
    this.awake = false;
  }

  /** Coloca al carácter `j` donde empieza a caer y dice cuándo se suelta. */
  hang(j: number, x: number, y: number, release: number) {
    const other = (this.seeds[j] * 997) % 1;
    this.x[j] = clamp(x, this.radius, this.width - this.radius);
    this.y[j] = y;
    this.turn[j] = 0;
    // Un empujón de lado muy leve: si cayeran a plomo, se verían filas.
    this.speedX[j] = (other - 0.5) * 8 * this.unit;
    this.speedY[j] = 0;
    this.spin[j] = (this.seeds[j] - 0.5) * 2 * SPIN;
    this.release[j] = release;
  }

  /** Empieza la caída de los `size` primeros, ya colocados con `hang`. */
  drop(size: number) {
    this.size = size;
    this.age = 0;
    this.owed = 0;
    this.wake();
  }

  /** Mueve el suelo: en un teléfono baja cuando se esconde la barra del navegador. */
  stand(floor: number) {
    if (Math.abs(floor - this.floor) < 1) return;
    this.floor = floor;
    this.wake();
  }

  /** Lleva la mano a (x, y) con una fuerza de 0 a 1: los que alcanza la siguen. */
  reach(x: number, y: number, force: number) {
    this.handFromX = this.force > 0 ? this.handX : x;
    this.handFromY = this.force > 0 ? this.handY : y;
    this.handX = x;
    this.handY = y;
    this.force = force;
    if (force <= 0) return;
    // Pasar lejos del montón no lo despierta.
    const radius = this.unit * HAND_RADIUS;
    for (let j = 0; j < this.size; j++) {
      if (this.apart(j) < radius) return this.wake();
    }
  }

  /** Un golpe en (x, y): los cercanos salen despedidos. */
  blast(x: number, y: number) {
    const reach = this.unit * BLAST_RADIUS;
    for (let j = 0; j < this.size; j++) {
      const awayX = this.x[j] - x;
      const awayY = this.y[j] - y;
      const distance = Math.hypot(awayX, awayY);
      if (distance >= reach) continue;
      const shove = this.unit * BLAST_SPEED * (1 - distance / reach) * (0.6 + this.seeds[j] * 0.8);
      const angle = Math.atan2(awayY, awayX) + (this.seeds[j] - 0.5) * 0.8;
      this.speedX[j] += Math.cos(angle) * shove;
      // El suelo no deja salir hacia abajo: ese empuje también levanta.
      this.speedY[j] -= Math.abs(Math.sin(angle)) * shove;
      this.spin[j] += (this.seeds[j] - 0.5) * 4 * SPIN;
      this.wake();
    }
  }

  /** Agita la caja entera: un tirón en m/s, hacia la derecha y hacia abajo. */
  shake(x: number, y: number) {
    for (let j = 0; j < this.size; j++) {
      if (!this.free(j)) continue;
      // Unos se sueltan más que otros: si no, el montón se movería como un bloque.
      const loose = this.unit * (0.6 + this.seeds[j] * 0.8);
      const shove = SHAKE_GAIN * loose;
      const top = SHAKE_SPEED * loose;
      this.speedX[j] = clamp(this.speedX[j] + x * shove, -top, top);
      this.speedY[j] = clamp(this.speedY[j] + y * shove, -top, top);
    }
    this.wake();
  }

  /** Deja pasar `seconds`. */
  advance(seconds: number) {
    if (!this.awake) return;
    this.owed += Math.min(seconds, LONGEST_FRAME);
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.age += STEP;
      this.fall();
      this.sort();
      for (let pass = 0; pass < PASSES; pass++) this.collide();
      this.rest();
    }
  }

  private wake() {
    this.awake = true;
    this.quiet = 0;
    this.untouched = 0;
  }

  private free(j: number) {
    return this.age >= this.release[j];
  }

  /** Distancia del carácter `j` al tramo que ha barrido la mano. */
  private apart(j: number) {
    const sweepX = this.handX - this.handFromX;
    const sweepY = this.handY - this.handFromY;
    const length = sweepX * sweepX + sweepY * sweepY;
    const along =
      length > 0
        ? clamp(((this.x[j] - this.handFromX) * sweepX + (this.y[j] - this.handFromY) * sweepY) / length)
        : 1;
    return Math.hypot(this.handFromX + sweepX * along - this.x[j], this.handFromY + sweepY * along - this.y[j]);
  }

  /** La gravedad y la mano mueven a cada uno, sin mirar todavía con quién choca. */
  private fall() {
    const { unit, x, y, speedX, speedY } = this;
    for (let j = 0; j < this.size; j++) {
      this.fromX[j] = x[j];
      this.fromY[j] = y[j];
      this.touched[j] = 0;
      if (!this.free(j)) continue;
      speedY[j] += GRAVITY * unit * STEP;
      if (this.force > 0) {
        const near = 1 - this.apart(j) / (unit * HAND_RADIUS);
        if (near > 0) {
          const towardX = this.handX - x[j];
          const towardY = this.handY - y[j];
          const distance = Math.max(Math.hypot(towardX, towardY), 1);
          const pull = (HAND_PULL * (distance - unit * HAND_CORE)) / distance;
          const firm = Math.min(HAND_FIRMNESS * smoothstep(0, 0.6, near) * this.force * STEP, 1);
          speedX[j] += (towardX * pull - speedX[j]) * firm;
          speedY[j] += (towardY * pull - speedY[j]) * firm;
        }
      }
      x[j] += speedX[j] * STEP;
      y[j] += speedY[j] * STEP;
      this.turn[j] += this.spin[j] * STEP;
    }
  }

  /** Apunta en qué casilla está cada uno. Los que aún no han entrado en pantalla no chocan. */
  private sort() {
    this.first.fill(-1);
    const side = this.radius * 2;
    for (let j = 0; j < this.size; j++) {
      if (!this.free(j) || this.y[j] < 0) continue;
      const cell = this.cellAt(this.x[j] / side, this.y[j] / side);
      this.next[j] = this.first[cell];
      this.first[cell] = j;
    }
  }

  private cellAt(col: number, row: number) {
    return clamp(Math.floor(row), 0, this.rows - 1) * this.cols + clamp(Math.floor(col), 0, this.cols - 1);
  }

  /** Separa a los que se pisan y no deja a nadie pasar del suelo ni de las paredes. */
  private collide() {
    const { cols, rows, first, next } = this;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        for (let a = first[row * cols + col]; a >= 0; a = next[a]) {
          for (let b = next[a]; b >= 0; b = next[b]) this.part(a, b);
          // Media vuelta de casillas: la otra mitad ya mira hacia esta.
          if (col + 1 < cols) this.meet(a, row * cols + col + 1);
          if (row + 1 >= rows) continue;
          if (col > 0) this.meet(a, (row + 1) * cols + col - 1);
          this.meet(a, (row + 1) * cols + col);
          if (col + 1 < cols) this.meet(a, (row + 1) * cols + col + 1);
        }
      }
    }

    const { radius, x, y } = this;
    for (let j = 0; j < this.size; j++) {
      if (!this.free(j)) continue;
      x[j] = clamp(x[j], radius, this.width - radius);
      if (y[j] <= this.floor - radius) continue;
      y[j] = this.floor - radius;
      x[j] -= (x[j] - this.fromX[j]) * FLOOR_GRIP;
      this.touched[j] = 2;
    }
  }

  private meet(a: number, cell: number) {
    for (let b = this.first[cell]; b >= 0; b = this.next[b]) this.part(a, b);
  }

  /** Si `a` y `b` se pisan, cada uno cede la mitad; y al rozarse, se frenan. */
  private part(a: number, b: number) {
    const { x, y, fromX, fromY, radius } = this;
    let acrossX = x[b] - x[a];
    let acrossY = y[b] - y[a];
    const squared = acrossX * acrossX + acrossY * acrossY;
    if (squared >= radius * radius * 4) return;
    let distance = Math.sqrt(squared);
    if (distance < 0.001) {
      // Justo en el mismo punto no hay hacia dónde apartarse: se elige un lado.
      acrossX = a < b ? 0.001 : -0.001;
      acrossY = 0;
      distance = 0.001;
    }
    acrossX /= distance;
    acrossY /= distance;
    const push = (radius * 2 - distance) / 2;
    const slide =
      ((x[b] - fromX[b] - x[a] + fromX[a]) * -acrossY + (y[b] - fromY[b] - y[a] + fromY[a]) * acrossX) *
      GRIP *
      0.5;
    x[a] += -acrossX * push - acrossY * slide;
    y[a] += -acrossY * push + acrossX * slide;
    x[b] += acrossX * push + acrossY * slide;
    y[b] += acrossY * push - acrossX * slide;
    this.touched[a] ||= 1;
    this.touched[b] ||= 1;
  }

  /** La velocidad de cada uno sale de lo que de verdad ha avanzado; y se mira si ya hay calma. */
  private rest() {
    const { unit, speedX, speedY } = this;
    let fastest = 0;
    let waiting = false;
    for (let j = 0; j < this.size; j++) {
      if (!this.free(j)) {
        waiting = true;
        continue;
      }
      if (this.touched[j]) {
        const before = Math.hypot(speedX[j], speedY[j]);
        const falling = speedY[j];
        speedX[j] = (this.x[j] - this.fromX[j]) / STEP;
        speedY[j] = (this.y[j] - this.fromY[j]) / STEP;
        if (this.touched[j] === 2 && falling > BOUNCE_FROM * unit) {
          speedY[j] = -falling * (BOUNCE[0] + (BOUNCE[1] - BOUNCE[0]) * this.seeds[j]);
        }
        const after = Math.hypot(speedX[j], speedY[j]);
        const most = before + PUSH_OUT * unit;
        if (after > most) {
          speedX[j] *= most / after;
          speedY[j] *= most / after;
        }
        // Al tocar, deja de girar a su aire y rueda con lo que avanza.
        this.spin[j] += (speedX[j] / this.radius - this.spin[j]) * 0.12;
      }
      fastest = Math.max(fastest, Math.hypot(speedX[j], speedY[j]));
    }
    this.untouched += STEP;
    this.quiet = waiting || fastest > STILL_SPEED * unit ? 0 : this.quiet + STEP;
    if (this.quiet < STILL_FOR && this.untouched < SETTLE_LIMIT) return;
    this.awake = false;
    speedX.fill(0);
    speedY.fill(0);
    this.spin.fill(0);
  }
}
