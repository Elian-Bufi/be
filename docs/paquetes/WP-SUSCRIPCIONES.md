# WP-SUSCRIPCIONES · Las suscripciones de los profesionales con Mercado Pago (DL-206)

**Estado:** PROGRAMADO en `wp/suscripciones` (sale de `origin/main`). Sin integrar: lo revisa y lo sube Dirección. Las
decisiones SUS-D01 a SUS-D20 están **a ratificar**; SUS-D12 (el pack y el prepago) está **a confirmar** expresamente.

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
| SUS-01 | **La tarifa versionada:** el precio por persona activa por mes de cada área (Nutrición, Entrenamiento y Antropometría, que incluye la bioimpedancia) en tres modalidades (mensual, pack completo y prepago), el tamaño del bloque (10), el tope del plan gratuito (3) y la regla del pack con el prepago. La semilla es la de Dirección. | `packages/domain/src/suscripciones.ts` (`TARIFA_DE_LA_SEMILLA`, `cotizar`), tabla `tarifa_de_suscripcion` |
| SUS-02 | **La cotización:** personas × la suma de los precios por persona de las áreas, en la modalidad que corresponde, por los meses del período (1, 3, 6 o 12). Las tres áreas son el pack. La pantalla y la API cotizan con la misma función; la API nunca le cree un monto al cliente. | `cotizar`, `precioDelArea` |
| SUS-03 | **La suscripción** de un profesional: áreas, personas, periodicidad, la cotización fija (monto por período y desglose), el estado (pendiente, activa, pausada, cancelada, vencida), su par en el proveedor, el enlace de pago, las fechas y quién la canceló y por qué. A lo sumo una vigente por profesional. | tabla `suscripcion_profesional` |
| SUS-04 | **Los cobros** y **las notificaciones del proveedor**, guardados una vez cada uno: reprocesar no duplica nada. | `cobro_de_suscripcion`, `notificacion_de_pagos` |
| SUS-05 | **El plan gratuito:** hasta 3 personas activas, todas las áreas, sin vencimiento, sin Mercado Pago. Es el estado de todo profesional sin una suscripción activa ni pausada. Pasarse no bloquea nada; Administración lo ve como «excede el plan gratuito». | `estaEnElPlanGratuito`, API-SUS-02 y 09 |
| SUS-06 | **«Tu suscripción»** en `/pro/subscription`, desde el menú «Cuenta»: el plan actual con su estado en un chip, elegir áreas (o el pack), personas de a 10 y periodicidad con el total y el desglose a la vista, **pagar con Mercado Pago** (el QR del enlace, el enlace y «Ya pagué, ver el estado») y **dar de baja** con una confirmación en la página. | `apps/web/src/app/pro/subscription/` |
| SUS-07 | **El pago simulado** en `/pago-de-prueba`: sin credenciales de Mercado Pago (y nunca en producción), BE hace de proveedor, con una página para aprobar o rechazar. | `proveedor-simulado.ts`, `apps/web/src/app/pago-de-prueba/` |
| SUS-08 | **La notificación de Mercado Pago:** la firma `x-signature` verificada, guardada una vez, respuesta inmediata y después la consulta del recurso al proveedor. | `notificaciones.service.ts`, `firma.ts` |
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
| API-SUS-06 | `POST /payments/mercadopago/notifications` — la notificación (webhook); sin firma válida, 401 `PAYMENT_NOTIFICATION_INVALID`; sin el secreto, 503 `PAYMENTS_NOT_AVAILABLE`. | PUBLIC (la firma) |
| API-SUS-07 | `GET /payments/simulated/checkouts/{checkoutId}` — el pago simulado. | PUBLIC (el id de 128 bits) |
| API-SUS-08 | `POST /payments/simulated/checkouts/{checkoutId}/decision` — aprobar o rechazar el pago simulado. | PUBLIC |
| API-SUS-09 | `GET /admin/commercial-summary` — el resumen comercial del mes. | SESSION_MFA |
| API-SUS-10 | `POST /admin/subscriptions/query` — la lista, con `state`, `scope`, `text` y `professionalIds` en el cuerpo. | SESSION_MFA |
| API-SUS-11 | `GET /admin/subscriptions/{subscriptionId}` — el detalle, con cobros, notificaciones y personas activas. | SESSION_MFA |
| API-SUS-12 | `POST /admin/subscriptions/{subscriptionId}/cancellation` — cancelar con `rationale` y `expectedVersion`. | SESSION_MFA, `Idempotency-Key` |
| API-SUS-13 | `GET /admin/subscription-tariffs` — la tarifa vigente y sus versiones. | SESSION_MFA |
| API-SUS-14 | `POST /admin/subscription-tariffs` — fijar una tarifa nueva (todos los importes, el bloque, el tope y la regla), con `expectedTariffVersionId` y `rationale`. | SESSION_MFA, `Idempotency-Key` |
| API-SUS-15 | `GET /admin/accounts-summary` — las cuentas por rol. | SESSION_MFA |

