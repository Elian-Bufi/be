# 20 · Mapa de empatía

*Qué piensa, ve, oye y hace cada usuario de BE: la profesional que lo elige y la persona que lo usa todos los días.*

> Si BE no le sirve a uno de los dos, no le sirve a ninguno.

**Autor:** Elián Bufi  
**Carrera:** Analista de Sistemas, Escuela Da Vinci  
**Fecha:** Diciembre de 2026

> **Resumen.** Dos mapas, uno por usuario, y un cruce de cada dolor con lo que BE hace. Son perfiles de diseño armados desde el dominio y desde mi experiencia como coach; el último capítulo los convierte en las preguntas del piloto.

**Entregable:** 20 · Mapa de empatía  
**Fecha:** Diciembre de 2026

# Resumen

*BE tiene dos usuarios que necesitan cosas distintas, y cada uno sostiene al otro.*

El profesional elige BE y lo paga. La persona lo usa todos los días desde el teléfono. El profesional no adopta algo que sus personas abandonan, y la persona no instala nada que su profesional no le pida. Por eso hay dos mapas y no uno.

![Figura 1: Los dos usuarios, lo que más le pesa a cada uno y lo que los une](la-arma-la-herramienta)

> **Texto de la figura:**
> - Elige y paga
> - La profesional
> - Sofía, licenciada en Nutrición que también mide. Unas 30 personas activas, entre su consultorio y un gimnasio.
> - Lo que más le pesaEl hueco entre una consulta y la otra: no sabe qué pasó.
> - *→*invita y le arma el plan
> - **BE**la misma ficha, con el permiso de la persona
> - registra lo que hizo*←*
> - Usa todos los días
> - La persona
> - Diego, 34 años. Entrena tres veces por semana; lo acompañan una nutricionista y un entrenador.
> - Lo que más le pesaNo ve cambios y hace cosas sin entender por qué.

> **La idea clave.** Los dos dolores se resuelven juntos: **lo que la persona registra le muestra a la profesional qué pasó entre consultas, y la profesional se lo devuelve como un plan a su medida y una explicación de cómo avanza**.

# 1. Cómo se armaron

*Qué es un mapa de empatía, de dónde sale cada uno y cómo se confirma.*

Un mapa de empatía ordena lo que un usuario piensa y siente, ve, oye, dice y hace, y termina en lo que le cuesta y lo que espera lograr. Sirve para diseñar desde el usuario y no desde la lista de funciones.

1. **Dominio**: Cómo trabajan nutricionistas y entrenadores, y cómo se usa hoy la mensajería para el seguimiento.
2. **Especificación**: Los requisitos y casos de uso de BE, escritos desde cada rol.
3. **Mapas**: Dos perfiles inventados, uno por usuario.
4. **Preguntas**: Cada supuesto del mapa se convierte en una pregunta abierta.
5. **El piloto**: Con profesionales y personas reales, con estas preguntas.

*Figura 2: De dónde salen los mapas y cómo se confirman.*

> **Perfiles de diseño.** Los mapas salen del dominio y de mi experiencia como coach. Los nombres y los datos son inventados y no representan a nadie real. El capítulo 5 («Lo que confirma el piloto») dice cómo se confirman en el piloto.

# 2. La profesional

*Sofía arma un plan con cuidado, lo manda, y hasta la próxima consulta no sabe qué pasó.*

> **La idea clave.** Lo que más pesa en su mapa es **el hueco entre consultas**: lo que sabe depende de lo que la persona recuerde y quiera contar.

## 2.1 Su mapa

![Figura 3: Mapa de empatía de la profesional](la-arma-la-herramienta)

