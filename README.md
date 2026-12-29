<!-- TODO: assets/banner.svg, cuando Luis elija la idea de las dos escenas. -->

# NeoBmo

**Mi portafolio: un montón de caracteres sueltos que se ordenan hasta formar *La noche estrellada*.**

[Recórrelo en vivo](https://neobmo.github.io/)

<img src="assets/portada.webp" width="100%" alt="Portada del sitio: La noche estrellada de Van Gogh dibujada con caracteres de colores sobre fondo negro, con la luna arriba a la derecha y el ciprés a la izquierda.">

NeoBmo es mi marca; yo soy Luis Rodríguez, desarrollador web. Aquí cuento quién soy, qué he
construido y cómo trabajo con IA. No es una plantilla: el dibujo, el movimiento y los textos se
hicieron para este sitio.

<!-- TODO: por qué existe. Falta que Luis cuente qué quería probar y por qué esta pintura. -->

## Cómo se recorre

1. El caos forma la pintura, carácter por carácter.
2. La pintura se deshace en el logo, `\|°`, y un saludo se escribe solo.
3. El logo se suelta en un ruido de caracteres que te acompaña toda la página.
4. En cada parada, ese ruido dibuja algo: un cuaderno para el blog, un libro de cuentas para
   Cuadre, una escalera para lo que voy aprendiendo.

No hace falta arrastrar la página: un gesto pequeño te lleva a la parada siguiente. Los
caracteres responden al ratón, al dedo y a los clics.

## Las decisiones

- **Un solo dibujo para toda la página.** Hay un lienzo fijo detrás del contenido. Según la
  parada, forma la pintura, el logo, una figura o solo ruido, y cada cambio parte de donde están
  los caracteres: nada se corta entre una escena y otra.
- **El equipo del visitante manda.** El lienzo mide si el equipo llega; si no, usa menos
  caracteres y más grandes. En el nivel más bajo, si nadie lo toca, se detiene.
- **La segunda visita no descarga lo que ya tiene.** Y la portada abre sin conexión.
- **El contenido no depende de la animación.** Sin JavaScript, los textos y los enlaces siguen
  ahí. Si tu sistema pide menos movimiento, ves la pintura quieta y la página se desplaza normal.
- **Sin librerías de interfaz ni de animación.** Astro genera las páginas; el lienzo es
  TypeScript y WebGL escritos para este sitio, con Canvas 2D de respaldo.

## Pruébalo

Necesitas [Node](https://nodejs.org) 24.

```bash
git clone https://github.com/NeoBmo/neobmo.github.io.git
cd neobmo.github.io
npm install
npm run dev
```

Abre `http://localhost:4321`.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local, con los cambios al instante |
| `npm run build` | Revisa los tipos y genera el sitio en `dist/` |
| `npm run preview` | Sirve lo que generó `build` |
| `npm run check` | Solo la revisión de tipos |
| `npm run prepare:painting <imagen>` | Prepara la pintura completa y la composición para teléfonos |
| `npm run prepare:share` | Regenera la imagen que se ve al compartir el enlace |

No hay tests automáticos. Cada cambio se comprueba con `npm run build` y en un navegador real:
escritorio, móvil y con movimiento reducido.

Antes de cambiar un color, un tamaño o un tiempo, mira el [manual de diseño](docs/design.md).

<details>
<summary>Cambiar los textos</summary>

Todo el texto está en Markdown y tiene dos profundidades: el `summary` es lo que se ve en la
portada y el cuerpo es la historia completa.

- `src/content/sections/`: las secciones. `sobre-mi.md` se publica en `/sobre-mi/`.
- `src/content/projects/`: los proyectos. `blog.md` se publica en `/proyectos/blog/`.

Una sección o un proyecto aparece en cuanto existe su archivo. Los campos están en
`src/content.config.ts`.

</details>

<details>
<summary>Estructura del proyecto</summary>

| Ruta | Contenido |
|---|---|
| `src/content/` | Los textos |
| `src/pages/`, `src/layouts/`, `src/components/` | Rutas, plantilla y piezas |
| `src/lib/ascii/` | El motor del lienzo: mueve los caracteres y los dibuja |
| `src/lib/` | La coreografía, las figuras de cada parada y el saludo |
| `src/scripts/` | Lo que corre en el navegador: la intro, las paradas y las ventanas de lectura |
| `src/styles/` | Colores, medidas y estilos |
| `src/assets/`, `public/` | Pintura, fuente, logo, retrato e icono |
| `docs/` | El manual de diseño |
| `scripts/` | Preparación de la pintura y de la imagen para compartir |

</details>

<details>
<summary>Publicación</summary>

Cada push a `main` publica en GitHub Pages con `.github/workflows/deploy.yml`. La imagen para
compartir se regenera a mano y se sube con el commit: Astro le cambia el nombre en cada versión,
así las redes no muestran la anterior.

</details>

## Créditos

*La noche estrellada* es de Vincent van Gogh (1889) y está en dominio público. La letra es
[JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), con licencia SIL Open Font License
([texto](src/assets/fonts/OFL.txt)). El código es © Luis Rodríguez.

Hecho por Luis Rodríguez · [neobmo.github.io](https://neobmo.github.io)
