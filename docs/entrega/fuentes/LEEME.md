# Fuentes de la entrega, en Markdown

Los documentos de la entrega existían solo como PDF y como HTML intermedio en
`BE-para-ChatGPT/entrega-tutor-final/` (y su carpeta `_trabajo/`): las fuentes del generador se perdieron con la carpeta
temporal. Acá queda una fuente en Markdown de cada uno, **ya actualizada con los repasos del 19, el 20 y el 23/11 y con
lo integrado hasta el 13/12** (ver «Lo de diciembre»), para pasarlas a Claude Docs y editarlas cuando algo cambie.

- **Las imágenes no se copian.** En su lugar queda `![Figura N: descripción](pendiente)`. Cuando la figura era un esquema
  armado con texto (una infografía propia), debajo queda su texto, «Texto de la figura», para poder rehacerla.
- **Los esquemas que eran texto** (pasos, tarjetas, matrices, datos, fichas de clases) quedan como listas y tablas.
- **Los diagramas van en Mermaid** donde es razonable: el DER y las clases por módulo (14 y 15), el contexto, los
  contenedores, el despliegue y la escritura (16), la vista en capas y las dependencias entre módulos (17) y el Gantt (18).
- **Las referencias a páginas** («pág. 12») se quitaron: en Claude Docs no hay páginas.
- **Nada de esto lleva credenciales.** El repositorio es público: las cuentas del tutor van en un documento privado, y
  donde iban queda `[CUENTAS DEL TUTOR: se completan en el documento privado]`.

## Índice

| Archivo | Documento | De dónde salió |
| --- | --- | --- |
| `00-resumen-y-guia.md` | 00 · Resumen y guía | `_trabajo/00 Resumen y guía/00 Resumen y guía.html` |
| `03-acta-del-proyecto.md` | 03 · Acta del proyecto | `_trabajo/03 Acta del proyecto/03 Acta del proyecto.html` |
| `09-manual-del-profesional.md` | 09 · Manual del profesional | `_trabajo/09 Manual del profesional/09 Manual del profesional.html` |
| `09-manual-de-la-persona.md` | 09 · Manual de la persona | Nuevo (1/12): escrito sobre las pantallas y los textos de la app y del dominio compartido |
| `09-manual-de-administracion.md` | 09 · Manual de Administración | Nuevo (1/12): escrito sobre la consola `/admin` del website; «Ejercicios del catálogo» y «Recetario de BE: alta, baja y modificación» quedan marcados para completar con el ABM |
| `10-casos-de-uso.md` | 10 · Casos de uso | `_trabajo/10 Casos de uso/10 Casos de uso.html` |
| `11-casos-de-prueba.md` | 11 · Casos de prueba | `_trabajo/11 Casos de prueba/11 Casos de prueba.html` |
| `12-rf-y-rnf-web.md` | 12 · RF y RNF Web | `_trabajo/12 RF y RNF Web/12 RF y RNF Web.html` |
| `13-rf-y-rnf-mobile.md` | 13 · RF y RNF Mobile | `_trabajo/13 RF y RNF Mobile/13 RF y RNF Mobile.html` |
| `14-der.md` | 14 · DER | `_trabajo/14 DER/14 DER.html`, con las piezas regeneradas del esquema |
| `14-der-fuente.dbml` | 14 · DER, el modelo para dbdiagram.io | `14 DER - fuente.dbml` (15/11), regenerado de `prisma/schema.prisma` |
| `15-diagrama-de-clases.md` | 15 · Diagrama de clases | `_trabajo/15 Diagrama de clases/15 Diagrama de clases.html`, con los diagramas y las fichas regenerados |
| `16-diseno-de-arquitectura.md` | 16 · Diseño de arquitectura | `_trabajo/16 Diseño de arquitectura/…html` y los Mermaid de `entrega-2026-11-13/fuentes de diagramas` |
| `17-diagrama-de-componentes.md` | 17 · Diagrama de componentes | `_trabajo/17 Diagrama de componentes/…html` y los Mermaid de `entrega-2026-11-13/fuentes de diagramas` |
| `18-gantt.md` | 18 · Gantt | `_trabajo/18 Gantt/18 Gantt.html`; el Gantt, en Mermaid desde la tabla de tareas |
| `19-foda.md` | 19 · FODA | `_trabajo/19 FODA/19 FODA.html` |
| `20-mapa-de-empatia.md` | 20 · Mapa de empatía | `_trabajo/20 Mapa de empatía/20 Mapa de empatía.html` |
| `21-buyer-persona.md` | 21 · Buyer persona | `_trabajo/21 Buyer persona/21 Buyer persona.html` |
| `22-benchmarking.md` | 22 · Benchmarking | `_trabajo/22 Benchmarking/22 Benchmarking.html` |
| `23-scamper.md` | 23 · SCAMPER | `_trabajo/23 SCAMPER/23 SCAMPER.html` |
| `24-analisis-de-viabilidad.md` | 24 · Análisis de viabilidad | `_trabajo/24 Análisis de viabilidad/24 Análisis de viabilidad.html` |
| `como-probar-be.md` | Cómo probar BE | Reescrito sobre la muestra del tutor, con la estructura de `_trabajo/Cómo probar BE/Cómo probar BE.html` |
| `consentimiento-de-be.md` | Consentimiento de BE | `_trabajo/Consentimiento de BE/Consentimiento de BE.html` |
| `be-como-empresa-legal.md` | BE como empresa legal | `_trabajo/BE como empresa legal/BE como empresa legal.html` |
| `requisitos-del-entorno-del-tutor.md` | Requisitos del entorno del tutor | `_trabajo/Requisitos del entorno del tutor/…html` |
| `decisiones-para-ratificar.md` | Decisiones para ratificar (19/11 y 14/12) | `scratchpad/premium/fuentes-v2/Decisiones para ratificar.md` (no tenía HTML) |
| `herramientas/generar-der.mjs` | El generador del DBML y de las piezas del 14 y el 15 | Nuevo: lee `prisma/schema.prisma` y conserva las notas de la fuente DBML |