Códigos nuevos: `SUBSCRIPTION_ALREADY_ACTIVE`, `PAYMENTS_NOT_AVAILABLE` y `PAYMENT_NOTIFICATION_INVALID`. El OpenAPI se
regenera con `npm run openapi`; la familia está declarada en `scripts/trazabilidad-de-operaciones.test.cjs`.

**La migración** `20261130120000_suscripciones` es aditiva: tipos y tablas nuevos y la tarifa de la semilla. En la base: la
tarifa es de solo agregar (una raíz, cada sucesora con la versión siguiente, de un administrador con su rol vigente y su
fundamento); la suscripción cambia de estado solo por la lista blanca, con la versión de a uno al cambiar el estado, sin
tocar lo cotizado ni revivir lo terminado, de a bloques de su tarifa y sin áreas repetidas; los cobros y las notificaciones
no se borran ni cambian de identidad.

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
  cobro; rechazar registra un cobro rechazado. Después avisa con las mismas notificaciones y BE vuelve a consultar.
- **SUS-D07 · El modo se deduce del ambiente.** Fuera de producción, siempre prueba (Render test incluido: ahí van solo
  credenciales de prueba). En producción, real, salvo un Access Token «TEST-…». En producción sin credenciales no hay
  pagos (503) ni simulado.
- **SUS-D08 · Las notificaciones.** Se verifica la firma antes de guardar nada; se guarda una vez por clave (el `id` de la
  notificación o, sin él, tópico, recurso, acción y `ts`); se responde enseguida y se procesa después, con hasta cuatro
  intentos si el proveedor no responde y la retoma de lo pendiente al arrancar. BE no le cree al cuerpo: consulta el
  recurso. Solo transiciones de la lista blanca: una notificación vieja no revive una baja.
- **SUS-D09 · Una vigente por profesional.** Con una pendiente, elegir otro plan la reemplaza (se cancela en el proveedor y
  en BE). Con una activa o pausada, 409: para cambiar de plan, primero la baja.
- **SUS-D10 · El botón de baja** (Resolución 316/2018 de la Secretaría de Comercio): un botón, una confirmación en la
  página, sin motivos. Cancela en Mercado Pago y en BE; no borra nada; el profesional vuelve al plan gratuito.
- **SUS-D11 · El resumen comercial.** Mes civil de Argentina. Ingreso mensual recurrente: las activas, con el prepago
  mensualizado. Altas: activadas en el mes; bajas: canceladas en el mes. Personas contratadas: las de las activas, por área
  (el pack suma en las tres). Los cobros pendientes son de cualquier mes.
- **SUS-D12 · El pack y el prepago no se suman: rige el menor** (hoy, el prepago: 3.000 y 2.000 son el piso). Es una regla
  de la tarifa (`LOWER` o `STACK`, «se suman»: al prepago se le resta el descuento del pack), que Administración puede
  cambiar. **A confirmar por Dirección.**
- **SUS-D13 · El plan gratuito no es una fila:** es el estado de quien no tiene una activa ni pausada (una pendiente todavía
  no se pagó). Su tope es el de la tarifa vigente. «Excede» es tener más personas activas que el tope.
