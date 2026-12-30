import { clamp, lerp, smoothstep } from "./math";

/** Todas las distancias van en alturas de celda; los tiempos, en segundos. */

/** Hasta dónde alcanza el imán del puntero y con cuánta fuerza tira. */
const MAGNET_RADIUS = 7;
const MAGNET_PULL = 55;
/** Se quedan alrededor del puntero, cada uno a su distancia, sin amontonarse. */
const MAGNET_CORE = [0.8, 3] as const;
/** Lo más que el imán separa a un carácter de su sitio: a partir de ahí lo suelta. */
const MAGNET_LEASH = 5;
/**
 * Parte del recorrido del puntero que acompaña cada carácter que toca, del que menos al
 * que más. Va por distancia y no por tiempo: así un gesto rápido también deja rastro.
 */
const MAGNET_CARRY = [0.05, 0.5] as const;

/** El clic: hueco que abre, hasta dónde se nota y cuánto se dispersan al salir. */
const BLAST_HOLE = 5;
const BLAST_RADIUS = 12;
const BLAST_SPREAD = 0.9;

/** Lo que frena a un carácter suelto: sale de golpe y se para pronto. */
const FRICTION = 8;
/** Lo que dura el desorden antes de reconstruirse, y lo que tarda en arrancar. */
const HOLD = 0.5;
const HOLD_RAMP = 0.8;
/** Ritmo al que vuelve a su sitio el carácter más lento y el más rápido. */
const RETURN_PACE = [2.2, 3.6] as const;

/** Por debajo de esto, en píxeles y píxeles por segundo, ya está en su sitio. */
const HOME_DISTANCE = 0.3;
const HOME_SPEED = 3;
/** Un fotograma más largo que esto se calcula como si durara esto. */
const LONGEST_STEP = 1 / 20;
/** Desde esta distancia de su sitio, el carácter se ve desordenado. */
const SCRAMBLED = 0.9;

/**
 * Cómo altera el visitante a los caracteres, con memoria: cada uno guarda cuánto
 * se ha apartado de su sitio y a qué velocidad. El puntero los atrae, el clic los
 * expulsa y, al terminar el gesto, cada uno vuelve a su ritmo. Solo sabe de
 * desplazamientos: el sitio de cada carácter lo decide quien dibuja.
 */
export class Magnetism {
  /** Desplazamiento del último carácter calculado, en píxeles. */
  x = 0;
  y = 0;
  /** Si está tan lejos de su sitio que se ve desordenado. */
  scrambled = false;
  /** Queda algún carácter fuera de su sitio: hay que seguir dibujando. */
  restless = false;

  private unit = 1;
  private seeds: Float32Array = new Float32Array(0);
  private shiftX = new Float32Array(0);
  private shiftY = new Float32Array(0);
  private speedX = new Float32Array(0);
  private speedY = new Float32Array(0);
  /** Segundos desde que el visitante tocó a cada uno. */
  private idle = new Float32Array(0);
  private displaced = new Uint8Array(0);
  /** Último fotograma en que se calculó cada uno. */
  private seen = new Uint32Array(0);
  private frame = 0;

  private step = 0;
  private force = 0;
  // El puntero barre un tramo por fotograma: así un gesto rápido no deja huecos.
  private fromX = 0;
  private fromY = 0;
  private toX = 0;
  private toY = 0;
  private pending: { x: number; y: number }[] = [];
  private blasts: { x: number; y: number }[] = [];

  /** Hay algo que calcular en el próximo fotograma. */
  get active() {
    return this.force > 0 || this.restless;
  }

  /** Empieza de cero con un carácter por semilla (0–1) y celdas de `unit` píxeles. */
  reset(seeds: Float32Array, unit: number) {
    const count = seeds.length;
    this.seeds = seeds;
    this.unit = unit;
    this.shiftX = new Float32Array(count);
    this.shiftY = new Float32Array(count);
    this.speedX = new Float32Array(count);
    this.speedY = new Float32Array(count);
    this.idle = new Float32Array(count);
    this.displaced = new Uint8Array(count);
    this.seen = new Uint32Array(count);
    this.pending = [];
    this.restless = false;
  }

  /** Lleva el imán a (x, y) con una fuerza de 0 a 1. */
  aim(x: number, y: number, force: number) {
    // Al encenderse aparece en su sitio: no barre desde donde se apagó.
    this.fromX = this.force > 0 ? this.toX : x;
    this.fromY = this.force > 0 ? this.toY : y;
    this.toX = x;
    this.toY = y;
    this.force = force;
  }

  /** Expulsa de golpe, en el próximo fotograma, a los que estén cerca de (x, y). */
  blast(x: number, y: number) {
    this.pending.push({ x, y });
    this.restless = true;
  }

  /** Suelta al carácter `n`: deja en `x`/`y` lo que se había apartado y lo olvida. */
  drop(n: number) {
    this.x = this.shiftX[n];
    this.y = this.shiftY[n];
    this.shiftX[n] = this.shiftY[n] = this.speedX[n] = this.speedY[n] = 0;
    this.displaced[n] = 0;
  }

  /** Abre un fotograma que dura `seconds`. Después, un `move` por carácter visible. */
  begin(seconds: number) {
    this.frame++;
    this.step = Math.min(seconds, LONGEST_STEP);
    this.blasts = this.pending;
    this.pending = [];
    this.restless = false;
  }

