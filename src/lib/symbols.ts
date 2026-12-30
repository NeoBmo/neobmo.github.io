import { NOISE } from "./ascii/glyphs";

/**
 * Símbolos de las escenas, dibujados con los caracteres del lienzo. Cada
 * carácter que no es un espacio ocupa una celda; todos deben existir en `GLYPHS`.
 */
export const SYMBOL_NAMES = [
  "notebook",
  "ledger",
  "tag",
  "phone",
  "fallen",
  "agent",
  "sheet",
  "sizes",
  "lock-loose",
  "lock",
  "lock-broken",
  "lock-tested",
  "loop",
] as const;

export type SymbolName = (typeof SYMBOL_NAMES)[number];

/** Un tramo de un símbolo que se enciende aparte: fila, columna y ancho. */
export type SymbolPart = readonly [row: number, col: number, width: number];

/**
 * En qué orden se traza cada celda de un símbolo: las de menor valor, antes.
 * Recibe la fila, la columna, cuántas hay de cada una y el carácter.
 */
export type SymbolTrace = (row: number, col: number, rows: number, cols: number, char: string) => number;

/**
 * Dónde se dibuja una celda que no va en su sitio, en filas y columnas del símbolo. `area` es lo
 * que mide su hueco en la página, en celdas: puede salirse del símbolo, pero no del hueco.
 */
export type SymbolPlace = (
  row: number,
  col: number,
  area: { rows: number; cols: number },
) => readonly [row: number, col: number];

/** Como se escribe: de izquierda a derecha y de arriba abajo. */
const reading: SymbolTrace = (row, col) => row * 1000 + col;
/** De izquierda a derecha, trazo a trazo. */
const across: SymbolTrace = (row, col) => col * 1000 + row;
/** Una vuelta en el sentido de las agujas del reloj, desde la esquina de arriba. */
const around: SymbolTrace = (row, col, rows, cols) => {
  // Una celda es el doble de alta que de ancha.
  const turn = Math.atan2((row - (rows - 1) / 2) * 2, col - (cols - 1) / 2);
  const start = Math.atan2(1 - rows, (1 - cols) / 2);
  return (turn - start + Math.PI * 2 + 1e-6) % (Math.PI * 2);
};

/**
 * Un candado: lo que se protege. Es el mismo en todo el recorrido; lo que cambia es dónde está
 * cada carácter, y por eso se le ve armarse y romperse.
 */
const LOCK = [
  "    +-------+    ",
  "   /  +---+  \\   ",
  "   | |     | |   ",
  "   | |     | |   ",
  "+--+-+-----+-+--+",
  "| :  :  :  :  : |",
  "| :  : [#] :  : |",
  "| :  :  #  :  : |",
  "| :  :  :  :  : |",
  "+---------------+",
];
/** Dónde se abre el agujero, en filas y columnas, y hasta dónde llega el golpe, en columnas. */
const BLOW = { row: 5.5, col: 14, reach: 7.5 };
/** Lo lejos que está una celda del golpe, en columnas: una fila mide el doble. */
const fromBlow = (row: number, col: number) => Math.hypot((row - BLOW.row) * 2, col - BLOW.col);