> **Texto de la figura:**
> - Qué piensa y siente
> - ¿Siguió el plan o me lo cuenta lindo en la consulta?
> - Armo planes que después nadie abre.
> - Quiero que mi trabajo se vea profesional.
> - Me incomoda tener datos de salud en el chat.
> - Qué ve
> - Colegas que trabajan con planilla y PDF.
> - Apps de consumo que reparten dietas automáticas.
> - Personas que llegan con datos de otras apps que no le sirven.
> - Un entrenador que acompaña a la misma persona por su lado.
> - Qué oye
> - «No tuve tiempo de anotar».
> - «El entrenador me dijo otra cosa».
> - «Probé una app, pero era en dólares y en inglés».
> - Que la IA ya arma planes sola.
> - Qué dice y hace
> - Arma el plan en un documento y lo manda por mensajería.
> - Anota las tomas en una planilla.
> - Pide fotos de las comidas por chat.
> - Atiende en su consultorio y en un gimnasio.
> - **Sofía**Lic. en Nutrición · antropometría · 30 personas activas
> - Esfuerzos y dolores
> - La información está repartida entre chat, planilla y papel.
> - No sabe qué pasó entre una consulta y la otra.
> - No sabe cómo respondió la persona a cada cambio del plan.
> - Cuando la persona viene de otro profesional, empieza de cero.
> - Lo que espera lograr
> - Ver la historia de la persona en un solo lugar, en el tiempo.
> - Revisar en minutos antes de la consulta.
> - Trabajar con otra área sin perder el control de la suya.
> - Comparar períodos y áreas para ver qué cambió.

## 2.2 El hueco entre consultas

Este es el dolor que ordena todo el mapa: un mes en la vida de Sofía con una persona, hoy y con BE.

![Figura 4: Un mes de seguimiento, hoy y con BE. La diferencia está en las semanas del medio](la-arma-la-herramienta)

> **Texto de la figura:**
> - Consulta
> - Semana 1
> - Semana 2
> - Semana 3
> - Consulta
> - Hoy
> - **Arma el plan**Lo escribe en un documento y lo manda en PDF por mensajería.
> - **Tres semanas sin información.** Algún mensaje suelto, alguna foto. Lo que sabe depende de lo que la persona recuerde y quiera contar.
> - **Pregunta de memoria**«¿Cómo te fue?». Rehace el plan si algo cambió.
> - Con BE
> - **Evalúa y activa**Mide con protocolo y activa el plan con «Revisar y activar…».
> - **La persona registra**Comidas y sesiones, o «Ya la hice» en un toque.
> - **Queda en la ficha**Lo registrado se guarda aparte de lo indicado.
> - **Antes de la consulta**Abre la ficha y ve lo que pasó, sin perseguir a nadie por chat.
> - **Revisa y ajusta**Lo indicado y lo registrado, lado a lado, y el período frente al anterior. Ajustar crea una versión nueva.

# 3. La persona

*Diego no eligió BE: lo invitó su profesional. Si no ve cambios ni entiende por qué hace lo que hace, deja de registrar y la propuesta se cae.*

> **La idea clave.** Lo que más pesa en su mapa es **no ver cambios y hacer cosas sin entender por qué**. Si no ve para qué sirve lo que hace, tampoco ve el valor de su profesional.

## 3.1 Su mapa

![Figura 5: Mapa de empatía de la persona](la-arma-la-herramienta)

> **Texto de la figura:**
> - Qué piensa y siente
> - ¿Estoy avanzando o es idea mía?
> - Hago lo que me dicen, pero no sé por qué.
> - Si me cambian el plan, ¿lo que hice se perdió?
> - ¿Vale la pena lo que pago?
> - Qué ve
> - Apps que premian los días seguidos.
> - El plan en un PDF perdido en el chat.
> - Rutinas copiadas de redes en el gimnasio.
> - Su evolución, solo cuando se la muestran.
> - Qué oye
> - Consejos que se contradicen en redes.
> - A su nutricionista y a su entrenador, por separado.
> - «Anotá todo», sin que nadie lo mire.
> - Amigos que prueban la dieta del momento.
> - Qué dice y hace
> - Pregunta por mensajería si puede cambiar una comida.
> - Saca fotos de lo que come, a veces.
> - Anota series en las notas del teléfono, o no anota.
> - Repite lo mismo en cada consulta.
> - **Diego**34 años · nutricionista y entrenador
> - Esfuerzos y dolores
> - No ve cambios y lo termina abandonando.
> - Contar lo mismo a cada profesional.
> - No ver su evolución en un solo lugar.
> - No entiende por qué cambia su plan.
> - Lo que espera lograr
> - Saber qué le toca hoy, en un vistazo.
> - Registrar en un toque: «Ya la hice».
> - Ver su progreso y por qué se ajusta.
> - Que su esfuerzo de antes no se pierda.