Los tres últimos documentos de trabajo («Consentimiento de BE», «BE como empresa legal» y «Decisiones para ratificar»)
no son entregables de Da Vinci. El 15/12, «BE como empresa legal», «Consentimiento de BE» y «Requisitos del entorno del
tutor» pasaron a la voz del equipo (ver «Lo del 15/12»); «Decisiones para ratificar» es interno y queda como estaba.

## Qué se actualizó

Esta tabla es el registro de noviembre: sus cifras (34 módulos, 335 operaciones, 163 tablas, 326 claves) son historia.
Las vigentes son las de «Lo de diciembre».

| Documento | Lo que se aplicó |
| --- | --- |
| 00 | El contexto de la persona en el editor, las plantillas sin persona y el objetivo apoyado en una toma (19 y 20/11); aceptar y compartir en una sola pantalla; el segundo factor, solo para Administración; «Lo que viene en la planificación» (las cinco líneas futuras del 23/11) en «Hacia dónde va». |
| 03 | El alcance al día (acceso, compartir, evaluación con «Calcular», plan de nutrición con reparto y franjas, fases, bloques, calentamiento y RPE, Kerr, el Recetario de BE, el catálogo verificado y la revisión de Administración); las licencias; lo que ve Administración; las líneas futuras en «Proyección». |
| 09 | «Entrar» sin el segundo factor; la evaluación con la franja de los pasos, los tres bloques, «Anotaciones», «Completarlo ahora con» y «Calcular»; el plan de Nutrición sin el asistente, con lo que aporta cada alimento, las medidas caseras, el reparto, las franjas, la imagen de la receta y «Usarla ahora»; fases, bloques, calentamiento, límites y RIR o RPE; Kerr y «Qué vas a calcular»; el Recetario y las plantillas sin persona; dos tareas nuevas (2.7, el contexto de la persona, y 6.2, «Mis alimentos»); «Hay datos nuevos · Ver» en lugar de «Actualizar» en la ficha. |
| 10 | UC-P36, UC-P37, UC-E10 y UC-E11 (57 casos); el acceso del profesional; compartir en una pantalla (P05, P07, P08); la evaluación (P09, P14); el plan sin asistente (P10); fases, calentamiento y RPE (P15, P17); los métodos antes de medir (P19); «período» en lugar de «temporada» y «estación». |
| 11 | La corrida 45207298181 de la rama principal (23/11, bd6b7900): 4.881 casos y 414 archivos, por capa, y 30 recorridos en el navegador; CP-04 y CP-11 reescritos; CP-74 a CP-100 con su prueba; T-10 y T-11 en el teléfono. |
| 12 | RF-072 y RF-073 (57 requisitos, 32 propios); los refinamientos del 19, el 20 y el 23/11 en RF-002, 023, 026, 027, 029, 030, 036, 039, 040, 045, 047, 048, 070 y 071, y en los RNF SEC-003, SEC-005, PRI-001, ACC-001, ACC-003 y MAN-002; la cabecera de las áreas; las cifras de mantenimiento. |
| 13 | Compartir e interruptores (RF-019, 020, 022, 023); el carrusel y la foto que se achica (RF-032, 033); fases, bloques, calentamiento y RPE (RF-042, 043); Kerr (RF-048, 049); los RNF de imagen, TalkBack y campos nuevos; las cifras. |
| 14 | El DBML regenerado del esquema (163 tablas: las 5 del Recetario e imágenes con las notas del repaso del 23/11, y las 12 del 19 y el 20/11); las cifras recontadas (1.490 columnas, 326 claves, 108 conjuntos, 102 migraciones); la matriz de módulos; un diagrama Mermaid, la tabla y el diccionario de cada módulo; lo nuevo de cada módulo y las reglas del recetario. |
| 15 | Un diagrama de clases Mermaid por módulo de persistencia (163 clases, 326 asociaciones); la API recontada (47 controladores, 119 clases inyectables, 339 rutas); las fichas de las 24 clases que faltaban; las reglas puras del dominio; las 15 subclases del ejecutor. |
| 16 | Las cifras (34 módulos, 335 operaciones, 163 tablas); el acceso del profesional como decisión; tres decisiones más (la misma función en todos lados, con RIR, RPE y Kerr; el mismo 404 para lo ajeno; la capacidad declarada); los cuatro diagramas en Mermaid. |
| 17 | Los módulos recontados (Compartir, Contexto de la persona, Evaluación con formularios); las 38 páginas; la app con el carrusel, el título fijo y el selector de RPE; las reglas compartidas; la vista en capas y las 17 dependencias en Mermaid. |
| 18 | El acceso del profesional; las tres tareas del 15 al 22/11; el Gantt en Mermaid. |
| 19, 23, 24 | El segundo factor, solo para Administración (19 y 24); la fortaleza del calculador (19); el RPE de la sesión y el carrito familiar en la proyección (23); la AAIP, el consentimiento expreso y las licencias (24). |
| Cómo probar BE | Reescrito sobre la cartera de la Lic. Julieta Arce y la app como Carolina R., sin el autenticador del profesional, con cinco personas que muestran cada una algo distinto y lo del 23/11 (carrusel, reparto y franjas, RPE, Recetario, «Hay datos nuevos · Ver»). |
| Requisitos del entorno del tutor | La sección «Cuentas para probar» con el marcador; sin el nombre técnico de la persona en el texto. |
| BE como empresa legal | El código ya declara su licencia (todos los derechos reservados, Ley 11.723). |

