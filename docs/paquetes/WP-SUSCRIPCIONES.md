# WP-SUSCRIPCIONES · Las suscripciones de los profesionales con Mercado Pago (DL-206)

**Estado:** PROGRAMADO en `wp/suscripciones` (sale de `origin/main`). Sin integrar: lo revisa y lo sube Dirección. Las
decisiones SUS-D01 a SUS-D23 están **a ratificar**; SUS-D12 (el pack y el prepago) está **a confirmar** expresamente. La
revisión adversaria del 30/11 (A1, M1 a M6, B1 a B9 y la seguridad del dinero) está corregida en la misma rama: §9.

**Origen.** El encargo de Dirección del 2026-11-30 para el simulacro del 4/12: cobrar las suscripciones de los profesionales
con Mercado Pago (también por QR) y un panel de Administración con lo comercial. Ese mismo día Dirección cambió el modelo
de precios: de la tabla área × banda de capacidad al **precio por persona activa, por área y por mes, en bloques de 10**,
con pack completo, prepago y un plan gratuito. Lo programado es el modelo nuevo.

**Lo que no cambia.** El legajo (`docs/legajo/**`) no se edita. **Sin pago no se bloquea nada**: ninguna operación de este
paquete toca habilitaciones, permisos, vínculos, consentimientos ni la capacidad de B-05. Administración «habilita, pero no
mira»: lo comercial no muestra ningún dato de salud. Todo en **modo prueba**: credenciales de prueba de Mercado Pago (o el
proveedor simulado), sin dinero real, sin facturación ni AFIP.

---

## 1. Alcance

| Id | Requisito | Dónde |
| --- | --- | --- |
| SUS-01 | **La tarifa versionada:** el precio por persona activa por mes de cada área (Nutrición, Entrenamiento y Antropometría) en tres modalidades (el pack y el prepago, nunca por encima del mensual) (mensual, pack completo y prepago), el tamaño del bloque (10), el tope del plan gratuito (3) y la regla del pack con el prepago. La semilla es la de Dirección. | `packages/domain/src/suscripciones.ts` (`TARIFA_DE_LA_SEMILLA`, `cotizar`), tabla `tarifa_de_suscripcion` |
| SUS-02 | **La cotización:** personas × la suma de los precios por persona de las áreas, en la modalidad que corresponde, por los meses del período (1, 3, 6 o 12). Las tres áreas son el pack. La pantalla y la API cotizan con la misma función; la API nunca le cree un monto al cliente. | `cotizar`, `precioDelArea` |
| SUS-03 | **La suscripción** de un profesional: áreas, personas, periodicidad, la cotización fija (monto por período y desglose), el estado (pendiente, activa, pausada, cancelada, vencida), su par en el proveedor, el enlace de pago, las fechas y quién la canceló y por qué. A lo sumo una vigente por profesional. | tabla `suscripcion_profesional` |
| SUS-04 | **Los cobros** y **las notificaciones del proveedor**, guardados una vez cada uno: reprocesar no duplica nada. | `cobro_de_suscripcion`, `notificacion_de_pagos` |
| SUS-05 | **El plan gratuito:** hasta 3 personas activas, todas las áreas, sin vencimiento, sin Mercado Pago. Es el estado de todo profesional sin una suscripción activa ni pausada. Pasarse no bloquea nada; Administración lo ve como «excede el plan gratuito». | `estaEnElPlanGratuito`, API-SUS-02 y 09 |
| SUS-06 | **«Tu suscripción»** en `/pro/subscription`, desde el menú «Cuenta»: el plan actual con su estado en un chip, elegir áreas (o el pack), personas de a 10 y periodicidad con el total y el desglose a la vista, **pagar con Mercado Pago** (el QR del enlace, el enlace y «Ya pagué, ver el estado») y **dar de baja** con una confirmación en la página. | `apps/web/src/app/pro/subscription/` |
| SUS-07 | **El pago simulado** en `/pago-de-prueba`: sin credenciales de Mercado Pago (y nunca en producción), BE hace de proveedor, con una página para aprobar o rechazar. Con credenciales cargadas, esa página no existe. | `proveedor-simulado.ts`, `apps/web/src/app/pago-de-prueba/` |
| SUS-08 | **La notificación de Mercado Pago:** con cupo por red y `data.id` obligatorio; la firma `x-signature` verificada; guardada una vez, respuesta inmediata y después la consulta del recurso al proveedor. Los rechazos sin firma se cuentan, no se auditan uno por uno; lo que falla se retoma. | `notificaciones.service.ts`, `firma.ts` |
| SUS-09 | **«Comercial» en Administración** (`/admin/commercial`): el resumen del mes, la lista de suscripciones con filtros, su detalle con cobros y notificaciones, cancelar con «Fundamento interno» y la tarifa (ver la vigente y fijar una nueva). | `apps/web/src/app/admin/commercial/`, `comercial.service.ts` |
| SUS-10 | **«Cuentas y permisos»** (`/admin/accounts`): las cuentas por rol (profesionales, personas y Administración: total, altas del mes y activas en 30 días) y la matriz profesional × área con la situación de cada habilitación (la misma lectura de la lista, API-ADM-10) y la suscripción al lado. | `apps/web/src/app/admin/accounts/` |

