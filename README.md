<p align="center">
  <a href="https://neobmo.github.io/">
    <img src="assets/banner.svg" width="100%" alt="El logo de NeoBmo, una barra inclinada, una barra recta y un círculo, escrito con caracteres blancos sobre negro. Cada pocos segundos sus caracteres salen disparados y el logo se rehace.">
  </a>
</p>

# NeoBmo

[Recórrelo en vivo](https://neobmo.github.io/)

Soy Luis Rodríguez, desarrollador web. Convierto ideas y procesos manuales en herramientas web
simples, que la gente entiende y usa.

Este es mi portafolio: quién soy, qué he construido y cómo trabajo con IA. El dibujo, el
movimiento y los textos se hicieron para este sitio.

## Con qué está hecho

| Tecnología | Para qué |
|---|---|
| [Astro](https://astro.build) 7 | Convierte los textos en páginas HTML ya listas |
| TypeScript | El motor del dibujo, la intro, las paradas y las ventanas de lectura |
| WebGL | Dibuja miles de caracteres por fotograma; si no está, los dibuja Canvas 2D |
| CSS | La interfaz, con sus valores reunidos en `tokens.css` |
| Service worker | Guarda lo ya descargado para la segunda visita |
| GitHub Actions y Pages | Compilan y publican cada cambio |

En el navegador no hay ninguna librería ajena: todo el JavaScript de la portada pesa unos 21 KB
comprimido.

## Las decisiones

- **Cada carácter hace de pincelada.** La pintura de la portada se divide en celdas. La luz de cada una decide
  cuánto llena su carácter, de `.` a `@`. En los tonos medios manda la dirección de la pincelada,
  que elige entre `-`, `/`, `|` y `\`.
- **Un solo dibujo para toda la página.** Los mismos caracteres pasan de una figura a otra desde
  donde estén: nada se corta entre una escena y la siguiente.
- **El equipo del visitante manda.** El lienzo mide si el equipo llega; si no, dibuja menos
  caracteres. En el nivel más bajo son más grandes y, si nadie los toca, se detienen.
- **La segunda visita no descarga lo que ya tiene.** Y la portada abre sin conexión.
- **El contenido no depende de la animación.** Sin JavaScript, los textos y los enlaces siguen
  ahí. Si tu sistema pide menos movimiento, ves la pintura quieta y la página se desplaza normal.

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
<summary>Regenerar las imágenes</summary>

| Comando | Qué hace |
|---|---|
| `npm run prepare:painting <imagen>` | Prepara la pintura completa y la composición para teléfonos |
| `npm run prepare:share` | La imagen que se ve al compartir el enlace |
| `npm run prepare:banner` | El banner de este README |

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
| `scripts/` | Preparación de la pintura, del banner y de la imagen para compartir |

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
