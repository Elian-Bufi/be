# DESPLIEGUE — ambiente `test`

> Runbook de WP-01, actualizado en WP-02, WP-03 y al cierre de la entrega (APK vigente y vencimiento de la base). Arquitectura: 07 §26–§39. Decisiones: `DECISIONES_TECNICAS.md` §3. Desvíos: `DEUDA_LEGAJO.md` DL-006, DL-007, DL-008 y DL-030.
> **Solo datos sintéticos.** Render no recibe datos reales mientras G-Q008-1, G-Q008-2 y el gate 08 §42 estén abiertos.

## Flujo

```text
push / PR ─► GitHub Actions (ci.yml)
               ├─ legajo       sha256sum -c docs/MANIFEST.sha256
               ├─ verificar    typecheck · unit · build api/web · npm audit (altos/críticos = falla)
               ├─ integracion  PostgreSQL 16 real: schema vs 06 · identidad y sesiones (TEST-AUTH-*) · concurrencia ·
               │               contrato · readiness · migración fallida aborta → artefacto resultados-integracion.json
               └─ imagen-api   docker build · migrate deploy · /health/ready 200 con el SHA del commit ·
                               smoke e2e: registro A1+A2 → login → /me → A3 null → logout (JWT_SECRET efímero)
merge a main + checks OK ─► Render (autoDeployTrigger: checksPass)
               ├─ be-api   build imagen ─► arranque: prisma migrate deploy ─► node ─► readiness /health/ready ─► switch
               └─ be-web   npm ci + next build (export) ─► CDN
tag apk-v* o manual ─► apk.yml ─► EAS build perfil test ─► URL del APK   (requiere el secreto EXPO_TOKEN)
local, con sesión de EAS ─► npx eas-cli build --platform android --profile test ─► URL del APK ─► release be-apk-x.y.z
```

## URLs del ambiente `test`

