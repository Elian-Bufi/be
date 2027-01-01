# Qué hago si… · la guía de operación de BE

**Borrador del 2027-01-01. Falta que Dirección lo apruebe y que cada parte se ensaye una vez** (08 §42, condiciones 10, 14 y
22). Baja a pasos lo que fijan el 07 §46 y §51, y el 08 §18, §19 y §37. Si algo de acá contradice al legajo, manda el legajo.

Quién lo usa: la persona con acceso al panel de Render y a la base (hoy, Dirección).

**Siempre, en todos los casos**
- Anotar la hora en que se supo y cada paso, con su hora. La bitácora va al final de esta guía.
- Ninguna clave, código ni dato de salud se escribe en un chat, un correo, una captura ni la bitácora. Tampoco se le pasa a
  una herramienta de inteligencia artificial.
- Ante la duda entre seguir andando y cuidar los datos, se cuidan los datos.

| Qué pasa | Por dónde empezar |
|---|---|
| BE no abre | 1 |
| Alguien vio, cambió o perdió datos que no debía | 2 |
| Se perdieron datos y hay que volver atrás | 3 |
| Se filtró una clave | 4 |
| Hay una cuenta de una persona menor de 18 años | 5 |
| Alguien pide ver, corregir o borrar sus datos | 6 |

## 1. BE no abre

1. Abrir `/health/live` y `/health/ready` de la API.
   - `live` no responde: la API está caída. En Render, `be-api` → Logs, y después Restart.
   - `live` responde y `ready` da 503: es la base o una migración. En Render, mirar el estado, el espacio y las conexiones de
     la base.
   - Las dos responden: es el sitio. Mirar el último despliegue de `be-web`.
2. ¿Empezó con un despliegue? Volver al anterior desde Render (Rollback) y comprobar `ready`. La corrección se hace después,
   con calma. Una migración no se deshace: se corrige con otra.
3. ¿Es de Render? Mirar https://status.render.com y avisar en el sitio o por mensaje a los profesionales.
4. Anotar cuánto duró y por qué.

## 2. Alguien vio, cambió o perdió datos que no debía

**Qué tan grave es** (08 §37):

| | Qué es | A quién se avisa |
|---|---|---|
| Evento | Algo raro, sin daño confirmado | A nadie; se anota |
| Incidente | Se comprometió la seguridad, sin datos personales | A nadie; se anota y se corrige |
| Con datos personales | Se confirmó que alguien vio, cambió o perdió datos de una persona | A cada persona afectada, sin demora. Se evalúa avisar a la AAIP |
| Crítico | Datos de salud de muchas personas, o claves de la infraestructura | A las personas afectadas y a la AAIP, siempre |

1. **Cortar.** Según el caso: cerrar las sesiones de la cuenta, suspender al profesional desde Administración, rotar la clave
   (parte 4) o apagar `be-api`. Apagar BE un rato es aceptable.
2. **Guardar la prueba antes de arreglar.** Los registros de `be-api` de esas horas y la auditoría de las cuentas afectadas.
   Una sola copia, cifrada, fuera de la plataforma.
3. **Saber qué pasó.** Qué datos, de cuántas personas, desde cuándo y hasta cuándo. Lo dice la auditoría: cada lectura de un
   profesional queda registrada.
4. **Corregir la causa** y comprobarla con una prueba que falle sin el arreglo.
5. **Avisar** a las personas afectadas. El mensaje dice cuatro cosas: qué pasó, qué datos, qué hicimos y qué puede hacer la
   persona.

   > Hola, [nombre]. El [fecha] [qué pasó, en una frase]. Se vieron estos datos tuyos: [cuáles]. Ya [qué hicimos]. Te
   > recomendamos [qué puede hacer]. Si querés saber más o borrar tus datos, respondé este mensaje. Lamentamos lo que pasó.

6. **Cerrar** con una página: qué falló, qué cambió y qué haría que no se repita.

Hoy la ley argentina no obliga a avisar; BE lo hace igual por decisión propia (08 §37). A confirmar con la asesoría jurídica.

## 3. Se perdieron datos y hay que volver atrás