## 2. El contrato (familia SUS, propia de BE)

| Id | Operación | AuthN |
| --- | --- | --- |
| API-SUS-01 | `GET /subscription-tariff` — la tarifa vigente y las periodicidades; `payments` dice prueba o real, y Mercado Pago o simulado. | SESSION, profesional |
| API-SUS-02 | `GET /me/subscription` — la vigente o la última, sus cobros, las personas activas y el plan gratuito. | SESSION, profesional |
| API-SUS-03 | `POST /me/subscription` — suscribirse (`tariffVersionId`, `scopes`, `people`, `period`); responde el enlace de pago. Reemplaza una pendiente; con una activa o pausada, 409 `SUBSCRIPTION_ALREADY_ACTIVE`; tarifa vieja, 409 `VERSION_CONFLICT`. | SESSION, `Idempotency-Key` |
| API-SUS-04 | `POST /me/subscription/sync` — «Ya pagué»: consulta al proveedor y guarda lo que cambió. | SESSION |
| API-SUS-05 | `POST /me/subscription/cancellation` — el botón de baja, de un paso, sin motivos. Repetirlo no cambia nada. | SESSION |
| API-SUS-06 | `POST /payments/mercadopago/notifications` — la notificación (webhook); 120 por minuto por red (429); sin `data.id`, 400; sin firma válida, 401 `PAYMENT_NOTIFICATION_INVALID`; sin el secreto, 503 `PAYMENTS_NOT_AVAILABLE`. | PUBLIC (la firma) |
| API-SUS-07 | `GET /payments/simulated/checkouts/{checkoutId}` — el pago simulado. | PUBLIC (el id de 128 bits) |
| API-SUS-08 | `POST /payments/simulated/checkouts/{checkoutId}/decision` — aprobar o rechazar el pago simulado. | PUBLIC |
| API-SUS-09 | `GET /admin/commercial-summary` — el resumen comercial del mes. | SESSION_MFA |
| API-SUS-10 | `POST /admin/subscriptions/query` — la lista, con `state`, `scope`, `text`, `professionalIds` y `toReview` en el cuerpo; sin el enlace de pago. | SESSION_MFA |
| API-SUS-11 | `GET /admin/subscriptions/{subscriptionId}` — el detalle, con cobros, notificaciones y personas activas. | SESSION_MFA |
| API-SUS-12 | `POST /admin/subscriptions/{subscriptionId}/cancellation` — cancelar con `rationale` y `expectedVersion`. | SESSION_MFA, `Idempotency-Key` |
| API-SUS-13 | `GET /admin/subscription-tariffs` — la tarifa vigente y sus versiones. | SESSION_MFA |
| API-SUS-14 | `POST /admin/subscription-tariffs` — fijar una tarifa nueva (todos los importes, el bloque, el tope y la regla), con `expectedTariffVersionId` y `rationale`. | SESSION_MFA, `Idempotency-Key` |
| API-SUS-15 | `GET /admin/accounts-summary` — las cuentas por rol. | SESSION_MFA |

