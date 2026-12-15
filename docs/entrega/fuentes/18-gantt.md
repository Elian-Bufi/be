# 18 · Gantt

*El cronograma de BE, de la idea a la mesa examinadora: etapas, tareas, fechas, duraciones, dependencias e hitos.*

> Primero entender, después construir: el núcleo empezó con la especificación completa, y cada cambio posterior entró con su decisión registrada.

**Autor:** Elián Bufi  
**Carrera:** Analista de Sistemas, Escuela Da Vinci  
**Fecha:** Diciembre de 2026

> **Resumen.** Ocho etapas, de junio a diciembre de 2026. Primero la especificación completa; después el núcleo, en diez días; dos vueltas de ampliación, una de consolidación, el cierre y la defensa.

**Entregable:** 18 · Gantt  
**Fecha:** Diciembre de 2026

# Resumen

*Cómo se ordenó el trabajo en el tiempo y qué habilitó cada etapa.*

El proyecto se planificó en ocho etapas. La especificación completa se escribió antes de programar: la visión y el alcance, el modelo de negocio, los requisitos, los casos de uso, el modelo de dominio, la arquitectura, la seguridad, los contratos de la API y el plan de pruebas. Los requisitos salen de tres fuentes: la experiencia de acompañar como coach a personas en nutrición y entrenamiento, los métodos y protocolos publicados de cada área, y los perfiles de diseño del mapa de empatía y del buyer persona, escritos como hipótesis que confirma el piloto. Con eso cerrado, el núcleo (cuentas, vínculos, permisos y las tres áreas) se construyó en diez días, porque cada parte ya tenía definidos sus requisitos, sus operaciones y sus pruebas. Después vinieron dos vueltas de ampliación, una de consolidación con la prueba en el teléfono, el cierre con los gráficos comparativos y la entrega al tutor, y la defensa.

La construcción, del núcleo a la entrega al tutor, llevó **10 semanas, del 16/9 al 27/11/2026, con unas 500 horas de desarrollo**. La etapa de la defensa, del 26/11 al 13/12, suma las correcciones del tutor y lo último que pidió la defensa (el informe de revisión, las fotos de chequeo y las sesiones en la app); del 14 al 17/12 hay solo ensayos, sin código.

- **8** etapas: De junio a diciembre de 2026.
- **2 meses** de especificación: Antes de la primera línea de código.
- **10 días** para el núcleo: Del 16 al 25 de septiembre.
- **10 semanas** de construcción: Del 16/9 al 27/11, unas 500 horas de desarrollo.
- **25/11** entrega al tutor: Antes de la mesa examinadora.
- **18/12** la defensa: Ante la mesa examinadora.

![Figura 1: Los hitos del proyecto](la-arma-la-herramienta)

> **Texto de la figura:**
> - 18/9
> - Primera app
> - La app, publicada para instalar en el teléfono.
> - 25/9
> - El ciclo completo
> - Del plan a la revisión, funcionando en la nube.
> - 20/10
> - Primera versión de la tesis
> - El primer documento completo.
> - 25/10
> - Administración
> - La habilitación de profesionales por área, con segundo factor.
> - 6/11
> - Presentación al tutor
> - El sistema, de punta a punta.
> - 25/11
> - Entrega al tutor
> - Los entregables y el documento de tesis.
> - 18/12
> - Mesa examinadora
> - La defensa ante el tribunal.

# 1. El diagrama de Gantt

*Cada barra es una tarea, agrupada por etapa; la barra oscura es la duración de la etapa y los rombos, sus hitos.*

Tres decisiones ordenan el cronograma:

- **01 · Especificar primero.** Dos meses para la especificación completa y ninguna línea de código. Por eso el núcleo entró en diez días: cada parte tenía sus requisitos, sus operaciones y sus pruebas.

- **02 · El ciclo completo, temprano.** Antes de ampliar, el ciclo entero (del plan a la revisión) funcionando en la nube. Cada ampliación se sumó sobre algo que ya andaba de punta a punta.

- **03 · Probar en todas las etapas.** Cada cambio entra con sus pruebas automáticas y la verificación en verde, y la prueba en el teléfono ordena la vuelta siguiente.

*Figura 2: Las tres decisiones que ordenan el cronograma.*

