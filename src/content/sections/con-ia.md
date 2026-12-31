---
title: Cómo trabajo con IA
kicker: Mi método
summary: "No es vibe coding: es delegar con método. La IA escribe; yo fijo qué significa terminado, compruebo y decido."
repo: https://github.com/NeoBmo/withIA
beats:
  - figure: fallen
    pause: true
    lines:
      - Hasta aquí, lo que he hecho.
      - Ahora, cómo lo hago.
  - figure: agent
    lines:
      - Un chat te explica cómo hacerlo.
      - Un agente entra en el proyecto y lo hace.
  - figure: sheet
    lines:
      - Sabe programar. Lo que no sabe es cómo trabajo yo.
      - "Así que se lo escribí: qué comprobar, qué no tocar y cuándo preguntarme."
  - figure: checks
    lines:
      - "Un ajuste pequeño: lo compruebo yo mirándolo."
      - "Cambiar toda una funcionalidad: pruebas rigurosas y una segunda revisión antes de darlo por bueno."
afterProjects: true
order: 2
---

## Yo sigo al volante

Un agente es el modelo de un chat, pero con manos: abre mis archivos, ejecuta comandos y escribe código. Dejarlo hacer y darlo por bueno porque parece que funciona se llama *vibe coding*. Yo hago lo contrario: pregunto lo que no entiendo, investigo antes de decidir y no cierro nada sin evidencia.

La IA me ahorra el trabajo de manos, no el de pensar.

## Si la IA lo hace todo, ¿para qué esto?

Porque hace lo que le pides, y si no le cuentas nada te responde como a cualquiera. No sabe qué me importa, qué no se puede romper ni cuándo parar.

Así que no me adapto a la IA: la adapto a mí. Hago webs detalladas, a la medida de quien las va a usar, y eso está escrito: que las mire a tamaño de teléfono, que las recorra con el teclado y que nada de dinero se cierre sin mi aprobación.

Si aun así crees que sobra, me interesa discutirlo. El repositorio está abierto para eso.

## De la idea a la tarea

Entre una idea y el código hay un embudo: qué quiero hacer, cómo se puede hacer, qué tiene que cumplir y en qué fases se divide. Al final quedan tareas pequeñas, que puedo ordenar y comprobar una a una.

Cada tarea da la misma vuelta: entender, planificar si hace falta, hacer, comprobar y cerrar. Si algo falla, el agente busca la causa y lo intenta de nuevo, tres veces como mucho. A la tercera para, y decido yo. Ese límite existe porque un agente llegó a pasar unos 43 minutos dando vueltas a lo mismo.

## Nadie se corrige a sí mismo

Una IA tiende a darte la razón, y si se revisa sola acaba de acuerdo consigo misma. A mí no me sirve un «sí» cómodo, ni una prueba que pasa porque la ajustaron para que pasara. Por eso reparto el trabajo:

- **Yo** decido lo importante y respondo del resultado.
- **El coordinador** es la conversación principal: afina lo que pido, reparte y juzga.
- **El pez dorado** llega sin memoria, lee solo el plan y le busca fallos.
- **El implementador** hace una sola tarea y enseña la prueba de que funciona.
- **El revisor** mira un cambio que no escribió, sin saber cómo se llegó a él.
- **El escritor** documenta lo que existe, con el código delante.

