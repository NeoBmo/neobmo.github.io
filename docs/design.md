# Manual de diseño

Qué usamos en NeoBmo y por qué. **Aquí no hay números**: cada valor que se repite vive
en un solo sitio del código y este documento lo enlaza. Si necesitas uno que no existe, primero se
crea ahí. Lo que solo usa una pieza se queda en ella.

| Qué | Dónde vive |
|---|---|
| Color, letra, espacio, anchos y tiempos de la interfaz | [`tokens.css`](../src/styles/tokens.css) |
| Tiempos y ritmos del lienzo | [`choreography.ts`](../src/lib/choreography.ts) |
| Niveles según el equipo | [`levels.ts`](../src/lib/levels.ts) |
| Figuras de cada parada | [`symbols.ts`](../src/lib/symbols.ts) |
| Cuándo cambia la composición | [`painting.ts`](../src/lib/painting.ts) |

## Principios

1. **Todo son caracteres.** La pintura, el logo, las figuras, el marco de la ventana y su barra
   de progreso. Antes de añadir un icono, una sombra o una caja, busca el carácter que lo cuenta.
2. **Un solo dibujo, vivo.** El lienzo no se corta entre escenas: los mismos caracteres pasan de
   una figura a otra desde donde estén.
3. **El texto manda.** El dibujo se atenúa y se aparta de lo que se lee. Nunca al revés.
4. **Sin animación también está todo.** El contenido y los enlaces no dependen del lienzo ni de
   JavaScript.
5. **Quitar antes que añadir.** Sin librerías de interfaz ni de animación.

## Color y contraste

Negro, blanco y un gris. **El único color de la página es el de la pintura**: por eso se satura,
y por eso nada más lleva color.

- `--color-void`: el fondo. Lo pone `html`, no `body`, para no tapar el lienzo.
- `--color-signal`: lo que se lee y lo que está activo.
- `--color-dim`: notas, etiquetas y controles discretos. Cumple el contraste AA sobre negro; no
  uses un gris más oscuro para texto.

El lienzo detrás del texto se atenúa a `HORIZON_ALPHA` (`PORTRAIT_HORIZON_ALPHA` en vertical, algo
más porque un teléfono se mira a pleno sol).

## Letra

Una sola familia, `--font-mono`: es la voz de la terminal y la misma con la que se dibuja.

| Token | Para qué |
|---|---|
| `--text-xl` | El «404» de la página de error, si no hay dibujo |
| `--text-lg` | El título de una escena o de una ventana, el saludo y la frase del entreacto |
| `--text-base` | El texto que se lee |
| `--text-sm` | Notas, etiquetas y el marco de la ventana |

Todos crecen con la pantalla. La jerarquía sale del tamaño, el peso y el gris, no de más familias.

## Espacio y retícula

- `--space-gutter` es el margen de la página y crece con la pantalla.
- Dentro de un bloque, el espacio va en `em`: sigue al tamaño de su letra.
- Los anchos van en caracteres: `--measure-scene` para el texto de una escena,
  `--measure-panel` para un panel, `--measure-reading` para una página de lectura y
  `--measure-sheet` para la ventana.

**En horizontal**, el texto y la figura forman un solo bloque centrado, y cambian de lado en cada
escena: los caracteres cruzan la pantalla para armar la siguiente. **En vertical**, la figura va
arriba y el texto abajo, a `--scene-lift` del borde. El hueco de la figura es `.scene__figure`; el
lienzo dibuja donde diga la página. En un teléfono (`PHONE_QUERY`) la figura es más pequeña y va
en el centro del hueco que deja el texto: a tamaño completo competía con él, y en los más estrechos
pisaba el título.

**El recorrido** ([`Tour.astro`](../src/components/Tour.astro)) cuenta el método en actos y no se
parece a un proyecto a propósito: un proyecto enseña un resultado; el recorrido, cómo se llega a él.

- **Empieza con un entreacto** (`pause`): el ruido cae al suelo, la pantalla queda vacía y solo se lee
  una frase. Es la única parada sin figura, y por eso se nota que empieza otra cosa.
- **La caída es de verdad** ([`heap.ts`](../src/lib/ascii/heap.ts)): cae lo que hubiera en pantalla, y
  la gravedad, los choques y el rozamiento deciden dónde acaba; no hay un dibujo final. El puntero o el
  dedo levantan un puñado y el clic abre un hueco. El primer actor se arma con lo que quedó en el suelo.
- **La frase del entreacto se escribe** ([`typewriter.ts`](../src/scripts/typewriter.ts)) con el ritmo
  del saludo del inicio. Lo que falta ya ocupa su sitio, invisible: nada se mueve y un lector de
  pantalla lee la frase entera.
- **Después la vista se queda quieta** y cada gesto cambia la frase y la figura, siempre con los mismos
  caracteres.
- **En pantalla va en palabras de todos los días**, sin etiquetas ni definiciones debajo. Las palabras
  técnicas se explican en la ventana de lectura, que acaba en un glosario.
- **Cada acto se entiende solo**, también si se llega por un enlace sin haber visto los proyectos.

La frontera entre horizontal y vertical es `PORTRAIT_QUERY`. Está repetida en [`global.css`](../src/styles/global.css) porque
CSS no puede leerla de TypeScript: si cambia, cambia en los dos.

## La pintura

- **Entera, con negro alrededor**, en escritorio y tableta. No se recorta.
- **En un teléfono** (`PHONE_QUERY`) lleva una composición propia que llena la pantalla: luna,
  remolino, ciprés y pueblo.