## Lo de diciembre (14/12)

Lo integrado entre el 7 y el 13/12 (DL-229 a DL-242), llevado a las fuentes. Las cifras se contaron en main el 14/12:
184 tablas, 1.671 columnas, 364 claves foráneas, 131 migraciones, 401 operaciones (405 rutas), 39 módulos, 58
controladores, 138 clases inyectables, 46 páginas del website, 64 pantallas de la app y 577 archivos de prueba con 6.171
casos (la corrida 49159307080 de la CI, del 13/12).

| Documento | Lo que se aplicó |
| --- | --- |
| 00 | El informe de revisión y su recap; los permisos juntos al aceptar; la sesión de la app que se renueva; las fotos que no pasan por ningún modelo. |
| 03 | La Tabla 3 con las fotos de chequeo, el informe, los filtros y el tipo de comida de las recetas, la hoja del plan con fotos, «¿Cuántas hiciste?», el tope de 12 horas, el cardio, la toma por método y las vencidas aparte; la tarea programada que borra las fotos sueltas. |
| 10 | 64 casos: UC-P38, UC-P39, UC-E12 a UC-E15 y UC-I14 nuevos; UC-P13 con el informe; las fichas tocadas por DL-229 a DL-242. |
| 11 | La corrida 49159307080 (13/12) por capa; CP-101 a CP-112 nuevos. |
| 12 | La sección 3.10, el informe de revisión (RF-INF, RN-INF, RNF-INF y RD); los RF y RNF tocados; la Tabla 1 con 9 requisitos P1 (sumaba 55 contra los 57 del texto). |
| 13 | La renovación de la sesión, «Mis datos», los permisos juntos, el detalle de la comida, «¿Cuántas hiciste?», el tope, las fotos de chequeo y cómo le llega el informe a la persona. |
| 14 | El DER regenerado con las 21 tablas que no tenían módulo en el generador; las cifras; las descripciones de las tablas nuevas, escritas a mano. |
| 15 | Los diagramas de persistencia y 33 fichas nuevas (cuatro grupos: Fotos de chequeo, Informe de revisión, Recorridos guiados y Registro diario); las 18 subclases del ejecutor. |
| 16 | Las cifras y catorce decisiones: suman los interruptores por profesional, la sesión renovable, las rutas de fotos que no son al portador y la instantánea de los gráficos. |
| 17 | Los 39 módulos en la Tabla 1 y en la figura de las franjas; las 27 dependencias; las 46 páginas y las 64 pantallas. |
| 18 | La última semana de trabajo (del 7 al 13/12) y la defensa del 18/12. |
| 22 y 24 | El precio del 13/12: ARS 40.000 por área cada 10 personas, con Antropometría incluida, precio final (monotributo); para 20 personas, unos USD 49 (a ARS 1.625 por dólar, ver «Lo del 15/12»). |
| Decisiones para ratificar | El bloque de DL-229 a DL-242, una fila por decisión. |

