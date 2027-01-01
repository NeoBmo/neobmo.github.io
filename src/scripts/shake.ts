/** Aceleración que ya es agitar, en m/s². Caminar, girar el teléfono o deslizar el dedo no llegan. */
const HARD = 12;
/** Agitar es ir y volver: el tirón contrario tiene que llegar antes de estos milisegundos. */
const RETURN_MS = 500;
/** Tras cada ida y vuelta se sigue atendiendo este rato. */
const HOLD_MS = 400;
/** Lo que tarda en olvidarse una postura, en segundos: así el peso se separa del movimiento. */
const SETTLE = 0.5;
/** Un hueco más largo entre dos lecturas no cuenta entero, en segundos. */
const LONGEST_GAP = 0.05;

/**
 * Avisa de cada tirón mientras se agita el teléfono: cuánto cambia la velocidad de lo que
 * lleva dentro, en m/s, hacia la derecha y hacia abajo de la pantalla. Como en una caja, lo de
 * dentro va al revés que la mano. Devuelve cómo empezar y dejar de escuchar.
 *
 * El permiso lo pide el botón de la inclinación (`tilt.ts`): al concederlo avisa con `motionchange`.
 */
export function mountShake(onShake: (x: number, y: number) => void) {
  let listening = false;
  let last = 0;
  let weight: [number, number, number] | undefined;
  let swingX = 0;
  let swingY = 0;
  let swingAt = -Infinity;
  let until = -Infinity;

  const read = ({ acceleration, accelerationIncludingGravity, timeStamp }: DeviceMotionEvent) => {
    const whole = axes(accelerationIncludingGravity);
    if (!whole) return;
    const seconds = Math.min((timeStamp - last) / 1000, LONGEST_GAP);
    last = timeStamp;
    const settled = (weight ??= whole);
    for (let axis = 0; axis < 3; axis++) settled[axis] += ((whole[axis] - settled[axis]) * seconds) / SETTLE;

    // Un teléfono sin giroscopio no separa el movimiento del peso: se le resta aquí.
    const moved = axes(acceleration) ?? whole.map((value, axis) => value - settled[axis]);
    const [weightX, weightY, weightZ] = settled;
    const [, held] = onScreen(weightX, weightY);
    // El iPhone mide al revés que el estándar. Se sabe por el peso: la pantalla se mira de
    // frente o desde arriba, y ahí el estándar da positivo.
    const sign = held + weightZ < 0 ? -1 : 1;
    const [right, up] = onScreen(moved[0] * sign, moved[1] * sign);

    if (Math.hypot(right, up) >= HARD) {
      if (timeStamp - swingAt < RETURN_MS && right * swingX + up * swingY < 0) until = timeStamp + HOLD_MS;
      swingX = right;
      swingY = up;
      swingAt = timeStamp;
    }
    if (timeStamp < until) onShake(-right * seconds, up * seconds);
  };

  // Tras conceder el permiso, quien ya escuchaba puede no enterarse: se apunta otra vez.
  addEventListener("motionchange", () => {
    if (!listening) return;
    removeEventListener("devicemotion", read);
    addEventListener("devicemotion", read);
  });

  return (listen: boolean) => {
    if (listen === listening) return;
    listening = listen;
    if (!listen) return removeEventListener("devicemotion", read);
    weight = undefined;
    swingAt = until = -Infinity;
    addEventListener("devicemotion", read);
  };
}

/** Las tres medidas, si el teléfono las da. */
function axes(reading: DeviceMotionEventAcceleration | null): [number, number, number] | undefined {
  if (!reading || reading.x === null || reading.y === null || reading.z === null) return undefined;
  return [reading.x, reading.y, reading.z];
}

/** De los ejes del teléfono a los de la pantalla: cuánto va a la derecha y cuánto hacia arriba. */
function onScreen(x: number, y: number): [right: number, up: number] {
  const turn = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
}