Códigos nuevos: `SUBSCRIPTION_ALREADY_ACTIVE`, `PAYMENTS_NOT_AVAILABLE`, `PAYMENT_NOTIFICATION_INVALID` y `PAYMENT_PROVIDER_REJECTED`. El OpenAPI se
regenera con `npm run openapi`; la familia está declarada en `scripts/trazabilidad-de-operaciones.test.cjs`.

**La migración** `20261130120000_suscripciones` es aditiva: tipos y tablas nuevos y la tarifa de la semilla. En la base: la
tarifa es de solo agregar (una raíz, cada sucesora con la versión siguiente, de un administrador con su rol vigente y su
fundamento), con el pack y el prepago por debajo del mensual; la suscripción cambia de estado solo por la lista blanca, con
la versión de a uno al cambiar el estado, sin tocar lo cotizado ni revivir lo terminado (de una terminada solo cambia lo que
el proveedor sigue diciendo: hasta cuándo quedó paga y la marca para revisar), de a bloques de su tarifa y sin áreas
repetidas; los cobros y las notificaciones no se borran ni cambian de identidad.

## 3. Las decisiones (SUS-D, a ratificar)

- **SUS-D01 · Sin pago no se bloquea nada.** El plan comercial va aparte de la autorización (03 §4.1: «paquete comercial ≠
  habilitación ≠ autorización»). Ni una pendiente, ni una cancelada, ni pasarse de las personas contratadas o del gratuito
  traban algo: se dice y Administración decide. Nada de este paquete escribe en habilitaciones, capacidad ni permisos.
- **SUS-D02 · Modo prueba.** Mercado Pago con credenciales de prueba, o el simulado. Sin facturación ni AFIP. Pasar a real es
  cargar las credenciales de producción en un ambiente de producción.
- **SUS-D03 · El modelo de precios** de Dirección (segunda versión del 30/11): por persona activa, por área y por mes, en
  bloques; pack completo con las tres áreas; prepago cada 3, 6 o 12 meses, cobrado en cada período; plan gratuito de 3.
- **SUS-D04 · La tarifa es una versión entera** (todos los importes, el bloque, el tope y la regla en una fila). La
  suscripción guarda su cotización (monto por período y desglose) y la versión con que cotizó: una tarifa nueva no la toca.
  El profesional cotiza con la versión que vio; si cambió, 409 y la pantalla vuelve a leer.
- **SUS-D05 · Pesos enteros.** Sin centavos. Topes: de $ 1 a $ 1.000.000 por persona; hasta 10.000 personas; hasta
  $ 100.000.000 por período; el bloque de 1 a 100 y el gratuito de 0 a 100.
- **SUS-D06 · El proveedor simulado.** Sin `MERCADOPAGO_ACCESS_TOKEN` y fuera de producción, BE usa un proveedor que se
  comporta como Mercado Pago, con lo suyo en tablas aparte (`suscripcion_simulada`, `cobro_simulado`): sobrevive a un
  reinicio. El enlace de pago lleva a `/pago-de-prueba?id=…` (id aleatorio de 128 bits); aprobar autoriza y registra un
  cobro; rechazar registra un cobro rechazado. Después avisa con las mismas notificaciones y BE vuelve a consultar. Con
  las credenciales cargadas, esa página no existe (404), aunque queden simuladas de antes: esas se consultan y se dan de
  baja, pero nadie aprueba un pago simulado (M1). Como Mercado Pago, la misma alta devuelve la misma suscripción simulada.
- **SUS-D07 · El modo se deduce del ambiente** y, fuera de producción, **se confirma** (SUS-D23). Fuera de producción,
  siempre prueba. En producción, real, salvo un Access Token «TEST-…». En producción sin credenciales no hay pagos (503) ni
  simulado, y Comercial lo dice así («Pagos no disponibles»), nunca «prueba» ni «simulado» (B6).