## 3.2 La semana complicada

Las apps que cuentan días seguidos funcionan mientras todo sale bien y castigan la semana complicada, que es justo cuando más falta hace el acompañamiento. BE muestra otra cosa: cuánto registró la persona, sin porcentaje ni calificación, y un día sin registrar no borra nada.

![Figura 6: La misma semana, contada de dos maneras. BE muestra un número que no vuelve a cero](la-arma-la-herramienta)

> **Texto de la figura:**
> - Una app que cuenta días seguidos
> - lun
> - mar
> - mié
> - jue
> - vie
> - sáb
> - dom
> - 0 días
> - Cada día sin registrar vuelve el contador a cero: el jueves borró lunes, martes y miércoles, y el domingo, viernes y sábado. El mensaje implícito: empezaste de nuevo.
> - BE · Inicio de la app
> - lun
> - mar
> - mié
> - jue
> - vie
> - sáb
> - dom
> - 5 sesiones registradas. «Tu actividad» cuenta las sesiones de los últimos 30 días: un número, sin porcentaje ni calificación. Un día sin registrar, como el jueves, no le quita nada a lo que hizo.

Para la profesional, esto no es un detalle de tono. Si Diego sigue registrando la semana complicada, Sofía ve justo la semana en la que más hace falta ajustar el plan. Si la app le borra lo que hizo, deja de registrar y esa semana desaparece de la ficha.

# 4. Del dolor a la respuesta

*Cada dolor de los mapas, con su respuesta en el producto.*

> **La idea clave.** Cada dolor de los mapas tiene **su respuesta en BE**, en la app de la persona o en el website del profesional.

## 4.1 El cruce

**Tabla 1.** Cada dolor de los mapas y la respuesta de BE.

| Quién | Dolor | Respuesta en BE |
| --- | --- | --- |
| Sofía | La profesional no sabe qué pasó entre consultas | La persona registra en la app lo que comió y entrenó; el website lo pone al lado de lo indicado en una revisión que termina con una decisión. |
| Sofía | La información está en chat, planilla y papel | Plan, registros, tomas, formularios y notas en la historia de cada persona, sobre el mismo eje del tiempo. |
| Sofía | No sabe cómo respondió la persona a cada cambio | Cada versión del plan queda unida a lo que la persona registró mientras rigió; los gráficos comparan períodos y áreas. Ajustar parte de la versión anterior, con plantillas y recetas reutilizables. |
| Sofía | Con una persona nueva, empieza de cero | Si la persona lo autoriza, ve su historia anterior del área (planes, registros, tomas y decisiones), en solo lectura. |
| Sofía | Coordinar con otro profesional | Con el permiso de la persona, cada profesional ve el resumen de otra área y, si ella lo autoriza, su plan vigente en solo lectura. Notas entre profesionales. |
| Sofía | Comparar tomas | Protocolos y métodos con versión; cada toma frente a la primera y a la anterior, con su diferencia escrita. |
| Diego | A la persona le cuesta registrar | Inicio con lo de hoy; «Ya la hice» en un toque; registro por niveles, desde un toque hasta el detalle de cada serie; el descanso entre series se cuenta solo. |
| Diego | La persona no ve cambios | En cada revisión, el profesional le muestra su evolución con sus propios gráficos y tomas, en rendimiento o en lo físico: en la presentación de la consulta, en el PDF y en las imágenes. |
| Diego | Hace cosas sin entender por qué | Un plan a su medida, armado a partir de lo que le funciona. Cada ajuste llega con su porqué: qué miró el profesional, qué encontró y qué decide. |
| Diego | Siente que su esfuerzo anterior se pierde | Cada versión del plan queda unida a lo que registró mientras rigió; un día sin registrar no borra nada, y si cambia de profesional, puede autorizar que el nuevo vea su historia. |
| Diego | No sabe si vale la pena lo que paga | La revisión hace visible el trabajo de su profesional: qué miró, qué encontró y qué decide, con sus propios datos. Lo que paga deja de ser una consulta suelta y pasa a ser un seguimiento que ve. |
| Diego | La persona repite lo mismo a cada profesional | Formularios de inicio y «Tus hábitos», que completa una vez y comparte con quien autoriza. |

