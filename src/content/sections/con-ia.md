---
title: Cómo trabajo con IA
kicker: Un caso real
summary: "No es vibe coding: es delegar con método. La IA escribe; yo fijo qué significa terminado, compruebo y decido."
repo: https://github.com/NeoBmo/withIA
beats:
  - figure: lock-loose
    lines:
      - Un seguro evita que cambie algo importante por error.
      - Pero saltaba cuando no debía.
  - figure: lock
    lines:
      - Una IA lo arregla.
      - Parece terminado.
  - figure: lock-broken
    lines:
      - Otra lo revisa sin saber cómo se hizo.
      - "Encuentra un fallo: ahora deja pasar algo peligroso."
  - figure: lock-tested
    lines:
      - Se corrige.
      - Y se prueba de 57 maneras distintas.
  - figure: loop
    lines:
      - Quien hace el trabajo no es quien lo aprueba.
      - La IA cambia. El criterio no.
afterProjects: true
order: 2
---

## El caso, con sus nombres

El seguro es un *hook*: un programa que se ejecuta antes de cada comando del agente. Este impide hacer commits directos en la rama principal, pero también bloqueaba comandos inofensivos que solo mencionaban un commit.

1. **Un agente lo arregló.** Dejó de mirar lo que iba entre comillas y la falsa alarma desapareció.
2. **Otro lo revisó sin saber cómo se hizo.** Comparó la versión nueva con la anterior en un repositorio desechable. Un commit escrito dentro de otro comando antes se bloqueaba y ahora pasaba.
3. **Se eligió el lado seguro.** En lugar de sumar excepciones, se volvió a mirar todo: bloquear de más antes que dejar pasar algo.
4. **Se cerró con pruebas.** 57 casos y otra comprobación independiente. [Este es el cambio](https://github.com/NeoBmo/withIA/commit/cff3bc3).

Sigue sin ser perfecto, y quedó escrito lo que el hook todavía no ve. La barrera de verdad es la protección de la rama en GitHub.

## Yo sigo al volante

Un agente de IA es un modelo que, además de responder, lee archivos, ejecuta comandos y escribe código. Hacer *vibe coding* es pedirle algo y aceptar lo que devuelva sin leerlo. Yo hago lo contrario: pregunto lo que no entiendo, investigo antes de decidir y nada se da por terminado sin evidencia. La IA me ahorra el trabajo de manos, no el de pensar.

No es un curso: es la vitrina de qué hago y cómo lo hago, mientras sigo aprendiendo.

## De la idea a la tarea

Un proyecto empieza como texto: una idea, una duda, una lluvia de ideas. Antes de hacer hay que entender, así que esa lluvia se ordena hasta volverse una especificación, y la especificación, tareas puntuales que se pueden priorizar y comprobar una a una.

## El bucle

Cada tarea recorre los mismos pasos: entender el pedido, planificar si aporta, actuar, evaluar con evidencia y cerrar. El agente puede recorrerlo solo, una y otra vez. Si la evaluación falla, se busca la causa, se ajusta y se vuelve a intentar, con un máximo de tres intentos. Al tercero, paro y decido yo.

El fallo típico de un agente es declarar terminado algo que no comprobó. Por eso el criterio se fija antes de empezar y lo juzga quien no hizo el trabajo.

Un modelo muy capaz no garantiza el resultado: puede quedar muy cerca o muy lejos de lo buscado. Por eso cada agente recibe una tarea acotada, y los sigo afinando.

## Quién hace qué

Una IA tiende a darte la razón. Yo no quiero un «sí» cómodo: quiero un margen enorme para ver lo malo, lo mejorable y lo que está mal. Por eso los agentes funcionan como inspectores, cada uno con una perspectiva distinta.

- **Yo** decido lo crucial y respondo del resultado.
- **El coordinador**, la sesión principal del agente, afina el pedido, fija el criterio, reparte y juzga.
- **Un implementador** ejecuta una tarea acotada y devuelve evidencia.
- **Un revisor** con contexto limpio juzga un cambio que no escribió.
- **Un escritor** documenta lo que existe, contrastado con el código.
- **Las barreras**, permisos y hooks, frenan lo peligroso aunque el agente lo olvide.

## Qué no prometo

No hay porcentajes de ahorro ni prueba de que así se trabaje mejor o más rápido: no está medido, y los datos son de una sola persona. Tampoco hay barreras absolutas: cada una tiene límites, y están escritos.

## Para probarlo

Todo está escrito en el repositorio, con licencia MIT: el método, los agentes, las reglas y lo que no ha funcionado. Puedes copiarlo, discutirlo o descartarlo.

El repositorio también cambia y mejora. Quisiera que algún día sea una comunidad, donde quienes usan modelos potentes como Claude y quienes trabajan con modelos gratuitos o locales compartan lo que mejor les funciona para cada tarea.
