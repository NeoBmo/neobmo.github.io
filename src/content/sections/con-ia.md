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
      - Un chat te responde.
      - Un agente abre tus archivos, escribe el código y lo prueba.
    term:
      word: agente
      meaning: una IA que además hace
  - figure: sheet
    lines:
      - "Sabe mucho, pero es su primer día: no sabe cómo trabajo."
      - Se lo dejé por escrito.
    term:
      word: contexto
      meaning: lo que la IA tiene delante
  - figure: sizes
    lines:
      - "La web de un club son tres archivos: se comprueba mirándola."
      - "Una app que mueve dinero: pruebas en cada cambio y mi visto bueno."
    term:
      word: riesgo
      meaning: cuánto cuesta equivocarse
afterProjects: true
order: 2
---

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

## Cada IA es distinta

Con la misma configuración, cada IA me responde de otra manera. Por eso no ato una tarea a una marca: digo qué capacidad necesita. Revisar algo delicado pide la más alta; documentar, una intermedia.

Tampoco la más rápida es siempre la que mejor razona. El guion de esta sección lo revisó un modelo gratuito que no había visto la conversación, y encontró un fallo que la IA principal había dado por bueno. Por eso quien revisa no es quien hizo el trabajo. Es mi experiencia, no una medición.

withIA no es una verdad absoluta: es lo que he aprendido hasta hoy. Lo que se puede mejorar, se mejora.

## Un caso real

Una de esas barreras es un *hook*: un programa que se ejecuta antes de cada comando del agente. Impide hacer commits directos en la rama principal, pero también bloqueaba comandos inofensivos que solo mencionaban un commit.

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