El piloto confirma que cada respuesta funciona con usuarios reales.

# 5. Lo que confirma el piloto

*Cada supuesto de los mapas, convertido en una pregunta y en la señal que lo confirmaría o lo tiraría abajo.*

> **La idea clave.** Las preguntas van por **lo que hicieron, no por lo que harían**: así no se induce la respuesta.

## 5.1 Con profesionales

**Tabla 2.** Los supuestos sobre la profesional y cómo se comprueban.

| Supuesto del mapa | Pregunta | Lo que lo tiraría abajo |
| --- | --- | --- |
| No sabe qué pasó entre consultas | Contame cómo fue el seguimiento de la última persona que atendiste, desde que le diste el plan hasta la consulta siguiente. | Que ya tenga un canal ordenado y le alcance. |
| La información está repartida | ¿Dónde quedó lo que te contó entre consultas? ¿Lo volviste a mirar? | Que nunca lo vuelva a mirar porque no le hace falta. |
| Coordinar con otra área depende de la persona | ¿Trabajaste alguna vez con otro profesional sobre la misma persona? ¿Cómo se pasaban la información? | Que casi nunca comparta personas con otra área. |
| Pagaría en pesos por ordenar su trabajo | ¿Qué herramientas pagás hoy para tu trabajo y cuánto? ¿Cuál dejaste de pagar y por qué? | Que no pague ninguna herramienta y no vea por qué empezar. |

## 5.2 Con personas

**Tabla 3.** Los supuestos sobre la persona y cómo se comprueban.

| Supuesto del mapa | Pregunta | Lo que lo tiraría abajo |
| --- | --- | --- |
| Registrar le cuesta | ¿Qué anotaste la última semana sobre lo que comiste o entrenaste? ¿Dónde? | Que ya registre sin esfuerzo en otra app y no quiera cambiar. |
| No ve cambios ni entiende por qué hace lo que hace | Contame la última vez que te cambiaron el plan: ¿te explicaron por qué? ¿Cómo sabías si lo anterior te había servido? | Que ya entienda cada cambio y vea su progreso sin ayuda. |
| Siente que su esfuerzo anterior se pierde | Cuando cambiaste de plan o de profesional, ¿qué pasó con lo que venías haciendo? | Que nunca haya cambiado de plan ni de profesional, o que no le haya importado empezar de nuevo. |
| No sabe si vale la pena lo que paga | ¿Qué te llevás de cada consulta? ¿Dejaste alguna vez a un profesional? ¿Por qué? | Que ya vea con claridad lo que le da su profesional. |
| Repite lo mismo a cada profesional | ¿Cuántas veces contaste tu historia este año? ¿A quiénes? | Que tenga un solo profesional y no le pase. |

Si las respuestas contradicen los mapas, cambian los mapas y, detrás de ellos, las prioridades del producto. El mismo guion sirve para el buyer persona (entregable 21) y responde a la primera debilidad del FODA (entregable 19).

> **Fuentes.** 1. Textos de la app: Inicio y «Tu actividad» (las sesiones registradas en los últimos 30 días, sin porcentaje ni calificación).
> 2. FODA (19) y Buyer persona (21), de esta misma entrega.
