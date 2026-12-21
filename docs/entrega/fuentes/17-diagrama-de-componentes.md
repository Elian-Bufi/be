# 17 · Diagrama de componentes

*Las partes de cada pieza de BE, lo que ofrece cada una y de qué depende.*

> Cada área resuelve lo suyo; lo común está en un solo lugar.

**Autor:** Elián Bufi  
**Carrera:** Analista de Sistemas, Escuela Da Vinci  
**Fecha:** Diciembre de 2026

> **Resumen.** El nivel 3 del modelo C4. Los 39 módulos de la API con sus rutas y sus dependencias, las zonas del website, los temas de la app y el paquete que comparten las tres, con dos recorridos de punta a punta (un gráfico y la historia anterior) y las interfaces entre los componentes.

**Entregable:** 17 · Diagrama de componentes  
**Fecha:** Diciembre de 2026  
**Lo acompaña:** El nivel anterior (contenedores) está en el entregable 16; el siguiente (clases), en el 15.

# Resumen

*Qué hay adentro de cada pieza y por qué la API está partida así.*

Este documento baja un nivel respecto del de arquitectura: de las piezas que se despliegan a las partes que tiene cada una. Importa porque explica dónde vive cada responsabilidad: si cambia una regla de Nutrición, se toca un módulo; si cambia cómo se decide un permiso, se toca uno solo, y vale para todos.

La forma sigue a lo que BE ofrece. Nutrición, Entrenamiento y Antropometría son módulos hermanos que guardan la historia de la misma persona (los planes por versiones, lo que registró y sus tomas) sobre el mismo eje del tiempo. Análisis los lee juntos para los gráficos y la línea del tiempo, sin escribir en ellos, y Gráficos guarda los enfoques de cada profesional. Y el permiso se decide en un solo lugar, el punto único de decisión: la misma regla vale para cada área, para cada gráfico y para la historia anterior, que un profesional nuevo ve solo si la persona lo autoriza.

- **39** módulos: en la API
- **405** rutas HTTP: 401 en la especificación pública
- **46** páginas: del website
- **64** pantallas: de la app

*Fuente: El repositorio: apps/api/src (módulos y controladores), docs/api/openapi.json, apps/web/src/app y apps/mobile/src/pantallas.*

```mermaid
%% BE · Diagrama de componentes · Componentes de la app, el website y la API, y el paquete compartido.
flowchart LR
  subgraph APP["App de la persona · Android"]
    direction LR
    A1["`**Pantallas**
64 pantallas en cinco pestañas: Inicio, Nutrición, Entrenamiento, Evolución y Perfil`"]
    A2["`**Sesión**
token en el almacenamiento seguro; acceso con correo o con Google`"]
    A3["`**Sesión de entrenamiento en curso**
relojes, descansos y series de la sesión que se está haciendo`"]
    A4["`**Avisos del teléfono**
registro del teléfono y apertura de la novedad`"]
    A5["`**Cliente de la API**
cada escritura con su clave de idempotencia y la versión que leyó`"]
  end
  subgraph WEB["Website · Next.js"]
    direction LR
    W1["`**Escritorio del profesional**
cartera, ficha por área, editores de planes, recetas, ejercicios y plantillas`"]
    W2["`**Administración**
profesionales por área, accesos, derechos y seguridad`"]
    W3["`**Cuenta y páginas públicas**
inicio, registro, invitación, recuperar el acceso, ayuda y legales`"]
    W4["`**Cliente de la API y sesión**
reanudación con cookie httpOnly, autoguardado y manejo de fallas`"]
  end
  subgraph API["API · NestJS · monolito modular"]
    direction TB
    C1["`**Controladores**
la interfaz HTTP: 405 rutas, 401 de ellas en la especificación pública`"]
    C2["`**Servicios por módulo**
138 clases inyectables en los 39 módulos; cada uno resuelve un caso de su área`"]
    C3["`**Ejecutor de dominio**