- **SUS-D08 · Las notificaciones.** Cupo de 120 por minuto por red (A1). `data.id` en la consulta es obligatorio (B8). Se
  verifica la firma antes de leer el cuerpo y de guardar nada; los rechazos sin secreto, sin `data.id` o sin firma no se
  auditan uno por uno (la auditoría es de solo agregar): se cuentan y se informan juntos en el registro técnico, una vez
  por minuto. Se guarda una vez por clave (el `id` de la notificación o, sin él, tópico, recurso, acción y `ts`); se
  responde enseguida y se procesa después, con hasta cuatro intentos solos si el proveedor no responde. Una que quedó
  sin terminar (recibida o fallida) no se pierde (M5): el duplicado que manda Mercado Pago al reintentar la vuelve a
  encolar siempre, y al arrancar se retoman las recibidas y las fallidas de la semana, las más nuevas primero. BE no le
  cree al cuerpo: consulta el recurso. Solo transiciones de la lista blanca: una notificación vieja no revive una baja.
- **SUS-D09 · Una vigente por profesional.** Con una pendiente, elegir otro plan la reemplaza, **después de preguntarle al
  proveedor** (M2): si ya se pagó, queda activa y 409 `SUBSCRIPTION_ALREADY_ACTIVE`; si no, se cancela en BE y, después de
  confirmar la nueva, también allá (SUS-D22 si allá no llega). Lo mismo al descartar una pendiente. Con una activa o
  pausada, 409: para cambiar de plan, primero la baja. El id del alta y el `X-Idempotency-Key` que va a Mercado Pago son
  un UUID v5 del profesional, su `Idempotency-Key` y el pedido (B2): reintentar la misma alta no crea otra allá; otro
  pedido con la misma clave no se confunde con ese (por eso entra el pedido, además del par que pedía la revisión). Si BE
  rechaza el alta después de crearla allá (una activa, la tarifa que cambió), se cancela allá; si falla la base, queda
  pendiente allá, sin pagar, para el reintento.
- **SUS-D10 · El botón de baja** (Resolución 316/2018 de la Secretaría de Comercio): un botón, una confirmación en la
  página, sin motivos. Cancela en Mercado Pago y en BE; no borra nada. **Vale solo si Mercado Pago la confirma** (M4): la
  respuesta tiene que decir cancelada o, si no, una consulta; un 4xx también se consulta antes de fallar (si allá ya está
  cancelada, vale). Si no se confirma, 503 y BE no cambia nada; la pantalla dice que la baja no se hizo y que la
  suscripción puede seguir cobrando (B5). Lo mismo para la baja de Administración.
- **SUS-D11 · El resumen comercial.** Mes civil de Argentina. Ingreso mensual recurrente: las activas, con el prepago
  mensualizado. Altas: activadas en el mes; bajas: canceladas en el mes, de las que llegaron a estar activas (descartar o
  reemplazar una pendiente no es una baja: B3). Personas contratadas: las de las activas, por área (el pack suma en las
  tres). Para revisar: SUS-D22. Los cobros pendientes son de cualquier mes.
- **SUS-D12 · El pack y el prepago no se suman: rige el menor** (hoy, el prepago: 3.000 y 2.000 son el piso). Es una regla
  de la tarifa (`LOWER` o `STACK`, «se suman»: al prepago se le resta el descuento del pack), que Administración puede
  cambiar. **A confirmar por Dirección.**
- **SUS-D13 · El plan gratuito no es una fila:** es el estado de quien no tiene una activa ni pausada (una pendiente todavía
  no se pagó) ni lo pagado de una baja por delante (SUS-D21). Su tope es el de la tarifa vigente. «Excede» es tener más
  personas activas que el tope.
- **SUS-D14 · Personas activas = REG-06-84**, la cuenta de la capacidad de B-05 (vínculo aceptado, consentimiento vigente y
  un proceso abierto). Solo se cuentan y se muestran.
- **SUS-D15 · Las cuentas por rol:** una cuenta cuenta en un solo rol, en este orden: Administración (rol vigente),
  profesional (perfil profesional), persona. Las cerradas van aparte. Activas: abrieron una sesión en 30 días.
- **SUS-D16 · Cancelar desde Administración** pide el fundamento interno y la versión que se vio, que se compara antes de
  ir al proveedor; cancelada allá, BE lo refleja. El profesional ve quién la canceló, nunca el fundamento.
- **SUS-D17 · El `payer_email`:** en prueba, siempre el del comprador de prueba (`MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA`,
  obligatoria en prueba con el Access Token: sin ella la API no arranca); fuera de producción nunca va el correo real de un
  profesional. En real, el suyo.