**Las figuras.** El armador (`entrega-2026-12-03/_herramienta`) usa, en orden: la captura nueva o la infografía a mano de
`a-mano/`, las láminas del DER, el recorte del PDF del 15/11 si su texto sigue igual, o una infografía armada con el
«Texto de la figura». Las figuras con cifras viejas se rehicieron a mano (la 1 y la 4 del 24, la 1 del 18, la 2 del 17 y
la 5 del 22) o se corrigieron sobre el recorte (la 1 del Resumen, `parchar-mapa.mjs`, y la 4 del 15,
`parchar-ejecutores.mjs`). El mismo armador saca cada documento en PDF y en Word (`construir-docx.mjs`).

## Lo del 15/12: la coherencia con la exposición

La auditoría de coherencia del 14/12 (`entrega-2026-12-14/auditoria-de-coherencia.md`) cruzó las fuentes con el mazo
y el guion. Lo que se aplicó:

| Código | Documentos | Lo que se aplicó |
| --- | --- | --- |
| C2 | 03, 19, 21, 24 | «El precio se fija en el piloto» pasa a «precio de lista definido; las promociones se validan en el piloto». El 03 describe los bloques de 10 personas, y el 21 da por elegido el modelo de tramos. |
| C3 | 21, 22, 24 y este LEEME | Las conversiones, a ARS 1.625 por dólar (3/12/2026): infraestructura de hoy, unos ARS 22.750; con 30 profesionales, unos 76.400; 20 personas en BE, unos USD 49; MediFlow, unos USD 9,2. La figura 5 del 22 y la 4 del 24, rehechas con esos valores. |
| C4 | 24 | Anexo A: lo que deja cada profesional (con la base de cada porcentaje), el costo fijo, el equilibrio, la inversión inicial y el recupero, con sus tablas. Las cifras de hoy están en «Los números del negocio», más abajo. |
| C7 | 24 | El calendario de la exposición: diciembre lo legal, enero la empresa, febrero y marzo el piloto de 5 a 8 profesionales durante 8 semanas, y fin de marzo las promociones. |
| C8 | Requisitos del entorno del tutor | La profesional de la muestra usa BE desde hace 16 meses (70 semanas en `scripts/entorno-del-tutor/personas.mjs`, decisión TUT-D03), como dice «Cómo probar BE»; ninguna persona tiene más historia que ella. |
| C9 | 18 | La construcción: 10 semanas, del 16/9 al 27/11, unas 500 horas; la etapa de la defensa, aparte. |
| C13 | 00, 03 | «Hacia dónde va» y «Proyección», con las dos fases de la exposición (la próxima fase y la expansión), sin la línea de IA. Los recordatorios al teléfono ya funcionan; lo que falta es el correo y los avisos de inactividad. |
| C14 | BE como empresa legal | El repositorio es público, con la licencia «todos los derechos reservados»: el documento lo dice como estado actual. |
| Estilo | 00, 03, 09, 10, 11, 12, 13, 14, 17, 19, 23, legal, consentimiento, requisitos | La voz del equipo; «Epley» sin número de versión; sin «APK anterior»; «ver cada medida» en lugar de «ubicar»; los casos reales del ambiente de prueba, dichos con precisión en «Cómo probar BE» y en el 24. |