una sola transacción: autorización, efecto, auditoría e idempotencia`"]
    C4["`**Punto de decisión (PDP)**
decide con vínculo, consentimiento, habilitación y área`"]
    C5["`**Prisma**
el acceso a la base, generado desde el esquema`"]
    C6["`**Adaptadores**
Google, Expo Push, Open Food Facts, wger y correo`"]
    C1 --> C2 --> C3 --> C4
    C3 --> C5
    C2 --> C6
  end
  subgraph DB["PostgreSQL 16"]
    direction LR
    D1["`**184 tablas**
con disparadores, restricciones e índices únicos parciales`"]
    D2["`**131 migraciones**
se aplican en orden al arrancar la API`"]
  end
  DOM["`**@be/domain**
Paquete compartido que se compila con la app, el website y la API: los contratos de cada operación (de ellos sale la especificación OpenAPI), los textos que ve cada persona y las reglas puras. Si un contrato cambia, los tres lados lo ven en la compilación.`"]
  APP -->|HTTPS · JSON| API
  WEB -->|HTTPS · JSON| API
  API -->|SQL · red privada| DB
  DOM -.->|se compila con| APP
  DOM -.->|se compila con| WEB
  DOM -.->|se compila con| API
  style A1 fill:#FFFFFF,stroke:#1F7A70,stroke-width:1.5px,color:#1F2933
  style A2 fill:#FFFFFF,stroke:#1F7A70,stroke-width:1.5px,color:#1F2933
  style A3 fill:#FFFFFF,stroke:#1F7A70,stroke-width:1.5px,color:#1F2933
  style A4 fill:#FFFFFF,stroke:#1F7A70,stroke-width:1.5px,color:#1F2933
  style A5 fill:#FFFFFF,stroke:#1F7A70,stroke-width:1.5px,color:#1F2933
  style W1 fill:#FFFFFF,stroke:#2F5D8A,stroke-width:1.5px,color:#1F2933
  style W2 fill:#FFFFFF,stroke:#2F5D8A,stroke-width:1.5px,color:#1F2933
  style W3 fill:#FFFFFF,stroke:#2F5D8A,stroke-width:1.5px,color:#1F2933
  style W4 fill:#FFFFFF,stroke:#2F5D8A,stroke-width:1.5px,color:#1F2933
  style C1 fill:#FFFFFF,stroke:#B0413E,stroke-width:1.5px,color:#1F2933
  style C2 fill:#FFFFFF,stroke:#B0413E,stroke-width:1.5px,color:#1F2933
  style C3 fill:#FFFFFF,stroke:#B0413E,stroke-width:1.5px,color:#1F2933
  style C4 fill:#FFFFFF,stroke:#B0413E,stroke-width:1.5px,color:#1F2933
  style C5 fill:#FFFFFF,stroke:#3B4A5A,stroke-width:1.5px,color:#1F2933
  style C6 fill:#FFFFFF,stroke:#3B4A5A,stroke-width:1.5px,color:#1F2933
  style D1 fill:#FFFFFF,stroke:#3E7D32,stroke-width:1.5px,color:#1F2933
  style D2 fill:#FFFFFF,stroke:#3E7D32,stroke-width:1.5px,color:#1F2933
  style DOM fill:#F7F9FB,stroke:#3B4A5A,stroke-width:2px,color:#1F2933,stroke-dasharray:6 4
  style APP fill:#F3FAF8,stroke:#1F7A70,stroke-width:2px
  style WEB fill:#F4F8FC,stroke:#2F5D8A,stroke-width:2px
  style API fill:#FCF5F5,stroke:#B0413E,stroke-width:2px
  style DB fill:#F5FAF4,stroke:#3E7D32,stroke-width:2px
```

*Figura 1: Las tres aplicaciones tienen la misma forma en capas: arriba lo que ofrecen, en el medio sus piezas y abajo lo que habla con la otra punta (la API o la base). Debajo de las tres, el paquete que comparten al compilar.*

