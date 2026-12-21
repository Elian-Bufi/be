# La app de la persona en el navegador: prueba y plan

**Estado:** borrador de una prueba exploratoria del 14/12/2026, en la rama `web/app-en-el-navegador`. No se integra antes del 18/12. Nada de esto está en `main`, ni desplegado, ni decidido.

**La pregunta:** ¿se puede usar la app de la persona (apps/mobile, Expo 57 con React Native 0.86) desde el navegador de un iPhone o de un Android, sin instalar la APK?

**La respuesta corta:** sí. Con cambios chicos, la misma app ya se exporta para la web y anda contra una API local con datos reales de la muestra: la persona entra, ve Inicio, Nutrición, Entrenamiento, Mi evolución y Perfil, empieza un entrenamiento y elige la foto de una comida. Para usarla de verdad faltan cuatro cosas: la sesión segura en el navegador, Google, los avisos y el alojamiento. La que define el plan es la sesión, y depende de tener un dominio propio.

**Actualización del 21/12/2026 (pedido de Elián: «arrancá la app web, es primordial», en Render y sin dominio por ahora):**

- **Sin dominio propio, igual en el mismo sitio.** La app va en su propio sitio estático de Render (`be-app` en `render.yaml`), que reenvía `/api/*` a la API con una regla de reescritura. La app le habla a su mismo sitio (`API_BASE_URL=mismo-origen`), así la cookie de reanudación (DL-147) es del mismo sitio y Safari la guarda. Esto reemplaza la condición del dominio propio de §3.1 para la prueba en `test`.
- **La sesión vuelve al recargar.** Al abrir, la app pide `POST /auth/sessions/resume` con la cookie; el token sigue solo en la memoria de la pestaña.
- **El atrás del navegador** hace lo mismo que el botón de Android (`atras-del-navegador.web.ts`).
- **La IP de la persona (DL-248, riesgo conocido).** Detrás del reenvío, la API puede ver a todos los que usan la app web con la IP del reenvío (el motivo de DL-030): comparten el límite de intentos por IP y la evidencia de sus actos lleva esa IP. No se le cree al reenvío por su subred, porque las IP de salida de Render son compartidas entre clientes: cualquiera que salga por ahí podría inventar su IP. Se mide con el primer despliegue.
- **Probado en local** con un servidor que imita a Render (estático, reenvío de `/api` y la CSP de `be-app`) contra una copia de la muestra: entra Carolina, recorre Inicio, Nutrición, Entrenamiento, Mi evolución y Perfil, y después de recargar sigue adentro, sin ningún token en `localStorage` ni bloqueos de la CSP.
- **Falta:** el OK de Elián al sitio nuevo (sin costo; se crea al integrar si el Blueprint sincroniza solo, o con «Manual Sync»); sumar su origen a `CORS_ALLOWED_ORIGINS`; medir qué IP ve la API; Google y los avisos (siguen afuera); la revisión pantalla por pantalla en un teléfono real.

---

## 1. Qué hicimos en la prueba

### 1.1 Los pasos y los errores, en orden