- **SUS-D18 · `render.yaml` no cambia.** Las variables se cargan a mano en Render (son secretos). Sin ellas, test sigue con
  el simulado. El Access Token sin `MERCADOPAGO_WEBHOOK_SECRET` no arranca (B9).
- **SUS-D19 · Lo que dice el legajo y lo que decidió Dirección.** El 03 §12 dice que Integral concede Nutrición y
  Entrenamiento, y el §13 pone la consulta antropométrica entre las capacidades de toda licencia. Dirección decidió el pack
  de las tres y Antropometría como un área que se cobra. La importación de la bioimpedancia todavía no existe (Dirección la
  pidió aparte): la pantalla dice «Antropometría», sin prometerla. Se registra en DL-206; el legajo no se toca.
- **SUS-D20 · El pago, en otra pestaña.** «Abrir el pago en Mercado Pago» abre el checkout aparte (la pestaña de BE queda con
  el QR y la sesión); el QR se dibuja en el navegador (el enlace no pasa por un servicio externo). Al volver por la
  `back_url` (`/pro/subscription?volver=1`), la pantalla consulta sola. Después de cada alta y de cada baja o descarte,
  la pantalla pide con otra `Idempotency-Key` (M6): el mismo plan, elegido otra vez, es otro pedido.
- **SUS-D21 · Una baja no corta lo pagado.** Dar de baja un prepago de 12 meses no lo pasa al plan gratuito en el acto:
  la suscripción queda cancelada (no se renueva) y **pagada hasta** la fecha que cubre su último cobro aprobado (su fecha
  más los meses del período; `paidUntil`). La pantalla y Comercial dicen «Pagada hasta el …; no se renueva», y hasta esa
  fecha el profesional no cuenta en el plan gratuito. Como nada se bloquea, no hace falta más: después, el gratuito.
- **SUS-D22 · Activa allá, cancelada acá: para revisar.** Si el proveedor informa activa o pausada una suscripción que BE
  ya dio de baja (una pendiente reemplazada que se pagó igual, una baja que no llegó), BE no la revive: la marca (cuándo),
  le vuelve a pedir la baja y anota si el proveedor la confirmó. Comercial la muestra «Para revisar» en la lista (con su
  filtro), en el detalle y en el resumen: Administración revisa los cobros de esa fecha en adelante.
- **SUS-D23 · Fuera de producción, la cuenta de Mercado Pago tiene que ser de prueba (falla cerrado).** «Modo prueba» se
  decidía por el ambiente: un Access Token de una cuenta real cargado en test diría «no se cobra dinero real» y cobraría.
  Ahora, fuera de producción, un token que no empieza con «TEST-» se confirma con `GET /users/me`: la cuenta tiene que
  traer la etiqueta de usuario de prueba (`test_user`). Si no se confirma (o no responde), los pagos quedan «no
  disponibles» (503 con su texto) y se vuelve a preguntar al minuto; nunca cobra. Consultar y dar de baja lo ya creado
  sigue (una baja nunca cobra).

## 4. Mercado Pago: lo verificado y los supuestos

Verificado en la documentación oficial (developers.mercadopago.com, 2026-11-30):
- `POST /preapproval` sin plan asociado y con pago pendiente: `reason`, `external_reference`, `payer_email`,
  `auto_recurring` (`frequency`, `frequency_type: "months"`, `transaction_amount`, `currency_id: "ARS"`), `back_url` y
  `status: "pending"`; la respuesta trae `id` e `init_point`.
- `GET /preapproval/{id}` (con `status`, `next_payment_date`, `external_reference`) y `PUT /preapproval/{id}` con `status`.
- `GET /authorized_payments/{id}` (con `preapproval_id`, `transaction_amount`, `status` y `payment.status`) y
  `GET /authorized_payments/search?preapproval_id=…` (con `results`).
- Los tópicos `subscription_preapproval` y `subscription_authorized_payment`; responder 200 o 201 dentro de 22 segundos;
  los reintentos cada 15 minutos.
- La firma: `x-signature` con `ts` y `v1`, `x-request-id`, el `data.id` de la consulta, el manifiesto
  `id:[data.id];request-id:[x-request-id];ts:[ts];` sin los pares que falten, HMAC-SHA256 con la clave secreta.