# 1. La API, módulo por módulo

*Un monolito modular: una sola aplicación dividida en 39 módulos de NestJS, agrupados de lo que ve la persona a lo que sostiene a todos.*

![Figura 2: Los 39 módulos de la API en cinco franjas, con sus rutas HTTP y sus clases inyectables. La barra es proporcional a las rutas; los de fondo gris son globales](la-arma-la-herramienta)

## 1.1 Las dependencias

El grafo muestra las importaciones explícitas entre módulos: la lista `imports` de cada `@Module`.

No dibuja Sesión, que trae el guard que pide la sesión en cada ruta protegida: la importan casi todos los módulos, y dibujarla taparía el resto. Tampoco dibuja los cinco módulos globales como destino (Prisma, Plataforma, Autorización, Proceso y Novedades): se registran una sola vez y cualquier módulo usa sus servicios sin importarlos. Novedades, que sí importa Medios, aparece como origen. Análisis, Cartera y Dashboard importan además Prisma de forma explícita, y tampoco se dibuja.

Quedan veintisiete dependencias, pocas a propósito: cada área resuelve lo suyo, y lo común está en los globales.

```mermaid
flowchart LR
  acceso_google["Acceso con Google"]
  identidad["Identidad"]
  administracion["Administración"]
  profesional["Profesional"]
  derechos["Derechos"]
  recuperacion["Recuperación"]
  incidencias["Incidencias"]
  nutricion["Nutrición"]
  analisis["Análisis"]
  entrenamiento["Entrenamiento"]
  integraciones["Integraciones"]
  medios["Medios"]
  historia_anterior["Historia anterior"]
  fotos_de_chequeo["Fotos de chequeo"]
  informe["Informe de revisión"]
  informe_en_la_revision["Informe en la revisión"]
  novedades["Novedades"]
  vinculo["Vínculo"]
  notas_propias["Notas propias"]
  resumenes["Resúmenes"]
  acceso_google --> identidad
  administracion --> profesional
  administracion --> derechos
  administracion --> recuperacion
  administracion --> incidencias
  administracion --> nutricion
  administracion --> medios
  analisis --> entrenamiento
  derechos --> medios
  entrenamiento --> integraciones
  entrenamiento --> medios
  entrenamiento --> informe_en_la_revision
  fotos_de_chequeo --> medios
  historia_anterior --> nutricion
  historia_anterior --> entrenamiento
  identidad --> vinculo
  identidad --> medios
  informe --> informe_en_la_revision
  informe --> entrenamiento
  informe_en_la_revision --> medios
  notas_propias --> entrenamiento
  novedades --> medios
  nutricion --> integraciones
  nutricion --> medios
  nutricion --> informe_en_la_revision
  resumenes --> nutricion
  resumenes --> entrenamiento
```