| # | Paso | Resultado |
|---|---|---|
| 1 | `npx expo export --platform web` sin tocar nada | **Error:** «It looks like you're trying to use web support but don't have the required dependencies installed. Install react-native-web@^0.21.2». |
| 2 | `npx expo install react-native-web react-dom` (quedan `react-native-web` 0.21.4 y `react-dom` 19.2.3, el mismo número que `react`) | La exportación anda: 1000 módulos, un JavaScript de 4,05 MB (1,08 MB comprimido con gzip, 0,82 MB con brotli) y 3,4 MB de imágenes. |
| 3 | Abrir la exportación en Chrome con el tamaño de un teléfono | **Error al abrir:** `(t ?? "").trim is not a function`. En la web, Expo serializa la configuración y cada `null` de `extra` llega como `{}`. Rompían `muestraLosAvisosDePrueba` y `extra.commit.slice`. **Arreglo:** en `src/api.ts`, cada dato del build se normaliza a texto o `null`. |
| 4 | Abrir de nuevo | **Error al abrir:** `ExpoNotifications.getLastNotificationResponse is not available on web`. **Arreglo:** `src/avisos-del-telefono.web.ts`. Metro elige el `.web.ts` solo en la web, así que la APK no cambia. |
| 5 | Abrir de nuevo | **Anda.** Se ve la Bienvenida, pero el fondo es blanco con el texto blanco: en el teléfono, el Azul noche lo pone la ventana nativa. **Arreglo:** `public/index.html` con el fondo `#011325`, más el manifiesto y los íconos. |
| 6 | API local (código de `main`) contra una **copia** de la muestra local (`be_web_prueba`, copiada de `be_test_tutor_g3b`), con CORS para la app web | Entra Carolina, de la muestra. Se recorren Inicio, Nutrición, Entrenamiento, Mi evolución y Perfil con sus datos. «Iniciar entrenamiento» arranca la sesión y el reloj. En «Comí algo diferente», «Galería» abre el selector de archivos del navegador y la foto elegida aparece con «Reemplazar foto» y «Quitar foto». |
| 7 | Recargar la página | Vuelve a la Bienvenida: la sesión se perdió, como se esperaba (ver 3.1). En `localStorage` no queda ningún token. |

Solo hubo un pedido fallido: `GET /me/check-in-photos` dio 404 porque las fotos de chequeo están apagadas en esa API local. No es de la web.

La prueba no tocó el servidor de prueba, Render ni la base de la muestra (se usó una copia). Tampoco cargó datos. Los guiones de la prueba quedaron en el scratchpad de la sesión: `web/exportar.ps1`, `web/servir.cjs`, `web/api-web.mjs`, `web/recorrido.cjs` y `web/foto.cjs`.

### 1.2 Qué cambia esta rama

- `apps/mobile/package.json` y `package-lock.json`: `react-native-web` 0.21.4 y `react-dom` 19.2.3, más el guion `web:exportar`. **Ojo:** tocar el lockfile redespliega be-api y be-web, que lo tienen en su `buildFilter`. Por eso esto va en su propio PR, después del 18.
- `apps/mobile/src/api.ts`:
  - normaliza `extra`;
  - la superficie es `WEB` en el navegador y `APK` en el teléfono (ver 3.1);
  - en la web acepta una API `http://localhost`, para probar en la PC.
- `apps/mobile/src/almacen-seguro.web.ts`: en el navegador, la credencial vive solo en la memoria de la pestaña.
- `apps/mobile/src/avisos-del-telefono.web.ts`: en la web, los avisos figuran como no disponibles.
- `apps/mobile/public/`: `index.html` (fondo, área segura del iPhone, idioma `es-AR`), `manifest.webmanifest` e íconos de 192, 512 y 180 (Apple), sacados de `assets/icon.png`.

Siguen en verde el chequeo de tipos de apps/mobile (TS 6.0.3) y las 541 pruebas de apps/mobile. También las 99 de los guiones de la raíz que tocan la app: dependencias, avisos, sesión persistente, Google, gate 08-42, correos y trazabilidad.

---

## 2. Qué anda y qué no, pieza por pieza

### 2.1 Pantallas