Supuestos (no confirmados del todo en la documentación pública; están en el código como tales):
- **La baja** se manda como `status: "cancelled"`; la página en inglés dice `canceled`. BE lee las dos.
- **`finished` o `expired`** se leen como vencida: la referencia no enumera los estados.
- **Un `data.id` alfanumérico** va en minúsculas en el manifiesto (lo decía la versión anterior de la página).
- **`X-Idempotency-Key`** en el alta (el UUID v5 del alta, que es también el id de BE): Mercado Pago la acepta en sus
  escrituras y, con la misma clave, devuelve la misma suscripción.
- **La cuenta de prueba** (SUS-D23): `GET /users/me` devuelve la cuenta del token con sus `tags`, y un usuario de prueba
  lleva `test_user`. La documentación pública de Mercado Pago no lo muestra para su API; la de Mercado Libre, sí, con las
  mismas cuentas. Si no se cumple, BE no cobra: los pagos quedan «no disponibles» hasta confirmarla. La página de
  credenciales dice que las credenciales de prueba de una aplicación también empiezan con `APP_USR`: por eso el prefijo
  no alcanza, y por eso el paso 3 usa las del **vendedor de prueba** (un usuario de prueba, con la etiqueta).
- **Las notificaciones de suscripciones** se configuran en «Tus integraciones › Webhooks» con los eventos de «Planes y
  suscripciones»; la página tiene una nota contradictoria. Si no llegan, «Ya pagué, ver el estado» consulta igual.
- **El `init_point`** sirve con las credenciales del vendedor de prueba (no hay un `sandbox_init_point` para suscripciones).
- **Sin ventana de tiempo** para el `ts`: la documentación no la fija, y una notificación repetida no cambia nada.

## 5. Cómo se configura Mercado Pago de prueba

Lo hace Dirección con su cuenta; **nada de esto va al repositorio ni a la PC de la hermana** (usuarios, contraseñas y
claves, en su gestor).

1. **La aplicación.** En developers.mercadopago.com.ar, con la cuenta de Mercado Pago de Dirección: «Tus integraciones» ›
   «Crear aplicación». Nombre «BE»; producto, **Suscripciones**.
2. **Los usuarios de prueba.** En la aplicación, «Cuentas de prueba» › «Crear cuenta de prueba», dos, de Argentina: un
   **vendedor** y un **comprador** (con algo de saldo ficticio). Anotar el usuario, la contraseña y el correo de cada una.
3. **Las credenciales.** En una ventana privada, entrar a developers.mercadopago.com.ar con el **vendedor de prueba**, crear
   ahí la aplicación (como en el paso 1) y copiar su **Access Token** de «Credenciales de producción» (empieza con
   `APP_USR-`): con un usuario de prueba, esas credenciales operan en el entorno de prueba, sin dinero real.
4. **Las notificaciones.** En esa aplicación, «Webhooks» › «Configurar notificaciones»: URL
   `https://be-api-hndp.onrender.com/api/v1/payments/mercadopago/notifications`, eventos de **Planes y suscripciones**
   (`subscription_preapproval` y `subscription_authorized_payment`). Guardar y copiar la **clave secreta** que aparece.
5. **Render** › `be-api` › «Environment», tres variables nuevas (las dos primeras son secretos):
   - `MERCADOPAGO_ACCESS_TOKEN` = el Access Token del paso 3;
   - `MERCADOPAGO_WEBHOOK_SECRET` = la clave secreta del paso 4;
   - `MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA` = el correo del comprador de prueba (Mercado Pago pide que pague esa cuenta).
   `BE_URL_DEL_WEBSITE` no hace falta: sale de `CORS_ALLOWED_ORIGINS` (`https://be-web-1ngj.onrender.com`). Guardar con
   «Save, rebuild, and deploy»: la API se vuelve a desplegar (y, como cada redespliegue, cierra la IP del operador).
   **Las tres son obligatorias** (B9, SUS-D17): sin la clave o sin el comprador, la API no arranca y el despliegue queda
   en la versión anterior. **En test van solo credenciales de prueba:** BE confirma con Mercado Pago que la cuenta sea
   de prueba (SUS-D23); si no lo es, los pagos quedan «no disponibles» y no se cobra nada.