/** Un número de 0 a 1 que siempre es el mismo para la misma celda. */
const chance = (row: number, col: number, salt: number) => {
  const value = Math.sin(row * 127.1 + col * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

/** El telón: caracteres sin figura. Son muchos y altos solo para que midan como los demás. */
const FALLEN = Array.from({ length: 36 }, (_, row) =>
  Array.from({ length: 12 }, (_, col) => NOISE[Math.floor(chance(row, col, 5) * NOISE.length)]).join(""),
);
/**
 * Hasta cuántas filas se amontonan en cada columna, con sus lomas. En una pantalla estrecha los que
 * sobran caen fuera de ella.
 */
const pileTop = (at: number) => 3 + Math.round(Math.sin(at * 0.4) + Math.sin(at * 0.93));

/** En qué columna y a qué altura del montón queda cada carácter caído, según el ancho del suelo. */
const pileUp = (cols: number) => {
  const heights = new Array<number>(cols).fill(0);
  return FALLEN.map((line, row) =>
    Array.from(line, (_, col) => {
      let at = Math.floor(chance(row, col, 6) * cols);
      // Como la arena: si al lado está más bajo, rueda hacia allí.
      for (const side of [at - 1, at + 1]) if (heights[side] < heights[at]) at = side;
      return [at, heights[at]++] as const;
    }),
  );
};
const piles = new Map<number, ReturnType<typeof pileUp>>();

export const SYMBOLS: Record<SymbolName, readonly string[]> = {
  // Un cuaderno abierto y el lápiz con el que se escribe: el blog.
  notebook: [
    "                     /##/",
    "+-----------+------ /==/+",
    "|           |      /  / |",
    "| # -----   | --- /  /  |",
    "|           |    /  /   |",
    "| --------  |   /  /    |",
    "| ------    |   / /     |",
    "| --------  |  //       |",
    "| ----      | .   ----- |",
    "|           |           |",
    "+-----------+-----------+",
  ],
  // Un libro de cuentas: filas, columnas y cifras.
  ledger: [
    "+------+------+------+",
    "| ==== | ---- |  01  |",
    "+------+------+------+",
    "| ==== | ---- |  10  |",
    "+------+------+------+",
    "| ==== | ---- |  11  |",
    "+------+------+------+",
  ],
  // Una etiqueta de cierre: HTML, CSS y JavaScript sin nada más.
  tag: [
    String.raw`            /       `,
    String.raw`   /       /    \   `,
    String.raw`  /       /      \  `,
    String.raw` <       /        > `,
    String.raw`  \     /        /  `,
    String.raw`   \   /        /   `,
    String.raw`      /             `,
  ],
  fallen: FALLEN,
  // Una ventana de chat a la que le salen brazos y piernas: ya no solo responde.
  agent: [
    "    +-------------+    ",
    "    | -  -  -     |    ",
    "    +-------------+    ",
    "  +-|   #     #   |-+  ",
    "  | |             | |  ",
    "  | |    \\___/    | |  ",
    " [#]|             |[#] ",
    "    +--+-------+--+    ",
    "       |       |       ",
    "      _|       |_      ",
  ],
  // Una hoja con la esquina doblada: mis instrucciones.
  sheet: [
    "+-------------+    ",
    "|             |\\   ",
    "|  #  -----   | \\  ",
    "|             +--+ ",
    "|  #  ---------  | ",
    "|                | ",
    "|  #  ------     | ",
    "|                | ",
    "|  #  --------   | ",
    "|                | ",
    "+----------------+ ",
  ],
  // Lo pequeño y lo grande, a su tamaño: una etiqueta y un libro de cuentas.
  sizes: [
    "        +------+------+",
    "        | ==== |  01  |",
    "        +------+------+",
    "        | ==== |  10  |",
    "        +------+------+",
    "        | ==== |  11  |",
    "        +------+------+",
    "        | ==== |  10  |",
    "</>     +------+------+",
  ],
  "lock-loose": LOCK,
  lock: LOCK,
  "lock-broken": LOCK,
  "lock-tested": LOCK,
  // Un bucle de seis pasos: el recorrido de cada tarea, que el agente da solo.
  loop: [
    "[ # ]--->[ # ]--->[ # ]",
    "  ^                 |  ",
    "  |                 |  ",
    "  |                 |  ",
    "[ # ]<---[ # ]<---[ # ]",
  ],
  // Un teléfono: la primera aplicación móvil.
  phone: [
    "+------------+",
    "|    ----    |",
    "|            |",
    "|  ########  |",
    "|  ########  |",
    "|  ####      |",
    "|            |",
    "|  [  01  ]  |",
    "|            |",
    "|     __     |",
    "+------------+",
  ],
};

/** Cómo se dibuja cada símbolo al llegar a su escena. */
export const SYMBOL_TRACES: Record<SymbolName, SymbolTrace> = {
  // El cuaderno se dibuja, se llena de líneas y al final aparece el lápiz, desde la punta.
  notebook: (row, col, rows, cols, char) => {
    if (col > 13 && "/#=".includes(char)) return 2e6 - row * 1000 + col;
    const border = row === 1 || row === rows - 1 || col === 0 || col === 12 || col === cols - 1;
    return border ? around(row, col, rows, cols, char) : 1e6 + reading(row, col, rows, cols, char);
  },
  phone: (row, col, rows, cols, char) =>
    row === 0 || row === rows - 1 || col === 0 || col === cols - 1
      ? around(row, col, rows, cols, char)
      : 1e6 + reading(row, col, rows, cols, char),
  ledger: reading,
  tag: across,
  // Cada carácter cae a su aire.
  fallen: (row, col) => chance(row, col, 7),
  // Se levanta del suelo: primero los pies.
  agent: (row, col, rows) => (rows - row) * 1000 + col,
  // En blanco primero; después se va llenando.
  sheet: (row, col, rows, cols, char) =>
    col > 0 && col < 14 && row > 0 && row < rows - 1 && "#-".includes(char)
      ? 1e6 + reading(row, col, rows, cols, char)
      : reading(row, col, rows, cols, char),
  sizes: across,
  "lock-loose": reading,
  lock: reading,
  // La grieta empieza en el golpe y se extiende; al arreglarlo, se cierra hacia él.
  "lock-broken": fromBlow,
  "lock-tested": (row, col) => -fromBlow(row, col),
  loop: around,
};

/** Los símbolos que no se dibujan en su sitio. */
export const SYMBOL_PLACES: Partial<Record<SymbolName, SymbolPlace>> = {
  // Amontonados en el suelo de su hueco, de lado a lado.
  fallen: (row, col, area) => {
    const cols = Math.max(1, Math.floor(area.cols));
    if (!piles.has(cols)) piles.set(cols, pileUp(cols));
    const [at, height] = piles.get(cols)![row][col];
    const floor = (area.rows + FALLEN.length) / 2 - 1;
    const left = (FALLEN[0].length - cols) / 2;
    return [height < pileTop(at) ? floor - height : floor + 5, left + at];
  },
  // Todavía no es nada: sus caracteres andan sueltos por el hueco, lejos del texto de debajo.
  "lock-loose": (row, col, area) => [
    chance(row, col, 1) * (area.rows - 2) - area.rows / 2 + LOCK.length / 2,
    chance(row, col, 2) * area.cols - area.cols / 2 + LOCK[0].length / 2,
  ],
  // Un golpe por la derecha: lo cercano sale despedido, sin pasar del suelo, y el resto aguanta.
  "lock-broken": (row, col, area) => {
    const away = fromBlow(row, col);
    if (away > BLOW.reach) return [row, col];
    const push = 2 + (BLOW.reach - away) * (0.5 + chance(row, col, 3));
    const angle = Math.atan2((row - BLOW.row) * 2, col - BLOW.col + 3) + (chance(row, col, 4) - 0.5) * 0.9;
    const floor = LOCK.length - 1;
    const wall = (area.cols + LOCK[0].length) / 2 - 1;
    return [
      Math.min(row + (Math.sin(angle) * push) / 2, floor),
      Math.min(col + Math.cos(angle) * push, wall),
    ];
  },
};

/** Los que flotan mientras se miran, en vez de quedarse quietos. */
export const FLOATING: ReadonlySet<SymbolName> = new Set(["lock-loose"]);

/** Los que dejan la pantalla vacía: mientras están, el ruido de fondo se apaga. */
export const HUSHING: ReadonlySet<SymbolName> = new Set(["fallen"]);

/**
 * Partes de cada símbolo que se encienden por turnos, en el orden del recorrido:
 * así la figura se mueve sola mientras se lee su escena.
 */
export const SYMBOL_PARTS: Partial<Record<SymbolName, readonly SymbolPart[]>> = {
  // Las manos, una y otra: está trabajando.
  agent: [
    [6, 1, 3],
    [6, 19, 3],
  ],
  // Regla a regla.
  sheet: [2, 4, 6, 8].map((row) => [row, 3, 11] as const),
  // Los seis nodos del bucle, en el sentido de las flechas.
  loop: [
    [0, 0, 5],
    [0, 9, 5],
    [0, 18, 5],
    [4, 18, 5],
    [4, 9, 5],
    [4, 0, 5],
  ],
  // Fila a fila, de arriba abajo: se está probando.
  "lock-tested": LOCK.map((line, row) => [row, 0, line.length] as const),
};