| Pantalla | En el navegador | Nota |
|---|---|---|
| Bienvenida, Iniciar sesión, Crear cuenta | Anda | El campo de contraseña no está dentro de un `<form>`: el navegador no ofrece guardarla. Conviene arreglarlo para la web. |
| Presentación (las 3 tarjetas) | Anda | |
| Inicio | Anda, con datos reales | |
| Nutrición (Hoy, Plan, Registros) | Anda | |
| Comí algo diferente | Anda, con la foto desde la galería | No llegamos a guardar el registro, para no escribir en la copia. |
| Entrenamiento (Hoy, Plan, Historial) y la sesión en curso | Anda | Hay que probar el descanso, la vibración y la pantalla encendida en un teléfono (ver 2.2). |
| Mi evolución (Mapa corporal, Progreso, Indicadores) | Anda | **Defecto:** la tarjeta de la guía en pantalla («Paso 1 de 4») se sale por la derecha y corta el botón «Siguiente». En la web hay que revisar cómo mide la pantalla. |
| Perfil (Mis datos, Quién ve qué, hábitos, formularios, profesionales) | Anda | |
| Tus revisiones, compartir el resumen como imagen | Se ve, **no se puede compartir** | Ver `react-native-view-shot` y `expo-sharing` en 2.2. |
| Continuar con Google | **No aparece** | Ver 2.2. |
| Activar avisos (Cuenta) | **No disponible** | Ver 2.2. |
| Enlace de invitación (`be://` y App Link) | **No llega** a la app web | Ver 2.3. |

### 2.2 Módulos nativos

| Módulo | En la web | Qué hacer |
|---|---|---|
| `expo-secure-store` | **No existe.** Guardar el token en `localStorage` lo deja al alcance de cualquier script. | Sesión en memoria más la cookie HttpOnly (3.1). En la prueba ya va en memoria. |
| `@react-native-google-signin/google-signin` | **No anda:** la versión gratuita no tiene web. La app no se cae: `google.ts` ya devuelve «no disponible». | Google Identity Services (`accounts.google.com/gsi/client`), como ya hace el website en `apps/web/src/lib/google.ts`. El ID token que sale es el mismo y la API lo verifica igual (API-GOO). Elián tiene que sumar el origen de la app web en el client ID «Aplicación web» de Google Cloud. |
| `expo-notifications` | **No da token** ni avisos programados. `getLastNotificationResponse` rompía la app al abrir. | Web Push con un service worker y claves VAPID en la API. Expo Push no manda a navegadores (2.4). |
| `expo-image-picker` | **Anda** con `<input type=file>`. «Cámara» pide `capture` y en el teléfono abre la cámara. | Probar en un iPhone que la foto llegue como JPEG y no como HEIC. Safari suele convertirla con `accept="image/*"`, y la API valida el tipo por los bytes. |
| `expo-image-manipulator` | Anda (canvas) | Medir en un teléfono modesto cuánto tarda achicar una foto grande. |
| `expo-crypto` (UUID, bytes al azar, AES-GCM) | Anda: el entrenamiento en curso se guardó cifrado | La clave hoy vive en el almacén «seguro», que en la web es la memoria: al recargar, el entrenamiento en curso no se puede leer y se pierde. Propuesta: una clave AES **no extraíble** de WebCrypto, guardada en IndexedDB. Un script la puede usar pero no copiar. |
| `@react-native-async-storage/async-storage` | Anda (`localStorage`) | Solo guarda preferencias y textos cifrados. En Safari, un sitio sin instalar pierde lo guardado después de 7 días sin uso. La app web instalada en la pantalla de inicio no lo pierde. |
| `expo-haptics` | **No vibra** en el iPhone: Safari no tiene vibración. En Android, Chrome sí la tiene (`navigator.vibrate`). | Para el fin del descanso: un sonido corto y lo visual, además de la vibración donde exista. |
| `expo-keep-awake` | Usa el Wake Lock del navegador | Probar en un iPhone, abierta en Safari y también instalada. En la instalada, el Wake Lock anduvo mal en versiones viejas de iOS. |
| `react-native-view-shot` + `expo-sharing` | La captura sale (html2canvas), pero `Sharing.shareAsync` solo comparte URLs y le llega una `data:` | Compartir con `navigator.share({ files: [File] })`, que anda en iPhone y Android, y bajar la imagen donde no se pueda. |
| `BackHandler` | No existe en la web. Avisa en la consola, y el botón Atrás del navegador sale de la app. | Llevar la navegación al historial del navegador (`history.pushState`). Así anda el «atrás» de Android y el gesto del iPhone. |
| `Animated` con `useNativeDriver` | Anda, en JavaScript (solo un aviso en la consola) | Nada. |
| `react-native-svg` | Anda: la figura, los íconos y los gráficos | Nada. |
| `react-native-safe-area-context` | Anda | Con `viewport-fit=cover` (ya en `public/index.html`) respeta la muesca y la barra del iPhone. |
| `expo-constants` | Anda | Con el arreglo de `null` (1.1). |