6. **Probarlo.** En «Tu suscripción», elegir un plan y «Pagar con Mercado Pago». Abrir el enlace (o escanear el QR) en una
   ventana privada o en el teléfono, entrar con el **comprador de prueba** y pagar con una de las tarjetas de prueba de la
   documentación («Tarjetas de prueba»), con el nombre del titular `APRO` para que se apruebe. Volver a BE: la suscripción
   pasa a activa (por la notificación o con «Ya pagué, ver el estado»). En Administración › Comercial se ven el cobro y las
   notificaciones.
7. **Volver al simulado:** borrar `MERCADOPAGO_ACCESS_TOKEN` en Render. Las suscripciones ya creadas siguen con su
   proveedor (las de Mercado Pago, sin las credenciales, responden 503 al sincronizar o cancelar).

**Pasar a real** (fuera de este paquete): un ambiente `production`, las credenciales de producción de la cuenta real de
Dirección, la URL de las notificaciones de ese ambiente y sin `MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA`.

## 6. Cómo se prueba local, con el simulado

1. La base local (`localhost:55442`) con las migraciones: `DATABASE_URL=… npx prisma migrate deploy`.
2. La API sin variables de Mercado Pago (usa el simulado) y con `CORS_ALLOWED_ORIGINS=http://localhost:3100`; el website
   con `BE_API_BASE_URL` apuntando a esa API.
3. Entrar como profesional › «Cuenta» › «Tu suscripción»: elegir, «Pagar con Mercado Pago», abrir el enlace (o escanear el
   QR, si el teléfono llega a esa dirección), «Aprobar el pago» y «Ya pagué, ver el estado».
4. En `/admin` › «Comercial» y «Cuentas y permisos», con una cuenta administrativa (`EVIDENCIA/ADMINISTRACION/OPERACION.md`).

## 7. Pruebas

- **Dominio** (`packages/domain/src/suscripciones.test.ts`, TEST-SUS-001 a 017): la semilla, los ejemplos de Dirección
  (Entrenamiento solo 10 × 4.000 = 40.000; el pack 10 × 10.000 = 100.000), el prepago y su regla, los bloques, el gratuito,
  los estados, lo que dice Mercado Pago, el resumen (las bajas sin las pendientes descartadas), el mes civil, los textos,
  los contratos, los descuentos de la tarifa, lo pagado después de una baja y Antropometría sin promesas.
- **API sin red** (TEST-SUS-API-001 a 020): la firma y `data.id` obligatorio (`firma.spec.ts`), Mercado Pago con un `fetch`
  falso: los 4xx como rechazo, la cuenta de prueba, el UUID v5 con el vector del RFC y la baja confirmada
  (`mercado-pago.spec.ts`), y la configuración con la clave y el comprador obligatorios (`entorno.spec.ts`).
- **Integración** (`test/integration/suscripciones.int-spec.ts`, TEST-SUS-INT-01 a 12, en la CI; se pueden correr local con
  `TEST_DATABASE_URL`): el simulado de punta a punta, la baja, el reemplazo, la notificación firmada y su duplicado, un
  Mercado Pago falso local (`soporte-mercado-pago.ts`), Administración y lo que la base no deja hacer. La revisión
  adversaria, una prueba por hallazgo (`suscripciones-revision.int-spec.ts`, TEST-SUS-INT-13 a 23): el cupo y los rechazos
  contados, el simulado con credenciales, la pendiente pagada, la marca para revisar, la baja confirmada, la notificación
  retomada, la cuenta de prueba, «Pagos no disponibles», el cupo por profesional, lo pagado después de la baja, los
  descuentos y el alta idempotente. El contrato (`contrato.int-spec.ts`) ejercita las quince operaciones.
- **Website** (`apps/web/test/suscripciones.test.mjs`, TEST-SUS-WEB-01 a 10) y las guardias de siempre (acciones, ayudas,
  enlaces, contraste, textos de Administración).
- **Recorrido de navegador** `suscripcion` (TEST-SUS-NAV-01): de «Cuenta» a la baja desde Administración, con capturas.

