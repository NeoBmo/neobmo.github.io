import { clamp } from "../lib/ascii/math";

/** Grados que hay que inclinar el teléfono para llegar al tope. */
const FULL_TILT = 22;
/** Cuánto tarda en aceptarse una postura nueva como la normal, en segundos. */
const SETTLE = 4;
/** Cambios menores que esto son el pulso de la mano: no despiertan al lienzo. */
const STILL = 0.05;
const REFUSED_KEY = "tilt-refused";

/** Sin datos en este rato, es que falta el permiso. */
const SILENCE_MS = 1000;

/** Algunos navegadores exigen un permiso que solo se puede pedir tras un toque. */
type AskingOrientation = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/** El iPhone pide permiso aparte para la agitación; el mismo toque vale para las dos. */
type AskingMotion = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/**
 * Avisa de hacia dónde se inclina el teléfono, de -1 a 1 en cada eje, respecto a la
 * postura en la que se sostiene. Si los datos no llegan solos, `button` pide permiso.
 */
export function mountTilt(button: HTMLElement | null, onTilt: (x: number, y: number) => void) {
  if (typeof DeviceOrientationEvent === "undefined" || !matchMedia("(pointer: coarse)").matches) return;

  let restX: number | undefined;
  let restY = 0;
  let last = 0;
  let sentX = 0;
  let sentY = 0;
  let heard = false;

  const read = ({ beta, gamma, timeStamp }: DeviceOrientationEvent) => {
    if (beta === null || gamma === null) return;
    heard = true;
    // Los ejes son del teléfono: al girarlo, lo que era lado pasa a ser alto.
    const angle = screen.orientation?.angle ?? 0;
    const [x, y] =
      angle === 90 ? [beta, -gamma] : angle === 270 ? [-beta, gamma] : angle === 180 ? [-gamma, -beta] : [gamma, beta];
    const seconds = Math.min((timeStamp - last) / 1000, 0.5);
    last = timeStamp;
    // Con el teléfono casi de pie los ángulos dan la vuelta de golpe: se empieza de nuevo.
    if (restX === undefined || Math.abs(x - restX) > 60 || Math.abs(y - restY) > 60) {
      restX = x;
      restY = y;
    }
    restX += (x - restX) * Math.min(seconds / SETTLE, 1);
    restY += (y - restY) * Math.min(seconds / SETTLE, 1);
    const nextX = clamp((x - restX) / FULL_TILT, -1, 1);
    const nextY = clamp((y - restY) / FULL_TILT, -1, 1);
    if (Math.abs(nextX - sentX) < STILL && Math.abs(nextY - sentY) < STILL) return;
    sentX = nextX;
    sentY = nextY;
    onTilt(nextX, nextY);
  };
  addEventListener("deviceorientation", read);

  const Orientation = DeviceOrientationEvent as AskingOrientation;
  if (!Orientation.requestPermission || !button || refused()) return;
  setTimeout(() => (button.hidden = heard), SILENCE_MS);
  button.addEventListener("click", async () => {
    // Los dos permisos se piden a la vez: tras el primer `await` ya no hay toque que valga.
    const Motion = typeof DeviceMotionEvent === "undefined" ? undefined : (DeviceMotionEvent as AskingMotion);
    const shaken = Motion?.requestPermission?.().catch(() => "denied" as const) ?? Promise.resolve("granted" as const);
    const answer = await Orientation.requestPermission!().catch(() => "denied" as const);
    button.hidden = true;
    if ((await shaken) === "granted") dispatchEvent(new Event("motionchange"));
    if (answer !== "granted") return refuse();
    // Quien escuchaba sin permiso puede no enterarse: se apunta otra vez.
    removeEventListener("deviceorientation", read);
    addEventListener("deviceorientation", read);
  });
}

/** Quien dijo que no, no vuelve a ver el botón. */
function refused() {
  try {
    return localStorage.getItem(REFUSED_KEY) !== null;
  } catch {
    return false;
  }
}

function refuse() {
  try {
    localStorage.setItem(REFUSED_KEY, "1");
  } catch {
    // Sin almacenamiento, el botón vuelve en la próxima visita.
  }
}