### 2.3 La API (apps/api): CORS, cookies y superficie

- **CORS ya está preparado:** `CORS_ALLOWED_ORIGINS` con `credentials: true` y las cabeceras de BE. Para la app web hay que sumar su origen a la lista.
- **Las imágenes privadas** van con rutas firmadas y `Cross-Origin-Resource-Policy: cross-origin`, como en el website. En la prueba se vieron.
- **La superficie:**
  - La app manda `X-BE-Surface`. En el teléfono, `APK` recibe el secreto de renovación en el cuerpo (DL-229).
  - **En el navegador nunca tiene que decir `APK`.** Ese secreto quedaría al alcance de cualquier script. Por eso, en la web la prueba ya manda `WEB`.
  - Con `WEB`, la API entrega la cookie de reanudación del website (DL-147): `__Secure-be-reanudacion`, HttpOnly, `SameSite=None; Secure; Partitioned`, solo para `/api/v1/auth/sessions`.
- **Las invitaciones:**
  - En Android, el enlace abre la APK (App Link). Si no está instalada, el enlace cae en la página `/invitacion` del website.
  - Esa página tiene que ofrecer «Abrir en el navegador» y llevar a la app web con el código.
  - La app web tiene que leer el código de su propia URL. Hoy lo lee de `Linking`, que en la web es la URL de la página.

### 2.4 Instalarla como app

- **Android (Chrome):**
  - Con el manifiesto, los íconos y un service worker, Chrome ofrece «Instalar app».
  - Queda con su ícono, a pantalla completa y con el fondo Azul noche al abrir.
- **iPhone (Safari):**
  - No hay aviso automático: la persona toca Compartir y después «Agregar a inicio».
  - Hace falta una pantalla corta que lo explique la primera vez que se abre en Safari, con un botón «Cómo instalarla».
  - El ícono es el `apple-touch-icon` (ya está). `apple-mobile-web-app-capable` la abre sin barras.
- **Los avisos en el iPhone:**
  - Solo con la app web agregada a inicio, desde iOS 16.4.
  - El permiso se pide al tocar un botón, nunca al abrir.
  - En Safari sin instalar, no hay avisos.
- **El service worker:** guarda solo la app (JavaScript, imágenes de la app, la letra). **Nunca** respuestas de la API con datos de salud.

---

## 3. Lo que hay que rehacer

### 3.1 La sesión en el navegador: el bloqueo principal

**Cómo es en la APK:**
- El token y el secreto de renovación van al almacenamiento seguro del teléfono (Keystore).
- La sesión se renueva sola mientras se usa la app, hasta 7 días sin usarla (DL-229).

**Qué no se puede hacer en la web:** guardar eso en `localStorage`, `sessionStorage` o IndexedDB. Con un solo XSS, alguien se lleva la sesión y la usa desde otra máquina durante días.

**Lo que proponemos:**