## 8. Lo que queda afuera

- Cambiar de plan con una activa sin darla de baja (prorrateo); pausar o reactivar desde BE.
- Facturación, AFIP, reintegros y conciliación (03 §3.1: fuera del MVP académico).
- Correos o avisos de cobro (el correo de BE sigue apagado).
- Que las personas contratadas muevan la capacidad de B-05 o bloqueen algo (SUS-D01).
- Una tarifa con vigencia futura (rige desde que se fija) y periodicidades distintas de 1, 3, 6 y 12 meses.
- La APK: no muestra nada de esto (la persona no paga).

## 9. La revisión adversaria del 30/11

El núcleo quedó como estaba (la firma, el monto que calcula el servidor, la autorización y nada de salud en
Administración). Lo corregido, con su prueba:

| Id | Qué pasaba | Qué hace ahora | Prueba |
| --- | --- | --- | --- |
| A1 | La notificación no tenía cupo y cada rechazo sin firma escribía en la auditoría (de solo agregar). | Cupo de 120 por minuto por red; los rechazos sin secreto, sin `data.id` o sin firma se cuentan y se informan juntos. | INT-06, INT-13 |
| M1 | El pago simulado seguía vivo con credenciales. | Solo existe si el simulado es el proveedor del ambiente. | INT-14 |
| M2 | Una pendiente pagada pero sin sincronizar se reemplazaba o se descartaba. | Se consulta antes; si está pagada, queda activa y 409. | INT-15 |
| M3 | La baja de la reemplazada era a ciegas. | Si allá sigue activa, se marca «Para revisar», se pide la baja otra vez y se anota la confirmación (SUS-D22). | INT-16 |
| M4 | La baja no miraba la respuesta. | Vale solo si el proveedor la confirma; un 4xx se consulta antes de fallar. | API-019, INT-17 |
| M5 | Una notificación fallida se perdía. | El duplicado de una fallida se vuelve a encolar siempre; al arrancar se retoman las fallidas. | INT-18 |
| M6 | Volver a pagar el mismo plan después de descartarlo devolvía la respuesta vieja. | La pantalla renueva la clave después de cada alta y de cada baja o descarte. | WEB-08 |
| B1 | Administración recibía el enlace de pago y el id del simulado. | Sin enlace; la referencia del simulado, abreviada. | INT-10 |
| B2 | El `X-Idempotency-Key` era aleatorio. | UUID v5 del profesional, su clave y el pedido; el simulado también es idempotente. | API-018, INT-08, INT-23 |
| B3 | «Bajas del mes» contaba las pendientes descartadas. | Solo las que llegaron a estar activas. | TEST-SUS-009, INT-21 |
| B4 | La tarifa aceptaba un pack o un prepago más caro que el mensual. | La API y la base lo rechazan. | TEST-SUS-015, INT-22 |
| B5 | «¿Descartar…» sin el signo de apertura; la baja fallida decía «no se cobró nada»; un 4xx parecía una caída. | Los textos propios y el código `PAYMENT_PROVIDER_REJECTED`. | TEST-SUS-017, WEB-09, INT-17 |
| B6 | En producción sin credenciales, Comercial decía «prueba/simulado». | Dice «Pagos no disponibles». | INT-20, WEB-02 |
| B7 | Alta, sincronización y baja sin cupo. | 30 cada 15 minutos por profesional y operación. | INT-20 |
| B8 | Se aceptaba una notificación sin `data.id`. | 400, y la firma sin él no vale. | API-005, INT-13 |
| B9 | El token sin la clave de las notificaciones arrancaba. | No arranca. | API-020 |
| Dinero | «Modo prueba» por ambiente: un token real en test cobraba de verdad; sin comprador iba el correo real. | Falla cerrado (SUS-D23) y el comprador de prueba es obligatorio (SUS-D17). | API-017, API-020, INT-19 |
| SUS-D21 | La baja de un prepago lo pasaba al gratuito en el acto. | «Pagada hasta el …; no se renueva». | INT-04, INT-21 |
| Texto | «Antropometría (incluye bioimpedancia)». | «Antropometría»: la importación de la bioimpedancia no existe todavía. | TEST-SUS-017 |