| Servicio | URL |
|---|---|
| API | `https://be-api-hndp.onrender.com` (`/health`, `/health/live`, `/health/ready`) |
| Website | `https://be-web-1ngj.onrender.com` |
| APK | **vigente:** `https://github.com/Elian-Bufi/be/releases/download/be-apk-0.13.2/be-0.13.2-4b49d43.apk` (0.13.2: la sesión guardada en el almacenamiento seguro hasta que vence y verificada al abrir, DL-012; «Mi evolución» por tareas con gráfico de puntos; objetivos táctiles de 48 dp en la figura; el A3 del titular en antropometría, formularios y «Hoy», DL-115; release permanente, SHA-256 `a0b5bc461b48ca734ff2dfaffeb684b182d184b9ecb6eb579c1b9ad50a735037`). Suma una dependencia nativa nueva, `expo-secure-store`. **Construida localmente con Gradle, no por EAS**, con la misma firma, un solo worker de Gradle y el procedimiento de `EVIDENCIA/HISTORIAL-ENTRENAMIENTO/build-local-0.11.1.md`. Los controles y el recorrido de validación están en `EVIDENCIA/PUBLICACION-0.13.2/LEEME.md`. La API y el website están en `2f0c140`, la candidata integrada (#140). La landing enlaza `releases/latest`, que es siempre la vigente · anteriores, todas en releases permanentes `be-apk-x.y.z`: `be-0.13.1-6213ec8.apk` («Mi evolución» dice cada fecha una vez y la figura con el bíceps y la cresta ilíaca a su altura anatómica; build local), `be-0.13.0-0c02326.apk` (barra inferior con cinco zonas, figura en SVG y menos texto, DL-113; catálogo de 21 métodos, DL-112; build local con la primera dependencia nativa nueva desde la 0.9.0, `react-native-svg`), `be-0.12.2-0308355.apk` («Mi evolución» con la figura de la lámina y los resultados de las fórmulas; build local), `be-0.12.1-fec9450.apk` (temas «Azul noche» y «Claro», formularios acotados y series por número; build local), `be-0.12.0-33b533d.apk` (lo planificado completo en la APK y errores por campo en formularios; build local), `be-0.11.3-13280e6.apk` (el teclado deja de tapar los campos; build local), `be-0.11.2-46fd1fa.apk` (período del historial en Buenos Aires; build local), `be-0.11.1-44bea3a.apk` (volver, fecha civil y área inferior; build local), `be-0.11.0-eb31269.apk` («Tu historial de entrenamiento»), `be-0.10.0-d7e7c46.apk` (WP-08 Integraciones), `be-0.9.1-0698868.apk` (formularios Sí/No), `be-0.9.0-fd08380.apk` (identidad visual), `be-0.7.0-e0e0cc9.apk` (WP-07), `be-0.6.0-c50fdd9.apk` (WP-06), `be-0.5.1-0193a3d.apk` y `be-0.5.0-921063a.apk` (WP-05), `be-0.4.0-7b21cc7.apk` (WP-04), `be-0.3.0-08cdd08.apk` (WP-03), `be-0.2.0-8256951.apk` (WP-02) y `be-0.1.0-fd3ed53.apk` (WP-01). Las 0.8.0 (consolidación) no tuvo APK propia |

Los subdominios `onrender.com` son globales: `be-api` y `be-web` ya pertenecían a terceros, así que Render agrega sufijos. Qué depende de cada URL:

| Si cambia la URL de… | Hay que actualizar |
|---|---|
| la **API** (`be-api-hndp`) | en `render.yaml`, `BE_API_BASE_URL` y `connect-src` de la CSP de `be-web` (y el `destination` del rewrite `/api/*` mientras exista, DL-030); `API_BASE_URL` de `apps/mobile/eas.json` (con rebuild del APK) |
| el **website** (`be-web-1ngj`) | `CORS_ALLOWED_ORIGINS` de `be-api` en `render.yaml`; `WEB_BASE_URL` de `apps/mobile/eas.json` (los enlaces de invitación, DL-136, con rebuild del APK); y el origen autorizado del client ID «Aplicación web» de Google (DL-138) |

**Historia del Blueprint (2026-09-18).** El Blueprint original quedó conectado al repositorio renombrado `be-archivo-wp01` y se desconectó. Dirección creó uno nuevo sobre `Elian-Bufi/be`, que **adoptó** `be-api` y `be-db-test` sin recrearlos (URL de la API y base intactas) y **creó** un `be-web` nuevo: `be-web-izpg` pasó a `be-web-1ngj`. Desde entonces `render.yaml` vuelve a sincronizarse solo con cada push a `main`.

## Alta inicial (una sola vez)

1. En Render: **New → Blueprint**, conectar el repositorio y elegir la rama `main`. Render lee `render.yaml` y crea `be-db-test` (Postgres 16, Frankfurt), `be-api` (Docker, Frankfurt) y `be-web` (sitio estático).
2. Si el sufijo de algún subdominio cambió, actualizar las URLs de la tabla anterior en `render.yaml` y `eas.json`.
3. En GitHub → Settings → Secrets → Actions: `EXPO_TOKEN` (token de expo.dev) para `apk.yml`.

## Variables de entorno de `be-api` (desde WP-02)

| Variable | Origen | Nota |
|---|---|---|
| `JWT_SECRET` | `render.yaml` → `generateValue: true` | Firma de sesión (≥ 32 caracteres). **Nunca se versiona.** Rotarlo invalida todas las sesiones. Sin ella, la API no arranca y el readiness gate cancela el deploy |
| `BCRYPT_COST` | opcional (por defecto 10) | 10 a 15. El hash señuelo toma el costo de los hashes guardados (DL-014) |
| `RATE_LIMIT_LOGIN_*`, `RATE_LIMIT_LOGIN_IP_*`, `RATE_LIMIT_LOGIN_ID_*`, `RATE_LIMIT_REGISTRO_*` | opcionales | `_MAX` y `_WINDOW_MS`. Por defecto: 5/15 min por red + identificador, 100/15 min por red, 20/15 min por identificador y 10/h de registro por red (DL-015, DL-030) |
| `TRUST_PROXY_HOPS` | opcional (por defecto 1) | Saltos de proxy confiables (el borde de Render). Website y APK llaman directo, así la IP que llega es la del cliente (DL-030) |

### Desde WP-03

| Variable | Origen | Nota |
|---|---|---|
| `BE_DEMO_PROFESIONALES` | `render.yaml` (no es secreto) | Profesionales demo que el servicio interno verifica y habilita al arrancar (DL-036). Formato `identidadId|ALCANCE|TIPO|Nombre visible`, separados por `;`. Solo con `APP_ENV` test o development, y solo prepara cuentas sintéticas (`@example.invalid`) |
| `SOLICITUD_DE_VINCULO_CADUCIDAD_DIAS` | opcional (por defecto 30) | 1 a 365. Caducidad perezosa de las solicitudes pendientes (DL-037) |
| `RATE_LIMIT_CONSULTA_PROTEGIDA_MAX` / `_WINDOW_MS` | opcionales (por defecto 120 por minuto) | Límite por actor de las lecturas protegidas (DSH-03, REL-06, CON-01). Cada una registra decisiones que no se borran |
| `RATE_LIMIT_INVITACION_MAX` / `_WINDOW_MS` | opcionales (por defecto 10 cada 15 minutos) | Límite por cuenta, desde cualquier red, para ver o usar una invitación con su token o su código (API-INV-04 y 05; DL-136) |

### Cuentas profesionales demo (MESA-01 punto 14)

1. Registrar la cuenta por la API pública, como cualquier persona, con un correo `@example.invalid`. La contraseña va solo a `.env.cuentas-demo`, que git ignora.
2. Tomar su identificador BE (`GET /api/v1/me`).
3. Declararla en `BE_DEMO_PROFESIONALES` con un PR **solo de configuración** (DL-008).
4. La siembra corre al arrancar la API (`OnApplicationBootstrap`): después del deploy siguiente, o del próximo arranque en frío. Es idempotente.

Van por identidad y no por correo. Si se publicara un correo antes de registrarlo, alguien podría registrarlo y quedar verificado. Las cuentas actuales son DEMO-PN, DEMO-PT (`docs/mesa/MESA_01/ESTADO_PUNTOS_5_14_WP-03.md`) y, desde WP-05, DEMO-PA.

Una identidad puede declararse más de una vez, una por alcance. WP-05 lo usa para la capacidad antropométrica, que el 06 modela como transversal y «nunca tercera Especialidad» (06:2774): DEMO-PN la suma a su Especialidad Nutrición, y DEMO-PA la tiene sin ninguna Especialidad, que es la identidad válida de 06 §8.10. El tipo de perfil es de la identidad y no del alcance: la segunda declaración de una misma identidad no lo cambia.

**La cohorte realista (desde el 2026-10-16, #160):**
- **Profesionales:** Lic. Sofía Paz (Nutrición y Antropometría), Prof. Martín Acosta (Entrenamiento) y Prof. Lucía Benítez (Antropometría), declarados en `BE_DEMO_PROFESIONALES` además de los de la demostración.
- **Asesorados:** seis personas con nombre, de 6 meses a 3 años de historia.
- **Credenciales:** al azar y fuera del repo, en `C:\Users\bufim\BE-datos-locales\cohorte-test\cuentas.env`, en la máquina de Dirección.
- **Cómo se cargó y qué es sintético:** `EVIDENCIA/DASHBOARD-PROFESIONAL/herramientas/datos/cohorte/LEEME.md`.
- **Acceso a la base:** la historia se escribe por SQL, con la base abierta solo a la IP de esa máquina mientras dura la carga. Es el acceso del operador que admite el 07 §29. **Al terminar, la IP se quita a mano** en `be-db-test` → Networking, y se confirma que la conexión desde afuera se rechaza. El 2026-10-16 la volvieron a cerrar los push a `main` que cambiaron `render.yaml` o redesplegaron la API: el `ipAllowList: []` del Blueprint se impuso. En cambio, un push que no toca las rutas del `buildFilter` ni `render.yaml` no la cierra. Fue lo que pasó con el de la cohorte, que solo tocó `EVIDENCIA/` y `docs/`.

**El profesional descartable de la prueba breve (desde el 2026-10-26):** Lic. Prueba Dos Áreas (Nutrición y
Entrenamiento), declarado en `BE_DEMO_PROFESIONALES` a continuación de las entradas anteriores, que no cambian. Es el que
se puede suspender y rehabilitar desde Administración en test: nunca los de la demostración ni los de la cohorte. Sus
personas («Prueba Uno» a «Prueba Cinco») y cómo se prepararon están en
`EVIDENCIA/PRUEBA-BREVE-2026-10-26/LEEME.md`.
- **Cargada en test el 2026-10-16** (de 06:35 a 06:46, sobre `4f10121`). Se comprobó de dos maneras: contando en la base las comidas, sesiones y tomas de cada persona (las mismas que en local), y entrando por la API con cada profesional para ver sus vínculos, con la fecha real de «Desde el…», y sus pendientes. Los pendientes se fijaron contra ese día y corren con el calendario. Por ejemplo, la revisión de Diego, que ese día faltaba 3 días, desde el 2026-10-20 aparece vencida.

### Avisos push y recordatorios (DL-133, WP-NOVEDADES-Y-AVISOS)

**Qué ya hace el Blueprint:**
- **be-api** envía avisos por Expo Push (`BE_AVISOS_PUSH=expo`).
- **El cron `be-recordatorios`** llama a la corrida de recordatorios a las 15:00 y a las 22:00 de Argentina, con el secreto que Render genera para be-api (`BE_SECRETO_DE_TAREAS`).
- **El registro de la corrida:** cada una deja en el log del cron el día, la franja y cuántos recordatorios y avisos hubo, sin datos de nadie.
- **El costo:** el cron se cobra por minuto, con un mínimo de un dólar por mes.

**Lo que hace falta para que un teléfono Android reciba avisos.** Expo los entrega por Firebase Cloud Messaging (FCM), y eso pide dos cosas de la cuenta de Google de Dirección. Se hace una sola vez y lleva unos 15 minutos:
1. **El proyecto de Firebase:**
   - En <https://console.firebase.google.com>, «Agregar proyecto», con el nombre `BE` y sin Google Analytics.
   - Adentro, «Agregar app» → Android, con el nombre del paquete **exacto** `com.elianbufi.be`.
   - Descargar el `google-services.json` y guardarlo **fuera del repo**, en `C:\Users\bufim\BE-datos-locales\firebase\google-services.json`.
2. **La clave de FCM para Expo:**
   - En Firebase, ⚙ Configuración del proyecto → Cuentas de servicio → «Generar nueva clave privada». Baja un JSON, y **ese sí es secreto**.
   - En <https://expo.dev>, proyecto `elianbufi/be` → Credentials → Android → `com.elianbufi.be` → «FCM V1 service account key» → subir ese JSON.
   - Después, borrar el JSON descargado o guardarlo fuera del repo.
3. **La APK:** se construye con `GOOGLE_SERVICES_JSON=C:/Users/bufim/BE-datos-locales/firebase/google-services.json` en el entorno. `app.config.ts` lo toma de ahí; sin esa variable la APK se construye igual, sin avisos. El `google-services.json` queda dentro de la APK: no es un secreto, pero tampoco se versiona.
4. **Verificar:**
   - En la APK, Cuenta → «Activar avisos» y aceptar el permiso.
   - Desde el website, que el profesional active un plan de esa persona: llega «BE · Tenés una novedad.», y tocarlo abre Novedades.

**Opcional:** la seguridad reforzada de Expo. En expo.dev, Account settings → Access tokens → «Enhanced Security for Push Notifications», y un token de acceso cargado a mano en be-api como `EXPO_ACCESS_TOKEN`. Así nadie que tenga un token de teléfono puede mandarle avisos en nombre de BE.

**Comprobar el cron sin esperar a las 15:00:** Render → be-recordatorios → «Trigger Run». Fuera de las franjas (de 14 a 18 y de 21 a 23), la API responde 409 y el log lo dice: no crea nada.

### Entrar con Google (DL-138, WP-ACCESO-GOOGLE)

La API verifica el ID token de Google con las claves públicas de Google: no hay secreto que guardar. **Sin `GOOGLE_CLIENT_IDS`, «Continuar con Google» responde que Google no está disponible y el correo y la contraseña siguen igual.** Y sin el client ID en el build, el website y la APK ni muestran el botón. Para activarlo, una sola vez, en <https://console.cloud.google.com> con la cuenta de Dirección:
1. Un proyecto `BE` y su **pantalla de consentimiento de OAuth** (externa; nombre BE, correo de soporte y el dominio del website), en modo de prueba con los usuarios de prueba: mientras esté en prueba, solo esas cuentas de Google pueden entrar. BE no pide permisos aparte de los básicos (el correo y el perfil), que no requieren la verificación de Google.
2. Credenciales → «Crear ID de cliente de OAuth» → **Aplicación web**, con el origen autorizado del website de test (`https://be-web-1ngj.onrender.com`; para probar en local, también `http://localhost` y `http://localhost:3000`). Sin URI de redirección: el website recibe el ID token en una ventana de Google. Lo usan el website y la APK.
3. Otro → **Android**, con el paquete `com.elianbufi.be` y la huella SHA-1 del certificado que firma la APK: el keystore de EAS que se usa también en los builds locales (nunca uno nuevo). Sale de expo.dev → proyecto `elianbufi/be` → Credentials → Android → `com.elianbufi.be`, o de `keytool -list -v` sobre el keystore. No se escribe en la app: Google reconoce a la APK por el paquete y la huella. Una APK firmada con otra clave (la de depuración, por ejemplo) necesita su propio client ID Android.
4. En be-api, la variable `GOOGLE_CLIENT_IDS` con los dos IDs separados por coma, cargada a mano (no es un secreto; un valor con otra forma no deja arrancar la API).
5. **El website:** en be-web → Environment, `BE_GOOGLE_WEB_CLIENT_ID` con el client ID «Aplicación web», y «Save, rebuild, and deploy» (es un sitio estático: el valor entra al construirlo). La CSP y el Referrer-Policy de `render.yaml` ya admiten Google Identity Services. Sin la variable, el website queda como siempre; con un valor con otra forma, el build falla sin mostrarlo.
6. **La APK:** se construye con `GOOGLE_WEB_CLIENT_ID=<el client ID «Aplicación web»>` en el entorno, en la generación y en Gradle, como `API_BASE_URL` (en EAS, en el `env` del perfil o como variable del proyecto). Es el client ID web, no el Android: la APK le pide a Google un ID token para el servidor. Sin la variable, la APK no muestra el botón.

**Comprobar:** en el website, Iniciar sesión muestra «Continuar con Google» arriba del correo; con un usuario de prueba sin cuenta BE, sigue «Crear tu cuenta con Google» con las tres casillas; con el correo de una cuenta con contraseña, pide confirmarla una vez; después, entra con Google directo. Lo mismo en la APK. **Si falla:**
- el website muestra el error de Google «The given origin is not allowed for the given client ID»: falta el origen del website en el client ID web (o el Referrer-Policy de be-web no es `strict-origin-when-cross-origin`);
- la APK dice «Ahora no podemos usar Google» justo después de elegir la cuenta: casi siempre es el `DEVELOPER_ERROR` de Google, el client ID Android no coincide con el paquete o con la huella de la firma, o está en otro proyecto que el client ID web;
- las dos dicen «Ahora no podemos usar Google» después de elegir la cuenta, y la API registra `GOOGLE_NO_CONFIGURADO`: falta `GOOGLE_CLIENT_IDS` en be-api.

### Administración: la clave del segundo factor (DL-155, WP-ADMINISTRACION)

| Variable | Origen | Nota |
|---|---|---|
| `BE_CLAVE_DEL_SEGUNDO_FACTOR` | `render.yaml` → `generateValue: true` | La clave **del servidor** con que la API protege el segundo factor de Administración: cifra los autenticadores guardados y firma las huellas de los códigos de recuperación. No es el código de seis dígitos de la aplicación autenticadora. **Nunca se versiona ni se muestra** |

- **Se integra antes que Administración (#210)**, en un PR solo de configuración (DL-008). Al integrarlo, Render sincroniza el Blueprint, crea la variable con un valor al azar (base64 de 256 bits) y vuelve a desplegar be-api. El código de `main` todavía no la lee, así que no cambia nada. Las sincronizaciones siguientes la conservan.
- **Comprobar, sin verla:** be-api → Environment la muestra con el valor oculto. Con Administración integrada, `/admin` muestra la entrada y no «La administración no está configurada en este ambiente».
- **Sin ella**, `/admin` responde 503 y el resto de BE sigue. **Mal formada** (solo puede pasar si se carga a mano), la API no arranca y el readiness gate cancela el deploy, como con `JWT_SECRET`. **Reemplazarla** deja sin valor todos los autenticadores y los códigos de recuperación: el operador restablece el segundo factor de cada administrador.
- El procedimiento del operador, el primer administrador y cómo comprobar que no lee datos de salud están en `EVIDENCIA/ADMINISTRACION/OPERACION.md` (llega con #210).
- Como todo push a `main` que toca `render.yaml`, vuelve a aplicar `ipAllowList: []` de la base: una IP del operador habilitada a mano queda cerrada.

### El correo de BE: la recuperación del acceso (DL-169, UF-03 de WP-USO-FINAL)

La API manda un solo tipo de correo: el código para recuperar el acceso. **Sin estas variables no manda nada:** «¿Olvidaste tu contraseña?» responde igual y dice que el código lo da Administración por el canal de ayuda (la recuperación asistida, `/admin/access`). Las tres van juntas; con una sola, la API no arranca y el mensaje nombra la variable, nunca el valor.

| Variable | Origen | Nota |
|---|---|---|
| `BE_CORREO_PROVEEDOR` | a mano, en be-api | `brevo` o `postmark`: el proveedor transaccional que elige Dirección, con su DPA (08 §34, condición 15 del gate) |
| `BE_CORREO_CLAVE` | a mano, en be-api, como secreto | La clave de la API del proveedor. **Nunca se versiona ni se muestra**; la API no la registra |
| `BE_CORREO_REMITENTE` | a mano, en be-api | La dirección que manda, de un dominio propio verificado en el proveedor (por ejemplo, `no-responder@<dominio>`). En producción no puede ser `@example.invalid` |
| `BE_CORREO_URL` | opcional | El origen de la API del proveedor. Por defecto, el suyo; solo las pruebas lo cambian (un proveedor falso local). En producción tiene que ser https |
| `RATE_LIMIT_RECUPERACION_*`, `RATE_LIMIT_RECUPERACION_IP_*`, `RATE_LIMIT_COMPLETAR_RECUPERACION_*` | opcionales | `_MAX` y `_WINDOW_MS`. Por defecto: pedir, 3 por hora por correo desde cualquier red (08 §38) y 30 por hora por red; completar, 10 cada 15 minutos por red |
| `RATE_LIMIT_DERECHOS_*` | opcionales | `_MAX` y `_WINDOW_MS`. Por defecto, 10 por hora por persona para pedir un derecho (API-RGT-01) y otros 10 para crear una exportación (API-EXP-01), desde cualquier red |

- **Para prenderlo:** crear la cuenta del proveedor con el correo de Dirección, verificar el dominio del remitente (los registros SPF y DKIM que pide el proveedor) y cargar las tres variables en be-api → Environment → «Save, rebuild, and deploy». Comprobar con una cuenta sintética: «¿Olvidaste tu contraseña?» dice «te mandamos un código» y el correo llega.
- **Las huellas de los códigos** se firman con una clave derivada de `JWT_SECRET`: reemplazarlo deja sin valor los códigos pendientes (vencen a los 30 minutos, o a las 24 horas los asistidos), además de las sesiones.

### Ayuda y contacto (DL-169, UF-07 de WP-USO-FINAL)

Las direcciones del canal de ayuda las define Dirección y **nunca se escriben en el repositorio** (es público). La API las publica con API-SOP-01 (`GET /api/v1/support/contact`, sin sesión), y el website (pie → «Ayuda y contacto» y `/account`) y la APK (Perfil → «Ayuda y contacto») las leen de ahí cada vez: cambiarlas no pide otro build ni otra APK.

| Variable | Origen | Nota |
|---|---|---|
| `BE_CONTACTO_SOPORTE` | a mano, en be-api | La dirección de soporte: la app, la cuenta, recuperar el acceso (la recuperación asistida llega por acá) y entrar como profesional |
| `BE_CONTACTO_PRIVACIDAD` | a mano, en be-api | La dirección de privacidad: los datos y los derechos de la persona (08 §19) |

- **Cada una es optativa:** sin ella, la API responde `null` y las pantallas dicen «El canal de contacto todavía no está publicado». Una que no es un correo no deja arrancar la API; en producción tampoco una de un dominio de ejemplo (`.invalid`, `.example`, `example.com`).
- **Para cargarlas:** be-api → Environment → las dos variables → «Save, rebuild, and deploy». Comprobar: `/help` en el website muestra las dos.

### La dirección del website y su pie (2027-01-01)

- **`BE_DIRECCION_WEB`** (en be-web → Environment; optativa): el origen https del website, para la imagen que se ve al
  compartir un enlace. Sin ella vale `RENDER_EXTERNAL_URL`, que Render le da a cada sitio y es siempre la de
  `onrender.com`: **con un dominio propio hay que cargarla.** Vacía cuenta como si no estuviera.
- **El pie** muestra «Versión X». El commit y la fecha del build están en `data-commit` y `data-build` del mismo renglón:
  `document.querySelector('.identidad').dataset` en la consola del navegador.
- **Dos cambios de `render.yaml` que esperan la aprobación de Dirección,** para cuando la web nueva pase a be-web:
  - `camera=(self)` en lugar de `camera=()`: sin eso no se ofrece leer un código de barras. be-web-nueva ya lo tiene.
  - `https://api.github.com` en `connect-src`: sin eso la portada no dice la versión ni el peso de la app. La descarga
    anda igual.

### APK

`apk.yml` necesita el secreto `EXPO_TOKEN` en GitHub (alta inicial, paso 3). Sin él, el build falla al autenticarse; pasó el 2026-09-19. Mientras tanto, el APK se construye con la CLI de EAS desde la máquina de Dirección, con su sesión:

```bash
cd apps/mobile && npx eas-cli@24.6.0 build --platform android --profile test --non-interactive
```

Si EAS no puede construir (por ejemplo, cuota mensual agotada), la alternativa usada para la 0.11.1 es un build local con Gradle y la keystore existente bajada de EAS: herramientas, pasos y verificaciones en `EVIDENCIA/HISTORIAL-ENTRENAMIENTO/build-local-0.11.1.md`. Nunca se genera una clave nueva: otra firma no se instala como actualización.

El artefacto de EAS expira a los 14 días. Por eso el APK de cada paquete se publica como release permanente de GitHub (`be-apk-x.y.z`), con su SHA-256 en la evidencia.

**La copia `be.apk` (PG-06 y PG-D5 de WP-PULIDO-GRANDES, desde el 2026-11-13).** Toda publicación que va como «latest» lleva, además del archivo con el nombre largo, **el mismo archivo con el nombre `be.apk`**. Es idéntico y tiene el mismo SHA-256. El QR y el botón «Bajar BE» de la portada apuntan a `releases/latest/download/be.apk`: sin la copia, la descarga da 404.

```bash
cp be-x.y.z-<commit>.apk be.apk && sha256sum be.apk   # el mismo SHA que el .apk.sha256
gh release upload be-apk-x.y.z be.apk --repo Elian-Bufi/be
curl -sL -o /dev/null -w "%{http_code} %{size_download}\n" https://github.com/Elian-Bufi/be/releases/latest/download/be.apk   # 200 y el tamaño del APK
```

La 0.27.0-candidata.1 recibió su copia el 2026-11-13, con el sí de Dirección.

### Google Play · pruebas internas (WP-GOOGLE-PLAY-PRUEBAS-INTERNAS, 2026-10-28)

La ruta completa, con las fuentes oficiales y las decisiones de Dirección, está en `docs/paquetes/GOOGLE-PLAY-PRUEBAS-INTERNAS-2026-10-28.md`; el guion de prueba y las verificaciones del artefacto, en `EVIDENCIA/GOOGLE-PLAY/`. Lo operativo:

- **Dos claves, nombres técnicos:** la *clave de firma de la app* (*app signing key*) es la que firma lo que llega a los teléfonos; con Play App Signing la guarda Google. La *clave de subida* (*upload key*) firma el App Bundle antes de subirlo; la guarda Dirección y se puede resetear. Hoy todas las APK publicadas van firmadas con la keystore de EAS (SHA-256 `61569691…893e06`; respaldo en `C:\Users\bufim\be-firma-respaldo\`). **Para que la versión de Play actualice la APK instalada sin desinstalar, y «Continuar con Google» y los App Links sigan igual, esa keystore tiene que ser la clave de firma de la app en Play:** al crear la primera versión, en *App integrity* elegir «Provide a copy of your app signing key» y subirla cifrada con PEPK. La opción por defecto (claves generadas por Google) obliga a desinstalar y a registrar huellas nuevas en Google Cloud y en `assetlinks.json`.
- **El artefacto** es un Android App Bundle (obligatorio para apps nuevas), con el mismo `com.elianbufi.be`, un `versionCode` mayor que el de la última APK publicada (la 0.18.0-candidata.1 es 30: el primero para Play es 31) y el ambiente `test`, como las APK. Desde ahí, Play y las releases de GitHub comparten una sola secuencia de `versionCode`.
- **Construirlo** (local, Windows, con la keystore del respaldo por el entorno; ~40 min, un worker; fuera del repo en `C:\Users\bufim\BE-artefactos\aab\`): en una rama de versión como las candidatas (`aab/candidata-x.y.z-n`, un commit con `VERSION` y `versionCode`), con Node 22 (`.nvmrc`), `node scripts/aab/construir-aab.mjs`; o, todo junto y con Claude cerrado, el lanzador `powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\bufim\BE-aab\scripts\aab\lanzar-aab.ps1` (comprobaciones, `npm ci`, construcción, verificación y revisión del registro en orden; se detiene en el primer fallo; TERMINADO solo con la verificación en «todo bien» y el registro revisado y limpio; `-Consultar` muestra TERMINADO / FALLÓ / BLOQUEADO y, solo si quedó revisado y limpio, el registro de `C:\Users\bufim\BE-artefactos\aab\registros\`). El plugin `apps/mobile/plugins/firma-de-subida.js` escribe la firma en cada prebuild (lee `BE_FIRMA_KEYSTORE`, `BE_FIRMA_KEYSTORE_PASSWORD`, `BE_FIRMA_KEY_ALIAS` y `BE_FIRMA_KEY_PASSWORD`; sin ellas, queda la de debug). Si Dirección decide una clave de subida distinta, las mismas variables apuntan a esa clave (o el AAB construido se vuelve a firmar con `jarsigner`).
- **Construirlo en GitHub Actions y firmarlo en la PC de Dirección** (el camino usado desde el 29/10: la PC de Dirección no tiene memoria para Gradle y la keystore no sale de ella). Cada push a una rama `aab/*` dispara `.github/workflows/aab-sin-firma.yml`: Ubuntu 24.04, JDK 17, platform 36, build-tools 36.0.0, NDK 27.1.12297006 y `construir-aab.mjs --sin-firma` (el plugin deja el release con `signingConfig null` por `BE_SIN_FIRMA=1`); `google-services.json` y los client IDs salen de los secretos del repositorio `BE_GOOGLE_SERVICES_JSON` y `BE_GOOGLE_CLIENT_IDS` (los carga Dirección: `gh secret set NOMBRE -R Elian-Bufi/be < archivo`; no son credenciales, pero el repo es público), y el AAB queda como artefacto por un día, con su SHA-256 en el registro de la corrida. Unos 10 minutos; gratis mientras el repo sea público. Después, en la PC de Dirección: `gh run download <corrida> -R Elian-Bufi/be -n aab-sin-firma-<commit> -D <carpeta nueva>`, comparar la SHA-256 con la del registro, borrar el artefacto de GitHub (`gh api -X DELETE repos/Elian-Bufi/be/actions/artifacts/<id>`), firmar con `node scripts/aab/firmar-aab.mjs <…-sin-firma.aab> --respaldo C:\Users\bufim\be-firma-respaldo` (exige una entrada sin firma; contraseñas por el entorno; `-sigfile BE`, para que los nombres de la firma no salgan del alias; comprueba que todas las entradas quedaron iguales, que lo único agregado es `MANIFEST.MF`, `BE.SF` y `BE.RSA`, y el certificado) y verificar el firmado con `verificar-aab.mjs … --respaldo …`, en primer plano (en segundo plano, Claude Code puede cortarlo por memoria). Firmar y verificar es liviano: corre con la sesión de Claude abierta (unos 5 minutos). Un push que solo trae documentación o evidencia no vuelve a construir. Primer AAB hecho así el 29/10: `EVIDENCIA/GOOGLE-PLAY/LEEME.md`.
- **Construirlo en la PC taller y firmarlo en la PC de Dirección** (desde el 29/11: el camino más rápido). La PC taller (32 GB, 12 núcleos) tiene el entorno portable en `C:\elian` (`. C:\elian\entorno.ps1` deja JDK 17 y el SDK de Android con las mismas versiones que Actions) y NO tiene la keystore: construye sin firma, con todos los núcleos, `node scripts/aab/construir-aab.mjs --sin-firma --nucleos 12 --salida C:/elian/artefactos/aab --datos <carpeta con firebase/ y google/>`. Medido el 29/11 sobre main, sin Firebase ni Google: 19 min la primera vez (descarga las dependencias de Gradle), después 4 min 45 s con `--nucleos 12` (7 min 33 s con un worker; Actions, 11-12 min). El AAB sin firma pasa a la PC de Dirección y se firma y verifica igual que el de Actions (`firmar-aab.mjs`, `verificar-aab.mjs`).
- **La clave de subida separada** (ratificado el 28/10): se genera cuando Dirección lo decida (no en esta tanda), se registra su certificado en Play y desde entonces `BE_FIRMA_*` apunta a ella. Hasta entonces, el candidato se firma con la keystore de EAS y se vuelve a firmar con la clave de subida antes de subirlo (`jarsigner`, quitando `META-INF/`).
- **Verificarlo:** `node scripts/aab/verificar-aab.mjs <ruta.aab> --esperado <esperado.json>` (el `esperado.json` lo escribe `construir-aab.mjs` desde las fuentes de la construcción: paquete, versión, versionCode, commit completo, árbol limpio, ambiente, el client ID web de Google, el proyecto de Firebase, si se construyó sin Google o sin Firebase a propósito, y las huellas de la clave de subida y de la clave de firma de la app; ningún campo puede faltar ni estar vacío). Comprueba el bundle, el manifiesto, el certificado (`keytool` y `jarsigner -strict`; de los avisos graves de `-strict` se acepta solo el de la cadena de un certificado autofirmado, que toda clave de Android tiene), los recursos de Firebase, el App Link y el `assetlinks.json` publicado, 64 bits, 16 KB en el artefacto (la configuración del bundle con bibliotecas sin comprimir y `PAGE_ALIGNMENT_16K`, la alineación ELF de cada biblioteca de 64 bits —PT_LOAD a 16384, cada segmento en sus propias páginas y, en las páginas del RELRO, nada de código ni datos ajenos—, y `zipalign -c -P 16` con todas las bibliotecas sin comprimir) y que no haya credenciales en todo el bundle descomprimido (con `--respaldo`, también los valores literales de las contraseñas del respaldo, que se leen y nunca se escriben). «Todo bien» solo si cada comprobación obligatoria corrió y dio true; lo que queda para un dispositivo lo dice aparte. `construir-aab.mjs` se niega a construir con cambios sin confirmar o sin Google/Firebase, salvo que se declare a propósito (`--permitir-sucio`, `--sin-google`, `--sin-firebase`).
- **Del AAB a una APK que se instala encima, sin Play** (2026-11-02): `node scripts/aab/apk-desde-aab.mjs <be-….aab firmado> --verificacion <verificacion.json> --referencia <APK instalada en el teléfono> --respaldo C:\Users\bufim\be-firma-respaldo`, en primer plano y con más de 1,2 GB libres (si no, no arranca). Exige que `verificar-aab.mjs` haya dado «todo bien» sobre ese mismo AAB y con el mismo esperado; arma la APK universal con bundletool (sin la clave de debug a la vista) y la firma con `apksigner`, **solo el esquema v2** y las contraseñas por el entorno (`env:`), como la APK que hoy está en el teléfono. Antes de entregarla comprueba la firma (un firmante, el certificado de EAS `61569691…893e06` y su SHA-1 `b108ec55…`), que el contenido sea el mismo que el de la universal, versión y `versionCode` mayor que el de la referencia, los mismos permisos y ABI que la referencia, el App Link de las invitaciones y el esquema `be`, Firebase, la configuración embebida, `zipalign -c -P 16` y que no haya credenciales. Nunca pisa un archivo; si algo falla borra la APK y deja `apk-fallida-<fecha>.json`. Con `--clave-de-prueba --salida <carpeta de ensayo>` hace lo mismo con la clave de debug de la PC, fuera de la carpeta del AAB, y la APK de ensayo se borra sola al terminar (queda solo `apk-prueba-debug.json`): no hay nada que publicar por error. El ensayo todavía no se corrió (faltó memoria el 2/11): es lo primero el día de la APK, antes de la firma real.
- **Subirlo** (solo Dirección, en Play Console): la app `com.elianbufi.be` → Testing → Internal testing → Testers (lista de correos, hasta 100) → Create new release → App integrity («Provide a copy of your app signing key») → subir el `.aab` → revisar que el `versionCode` sea nuevo → Save and publish → copiar el enlace para los probadores. Comprobar en *App integrity* que la SHA-256 de la clave de firma de la app sea `61569691…893e06` **antes** de que nadie instale. Play dice que estas pruebas *pueden* no pasar por la revisión estándar y que *suelen* estar disponibles en minutos: no es una garantía.
- **Cuenta:** la regla de Play pide cuenta de **organización** (D-U-N-S) para «Health apps, such as Medical apps and Human Subjects Research apps» y no aclara si alcanza a fitness y nutrición (detalle en la nota del paquete, «Tipo de cuenta: lo que dice Google»). Recomendación del 29/10: cuenta personal para la pista interna, que no tiene requisitos de acceso; una cuenta personal se puede convertir en organización. Fuera de la pista interna hacen falta la declaración de apps de salud y Data safety.
- **No usar** el «uso compartido interno de apps» (Play vuelve a firmar con una clave de prueba: no actualiza la APK y rompe Google y los App Links).

**Pruebas de integración en local sin Docker:** `TEST_DATABASE_URL=postgresql://…@localhost:…/base npm run test:integration`. La base tiene que ser local (el setup lo verifica) y se le aplica `migrate deploy`, igual que en CI.

## Verificación posterior al deploy (07 §37)

```bash
curl -s https://be-api-hndp.onrender.com/health/ready   # 200, data.version.commit == SHA del merge
curl -s https://be-api-hndp.onrender.com/health/live    # 200
curl -sI https://be-web-1ngj.onrender.com/              # 200 + cabeceras HSTS/CSP
# DL-030: el build del website apunta a la API. La URL está en el JS de /login, no en el HTML.
c=$(curl -s https://be-web-1ngj.onrender.com/login | grep -o '/_next/static/chunks/app/login/page-[^"]*\.js' | head -1)
curl -s "https://be-web-1ngj.onrender.com$c" | grep -c 'be-api-hndp.onrender.com'   # ≥ 1
# DL-030, después de retirar el rewrite: /api/* en el website ya NO llega a la API (sin ErrorEnvelope ni X-Request-Id)
curl -si https://be-web-1ngj.onrender.com/api/v1/x | grep -ci 'x-request-id\|RESOURCE_NOT_FOUND'   # 0
curl -si -X OPTIONS -H "Origin: https://be-web-1ngj.onrender.com" -H "Access-Control-Request-Method: GET" \
  https://be-api-hndp.onrender.com/health/ready         # Access-Control-Allow-Origin: el website; con otro origen, ausente
```

Recorrido funcional de WP-02 contra el ambiente desplegado, con cuenta sintética: `scratchpad/capturas/capturas-wp02.mjs` (puppeteer-core con Edge). Captura cada paso (registro con A1/A2, login neutral, Cuenta con A3 no otorgado y cierre) y registra requests y status. Salida en `EVIDENCIA/WP-02/`.

Desde el 2026-10-16 la API está en el plan Starter y no se apaga. Con el plan gratuito, la primera respuesta tardaba alrededor de 30 segundos después de 15 minutos sin tráfico (en el primer despliegue se midieron 23 s en frío y 0,5 s en caliente).

## Rollback (07 §39)

- **Aplicación:** Render → `be-api` → Events → deploy anterior → **Rollback**. No se revierte el schema: las migraciones son aditivas (expand→contract), y `/health/ready` acepta una base con migraciones más nuevas que el artefacto.
- **Excepción WP-08 (desde 0.10.0):** volver a una revisión anterior a WP-08 **después de que exista al menos una importación** no tiene recuperación validada. La migración es aditiva, pero el dato lleva el valor de enum `CONTROLLED_IMPORT` en `procedencia`, que el código viejo no sabe presentar; PostgreSQL no permite quitar un valor de enum, y remapearlo a `PROFESSIONAL_MANUAL` conserva las filas pero **falsea la procedencia visible** (RF-060), así que no es una recuperación correcta. Ante un problema, la respuesta preferida es una **corrección hacia adelante sobre 0.10.0** que conserve su contrato y los datos originales, no el rollback. Hallazgo y detalle en `EVIDENCIA/WP-08/recuperacion-controlled-import.md`.
- **Migración fallida:** el contenedor nuevo termina antes de escuchar, no pasa `/health/ready` y Render cancela el deploy. La versión anterior sigue sirviendo, y la migración queda registrada como fallida en `_prisma_migrations`. Se corrige con una migración nueva; nunca `migrate reset` ni `db push` fuera de development (07 §38).
- **Extensiones de la base:** solo `pg_trgm` (DL-139, migración `20261016230000_busqueda_con_errores_de_tipeo`), estándar de PostgreSQL, para los errores de tipeo del buscador. La crea el dueño de la base, sin superusuario. Un rollback de la aplicación la deja instalada, y el código anterior no la usa.
- **Website:** Render → `be-web` → Events → Rollback. **Desde DL-030**, un build anterior al PR #13 llama a `/api/v1` relativo y depende del rewrite. Las rutas del sitio estático son configuración del servicio, no del deploy, así que volver a un build así exige recrear primero el rewrite. Si no, conviene volver solo a builds posteriores al PR #13.
- **Integración a `main`** (desde 2026-09-19): `main` está protegida (ACTA-DIR-034 §5). Solo se integra por PR desde GitHub, con los cuatro checks en verde y la rama al día con `main` (`gh pr update-branch`). No hay excepción para administradores ni push directo.
- **Merge defectuoso** (ACTA-DIR-034 §12): `git revert -m 1 <sha-del-merge>` en una rama nueva → PR → CI verde → merge. El revert se despliega como cualquier cambio. Nunca `push --force`, `reset --hard` ni `commit --amend` sobre historia publicada.
- **Ensayo de rollback** (ACTA-DIR-034 §12): la parte 1, `git revert -m 1` de un merge publicado, se ejecutó el 2026-09-19 (PR #9 y #10). La parte 2, el rollback de la aplicación en el dashboard de Render (Dirección), también se ejecutó: `be-api` volvió a `4776fc5` sin reconstruir la imagen, y después Manual Deploy la llevó a `c94a320` (el último commit de `main`, mismo código que `23c9997`). Evidencia en `EVIDENCIA/ENSAYO-ROLLBACK/`.

## Planes de Render

Desde el 2026-10-16, por decisión de Dirección, `test` usa los planes pagos mínimos, declarados en `render.yaml`:
- **`be-api`, Starter:** no se apaga por falta de tráfico. El límite de pedidos por minuto no depende del plan: es el de la API (RNF-SEC-003, `limitador.service.ts`).
- **`be-db-test`, Basic-256mb:** no vence. Hasta ese día era gratuita y vencía cerca del 2026-10-18, antes de la entrega; pasar de gratuita a paga conserva los datos.
- **`be-web`:** sitio estático, sin cambio: no tiene plan pago ni se apaga.

Si la base se tuviera que recrear igual, arranca vacía: las migraciones corren solas al arrancar la API, pero las cuentas demo y sus datos se vuelven a crear. Eso incluye:
  - registrar las cuentas por la API pública;
  - cargar sus identificadores nuevos en `BE_DEMO_PROFESIONALES`, con un PR solo de configuración;
  - rehacer los vínculos, los planes y los registros del escenario.
- No hay pre-deploy command (DL-006).