**Qué copias hay.** Render guarda la base paga de manera continua y permite volver a cualquier momento de los últimos **3 días**
con el plan Hobby del espacio de trabajo, o **7** con Pro ([documentación de Render](https://render.com/docs/postgresql-backups),
leída el 2027-01-01). Además se puede bajar una copia completa, que Render conserva 7 días. El 07 §45 pide, para producción,
también una copia diaria **fuera de Render**, cifrada: todavía no existe.

1. **Frenar las escrituras:** apagar `be-api` (Suspend). Anotar la hora.
2. En Render, la base → Recovery → Point-in-Time Recovery → **Restore database**, y elegir un momento anterior al problema. Se
   crea **una base nueva**: la original no se toca.
3. **Volver a aplicar los borrados** posteriores a ese momento. **Sin este paso está prohibido volver a producción** (08 §18):
   si no, reaparecen datos que una persona pidió borrar. Salen de dos tablas de la base **original**: `registro_de_supresion`
   y `pedido_de_derecho` con `SUPRESION` resuelta.

   > **Falta programarlo.** Hoy se hace a mano y solo si la base original todavía se puede leer. El 07 §46-bis pide que cada
   > borrado se anote antes, fuera de la base. Es condición para recibir datos reales.

4. Comprobar la base nueva: que `be-api` abra contra ella, que `/health/ready` dé bien y que tres cuentas muestren lo que tienen
   que mostrar.
5. Cambiar la base de `be-api`, prenderla y comprobar otra vez.
6. Anotar **cuánto se tardó** y **cuántos minutos de datos se perdieron**. La base original se conserva hasta cerrar el caso.

**El ensayo.** Una vez antes del primer dato real, y una cada seis meses: los pasos 2 a 6 con el ambiente de prueba, sin
cambiarle la base a nadie. El resultado se guarda en `EVIDENCIA/`.

## 4. Se filtró una clave

| Clave | Qué hacer | Qué se nota |
|---|---|---|
| `JWT_SECRET` | Generar otra en Render y desplegar. **No cierra las sesiones:** ver abajo | A quien usa la app le pide entrar de nuevo; en la web, recargar alcanza. Una sesión robada sigue viva. Dejan de servir las invitaciones pendientes, los códigos de recuperación ya dados y los enlaces abiertos de fotos y descargas: hay que mandarlos de nuevo |
| La de la base | Crear otra credencial en Render, cambiarla en `be-api` y el cron, borrar la vieja | Nada, si se hace en ese orden |
| `BE_CLAVE_DEL_SEGUNDO_FACTOR` | No se rota sin un plan: `EVIDENCIA/ADMINISTRACION/OPERACION.md`, parte 1 | Cada administrador configura de nuevo su autenticador |
| La del correo, Google o Firebase | Revocarla en el proveedor, crear otra y cargarla en Render | Ese servicio se corta unos minutos |
| La contraseña de una persona | Recuperar el acceso desde Administración: cierra todas sus sesiones | La persona define otra |
| La llave de firma de la app | No se puede cambiar sin que cada persona reinstale. Es crítico: parte 2 | Todos reinstalan |

> **Falta programarlo.** Cambiar `JWT_SECRET` no cierra ninguna sesión: cada una guarda aparte un secreto para seguir abierta, que no
> sale de esa clave, y quien lo haya robado puede seguir usándolo. Para echar a todos hay que cerrar las sesiones en la base. BE sabe cerrar las de una cuenta,
> y no hay una operación que cierre todas juntas. Hasta que exista, ante una filtración grave se apaga `be-api`.

Después, revisar la auditoría desde que pudo filtrarse. La clave nueva se carga directo en Render: no pasa por ningún mensaje.

## 5. Hay una cuenta de una persona menor de 18 años

BE es solo para mayores de 18. Al crear la cuenta cada persona lo declara, y esa declaración queda guardada.

1. **Suspender la cuenta en el momento,** sin esperar a confirmar.

   > **Falta programarlo.** BE sabe suspender una cuenta por dentro, y no hay un botón ni un comando para hacerlo. Hasta que
   > exista, este paso no se puede cumplir.

2. Avisar al profesional que la acompaña que el vínculo queda en pausa, sin decirle más que eso.
3. Escribir al correo de la cuenta: por qué se suspendió y cómo demostrar la edad si hubo un error. Se pide lo mínimo y no se
   guarda la copia de un documento.
4. Si se confirma: cerrar la cuenta y borrar sus datos como en la parte 6. Si era un error: volver a habilitarla.
5. Anotar la fecha, cómo se supo y qué se hizo. Sin el nombre: alcanza el identificador de la cuenta.

El plazo para esperar la respuesta y qué se conserva los fija la asesoría jurídica.

## 6. Alguien pide ver, corregir o borrar sus datos

Lo puede hacer sola, desde «Tus datos», y el pedido aparece en Administración → Pedidos de datos, con su vencimiento.

| Pide | Plazo de la ley | Qué se hace |
|---|---|---|
| Ver sus datos | 10 días corridos | Descarga la mayor parte ahí mismo; lo que falta se le entrega a mano |
| Corregir | 5 días hábiles | Se corrige dejando la versión anterior |
| Borrar | 5 días hábiles | Se borra lo que no haya que conservar y se le dice, tema por tema, qué se borró, qué no y por qué |

1. **Saber que es esa persona.** Si lo pide desde su cuenta, alcanza. Si escribe por correo: que conteste desde el correo de la
   cuenta y confirme un dato. Nunca se piden más datos que los necesarios.
2. Responder dentro del plazo, aunque la respuesta sea que no, con el motivo.
3. Un pedido de un juez o de un organismo va primero a la asesoría jurídica. Nunca se contesta un pedido informal.

> **La descarga todavía no trae todo.** Faltan sus objetivos, sus evaluaciones, su 1RM de referencia, los cálculos hechos con sus
> medidas, los permisos que dio para compartir y las sesiones que dejó sin terminar (comprobado el 2027-01-01). Hasta
> sumarlos, hay que buscarlos en la base y entregarlos aparte, dentro del mismo plazo.

> **Falta programarlo.** El borrado completo de la historia de una persona todavía no existe: el cierre de la cuenta corta los
> accesos y borra la contraseña, la foto de perfil, las fotos de chequeo y los certificados; los planes, los registros y las
> medidas quedan. Antes hay que definir con la asesoría qué se conserva y por cuánto.

## La bitácora

Una fila por hecho. Sin nombres ni datos de salud.

| Se supo | Qué pasó | Qué tan grave | Qué se hizo, con su hora | A quién se avisó | Cerrado | Qué cambió para que no se repita |
|---|---|---|---|---|---|---|
| | | | | | | |