1. **El token de acceso, solo en memoria.** Es el que ya usa la prueba (`almacen-seguro.web.ts`). Al recargar o al volver a la app, se pide uno nuevo con la cookie.
2. **La continuidad, en una cookie HttpOnly de la API.** Es la reanudación rotativa del website (DL-147), que ya existe, con su detección de copias y su margen de gracia para dos pestañas. Al abrir, la app web llama a `POST /auth/sessions/resume` (ya está en el cliente del dominio: `reanudarSesion()`). Con la respuesta, la sesión sigue. Sin cookie o con una sesión vencida, va a Iniciar sesión.
3. **La app y la API en el mismo sitio.** Hoy son `*.onrender.com`, que está en la lista de sufijos públicos: la cookie de la API es de terceros para la app.
   - Chrome la acepta por ser `Partitioned`.
   - **Safari en el iPhone no la soporta de forma confiable:** los cuadros de compatibilidad actuales la dan como no soportada en iOS, y hubo versiones que la rompieron.
   - Con un **dominio propio** (por ejemplo `app.<dominio>` y `api.<dominio>`), la cookie es del mismo sitio. Puede ir `SameSite=Strict`, sin `Partitioned`, y anda en todos los navegadores.
   - **Esto depende del dominio, que todavía no está elegido** (es el mismo pendiente del correo).
   - **Hallazgo aparte, a verificar:** por el mismo motivo, la reanudación del website de hoy (la del profesional) probablemente no sobrevive a una recarga en Safari.
4. **Cuánto dura.** Hoy la reanudación web llega hasta el vencimiento de la sesión: 12 h. Con eso, una persona que abre la app cada mañana entra con la contraseña todos los días.
   - Para que se parezca a la APK, la sesión web tiene que poder renovarse con la cookie, con la misma regla de 7 días sin uso y un tope.
   - **Es una decisión de seguridad nueva y necesita su DL:** una cookie que dura días en un navegador que puede ser compartido.
   - Nuestra propuesta: renovable solo en la app web instalada o con «Recordarme en este dispositivo» tildado. Sin tildarlo, 12 h como hoy. «Cerrar sesión» borra la cookie, y desde Perfil se pueden cerrar todas.
5. **Defensas que pasan a ser obligatorias:**
   - una CSP estricta en la app web: sin `unsafe-eval`, sin scripts de terceros salvo el de Google, y `connect-src` solo a la API;
   - `frame-ancestors 'none'`;
   - el resto de las cabeceras que ya pone helmet;
   - ningún dato de salud en el service worker;
   - el token nunca en la URL ni en los registros.

### 3.2 Lo demás que se rehace

- **Google:** con Google Identity Services, como en el website (2.2).
- **Avisos:** Web Push de punta a punta.
  - En la API: claves VAPID como secreto de Render, suscripciones con plataforma `WEB` (endpoint y claves), y el envío con `web-push` junto al de Expo.
  - En la app: el service worker con `push` y `notificationclick`, que abre la pantalla del aviso.
  - En Cuenta: «Activar avisos» con las condiciones del iPhone.
- **El aviso del descanso:** en la web no hay avisos programados. Con la pantalla encendida y la app abierta, el descanso se ve y suena. Hay que decirlo en la sesión.
- **Atrás del navegador:** historial (2.2).
- **Compartir el resumen como imagen:** `navigator.share` con archivo (2.2).
- **El entrenamiento en curso después de recargar:** la clave no extraíble en IndexedDB (2.2).
- **Escritorio:** abierta en una PC, la app se estira a todo el ancho. Hay que centrarla, con un ancho máximo de teléfono. El espacio del profesional sigue siendo el website.
- **La guía en pantalla** que se sale por la derecha (2.1).
- **El formulario de inicio de sesión:** un `<form>` real, para que el navegador recuerde la contraseña.

---

## 4. Orden propuesto y estimación

Contamos días de trabajo con revisión y pruebas, sin contar las esperas de decisiones. La estimación es honesta pero de una prueba de un día: puede moverse.