- **SUS-D14 · Personas activas = REG-06-84**, la cuenta de la capacidad de B-05 (vínculo aceptado, consentimiento vigente y
  un proceso abierto). Solo se cuentan y se muestran.
- **SUS-D15 · Las cuentas por rol:** una cuenta cuenta en un solo rol, en este orden: Administración (rol vigente),
  profesional (perfil profesional), persona. Las cerradas van aparte. Activas: abrieron una sesión en 30 días.
- **SUS-D16 · Cancelar desde Administración** pide el fundamento interno y la versión que se vio, que se compara antes de
  ir al proveedor; cancelada allá, BE lo refleja. El profesional ve quién la canceló, nunca el fundamento.
- **SUS-D17 · El `payer_email`:** en prueba, el del comprador de prueba (`MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA`);
  si no está, el correo de la cuenta del profesional (en real, siempre el suyo).
- **SUS-D18 · `render.yaml` no cambia.** Las variables se cargan a mano en Render (son secretos). Sin ellas, test sigue con
  el simulado.
- **SUS-D19 · Lo que dice el legajo y lo que decidió Dirección.** El 03 §12 dice que Integral concede Nutrición y
  Entrenamiento, y el §13 pone la consulta antropométrica entre las capacidades de toda licencia. Dirección decidió el pack
  de las tres y Antropometría (con la bioimpedancia) como un área que se cobra. Se registra en DL-206; el legajo no se toca.
- **SUS-D20 · El pago, en otra pestaña.** «Abrir el pago en Mercado Pago» abre el checkout aparte (la pestaña de BE queda con
  el QR y la sesión); el QR se dibuja en el navegador (el enlace no pasa por un servicio externo). Al volver por la
  `back_url` (`/pro/subscription?volver=1`), la pantalla consulta sola.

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
- **`X-Idempotency-Key`** en el alta (con el id de BE): Mercado Pago la acepta en sus escrituras.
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
   **En test van solo credenciales de prueba:** fuera de producción la pantalla dice siempre «Modo prueba» (SUS-D07).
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

- **Dominio** (`packages/domain/src/suscripciones.test.ts`, TEST-SUS-001 a 014): la semilla, los ejemplos de Dirección
  (Entrenamiento solo 10 × 4.000 = 40.000; el pack 10 × 10.000 = 100.000), el prepago y su regla, los bloques, el gratuito,
  los estados, lo que dice Mercado Pago, el resumen, el mes civil, los textos y los contratos.
- **API sin red** (TEST-SUS-API-001 a 015): la firma (`firma.spec.ts`), Mercado Pago con un `fetch` falso
  (`mercado-pago.spec.ts`) y la configuración (`entorno.spec.ts`).
- **Integración** (`test/integration/suscripciones.int-spec.ts`, TEST-SUS-INT-01 a 12, en la CI; se pueden correr local con
  `TEST_DATABASE_URL`): el simulado de punta a punta, la baja, el reemplazo, la notificación firmada y su duplicado, un
  Mercado Pago falso local, Administración y lo que la base no deja hacer. El contrato (`contrato.int-spec.ts`) ejercita
  las quince operaciones.
- **Website** (`apps/web/test/suscripciones.test.mjs`, TEST-SUS-WEB-01 a 07) y las guardias de siempre (acciones, ayudas,
  enlaces, contraste, textos de Administración).
- **Recorrido de navegador** `suscripcion` (TEST-SUS-NAV-01): de «Cuenta» a la baja desde Administración, con capturas.

## 8. Lo que queda afuera

- Cambiar de plan con una activa sin darla de baja (prorrateo); pausar o reactivar desde BE.
- Facturación, AFIP, reintegros y conciliación (03 §3.1: fuera del MVP académico).
- Correos o avisos de cobro (el correo de BE sigue apagado).
- Que las personas contratadas muevan la capacidad de B-05 o bloqueen algo (SUS-D01).
- Una tarifa con vigencia futura (rige desde que se fija) y periodicidades distintas de 1, 3, 6 y 12 meses.
- La APK: no muestra nada de esto (la persona no paga).