Después, la lectura del jurado (`entrega-2026-12-15/defensa/lectura-del-jurado.md`, tabla «Corregir antes del 18»)
sumó estas correcciones de las fuentes:

| Punto | Documentos | Lo que se aplicó |
| --- | --- | --- |
| 2 | 03 | Tabla 4: BE no indica ni ajusta medicación; si la persona la declara en un formulario, el profesional la ve como contexto. |
| 3 | 11, 12, 13 | La frase de trazabilidad ya no dice que todo llega a un caso de prueba: los requisitos sin caso propio (RF-006, RF-017, RF-064, RF-065, RF-066, RF-INF-01 a 07 y 10 a 12) y los casos de uso UC-P29, UC-P31 y UC-I03 están marcados, con su lista en el 11 («Lo que no tiene caso propio»). RF-028 y RF-038 pasan a la cabecera de CP-52, que ya los probaba. |
| 3 | 12 | RNF-INF-02: «No alcanzado: 4,9 s con una red simulada de 300 ms por pedido»; el tiempo del PDF no tiene medición propia. |
| 10 | 12, 13 | RNF-SEC-002: segundo factor solo para Administración (se pide en cada sesión y vence a los 15 minutos sin actividad); el profesional, con límite de intentos y sesiones que vencen (RNF-SEC-003). La evidencia citada, `segundo-factor-del-profesional.int-spec.ts`, prueba eso. |
| 6 | 00, 03, 09, 10, 11, 12, 13, 14, 15, 17, 19, 20, 22 | «Cómo cada decisión fue afectando a la persona» pasa a «qué pasó después de cada decisión»; «Más datos, mejores decisiones», a «Más historia, más contexto»; «para ver qué funcionó», a «para ver qué cambió», y «qué le funcionó», a «qué se probó antes». |
| 4 | 19, 22 | La O3 y la Figura 6 del 22: «se cobra en pesos, sin depender del dólar», en lugar de «un precio en pesos» como ventaja. |
| 1 | 19 | O4: «Sin dato propio: lo confirma el piloto (20, Tabla 2)». |
| 5 | 03, 18 | De dónde salen los requisitos: la experiencia como coach, los métodos y protocolos publicados y los perfiles de diseño como hipótesis. |
| 8 | 18 | El párrafo «Cómo se trabajó» (incremental, con especificación previa, vueltas cortas y control de cambios) y el lema nuevo. |
| 9 | 24 | 3.3: quién más tiene acceso hoy (nadie) y lo que se suma antes del primer dato real. |
| 7 | 03 | §4: cómo se mide en el piloto (la TVCC-30 frente a una línea de base y el tiempo de preparar una consulta). |