| Tramo | Qué | Depende de | Días |
|---|---|---|---|
| 0 | Esta prueba: exportar, arreglos para abrir, manifiesto | — | hecho |
| 1 | **Decisiones:** dominio propio (app y api en el mismo sitio) y DL de la sesión web renovable (3.1.4) | Elián | — |
| 2 | **Sesión segura:** arranque con reanudación, cookie del mismo sitio, renovación web con su DL, cerrar sesión, pruebas de integración y de concurrencia (dos pestañas) | 1 | 3 a 4 |
| 3 | **Alojamiento:** sitio estático nuevo en `render.yaml` (en un PR solo de configuración, DL-008), CSP, CORS, dominio, ambiente de prueba | 1 | 1 a 2 |
| 4 | **Navegación y aspecto:** atrás del navegador, ancho máximo, la guía desbordada, `<form>` del acceso | — | 1 a 1,5 |
| 5 | **Google** con Google Identity Services, más el origen en Google Cloud | 3 (el origen) | 1 |
| 6 | **Fotos y compartir:** pruebas en un iPhone (HEIC, tamaño), compartir con archivo, clave no extraíble del entrenamiento en curso | — | 1 a 1,5 |
| 7 | **Instalable:** service worker solo de la app, íconos «maskable», la pantalla «Cómo instalarla» para el iPhone, invitaciones hacia la app web | 3 | 1 a 1,5 |
| 8 | **Avisos por Web Push:** API, service worker y Cuenta | 7 | 3 a 4 |
| 9 | **Pruebas en teléfonos reales:** iPhone en Safari e instalada, Android en Chrome; VoiceOver y TalkBack en la web; recorrido automático en la CI | todo | 2 |

**En total, entre 14 y 18 días de trabajo.** Sin Web Push (dejando los avisos para una segunda etapa), entre 10 y 14. La primera versión usable por amigos y familia (tramos 1 a 5 y 9, sin avisos ni instalación cuidada) son entre 8 y 11 días, una vez elegido el dominio.

---

## 5. Riesgos

1. **La sesión en el navegador (el mayor).**
   - Un XSS en la app web permite actuar como la persona mientras la pestaña está abierta. El token en memoria evita que se lo lleven para después, pero no evita eso.
   - Por eso la CSP estricta y la revisión de dependencias del bundle web no son opcionales.
   - Una cookie de varios días en una computadora compartida deja la cuenta abierta: de ahí «Recordarme en este dispositivo» y «Cerrar todas las sesiones».
2. **Safari y las cookies de terceros.** Sin dominio propio, en el iPhone la sesión no sobrevive a una recarga. Es un bloqueo, no un detalle.
3. **Los avisos en el iPhone** existen solo con la app agregada a inicio (iOS 16.4 o más). Muchas personas no la agregan: hay que explicarlo, y la campana de novedades sigue siendo el lugar seguro.
4. **El descanso del entrenamiento:**
   - en el iPhone no vibra;
   - con la pantalla bloqueada, la web no avisa;
   - es la diferencia de uso más visible contra la APK.
5. **Lo guardado en el teléfono.** Safari borra lo guardado por un sitio que no se usa en 7 días, salvo que esté instalado. Se pierden preferencias y borradores, nunca datos de la cuenta, que están en la API.
6. **El peso.** 1,1 MB comprimido de JavaScript más las imágenes de la figura. Con datos móviles lentos, la primera carga tarda. El service worker lo resuelve desde la segunda.
7. **Dos superficies, un solo código.** Cada pantalla nueva tiene que andar en las dos. Hacen falta la CI con la exportación web y un recorrido automático, para que la web no se rompa sin que nadie lo note. Los archivos `.web.ts` tienen que seguir siendo pocos.
8. **Los lockfiles.** Sumar dependencias toca `package-lock.json` y redespliega be-api y be-web. Hay que planificarlo como cualquier cambio de dependencias.

---

## 6. Para retomar

- Exportar: `npm run web:exportar -w @be/mobile`, con `API_BASE_URL` y `APP_ENV` en el entorno. La salida queda en `apps/mobile/dist/web`, que no se versiona.
- Servir esa carpeta con cualquier servidor estático que devuelva `index.html` para las rutas que no existen.
- Para probar con datos:
  - una API local con `CORS_ALLOWED_ORIGINS` igual al origen de la app web;
  - siempre contra una **copia** de la base de la muestra, nunca contra la original ni contra test.