Y si un agente se olvida de algo, quedan las barreras: programas que frenan una orden peligrosa antes de que se ejecute. También fallan. Al arreglar la falsa alarma de una, otro agente descubrió que ahora dejaba pasar lo que debía bloquear. [Así se cerró](https://github.com/NeoBmo/withIA/commit/cff3bc3).

## Cada IA es distinta

La misma configuración no garantiza la misma respuesta. Le doy las mismas instrucciones a dos IAs, y cambia cómo me hablan y lo que encuentran. Por eso no escribo qué modelo hace cada cosa, sino qué necesita la tarea: revisar algo delicado pide el más capaz que tenga; documentar, uno intermedio.

## El sistema es mío, no del modelo

Mi forma de trabajar está escrita en archivos de texto, versionados en git: una doctrina común, los agentes, las reglas y las skills. La usan Claude Code y OpenCode, este último con modelos gratuitos; cada herramienta solo tiene un adaptador pequeño. Si mañana cambio de herramienta, el método se queda.

## Una biblioteca de habilidades

Una skill es un manual breve que el agente abre solo cuando la tarea lo pide. Unas las escribo, otras las adapto y otras las recojo de internet. Ninguna de afuera entra sin pasar antes una revisión: si no puedo leer su código, no se instala. Estas son algunas de las mías:

- **vet** evalúa una herramienta externa antes de instalarla y anota el veredicto.
- **sdd** decide cuánta planificación pide una tarea y escribe la especificación, el plan y las tareas.
- **web-quality-gate** revisa una web antes de publicarla: accesibilidad, rendimiento, SEO, seguridad y páginas legales.
- **hardening-server-writes** protege las escrituras de servidor con dinero o stock contra carreras y reintentos.
- **readme-craft**, **astro-pages-seo** y **slow-network-check** nacieron construyendo este portafolio.

Cada una ocupa espacio en la conversación, así que no se crean por intuición. Primero miro qué falla de verdad; después, cuánto se usa cada una y si evita un fallo real. La que no se usa ni evita nada, se retira.

## Crece con cada error

Le pido a la IA el porqué de cada acción y de cada recomendación. Así aprendo por qué de una forma sí y de otra no, y cuando fallo, cómo no repetirlo. Cada fallo se convierte en algo concreto: una regla, una barrera, una skill o un test, según qué lo arregla de verdad.

En noviembre de 2026 revisé los commits de arreglo y catorce días de conversaciones con el agente. Salieron 88 fallos reales: 60 de git, 18 que corregí yo y 10 que el propio modelo admitió. La validación de servidor tuvo una skill; las reglas de negocio, tests en cada proyecto; las afirmaciones sin comprobar, una tabla de evidencia obligatoria.

## Qué no prometo

No hay porcentajes de ahorro ni prueba de que así se trabaje mejor o más rápido: no está medido, y los datos son de una sola persona. La skill que protege escrituras de servidor se probó con ella y sin ella, y no ganó en su criterio principal. Está escrito así, en lugar de esconderlo: un método que solo cuenta sus aciertos no se puede corregir.

## Para probarlo

El método está en el repositorio, con licencia MIT. Puedes copiarlo, discutirlo o descartarlo. También cambia: es lo que he aprendido hasta hoy, no una verdad absoluta.

Quisiera que algún día sea una comunidad, donde quienes usan modelos potentes como Claude y quienes trabajan con modelos gratuitos o locales compartan lo que mejor les funciona para cada tarea.

## Glosario

- **LLM.** *Large Language Model*, modelo de lenguaje grande: el programa que predice texto. Como el autocompletado del teléfono, con muchísima más lectura.
- **Agente.** Un modelo que además actúa: abre archivos, ejecuta comandos y mira si funcionó.
- **Prompt.** Lo que le pides. Cuanto más claro digas cuándo está terminado, mejor.
- **Contexto.** Lo que el modelo tiene delante en ese momento. Es como un escritorio: si se llena, algo tiene que salir.
- **Token.** El trozo de texto en que se mide, y se cobra, lo que el modelo lee y escribe. Por eso le doy solo lo necesario.
- **Skill.** Un manual breve que el agente abre cuando la tarea lo pide.
- **Subagente.** Un ayudante con una sola tarea, que no ha visto la conversación.
- **Especificación.** Qué tiene que pasar, escrito antes de programarlo.
- **Permisos.** Lo que el agente puede hacer, lo que tiene prohibido y lo que debe preguntar.
- **Hook.** Un programa que mira un comando antes de que se ejecute y puede frenarlo.
- **CI/CD.** Un servidor que comprueba cada cambio (CI) y otro paso que lo publica (CD).

El [glosario completo](https://github.com/NeoBmo/withIA/blob/main/glossary.md), con más ejemplos, está en el repositorio.