  /** Calcula en `x`/`y` cuánto se aparta el carácter `n`, cuyo sitio es (homeX, homeY). */
  move(n: number, homeX: number, homeY: number) {
    this.x = 0;
    this.y = 0;
    this.scrambled = false;

    // Uno desplazado que dejó de verse vuelve a su sitio sin que nadie lo note: si se
    // quedara congelado, despertaría al motor cada vez que reapareciera.
    if (this.displaced[n] && this.seen[n] !== this.frame - 1) {
      this.shiftX[n] = this.shiftY[n] = this.speedX[n] = this.speedY[n] = 0;
      this.displaced[n] = 0;
    }
    this.seen[n] = this.frame;

    const { unit, step } = this;
    const radius = unit * MAGNET_RADIUS;
    let pull = 0;
    let sweepX = 0;
    let sweepY = 0;
    let towardX = 0;
    let towardY = 0;
    if (this.force > 0) {
      const atX = homeX + this.shiftX[n];
      const atY = homeY + this.shiftY[n];
      // El punto del tramo barrido que le queda más cerca.
      sweepX = this.toX - this.fromX;
      sweepY = this.toY - this.fromY;
      const length = sweepX * sweepX + sweepY * sweepY;
      const along = length > 0 ? clamp(((atX - this.fromX) * sweepX + (atY - this.fromY) * sweepY) / length) : 1;
      towardX = this.fromX + sweepX * along - atX;
      towardY = this.fromY + sweepY * along - atY;
      const squared = towardX * towardX + towardY * towardY;
      if (squared < radius * radius) pull = 1 - Math.sqrt(squared) / radius;
    }
    if (!this.displaced[n] && pull === 0 && this.blasts.length === 0) return;

    const seed = this.seeds[n];
    let shiftX = this.shiftX[n];
    let shiftY = this.shiftY[n];
    let speedX = this.speedX[n];
    let speedY = this.speedY[n];
    let idle = this.idle[n] + step;

    for (const { x, y } of this.blasts) {
      const awayX = homeX + shiftX - x;
      const awayY = homeY + shiftY - y;
      const distance = Math.hypot(awayX, awayY);
      const reach = unit * BLAST_RADIUS;
      if (distance >= reach) continue;
      // Todos salen a la vez y acaban fuera del hueco, más lejos cuanto más cerca
      // estaban; el desvío de cada uno evita que se vea un anillo.
      const other = (seed * 997) % 1;
      const shove = unit * BLAST_HOLE * (1 - distance / reach) * lerp(0.9, 1.8, other);
      const angle = Math.atan2(awayY, awayX) + (seed - 0.5) * BLAST_SPREAD;
      // Con este rozamiento, recorre justo `shove` antes de pararse.
      speedX = Math.cos(angle) * shove * FRICTION;
      speedY = Math.sin(angle) * shove * FRICTION;
      idle = 0;
    }

    if (pull > 0) {
      const leash = Math.hypot(shiftX, shiftY) / (unit * MAGNET_LEASH);
      const grip = pull * this.force * (1 - smoothstep(0.6, 1, leash));
      const distance = Math.hypot(towardX, towardY);
      const core = unit * lerp(MAGNET_CORE[0], MAGNET_CORE[1], seed);
      const tug = (MAGNET_PULL * grip * (distance - core) * step) / Math.max(distance, 1);
      // Suelto recorre `velocidad / FRICTION`: el empuje da justo la parte que le toca.
      const carry = FRICTION * grip * lerp(MAGNET_CARRY[0], MAGNET_CARRY[1], (seed * 997) % 1);
      speedX += towardX * tug + sweepX * carry;
      speedY += towardY * tug + sweepY * carry;
      if (grip > 0.02) idle = 0;
    }

    // Suelto, solo se frena; pasado un momento, un muelle sin rebote lo trae de vuelta.
    const healing = smoothstep(HOLD, HOLD + HOLD_RAMP, idle);
    const pace = lerp(RETURN_PACE[0], RETURN_PACE[1], seed);
    speedX -= shiftX * pace * pace * healing * step;
    speedY -= shiftY * pace * pace * healing * step;
    const drag = Math.exp(-lerp(FRICTION, 2 * pace, healing) * step);
    speedX *= drag;
    speedY *= drag;
    shiftX += speedX * step;
    shiftY += speedY * step;

    const away = Math.hypot(shiftX, shiftY);
    if (healing === 1 && away < HOME_DISTANCE && Math.hypot(speedX, speedY) < HOME_SPEED) {
      shiftX = shiftY = speedX = speedY = 0;
      this.displaced[n] = 0;
    } else {
      // Sin nada que lo haya movido, tampoco hay nada que recordar.
      const moved = away > 0 || speedX !== 0 || speedY !== 0;
      this.displaced[n] = moved ? 1 : 0;
      if (moved) this.restless = true;
    }

    this.shiftX[n] = shiftX;
    this.shiftY[n] = shiftY;
    this.speedX[n] = speedX;
    this.speedY[n] = speedY;
    this.idle[n] = idle;
    this.x = shiftX;
    this.y = shiftY;
    this.scrambled = away > unit * SCRAMBLED;
  }
}