Siguen pendientes, y los documentos no los dan por hechos: el acta de la prueba en el teléfono (T-1 a T-11, en el 11,
con sus «[COMPLETAR]»), el respaldo de la clave de firma de la app y el valor de la TVCC-30 sobre la muestra.

El juego se regeneró en `entrega-2026-12-15/documentos`, con una copia del armador en `entrega-2026-12-15/_herramienta`
(las figuras a mano corregidas están ahí, y `parchar-recortes.mjs` corrige el texto de cuatro recortes del 15/11 que
habían quedado viejos). Los diagramas sueltos, en `entrega-2026-12-15/diagramas`.

## Los números del negocio (15/12)

El 03, el 21, el 22, el 24 y este LEEME pasan de «más IVA» a «precio final». BE factura como monotributista: el precio
es final y no suma IVA; a confirmar con el contador. El anexo A del 24 se rehízo con el mismo modelo de números del plan
de lanzamiento (`EVIDENCIA/VIABILIDAD-ANEXO-A/numeros-del-anexo-a.mjs`): el IVA de la comisión de Mercado Pago y el de
los honorarios son un costo, lo que se paga en dólares lleva el 51 % de impuestos, Ingresos Brutos es la cuota fija del
régimen simplificado de la Ciudad de Buenos Aires y el seguro entra estimado. El 03 y las secciones 2 y 5 del 24 dicen
las mismas cifras; la figura 1 del 24 y la 5 del 22 (a mano, en `_herramienta`) dicen «precio final».

| Cifra | Antes | Ahora |
| --- | --- | --- |
| Costo fijo por mes | ARS 214.500 | ARS 319.996 (unos 320.000) |
| Lo que deja un bloque de un área (ARS 40.000) | ARS 35.828 | ARS 36.159 |
| Lo que deja un bloque de las dos áreas (ARS 70.000) | ARS 63.308 | ARS 64.199 |
| Profesionales para el equilibrio, con un área | 6 | 9 |
| Profesionales para el equilibrio, con las dos áreas | 4 | 5 |
| Inversión inicial | Unos ARS 3,2 millones | Unos ARS 3,87 millones a financiar, de diciembre de 2026 a marzo de 2027 |
| Recupero | En el mes 14, desde cero | 13 meses después de marzo de 2027, con 6 profesionales pagando (12 con 8 y 15 con 4) |

## Lo que espera una decisión de Dirección

- **Los IDs nuevos del 14/12 ya están escritos en los documentos:** UC-P38, UC-P39, UC-E12 a UC-E15 y UC-I14 (10);
  CP-101 a CP-112 (11). UC-I14 contradice ACTA-DIR-022, que pedía no crearlo «salvo hallazgo demostrado posterior»: se
  tomó DL-230 como ese hallazgo. Si no se ratifica, el tope vuelve a ser un paso de UC-P17.
- **Los interruptores del informe y de las fotos de chequeo** (`BE_INFORME_DE_REVISION` y `BE_FOTOS_DE_CHEQUEO`): los
  documentos describen las dos funciones prendidas. Falta decidir para quién quedan prendidas en test.
- **El texto del permiso de las fotos de chequeo** sigue sin revisión legal (DL-235).
- **Los IDs propuestos el 20 y el 23/11 ya están escritos en los documentos:** RF-073 (12), UC-E10 y UC-E11 (10) y
  CP-86 a CP-100 (11). Si alguno no se ratifica: RF-073 vuelve a ser un refinamiento de RF-029; UC-E10 y UC-E11, pasos
  de UC-P09 y UC-P14; los CP, filas que se quitan. RF-072, UC-P36 y UC-P37 son los que se decidieron el 19/11.
- **El Recetario de BE** quedó como refinamiento (RF-027 y RF-072, y UC-P36). La alternativa es un RF-074 propio.
- **Las figuras nuevas** llevan una letra (6b, 6c, 9b, 15b, 26b en el 09) para no renumerar; la figura 2 del 09
  («Confirmá que sos vos») se fue con el segundo factor del profesional. Al pasar a Claude Docs se pueden renumerar.