**Cómo se trabajó.** El desarrollo fue incremental sobre una especificación completa: dos meses de especificación, el ciclo entero funcionando en la nube en diez días y después vueltas cortas, cada una sobre algo que ya andaba de punta a punta; la prueba en el teléfono ordenó las vueltas siguientes. El control de cambios fue el mismo en todo el proyecto: cada cambio de alcance quedó como una decisión registrada, con su requisito, su caso de uso y sus pruebas, y no entró sin la verificación en verde. Lo de diciembre se ordenó igual, después de la devolución del tutor y del simulacro.

```mermaid
gantt
  title BE, de junio a diciembre de 2026
  dateFormat YYYY-MM-DD
  axisFormat %d/%m
  section 1 · Idea
  Propuesta y prototipo :t1, 2026-06-11, 2026-07-17
  section 2 · Especificación
  La especificación completa :t2, 2026-07-18, 2026-09-15
  section 3 · Núcleo
  Identidad, cuenta y acceso :t3, 2026-09-16, 2026-09-19
  Vínculo, consentimiento y permisos :t4, 2026-09-19, 2026-09-20
  Nutrición, Entrenamiento y Antropometría :t5, 2026-09-19, 2026-09-22
  Pedidos de información y hábitos :t6, 2026-09-21, 2026-09-22
  Seguimiento profesional :t7, 2026-09-22, 2026-09-25
  section 4 · Ampliación
  Escritorio del profesional por áreas :t8, 2026-09-26, 2026-10-21
  Recetas, entrenamiento por serie, agenda y acceso con Google :t9, 2026-09-26, 2026-10-21
  section 5 · Consolidación
  Administración y segundo factor :t10, 2026-10-22, 2026-10-25
  Prueba en el teléfono :t11, 2026-10-26, 2026-10-30
  section 6 · Segunda vuelta
  Formularios de inicio y coordinación entre áreas :t12, 2026-11-02, 2026-11-07
  Editores, fuerza estimada y acceso :t13, 2026-11-08, 2026-11-13
  section 7 · Cierre
  Pulido de la app y del website :t14, 2026-11-14, 2026-11-18
  Gráficos comparativos :t15, 2026-11-14, 2026-11-22
  Historia anterior :t16, 2026-11-17, 2026-11-22
  Planificación de Entrenamiento y Nutrición :t17, 2026-11-15, 2026-11-19
  Patrones, el calculador del objetivo y la muestra del tutor :t18, 2026-11-19, 2026-11-20
  Evaluación inicial, Kerr, RPE y Recetario de BE :t19, 2026-11-20, 2026-11-22
  Pruebas finales, manuales y video :t20, 2026-11-20, 2026-11-25
  section 8 · Defensa
  Correcciones del tutor y simulacro :t21, 2026-11-26, 2026-12-06
  Informe de revisión, fotos de chequeo y permisos juntos :t22, 2026-12-07, 2026-12-13
  Sesiones y series en la app :t23, 2026-12-07, 2026-12-13
  Recetas al planificar, hoja del plan y toma por método :t24, 2026-12-09, 2026-12-13
  Ensayo de la defensa :t25, 2026-12-14, 2026-12-17
  Mesa examinadora :milestone, t26, 2026-12-18, 0d
```

*Figura 3: El diagrama de Gantt de BE, de junio a diciembre de 2026, por semanas. Responsable de todas las tareas: Elián Gastón Bufi.*

# 2. Las tareas

*Cada tarea con su inicio, su fin, su duración, de qué depende y qué la da por terminada.*

**Tabla 1.** Las tareas del cronograma. Las duraciones son en días corridos.

