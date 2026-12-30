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
  - figure: sizes
    lines:
      - "Un ajuste pequeño: lo compruebo yo mirándolo."
      - "Cambiar toda una funcionalidad: pruebas rigurosas y una segunda revisión antes de darlo por bueno."
afterProjects: true
order: 2
---

## Yo sigo al volante

Si has usado ChatGPT o Gemini, ya conoces un LLM: *Large Language Model*, un modelo de lenguaje grande. Leyó una cantidad enorme de texto y aprendió a predecir qué palabra viene después. Por eso suena tan seguro, también cuando se equivoca.

Un agente es ese mismo modelo con manos: abre mis archivos, ejecuta comandos y escribe código.

Y está el *vibe coding*, que es programar por sensaciones: pides algo, parece que funciona y lo dejas así, sin mirar qué hay dentro. Yo hago lo contrario. Pregunto lo que no entiendo, investigo antes de decidir y no doy nada por terminado sin evidencia. La IA me ahorra el trabajo de manos, no el de pensar.

No es un curso: es la vitrina de qué hago y cómo lo hago, mientras sigo aprendiendo.

## Si la IA lo hace todo, ¿para qué esto?

Porque hace lo que le pides, y si no le cuentas nada te responde como a cualquiera. No sabe qué me importa, qué no se puede romper ni cuándo parar. Eso lo pongo yo.

Así que no me adapto a la IA: la adapto a mí. Yo hago webs, y por eso le escribí que las mire a tamaño de teléfono, que las recorra con el teclado y que nada de dinero se cierre sin mi aprobación. Un científico de datos le escribiría otra cosa. El método puede ser el mismo; el criterio es de cada uno.

Si aun así crees que sobra, me interesa discutirlo. El repositorio está abierto para eso.

## De la idea a la tarea

Todo empieza como texto: una idea, una duda, una lluvia de ideas. Antes de programar la ordeno hasta que queda claro qué tiene que pasar, y de ahí salen tareas pequeñas, que puedo priorizar y comprobar una a una. Corregir una frase cuesta menos que corregir el código que salió de ella.

## El bucle

Cada tarea da la misma vuelta: entender qué se pide, planificar si hace falta, hacerlo, comprobarlo y cerrar. El agente puede darla solo. Si algo falla, busca la causa y lo intenta de nuevo, tres veces como mucho. A la tercera para, y decido yo.

El fallo típico de un agente es decirte «listo» sin haberlo comprobado. Por eso qué significa terminado se escribe antes de empezar, y lo juzga otro que no hizo el trabajo.

Un modelo muy capaz tampoco lo garantiza: puede quedar muy cerca de lo que buscaba, o muy lejos. Por eso cada agente recibe una tarea acotada, y los sigo afinando.

## Quién hace qué

Una IA tiende a darte la razón, y a mí un «sí» cómodo no me sirve. Quiero que me digan qué está mal y qué se puede mejorar. Por eso reparto el trabajo, y nadie se corrige a sí mismo.

- **Yo** decido lo importante y respondo del resultado.
- **El coordinador** es la conversación principal: afina lo que pido, reparte y juzga.
- **El implementador** hace una sola tarea y enseña la prueba de que funciona.
- **El revisor** mira un cambio que no escribió, sin saber cómo se llegó a él.
- **El escritor** documenta lo que existe, con el código delante.
- **Las barreras** frenan lo peligroso aunque el agente se olvide.

## Cada IA es distinta

Le doy la misma configuración a dos IAs y no trabajan igual: cambia cómo me hablan y lo que encuentran. Por eso no escribo «esto lo hace tal modelo», sino qué necesita la tarea. Revisar algo delicado pide el más capaz que tenga; documentar, uno intermedio.

Rápido tampoco es lo mismo que acertado. El guion de esta sección lo revisó un modelo gratuito que no había visto la conversación, y encontró un fallo que a la IA principal se le había pasado. Es mi experiencia, no una medición.

withIA no es una verdad absoluta: es lo que he aprendido hasta hoy. Lo que se puede mejorar, se mejora.

## Un caso real

Una de esas barreras es un *hook*: un programa que mira cada comando antes de que se ejecute. Este impide guardar cambios directamente en la rama principal, la que se publica. El problema: también bloqueaba comandos inofensivos que solo mencionaban un commit.

1. **Un agente lo arregló.** Dejó de mirar lo que iba entre comillas y la falsa alarma desapareció.
2. **Otro lo revisó sin saber cómo se hizo.** Comparó la versión nueva con la anterior en un repositorio desechable. Un commit escrito dentro de otro comando antes se bloqueaba y ahora pasaba.
3. **Se eligió el lado seguro.** En lugar de sumar excepciones, se volvió a mirar todo: bloquear de más antes que dejar pasar algo.
4. **Se cerró con pruebas.** 57 casos y otra comprobación independiente. [Este es el cambio](https://github.com/NeoBmo/withIA/commit/cff3bc3).

Sigue sin ser perfecto, y quedó escrito lo que el hook todavía no ve. La barrera de verdad es la protección de la rama en GitHub.

## Qué no prometo

No hay porcentajes de ahorro ni prueba de que así se trabaje mejor o más rápido: no está medido, y los datos son de una sola persona. Tampoco hay barreras absolutas: cada una tiene límites, y están escritos.

## Para probarlo

El método está en el repositorio, con licencia MIT: el proceso, los papeles, las reglas y lo que no ha funcionado. Puedes copiarlo, discutirlo o descartarlo.

El repositorio también cambia y mejora. Quisiera que algún día sea una comunidad, donde quienes usan modelos potentes como Claude y quienes trabajan con modelos gratuitos o locales compartan lo que mejor les funciona para cada tarea.