## Las imágenes que faltan

Todas las imágenes están como `(pendiente)`. Las capturas que el repaso del 23/11 pide rehacer (§5) tienen ya el epígrafe
nuevo: en el 09, las figuras 6, 6b, 6c, 7, 8, 9, 9b, 10, 15, 15b, 16 y 26b; en el 12, las figuras 3 y 5; en «Cómo probar
BE», las figuras 2, 3 y 5, sobre la muestra del tutor. Los manuales de la persona y de Administración (1/12) tienen todas sus figuras como `(pendiente)`, con la descripción de la pantalla a capturar.

| Documento | Imágenes pendientes | Qué son |
| --- | --: | --- |
| 00 | 8 | Esquemas (el mapa de BE, hoy y con BE, la persona en el tiempo, dos períodos, la continuidad, el ciclo, los resultados de una revisión) y los enlaces con QR |
| 03 | 7 | Los mismos esquemas del 00 y los dos usuarios de BE |
| 09 · profesional | 29 | Capturas del website (todas sobre la historia de Diego Sosa, salvo las nuevas) |
| 09 · persona | 14 | Capturas de la app (sobre la historia de Diego Sosa) y un esquema |
| 09 · Administración | 8 | Capturas de la consola de Administración y un esquema |
| 10 | 15 | El mapa de casos, la anatomía de una ficha, la notación, los actores y un diagrama de casos de uso por módulo |
| 11 | 1 | El historial de la sentadilla (captura) |
| 12 | 7 | Las baldosas de los requisitos, lo que aporta el website, el editor de Entrenamiento, el historial, la toma y los RNF |
| 13 | 5 | Lo que suma la app, las pestañas, teléfono y servidor, las baldosas de RF y RNF |
| 14 | 82 | La franja de módulos, la notación, los dos patrones y las láminas con campos de cada módulo. Las láminas se pueden dibujar desde `14-der-fuente.dbml` en dbdiagram.io o desde el Mermaid de cada módulo, que ya tiene los campos |
| 15 | 7 | Las dos capas, la notación, la persistencia de un vistazo, el núcleo y las tres operaciones |
| 16 | 1 | Los cuatro zooms del modelo C4 |
| 17 | 2 | Los módulos en franjas y las capas de los gráficos |
| 18 | 1 | Los hitos |
| 19 a 24 | 25 | Los esquemas de cada análisis de negocio |
| Cómo probar BE | 4 | Los enlaces con QR y tres capturas sobre la muestra del tutor |

## Lo que no se pudo extraer bien

- **El texto de las infografías** se sacó del HTML en el orden en que aparece: sirve para rehacerlas, pero algunas
  quedan con cifras pegadas a su rótulo (las baldosas de requisitos del 12 y el 13, el mapa de casos del 10, las
  columnas del SCAMPER). Donde el texto era ruido (el mapa de módulos del 14, las láminas del 15) se quitó.
- **Las láminas del 14 y del 15 eran SVG:** no tienen texto recuperable. Se reemplazaron por los diagramas Mermaid
  generados del esquema; en el 14 quedan además sus epígrafes como pendientes.
- **Las fichas de las 24 clases nuevas del 15** salen de leer el código: los métodos públicos, lo que reciben y las
  tablas que usan con Prisma en el mismo archivo. Lo que escriben a través de su ejecutor no siempre aparece en
  «Persistencia».
- **La columna «Métodos» del 15** (la tabla de la API por módulo) se quitó: el método de conteo del 15/11 no se pudo
  reproducir. Quedan controladores, clases y rutas, recontados del código.
- **El Gantt** era un SVG propio: ahora es un Mermaid armado desde la tabla de tareas, que se dibuja distinto.
- **«Cómo probar BE»** describe la muestra del tutor según su generador (`scripts/entorno-del-tutor`): hay que
  recorrerla en test, ya cargada, antes de entregar.