| Etapa | Tarea | Inicio | Fin | Días | Depende de | La da por terminada |
| --- | --- | --- | --- | --- | --- | --- |
| 1 · Idea | Propuesta y prototipo | 11/6 | 17/7 | 37 | — | La propuesta presentada en el Seminario de Sistemas y un prototipo |
| 2 · Especificación | Visión, alcance, negocio, requisitos, casos de uso, dominio, arquitectura, seguridad, contratos de la API y plan de pruebas | 18/7 | 15/9 | 60 | Idea | Los documentos de la especificación, cerrados y versionados |
| 3 · Núcleo | Identidad, cuenta y acceso | 16/9 | 19/9 | 4 | Especificación | Crear la cuenta, entrar y salir, en la app y en el website |
| 3 · Núcleo | Vínculo, consentimiento y permisos | 19/9 | 20/9 | 2 | Identidad | La persona acepta el vínculo y autoriza cada área |
| 3 · Núcleo | Nutrición, Entrenamiento y Antropometría | 19/9 | 22/9 | 4 | Vínculo | Un plan activado como versión, lo registrado aparte y las tomas con su método |
| 3 · Núcleo | Pedidos de información y hábitos | 21/9 | 22/9 | 2 | Vínculo | El profesional pide información y la persona responde desde la app |
| 3 · Núcleo | Seguimiento profesional | 22/9 | 25/9 | 4 | Las tres áreas | El ciclo completo, de la evaluación a la revisión, funcionando en la nube |
| 4 · Ampliación | Escritorio del profesional por áreas | 26/9 | 21/10 | 26 | Núcleo | La cartera, la ficha, la línea de tiempo y «Analizar» en el website |
| 4 · Ampliación | Recetas, entrenamiento por serie, agenda y acceso con Google | 26/9 | 21/10 | 26 | Núcleo | Cada función, con sus pruebas y en la app publicada |
| 5 · Consolidación | Administración y segundo factor | 22/10 | 25/10 | 4 | Escritorio | La habilitación de profesionales por área, con fundamento |
| 5 · Consolidación | Prueba en el teléfono | 26/10 | 30/10 | 5 | Administración | El recorrido completo probado en un teléfono, con sus hallazgos |
| 6 · Segunda vuelta | Formularios de inicio y coordinación entre áreas | 2/11 | 7/11 | 6 | Prueba en el teléfono | El resumen y el plan vigente de otras áreas, con el permiso de la persona |
| 6 · Segunda vuelta | Editores, fuerza estimada y acceso | 8/11 | 13/11 | 6 | Formularios | Los editores que se guardan solos, el 1RM estimado y el acceso del profesional con contraseña o Google |
| 7 · Cierre | Pulido de la app y del website | 14/11 | 18/11 | 5 | Segunda vuelta | Las tandas del pulido, con su revisión |
| 7 · Cierre | Gráficos comparativos | 14/11 | 22/11 | 9 | Segunda vuelta | Las comparativas en el tiempo, por área y entre áreas |
| 7 · Cierre | Historia anterior | 17/11 | 22/11 | 6 | Gráficos comparativos | El profesional nuevo ve la historia anterior, con la autorización de la persona |
| 7 · Cierre | Planificación de Entrenamiento y Nutrición | 15/11 | 19/11 | 5 | Segunda vuelta | Fases, bloques, calentamiento, plantillas sin persona, alimentos propios y el catálogo verificado |
| 7 · Cierre | «Patrones», el calculador del objetivo y la muestra del tutor | 19/11 | 20/11 | 2 | Gráficos comparativos | Los enfoques, el objetivo calculado con una toma y la muestra para probar BE |
| 7 · Cierre | Evaluación inicial, Kerr, RPE y Recetario de BE | 20/11 | 22/11 | 3 | Planificación de Entrenamiento y Nutrición | La evaluación en tres bloques, los métodos elegidos antes de medir, el RPE y el Recetario de BE |
| 7 · Cierre | Pruebas finales, manuales y video | 20/11 | 25/11 | 6 | Gráficos e historia anterior | La medición de los casos de prueba, los manuales con capturas reales y el video |
| 8 · Defensa | Correcciones del tutor y simulacro | 26/11 | 6/12 | 11 | Entrega al tutor | La devolución del tutor, atendida, y el simulacro de la defensa del 4/12 |
| 8 · Defensa | Informe de revisión, fotos de chequeo y permisos juntos | 7/12 | 13/12 | 7 | Correcciones | La revisión armada como informe, con sus salidas y el recap; las fotos de chequeo con su permiso; todos los permisos juntos al aceptar |
| 8 · Defensa | Sesiones y series en la app | 7/12 | 13/12 | 7 | Correcciones | La sesión que se renueva sola, «¿Cuántas hiciste?», el tope de 12 horas y el cardio con su duración |
| 8 · Defensa | Recetas al planificar, hoja del plan y toma por método | 9/12 | 13/12 | 5 | Correcciones | Los filtros y el tipo de comida de las recetas, la hoja del plan con fotos y la toma que dice qué falta para cada método |
| 8 · Defensa | Ensayo de la defensa | 14/12 | 17/12 | 4 | Las tres anteriores | La presentación y la demostración, ensayadas sobre el sistema cerrado |
| 8 · Defensa | Mesa examinadora | 18/12 | 18/12 | 1 | Ensayo | La defensa ante el tribunal |
