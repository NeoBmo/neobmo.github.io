/**
 * Símbolos de los proyectos, dibujados con los caracteres del lienzo. Cada
 * carácter que no es un espacio ocupa una celda; todos deben existir en `GLYPHS`.
 */
export const SYMBOL_NAMES = ["notebook", "ledger", "tag", "phone", "loop", "skills", "stairs"] as const;

export type SymbolName = (typeof SYMBOL_NAMES)[number];

/** Un tramo de un símbolo que se enciende aparte: fila, columna y ancho. */
export type SymbolPart = readonly [row: number, col: number, width: number];

/**
 * En qué orden se traza cada celda de un símbolo: las de menor valor, antes.
 * Recibe la fila, la columna, cuántas hay de cada una y el carácter.
 */
export type SymbolTrace = (row: number, col: number, rows: number, cols: number, char: string) => number;

/** Como se escribe: de izquierda a derecha y de arriba abajo. */
const reading: SymbolTrace = (row, col) => row * 1000 + col;
/** De izquierda a derecha, trazo a trazo. */
const across: SymbolTrace = (row, col) => col * 1000 + row;
/** De abajo arriba, subiendo cada peldaño. */
const climbing: SymbolTrace = (row, col) => col * 1000 - row;
/** Una vuelta en el sentido de las agujas del reloj, desde la esquina de arriba. */
const around: SymbolTrace = (row, col, rows, cols) => {
  // Una celda es el doble de alta que de ancha.
  const turn = Math.atan2((row - (rows - 1) / 2) * 2, col - (cols - 1) / 2);
  const start = Math.atan2(1 - rows, (1 - cols) / 2);
  return (turn - start + Math.PI * 2 + 1e-6) % (Math.PI * 2);
};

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
  // Un bucle de seis pasos: el recorrido de cada tarea, que el agente da solo.
  loop: [
    "[ # ]--->[ # ]--->[ # ]",
    "  ^                 |  ",
    "  |                 |  ",
    "  |                 |  ",
    "[ # ]<---[ # ]<---[ # ]",
  ],
  // Tres skills que se conectan al agente: cada una, saber que carga cuando hace falta.
  skills: [
    "[ # ]   [ * ]   [ @ ]",
    "  |       |       |  ",
    "  +-------+-------+  ",
    "          |          ",
    "+-------------------+",
    "|  > _              |",
    "|  -------------    |",
    "|  ---------        |",
    "+-------------------+",
  ],
  // Una escalera: cada proyecto deja algo y el siguiente empieza un peldaño más arriba.
  stairs: [
    "                    +-----",
    "                    |     ",
    "              +-----+     ",
    "              |           ",
    "        +-----+           ",
    "        |                 ",
    "  +-----+                 ",
    "  |                       ",
    "--+                       ",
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
  skills: reading,
  tag: across,
  loop: around,
  stairs: climbing,
};

/**
 * Partes de cada símbolo que se encienden por turnos, en el orden del recorrido:
 * así la figura se mueve sola mientras se lee su escena.
 */
export const SYMBOL_PARTS: Partial<Record<SymbolName, readonly SymbolPart[]>> = {
  // Los seis nodos del bucle, en el sentido de las flechas.
  loop: [
    [0, 0, 5],
    [0, 9, 5],
    [0, 18, 5],
    [4, 18, 5],
    [4, 9, 5],
    [4, 0, 5],
  ],
  // Las tres skills, una tras otra.
  skills: [
    [0, 0, 5],
    [0, 8, 5],
    [0, 16, 5],
  ],
  // Los peldaños, de abajo arriba.
  stairs: [
    [8, 0, 3],
    [6, 2, 7],
    [4, 8, 7],
    [2, 14, 7],
    [0, 20, 6],
  ],
};