*Figura 3: Las 27 importaciones explícitas entre módulos (la lista imports de cada uno), sin Sesión ni los globales (todos los usan y no se dibujan). La flecha va del módulo que importa al importado. Leído de apps/api/src/*/*.module.ts.*

## 1.2 Cada módulo, en una fila

**Tabla 1.** Los 39 módulos: sus rutas HTTP, las clases inyectables que registra cada uno (el detalle de las clases está en el entregable 15), su responsabilidad y el módulo del DER donde están sus tablas (entregable 14).

| Módulo | Rutas | Clases | Responsabilidad | Tablas (módulo del DER) |
| --- | --- | --- | --- | --- |
| Sesión | 11 | 6 | Abre, reanuda, renueva y cierra sesiones (la de la app se renueva sola, con un secreto que rota), y el segundo factor de la sesión cuando la política lo pide: hoy, el de Administración. | Identidad y acceso |
| Acceso con Google | 6 | 3 | Verifica el token de Google, asocia o crea la cuenta y administra los métodos de acceso de cada cuenta. | Identidad y acceso |
| Identidad | 9 | 6 | Alta, perfil propio, estado y cierre de la cuenta; textos publicados. | Identidad y acceso |
| Recuperación | 2 | 1 | Recuperar el acceso con un código. | Identidad y acceso |
| Derechos | 6 | 2 | Pedidos de la persona sobre sus datos y descarga propia. | Administración, derechos y auditoría |
| Contacto | 1 | 0 | Ayuda y contacto. | — |
| Incidencias | 2 | 1 | Avisar un problema, como persona o como profesional, y ver los avisos propios. | Administración, derechos y auditoría |
| Administración | 62 | 7 | Habilita profesionales por área, con su propia sesión y segundo factor; atiende los pedidos de derechos, la recuperación asistida del acceso y las incidencias, y los pedidos de quien quiere ser profesional; administra el catálogo de alimentos y de ejercicios, el Recetario de BE (con sus propuestas y sus bajas) y las Plantillas de BE; revisa los alimentos cargados a mano. | Administración, derechos y auditoría |
| Profesional | 0 | 2 | Verificación y habilitación del profesional. | Profesionales, vínculos y consentimiento |
| Vínculo | 14 | 3 | Solicitudes, vínculos por área e invitaciones. | Profesionales, vínculos y consentimiento |
| Consentimiento | 12 | 4 | Consentimientos por área, de datos de salud y de fotos de comidas. | Profesionales, vínculos y consentimiento |
| Coordinación | 3 | 2 | Notas entre los profesionales de una persona. | Lo que se comparte entre áreas |
| Resúmenes | 9 | 2 | El resumen y el plan vigente que la persona comparte de otras áreas. | Lo que se comparte entre áreas |
| Historia anterior | 4 | 2 | La historia anterior de un área para el profesional nuevo: la persona la autoriza o la retira y ve cuándo la miró; el profesional la lee en solo lectura. | Lo que se comparte entre áreas |
| Nutrición | 69 | 18 | Catálogo, alimentos propios y su revisión, evaluaciones, objetivos con su cálculo, planes con sus rangos, registro de comidas, recetas (con su tipo de comida) y el Recetario de BE con sus propuestas, plantillas, habituales y revisiones, que llevan el informe. | Nutrición; Recetas, fotos y registro de comidas |
| Entrenamiento | 82 | 18 | Catálogo, evaluaciones, objetivos, planes con fases, bloques y la notación del esfuerzo, plantillas sin persona, sesión en curso, series, fuerza estimada, 1RM de referencia, esfuerzo de la sesión, notas de la sesión, habituales y revisiones, que llevan el informe. | Entrenamiento; Catálogos e importación |
| Antropometría | 20 | 7 | Tomas, mediciones, métodos (con Kerr y los métodos habituales de cada profesional, y el método que manda en la toma), cálculos y evolución. | Antropometría |
| Fotos de chequeo | 7 | 2 | Los chequeos de la persona (frente, perfil y espalda, por fecha), su permiso propio por profesional y la lectura del profesional, con rutas que no son al portador. | Antropometría; Lo que se comparte entre áreas |
| Informe de revisión | 7 | 2 | El informe de la revisión: su borrador, sus versiones y sus dos salidas (la del profesional y la de la persona). Se prende por profesional. | Proceso de acompañamiento |
| Informe en la revisión | 0 | 3 | Lo que une el informe con las revisiones de Nutrición y de Entrenamiento: registrarlo con la revisión, la evidencia examinada y las fotos de chequeo que cita. | Proceso de acompañamiento |
| Formularios | 25 | 8 | Formularios, propuestas del profesional, respuestas y hábitos. | Formularios y hábitos |
| Registro diario | 3 | 2 | El registro diario de la persona (pasos, peso declarado y sueño), que lee el profesional que recibe sus hábitos. | Formularios y hábitos |
| Medios | 8 | 4 | Subida y entrega de imágenes privadas (convertidas a WebP, sin metadatos), con las dos medidas livianas de la imagen de una receta y las fotos de perfil. | Recetas, fotos y registro de comidas |
| Integraciones | 0 | 2 | Adaptadores de Open Food Facts y wger. | Catálogos e importación |
| Dashboard | 1 | 0 | El resumen de la persona en su ficha, solo de las áreas permitidas. | (solo lectura) |
| Cartera | 2 | 0 | La cartera y la cola de revisiones. | (solo lectura) |
| Análisis | 7 | 2 | «Analizar», la línea del tiempo, las series de los gráficos y las vistas guardadas. | Herramientas del profesional |
| Gráficos | 7 | 2 | Los enfoques: conjuntos de gráficos con nombre, para una persona o para un plan. | Herramientas del profesional |
| Notas propias | 3 | 2 | Las notas privadas del profesional sobre una persona: solo las ve su autor. | Proceso de acompañamiento |
| Prisma | 0 | 1 | Acceso a la base (global). | todas |
| Plataforma | 0 | 6 | Auditoría, idempotencia, límites, credenciales y correo (global). | Administración, derechos y auditoría |
| Autorización | 0 | 2 | El punto único de decisión (global). | Administración, derechos y auditoría |
| Proceso | 0 | 1 | El proceso de acompañamiento (global). | Proceso de acompañamiento |
| Novedades | 9 | 5 | Novedades, avisos y recordatorios, y la tarea que limpia lo que quedó suelto (global). | Novedades y avisos |
| Health | 3 | 1 | Salud del servicio para el despliegue. | — |
| Compartir | 3 | 2 | La pantalla única de los permisos al aceptar, con lo que pasa sin cada uno, y dejar de compartir una cosa sola desde «Quién ve qué». | Profesionales, vínculos y consentimiento |
| Contexto de la persona | 2 | 2 | El panel del editor: lo de la persona, en solo lectura y con el permiso del área. | Formularios y hábitos; Antropometría |
| Evaluación con formularios | 4 | 2 | Vincula a la evaluación inicial los formularios que la persona respondió. | Formularios y hábitos |
| Recorridos guiados | 2 | 1 | Qué recorridos guiados vio u omitió cada cuenta. | Identidad y acceso |

> **Las clases globales.** Dos interceptores sacan, para la app que no los conoce, el tipo de serie y los bloques de la sesión; se registran en la aplicación, sin módulo propio.

> **Rutas y operaciones.** Las 405 rutas son los decoradores HTTP de los controladores. La especificación pública (OpenAPI) tiene 401 operaciones: no incluye las tres de salud del servicio (`/health`, `/health/live` y `/health/ready`) ni la tarea interna que disparan los recordatorios (`/internal/reminder-runs`). Las otras 401 coinciden una a una con las rutas.

# 2. El website y la app

*Los dos clientes tienen la misma forma: pantallas que delegan en un cliente de la API, que se ocupa de la sesión, de la clave de idempotencia y de la versión esperada de las escrituras.*

## 2.1 El website: 46 páginas en cinco zonas

El website es un sitio estático hecho con Next.js: cada página se genera al compilar y, en el navegador, pide sus datos a la API. Las rutas de las páginas están, en su mayoría, en inglés, y la interfaz, en español.

**Tabla 2.** Las zonas del website, con sus páginas.

| Zona | Páginas | Rutas | Para qué |
| --- | --- | --- | --- |
| Públicas | 12 | `/` · `/login` · `/register` · `/recover` · `/invitacion` · `/help` · `/legal/terminos` · `/legal/privacidad` · `/legal/fuentes` · `/abrir` (y `entrenamiento`, `nutricion`) | Inicio, entrar, crear la cuenta, recuperar el acceso, aceptar una invitación, ayuda, textos legales y los accesos directos que abren la app en Nutrición o en Entrenamiento. |
| Cuenta de la persona | 8 | `/account` · `/account/home` · `/account/news` · `/account/privacy` · `/account/professional` · `/account/relationships` (y `consent`, `detail`) | Inicio, novedades, privacidad, el pedido para ser profesional, vínculos y consentimientos desde la web. |
| Escritorio del profesional | 8 | `/pro` · `/pro/advisees` · `…/nutrition` · `…/training` · `…/anthropometry` · `…/forms` · `…/previous-history` · `…/report` | Tablero, cartera y la ficha de cada persona por área, con sus editores (en Nutrición, el reparto por comida y las franjas de cada comida; en todos, el panel «Contexto de…»), sus gráficos, «Patrones», la historia anterior y el informe de la revisión, que se arma por pasos (empezar, hallazgos, decisión y salidas). |
| Herramientas del profesional | 8 | `/pro/recipes` · `/pro/foods` · `/pro/exercises` · `/pro/templates` · `/pro/templates/training` · `/pro/news` · `/pro/security` · `/pro/guia` | «Mis recetas» y el Recetario de BE, «Mis alimentos», ejercicios propios, plantillas (también la de entrenamiento sin persona), novedades, seguridad y guía de uso. |
| Administración | 10 | `/admin` · `/admin/professional` · `/admin/access` · `/admin/incidents` · `/admin/rights` · `/admin/security` · `/admin/foods` · `/admin/recipes` · `/admin/exercises` · `/admin/training-templates` | Profesionales por área (con los pedidos de quien quiere serlo), accesos, incidencias, pedidos de derechos, seguridad, «Alimentos», el Recetario de BE con sus propuestas, «Ejercicios» y «Plantillas de BE». |

La ruta `/pro/advisees` está en inglés; en la interfaz, esa sección se llama «Personas».

## 2.2 La app: 64 pantallas en seis temas

Se cuentan los archivos de pantalla: las pantallas completas y las piezas grandes que se abren dentro de ellas, como la tira de la semana o la nota para tu profe. La navegación las reparte en cinco pestañas: Inicio, Nutrición, Entrenamiento, Evolución y Perfil. El título de Nutrición y de Entrenamiento queda fijo en la cabecera, entre el logo y la campana.

**Tabla 3.** Las pantallas de la app, agrupadas por tema.

| Tema | Pantallas | Las principales |
| --- | --- | --- |
| Acceso | 10 | login, registro, acceso con Google, inicio del acceso, recuperación, recuperar el acceso, antes de seguir, la presentación de la primera vez, invitación, consentimiento |
| Inicio | 12 | inicio, tarjeta de inicio, la tira de la semana, inicio de Nutrición, de Entrenamiento, de mediciones y de información, «Completá tus datos», «Tu día» (el registro diario), sus últimos 14 días, novedades, notas de coordinación |
| Nutrición | 6 | nutrición, comidas de hoy (con el carrusel de opciones), opción de comida (con lo que aporta y sus ingredientes), comida diferente (con la foto que se achica), registro rápido, las barritas del día |
| Entrenamiento | 14 | entrenamiento (con «La vez pasada» de cada ejercicio y el selector de RPE), plan por serie, sesión enfocada, serie en lista, la tarjeta del cardio, tiempos de la sesión, la rutina de la sesión, sustituir ejercicio, las miniaturas de la sesión, corrección, historial (con el gráfico de semanas), esfuerzo de la sesión, nota para tu profe |
| Evolución | 10 | progreso (con el recuadro de progreso y las medidas en el mismo tiempo), progreso de una medida, indicadores, antropometría, figura de la toma, el mapa corporal en carrusel, fotos de chequeo, revisiones (con el informe) |
| Perfil | 12 | perfil, cuenta, avisos y nombre, mis datos (en filas), privacidad, tus datos, quién ve qué, vínculo, vínculos, formularios, mis hábitos, ayuda y contacto |

# 3. Dos recorridos de punta a punta

*Cómo trabajan juntas las piezas en dos funciones que hacen a BE: un gráfico de la historia de la persona y la historia anterior que recibe un profesional nuevo.*

## 3.1 Un gráfico, de la base a la pantalla

Los gráficos ponen la historia de la persona sobre un mismo eje del tiempo, en el lugar donde el profesional decide: al elegir un ejercicio, al escribir una carga o al ajustar un objetivo. Ninguno escribe en el plan, y todos salen de las mismas cuatro capas.

![Figura 4: Las cuatro capas de los gráficos. Cada una usa la de abajo: el website dibuja con piezas comunes, pide los datos a la API y toma del paquete compartido qué serie es cada una y cómo se marca](la-arma-la-herramienta)

> **Texto de la figura:**
> - Lo que ve el profesional
> - en el website
> - «La vez pasada»«Con historial» en el buscador«Desde el inicio y desde la anterior»El historial del ejercicio, con el 1RM estimado (Epley)La alimentación y el cuerpo en el tiempo«Armá tu gráfico»: alineadas o superpuestasLa cinta del tiempo«Patrones»Los enfoques
> - Las piezas comunes
> - website, una sola vez para todos los gráficos
> - El eje de fechas comúnLos paneles alineadosEl cursor compartidoLa tabla equivalente de cada gráficoLos estados: cargando, sin datos, poca historia y errorEl registro de los gráficos de cada área
> - Las lecturas
> - API: el punto único de decisión resuelve cada pedido
> - **Análisis:** las series de cada área y la línea del tiempo**Entrenamiento:** la fuerza estimada y lo indicado**Antropometría:** las tomas**Gráficos:** los enfoques
> - @be/domain
> - el paquete compartido
> - El catálogo de series: área, unidad, eje y métodoLos gráficos sugeridosLas marcas: lo registrado lleno, lo indicado huecoLa guardia de vocabulario y la frase de los cruces

Las lecturas son las mismas que usa cada módulo, con el mismo permiso: se piden por tramos de fechas y el navegador no guarda una copia de los datos de salud. Solo los enfoques necesitan operaciones propias, porque guardan algo nuevo: el conjunto de gráficos que un profesional elige para una persona o para uno de sus planes, hasta que lo cambie. Del lado de la persona, la app muestra «La vez pasada» debajo de cada ejercicio que ya hizo, en la sesión en curso.

Tres reglas atraviesan todas las capas:

- **Lo que se ve es lo que la persona permite.** Un gráfico de un área sin acceso no aparece, ni en gris ni con candado, y un cruce entre áreas se arma solo cuando el profesional lleva las dos.
- **Lo indicado y lo registrado van separados.** Lo indicado se dibuja con una marca hueca, y lo registrado, con una llena. Un día sin registro queda vacío, nunca como un cero, y la línea no lo cruza.
- **Coincidir no es causar.** Cada cruce lleva la frase «Coinciden en el tiempo; esto no prueba que una cosa cause la otra», y la guardia de vocabulario del paquete compartido controla que ningún texto de un gráfico califique.

## 3.2 La historia anterior, de la autorización a la lectura

Si la persona cambia de profesional en un área, no empieza de cero: con su autorización, el profesional nuevo ve lo que pasó antes en esa área y en qué contexto, para entender qué se probó antes y decidir con más información. La continuidad atraviesa la app, la API y el website.

1. **Autoriza** (Persona): En la app, en «Quién ve qué» o al aceptar a un profesional nuevo, le comparte su historia anterior de esa área. Por omisión, no se comparte.
2. **Decide** (Sistema): Cada cambio queda auditado. En cada lectura, el punto único de decisión pide el vínculo y el consentimiento del área, y el módulo, la autorización vigente.
3. **Lee** (Profesional): En el website, desde «Más» en la ficha: los planes, lo registrado bajo cada uno, las tomas con su método y las decisiones de las revisiones. Solo lectura, marcado como de otro profesional.
4. **Ve y decide** (Persona): Ve cuándo la miró el profesional y puede retirar la autorización en cualquier momento.

*Figura 5: La historia anterior de un área, de la autorización a la lectura.*

El módulo Historia anterior usa las lecturas de Nutrición y de Entrenamiento (por eso los importa). Nunca viajan las notas privadas del profesional anterior, sus borradores ni sus notas internas, y el anterior no se nombra. Lo que la persona no autorizó responde igual que lo que no existe, y la ficha, sin mostrar ni insinuar datos, explica cómo pedírsela.

# 4. Las interfaces entre componentes

*Qué ofrece cada componente, quién lo usa y cómo. Es el contrato que hay que respetar si una pieza se reemplaza.*

**Tabla 4.** Las interfaces de BE: quién ofrece, quién usa y cómo.

| Interfaz | Ofrece | Usa | Cómo |
| --- | --- | --- | --- |
| API HTTP | API | App y website | HTTPS con JSON; 401 operaciones en la especificación OpenAPI. Según la escritura, la clave de idempotencia evita que un doble envío se registre dos veces, y la versión esperada, que una edición pise a otra. |
| Contratos | @be/domain | App, website y API | Tipos y esquemas compartidos al compilar; la verificación automática falla si la especificación publicada se desvía. |
| Acceso a datos | Prisma | Módulos de la API | Cliente generado desde el esquema; las consultas corren dentro de la transacción del ejecutor. |
| Tareas internas | API | Tarea programada de los recordatorios | HTTPS con un secreto de tareas que genera Render; en la misma pasada se borra lo que quedó suelto (como las fotos de chequeo sin chequeo). |
| Avisos | Expo Push | Novedades | Un aviso por teléfono que agrupa las novedades sin leer («Tenés 2 novedades»), sin datos de salud. |
| Inicio con Google | Google | Acceso con Google | La app y el website obtienen un token; la API lo verifica. |
| Catálogos externos | Open Food Facts, wger | Integraciones | Búsquedas con tiempo máximo; lo importado pasa por una revisión. |
| Imágenes | Medios | App y website | Subida en dos pasos y entrega por rutas firmadas; las fotos de chequeo que mira un profesional van por rutas opacas, que no son al portador y vuelven a decidir el acceso. |

## 4.1 El paquete compartido

`@be/domain` es lo que hace que la app, el website y la API digan lo mismo. Tiene más de 250 archivos de código, sin contar sus pruebas: los contratos de cada pedido y cada respuesta, validados en los dos extremos; los textos que ve cada persona en la app y en el website; las reglas puras (cálculos, editores de planes, máquinas de estados, fechas civiles) que no dependen de la red ni de la base; y el catálogo de series de los gráficos, con su guardia de vocabulario. De los contratos sale la especificación OpenAPI.

Entre sus reglas puras están las que comparten la API, el website y la app para lo más nuevo: `tipos-de-serie`, `bloques-de-la-sesion`, `preparacion-de-plantilla`, `alimentos-del-catalogo`, `contexto-de-la-persona`, `compartir`, `evaluacion-inicial`, `calculador-de-macros`, `fraccionamiento-de-kerr`, `metodos-de-la-toma`, `notacion-del-esfuerzo`, `recetario`, `enfoques`, `informe-de-revision`, `fotos-de-chequeo`, `permisos-del-vinculo` y `paquetes-de-medicion`, cada una con su contrato.

> **Fuentes.** 1. `apps/api/src`: los módulos (`*.module.ts`), sus importaciones y los decoradores HTTP de los controladores; `docs/api/openapi.json`.
> 2. `apps/web/src/app/**/page.tsx`, `apps/mobile/src/pantallas/` y `packages/domain/src/`, sin las pruebas.
> 3. `apps/web/src/app/pro/advisees/graficos/` y, en `packages/domain/src/`, el catálogo de series, las marcas y el vocabulario de los gráficos.
> 4. `apps/api/src/historia-anterior/`, `apps/web/src/app/pro/advisees/previous-history/` y, en la app, «Quién ve qué» y «Vínculos»: la historia anterior.