- **Del borde se escapan caracteres** que pierden el color hasta ser ruido. Unen el cuadro con el
  resto de la página.
- Las dos versiones salen de `npm run prepare:painting <imagen>`. El recorte, la luz del pueblo y
  la saturación están en [`prepare-painting.mjs`](../scripts/prepare-painting.mjs).
- **No aparece en la vista previa del enlace ni en el banner del README**: ahí solo va el logo. Es
  una sorpresa. Las dos imágenes salen del mismo dibujo, [`logo-art.mjs`](../scripts/logo-art.mjs).

## Enlaces y botones

- Cada signo dice qué va a pasar. Lo que actúa aquí mismo va entre corchetes: `[ cerrar ]`,
  `[ Leer más ]`. Lo que lleva a otro sitio se subraya, y en los proyectos acaba en `→`.
- La excepción es el botón que activa la inclinación del teléfono: va subrayado y en gris, y
  no se invierte al pulsarlo: es un extra, no una invitación.
- Al pulsar se invierten negro y blanco, como lo seleccionado en una terminal. Los puntos del
  índice, en cambio, se encienden.
- El foco del teclado siempre se ve, con el contorno de `:focus-visible`.
- Los puntos del índice miden al menos `--target-min`, aunque su carácter sea más pequeño. Es la
  medida para cualquier control nuevo.

## Ventana de lectura

Está en [`Sheet.astro`](../src/components/Sheet.astro). «Leer más» no saca al visitante del
recorrido.

- El marco son caracteres. El borde derecho hace de barra y se enciende hasta donde se ha leído.
- Sin velo: la página retira su texto y detrás queda el lienzo, vivo.
- En escritorio y tableta deja ver los caracteres alrededor. En un teléfono ocupa casi todo.
- Cerrar queda siempre a la vista y el foco vuelve al enlace que la abrió.

## Movimiento

**Interfaz.** Una sola curva, `--ease-out`: arranca rápido y se posa.

| Token | Para qué |
|---|---|
| `--time-quick` | Abrir la ventana, desvanecer un borde |
| `--time-base` | Aparecer y retirarse |
| `--time-slow` | El texto de una escena al llegar |
| `--time-scene` | El primer texto, al terminar la intro |

Las piezas que entran juntas lo hacen por turnos, separadas por `--stagger`, o por
`--stagger-tight` si son muchas y pequeñas. Se animan `transform` y
`opacity`, que no obligan al navegador a recolocar nada.

El texto llega del lado al que se viaja: de abajo al bajar, de arriba al subir.

**Lienzo.** El scroll elige la figura y la lleva con su texto, pero no marca el ritmo: cada cambio
tiene su reloj y dura lo mismo se llegue como se llegue (`FORM_SECONDS`, `GALLERY_SECONDS`). Los
caracteres pasan por detrás del texto, nunca por encima. Cada figura se dibuja en el
orden en que se trazaría a mano.

**Con el visitante.** El puntero atrae; el clic o el toque aparta. El desorden queda y se
reconstruye solo. Al mover el ratón, arrastrar el dedo o inclinar el teléfono, las capas se corren
según su distancia. Agitarlo ([`shake.ts`](../src/scripts/shake.ts)) sacude solo los caracteres
caídos: es la única escena donde hay algo suelto, y fuera de ella el sensor ni se escucha.

## Niveles

La obra es la misma en los tres; cambia cuántos caracteres hay. Se empieza por el que promete el
equipo, se mide y, si no llega, se baja de uno en uno.

- **Pleno**: escritorio potente.
- **Normal**: teléfonos y equipos corrientes.
- **Calma**: sin tarjeta gráfica o si no llega. Menos caracteres y más grandes; si nadie lo toca,
  se detiene.

`?demo` en la dirección abre el panel de medidas; `?demo=calma`, `?demo=normal` y `?demo=pleno`
fijan además el nivel.

## Barras del navegador en teléfonos

- El lienzo y las escenas miden `lvh`, la pantalla entera: cuando las barras aparecen o se van,
  nada cambia de sitio ni de tamaño.
- La intro es la excepción: siempre se ve con las barras puestas, así que se centra en `svh`.
- Los caracteres caídos del entreacto también: se apoyan en el borde que se ve y bajan con él. Con
  el suelo fijo, la barra los taparía.
- `--bars` es lo que tapan las barras. Lo que se lee o se pulsa termina por encima de ellas.
- Nada de `dvh` ni de consultas de altura cerca de lo que mide un teléfono: cambian con las barras.
- Simular el tamaño de un teléfono no simula sus barras. Cada vista se comprueba con la barra puesta y
  con la barra escondida, y después en un teléfono real.

## Movimiento reducido

Si el sistema lo pide, la pintura se ve quieta y se va con el primer tramo de la página. No hay
intro, raíles ni ruido detrás del texto, y el logo del cierre es una imagen. Lo que mueve
algo en CSS va dentro de `prefers-reduced-motion: no-preference`, o solo se activa
desde un script que lo ha preguntado antes: lo quieto es lo normal y el movimiento se añade.

## Antes de publicar un cambio

1. `npm run build` sin errores.
2. Mirarlo a 375, 768, 1024, 1440 y 2560 px: sin scroll horizontal y con la consola limpia.
3. Mirarlo con movimiento reducido y con el teclado.
4. Si toca el lienzo, comprobar que en reposo no dibuja más que antes.
