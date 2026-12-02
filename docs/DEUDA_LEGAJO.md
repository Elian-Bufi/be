# DEUDA_LEGAJO — tensiones entre el legajo y la implementación

> Registro del ejecutor técnico. **No resuelve nada**: cada entrada dice qué dice el documento, por qué no se implementó tal cual y dos opciones concretas. Decide Dirección.
> Mientras no haya decisión, la columna «Provisorio en código» indica qué se hizo para no bloquear el paquete, siempre del lado que no viola una garantía.

| ID | Abierta en | Documento | Tema | Estado |
|---|---|---|---|---|
| DL-001 | WP-01 · 2026-09-16 | 07 §0.2 · ACTA-DIR-034 (borrador) | Autorización de implementación no formalizada | **CERRADA** 2026-09-18 · ACTA-DIR-034 v1.0 |
| DL-002 | WP-01 · 2026-09-16 | 07 §13, §15, §34 | Versiones de runtime y frameworks del 07 vs WP-01 | ABIERTA |
| DL-003 | WP-01 · 2026-09-16 | 06 §5.4.2 · INV-06-22 | Estructura mínima de Identidad BE vs schema mínimo de WP-01 | **CERRADA** 2026-09-19 · WP-02, migración `20260918200000_identidad_y_sesiones` |
| DL-004 | WP-01 · 2026-09-16 | 09 §3.1 vs 07 §13.2/§30 | `/health` fuera del prefijo obligatorio `/api/v1` | ABIERTA |
| DL-005 | WP-01 · 2026-09-16 | 09 §3.2 · 09v7 · 09v8 | Código de error para falla interna inesperada | ABIERTA (hallazgo WP-02) |
| DL-006 | WP-01 · 2026-09-16 | 07 §36 | Pre-deploy `prisma migrate deploy` no disponible en plan gratuito de Render | ABIERTA |
| DL-007 | WP-01 · 2026-09-16 | 07 §34 vs CAND-07-J | Runtime del website: imagen Next standalone vs export estático | ABIERTA |
| DL-008 | WP-01 · 2026-09-18 | 07 §36 | La sincronización del Blueprint despliega sin esperar a la CI | ABIERTA |
| DL-009 | WP-02 · 2026-09-18 | 06 §5.5/§5.12 · 05 UC-P25 · 09v8 | Perfil propio sin campos aprobados | **DECIDIDA E IMPLEMENTADA** 2026-10-15 · opción B, con un solo campo: el nombre visible, optativo, con versiones desde que la persona lo declara; API-ACC-06 (#159, integrada en `main` el 2026-10-16, `4f10121`) |
| DL-010 | WP-02 · 2026-09-18 | 09v8 ACC-01 · 08 §24.5 | El registro distingue identificador nuevo de existente (201/409) | ABIERTA |
| DL-011 | WP-02 · 2026-09-18 | 06 INV-06-24, REG-06-19 · 08 §16 | Unicidad global del identificador, incluye cuentas cerradas | ABIERTA |
| DL-012 | WP-02 · 2026-09-18 | 07 §43-bis · 08 §26 · 09v8 ACC-02 | Sesión: formato, transporte, TTL y renovación | **DECIDIDA** 2026-10-03 · sin renovación; en la APK, el token en el almacenamiento seguro hasta que vence (#136, integrada en `main` el 2026-10-03 con la candidata 0.13.2, `2f0c140`, y publicada en la APK 0.13.2) |
| DL-013 | WP-02 · 2026-09-18 | 08 §24.2 | No hay política de contraseñas en el legajo | ABIERTA |
| DL-014 | WP-02 · 2026-09-18 | 09v8 ACC-02 · 09:230 · 04 RF-006 | Neutralidad del login: tolerancia de tiempo y cuentas no operativas | ABIERTA |
| DL-015 | WP-02 · 2026-09-18 | 08 §24.5, §38 · 09v12 | Rate limiting con umbrales provisionales | ABIERTA |
| DL-016 | WP-02 · 2026-09-18 | 09v12 ACC-P1-03/04 · 06 §5.7.4 | Cierre síncrono; ACC-P1-04; forma del contrato de cierre | ABIERTA |
| DL-017 | WP-02 · 2026-09-18 | 09v12 · 09v7 T14 · 08:487 | Step-up del cierre sin MFA | ABIERTA |
| DL-018 | WP-02 · 2026-09-18 | 11A TEST-AUTH-013 | «El cierre finaliza vínculos» no es demostrable sin vínculos | **CERRADA** (WP-03, CI de main `08cdd08`) |
| DL-019 | WP-02 · 2026-09-18 | 08 R-01/R-02/R-03, §17-18 · 06 REG-06-24 | Supresión del hash al cierre y retención posterior | ABIERTA |
| DL-020 | WP-02 · 2026-09-18 | 06 §5.7.4 · 05 · 09 | Suspensión y restablecimiento sin UC ni operación | ABIERTA |
| DL-021 | WP-02 · 2026-09-18 | 08 §12.2/§12.4 · 06 §5.4.2 | Actos A1/A2 y datos del alta fuera del modelo del 06 | ABIERTA |
| DL-022 | WP-02 · 2026-09-18 | 08 §12.2 · 05 UC-I11 · 09v7 T12 | Canal o superficie sin campo contractual | ABIERTA |
| DL-023 | WP-02 · 2026-09-18 | 08 §24.3, §24.7 · 04 RF-001 | Alta por invitación y declaración de mayoría de edad | **IMPLEMENTADA** 2026-10-16 · la invitación (DL-136) y la declaración de mayoría de edad en toda alta (DL-138), con su casilla en la web y la APK (`wp-acceso-google`, integrada en `main` el 2026-10-16, #176, `4a546cb`); falta el procedimiento ante un menor descubierto (08 §24.7 c) |
| DL-024 | WP-02 · 2026-09-18 | 10-B02 · 10-ADD · 10-B01 | Desvíos de copy y de UI | ABIERTA |
| DL-025 | WP-02 · 2026-09-18 | 05:1021 · 10-B01 | Superficie web del asesorado | ABIERTA |
| DL-026 | WP-02 · 2026-09-18 | 09:253-262 · 09v7 T07 · 09v8 | Idempotencia y códigos no definidos | ABIERTA |
| DL-027 | WP-02 · 2026-09-18 | 11A · 12 · 05:14230 | Oráculos de prueba ausentes en 11A y traza de UC-P26 | ABIERTA |
| DL-028 | WP-02 · 2026-09-18 | 08 R-08-05, §42-1 | Textos A1, A2, A3 y consecuencias del cierre: sintéticos | ABIERTA |
| DL-029 | WP-02 · 2026-09-19 | 09v8 ACC-03 · 09v7 T14 | Logout idempotente frente a AuthN SESSION | ABIERTA |
| DL-030 | WP-02 · 2026-09-19 | 07 CAND-07-J C · 08 §12.2, §38 | Detrás del rewrite del website, la API no ve la IP del cliente | **DECIDIDA E IMPLEMENTADA** 2026-09-19 · opción B, desvío fundamentado de 07 CAND-07-J C · verificada en `test` · solo falta que el 07 la incorpore |
| DL-031 | WP-03 · 2026-09-19 | 09v11 §15 · 09:2654-2668 · brief WP-03 | Recurso protegido para demostrar el acceso sin dominios de salud | **CERRADA** 2026-09-24 · opción A · condición de cierre cumplida en la consolidación (PR #70) |
| DL-032 | WP-03 · 2026-09-19 | 04:317 · 06:3183-3191 · 08:601, 08:406 · 09:2625-2639 | Las siete dimensiones del PDP y el lugar de A3 | **DECIDIDA** 2026-09-19 · Dirección aceptó el provisorio (opción A) |
| DL-033 | WP-03 · 2026-09-19 | 06:3105-3111 · 04:342, 04:345 · 05:3644 · 09v8:1395-1494 · CONV-06-03 | Máquinas del §7: actor habilitado, motivo y eventos | **DECIDIDA** 2026-09-19 · Dirección aceptó el provisorio (opción A) |
| DL-034 | WP-03 · 2026-09-19 | 06:3014, 06:3091-3093 · 09v8:1267-1270, 1398 | `relationshipId` del 09 frente al Vínculo multialcance del 06 | **DECIDIDA** 2026-09-19 · Dirección aceptó el provisorio (opción A) |
| DL-035 | WP-03 · 2026-09-19 | 09v8:1127-1130 · 10-B04:188 · RF-051 | Cómo identifica el profesional al asesorado | ABIERTA |
| DL-036 | WP-03 · 2026-09-19 | 06 §6.8 · REG-06-33 · 09v8 PRO-09…13 · 08:887 | Verificación y habilitación mínimas sin operación viable | ABIERTA |
| DL-037 | WP-03 · 2026-09-19 | 06:3035-3040 · REG-06-49 · 09v8:1165-1176, 1960 · 09:853 | Solicitud: caducidad sin plazo, invalidación y respuesta al duplicado | ABIERTA |
| DL-038 | WP-03 · 2026-09-19 | 06:3170-3175 · REG-06-50 · 09v8:1570-1660 · 09:2437-2519 | B2: nueva versión y reotorgamiento sin contrato | ABIERTA |
| DL-039 | WP-03 · 2026-09-19 | 06:251, 06:262 · 09v8:1518-1562, 1962 · 08:307, 08:368, 08:374 | Finalidad y categorías pertinentes sin catálogo | **SIMPLIFICACIÓN DECLARADA** 2026-09-19 · consentimiento por alcance y finalidad; categorías especificadas y no implementadas |
| DL-040 | WP-03 · 2026-09-19 | 09v8:161-170, 1523-1526 · 11A:196 · DL-009 | Nombre visible de las partes sin campos de perfil aprobados | **DECIDIDA E IMPLEMENTADA** 2026-10-15 · el profesional ve el nombre visible del asesorado mientras el vínculo está vigente; si no, la referencia neutral (#159, integrada en `main` el 2026-10-16, `4f10121`) |
| DL-041 | WP-03 · 2026-09-19 | 10-B01:645-663, 1019-1031, 1310-1319 · brief WP-03 | El profesional sin Cartera | ABIERTA |
| DL-042 | WP-03 · 2026-09-19 | DV-05 (DV05.md:1116-1133) · brief WP-03 | Casos adversariales de DV-05 que dependen de dominios | **CERRADA** 2026-09-20 · condición de cierre cumplida: el 8 y el 7 nutricional, en WP-04; el 6, el 10 y el 7 de mediciones, en WP-05, en CI y en vivo contra `test` (API 0.5.1, `4e5503f`) |
| DL-043 | WP-03 · 2026-09-19 | 09v8:1161-1163, 1208-1220, 1309-1311, 1389, 1447-1490, 1764-1778 | Contratos de REL con forma no definida en el 09 | ABIERTA |
| DL-044 | WP-03 · 2026-09-19 | 08 §13 · 08 §14.1 · 09v8:1385-1391 | Qué ve el profesional de un vínculo finalizado | **DECIDIDA** 2026-09-19 · Dirección aceptó el provisorio (opción B) |
| DL-045 | WP-03 · 2026-09-19 | 05:2840-2845 (UC-P04 V02) · 06 §7.3.2 · INV-06-52 | Solicitud iniciada por el asesorado: el profesional no acepta | **DECIDIDA** 2026-09-19 · Dirección aceptó el provisorio (opción A) |
| DL-046 | WP-04 · 2026-09-19 | 09v9:201-205, 513-562 · 06:4136-4137 (T-06-28/29) | `planId` del 09: Plan o Versión de plan | ABIERTA |
| DL-047 | WP-04 · 2026-09-19 | 05:5869-5873 (UC-P10 V07) · B05:1325-1339 (CAND-NUT-D) · 09v9:476-499 | Versión sucesora fuera de una revisión sin operación en el 09 | ABIERTA |
| DL-048 | WP-04 · 2026-09-19 | 04:360-367 · 06:4183-4201, 4421-4429 · 09v9:158, 345 · B05:229 | Contenido de la evaluación nutricional sin campos definidos | ABIERTA |
| DL-049 | WP-04 · 2026-09-19 | 06:4368-4394, 4447, 4566 · CONS:564-628 · 09v9:680, 1135 · B05:768-782 | Ingesta prescripta: ocurrencia planificada, clave de unicidad y día tipo en «Hoy» | ABIERTA |
| DL-050 | WP-04 · 2026-09-19 | 09v9:762 · CONS:641-672 · 05:719 (UC-E02) | Corregir una ingesta prescripta: sin operación ni UC | **RESUELTA** 2026-10-05 por DL-121 (opción B, encargo de Dirección), integrada en `main` el 2026-10-06 (#146, `d727226`) |
| DL-051 | WP-04 · 2026-09-19 | 06:3667, 3751-3769, 3961 · 04:681-686 (RF-066 P1) · 05:6053 | Capacidad sin actor que la configure | ABIERTA |
| DL-052 | WP-04 · 2026-09-19 | 06:4405-4411, 5940-5949 · 05:7556, 7564, 7595 · 09v9:925, 938 | Efectos de aplicar AJUSTAR, SUSTITUIR y CAMBIAR_OBJETIVO | ABIERTA |
| DL-053 | WP-04 · 2026-09-19 | 04:446, 04:1141 · 11A:213 · 06:3504, 3612-3619, 7714 | Q-007: abierta en el 04 y el 11A, resuelta en el 06 | ABIERTA |
| DL-054 | WP-04 · 2026-09-19 | 05:7117, 7075-7094 · 06:5967-5982 · brief WP-04 | Pendiente de revisión y timeline sin Cartera | ABIERTA |
| DL-055 | WP-04 · 2026-09-19 | 09v9:158, 175-179, 601-644, 671, 804-806, 862 · CONS:655 | Contratos NUT con forma no definida en el 09 | ABIERTA |
| DL-056 | WP-04 · 2026-09-19 | 04:378-385 (RF-028) · 05:5777, 5921 · brief WP-04 | RF-028 (Open Food Facts), P0 de compromiso académico, sin paquete asignado | **CERRADA** 2026-09-25 · opción A cumplida: RF-028 quedó en WP-08, integrado en `main` con #72 (`e83245d`); la búsqueda por texto sigue en DL-098 |
| DL-057 | WP-04 · 2026-09-20 | 08:145, 08:197-198, 08:215 · 06:4274-4282 (REG-06-102) · 04:463 (RF-025) | Datos nutricionales de otro profesional del mismo alcance | ABIERTA |
| DL-058 | WP-05 · 2026-09-20 | 06:8941-8986 · 04:6, 04:17 · 08:1703-1706 · 10-B10-07:10-12 | El núcleo operable de antropometría vive en material declarado «NO APROBADO» | **DECIDIDA** 2026-09-20 · opción A, por delegación de Dirección en el ejecutor |
| DL-059 | WP-05 · 2026-09-20 | DV-05:1127 · 05:10879-10881 · 09v16:1959-1974 · 11A:581 | Qué responde la segunda anulación de la misma medición | **DECIDIDA** 2026-09-20 · opción A, por delegación de Dirección en el ejecutor |
| DL-060 | WP-05 · 2026-09-20 | 08:200 · 08:304 · 08:603 · 08:1335 | Sin fila de pertinencia para antropometría, y «ausencia de fila: Deny» | **DECIDIDA** 2026-09-20 · opción A, por delegación de Dirección en el ejecutor |
| DL-061 | WP-05 · 2026-09-20 | 09v11:272 · 09v11:202-216 · 09v16 (grep `frmv_`: 0) | `formulaVersionId` obligatorio en el derivado y sin operación que lo descubra | **DECIDIDA** 2026-09-20 · opción A · la regla versionada del método cumple el rol |
| DL-062 | WP-05 · 2026-09-20 | 09v11:309-332 · 09v16:1980-2000 · 06:6507 | `preparationReference` obligatorio en la importación, sin entidad ni API | **DECIDIDA** 2026-09-20 · opción A · el flujo va al paquete de integraciones |
| DL-063 | WP-05 · 2026-09-20 | 08:1368, 08:1374, 08:1482, 08:1497 (R-18) | El borrador antropométrico no tiene plazo de expiración declarado | **DECIDIDA** 2026-09-20 · opción A · el parámetro sigue pendiente de fijar antes del primer dato real |
| DL-064 | WP-05 · 2026-09-20 | 06:6350-6359 · 06:6513 · 09v11:664-706 · 10-B10-07:1051-1062 | La «evaluación de compatibilidad» es obligatoria y no está modelada como objeto | **DECIDIDA** 2026-09-20 · opción A · metadato calculado por tramo |
| DL-065 | WP-05 · 2026-09-20 | 11A:573-587 · 11A:155-169 · DV-05:1144 | Siete de los once TEST-ANT son solo un título de una línea | **DECIDIDA** 2026-09-20 · opción A · los siete oráculos están escritos en `docs/paquetes/WP-05-ORACULOS.md` y pasan (#47, `3b9f50c`); se cierra cuando el 11A los incorpore |
| DL-066 | WP-05 · 2026-09-20 | DV-05:1131 · 08:1330-1341 · 09v16:1764-1775 | El adversarial 10 no tiene test que pruebe el borrador **de otro profesional** | **DECIDIDA** 2026-09-20 · opción A · oráculo derivado TEST-ANT-012 |
| DL-067 | WP-05 · 2026-09-20 | DV-05:1128 · 11A:540, 584, 625 · 06:6388-6398 | El adversarial 7 de mediciones no tiene ID de test asignado | **DECIDIDA** 2026-09-20 · opción A · TEST-ANT-009 y TEST-ANT-010 |
| DL-068 | WP-05 · 2026-09-20 | 08:200, 08:1332, 08:1385, 08:1525 · 09v11:388-400 | Nadie define quién autoriza **crear** y **registrar** la evaluación | **DECIDIDA** 2026-09-20 · opción A · misma lista que la retoma del borrador |
| DL-069 | WP-05 · 2026-09-20 | 09v11:534-538, 563-569, 726-748 | Objetos `{}` vacíos en los contratos de lectura de ANT-03, ANT-04 y ANT-06 | **DECIDIDA** 2026-09-20 · opción A · forma mínima definida y publicada |
| DL-070 | WP-05 · 2026-09-20 | 09v11:713-757 · 04:583 | La evolución devuelve un bloque por métrica y el 09 declara una métrica por respuesta | **DECIDIDA** 2026-09-20 · opción A · se mantiene el array de métricas |
| DL-071 | WP-05 · 2026-09-20 | 09v11:592-605, 664 | ANT-05 no acepta el lote de correcciones ni los metadatos reconstruibles que el 09 admite | **DECIDIDA** 2026-09-20 · opción A · de a una; el lote cuando haya más de un tipo |
| DL-072 | WP-05 · 2026-09-20 | 09v11:336-339 | ANT-01 filtra por `kind` y el 09 declara `status` | **DECIDIDA E IMPLEMENTADA** 2026-09-20 · opción A · `status` sumado, derivado de la cadena de versiones, y `kind` conservado (#47, `3b9f50c`) |
| DL-073 | WP-05 · 2026-09-20 | 10-B10-07 · `direccion/UI-ANTROPOMETRIA.md` | El 10 declara la carga en formulario y Dirección pide la carga sobre la figura | **CERRADA** 2026-09-24 · opción A, en el tramo D de `docs/paquetes/WP-IDENTIDAD-VISUAL.md` |
| DL-074 | WP-06 · 2026-09-21 | 05:109-113 · 05:9969 · B10-06:8-10 | El núcleo operable de entrenamiento vive en material no aprobado | **DECIDIDA** 2026-09-21 · opción A, como DL-058 |
| DL-075 | WP-06 · 2026-09-21 | 11A:562-571 · 11A:151-169 · DV-05:1137-1148 | Los seis TEST-TRN son títulos de una línea, y entrenamiento no figura en la matriz de DV-05 | **DECIDIDA** 2026-09-21 · opción A · se escriben los seis oráculos |
| DL-076 | WP-06 · 2026-09-21 | 05:9174 · 05:9318-9319 · 08:421 | Quién puede corregir una ejecución de entrenamiento | ABIERTA |
| DL-077 | WP-06 · 2026-09-21 | 06:5225 · 06:5235 | «Ocurrencia planificada» nunca se define estructuralmente | ABIERTA |
| DL-078 | WP-06 · 2026-09-21 | 09v10:924 · 09v10:886 · 09v10:188-189, 915 | No hay operación para llegar a una ocurrencia que no sea la de hoy | **DECIDIDA** 2026-09-21 · opción A · se suma la operación |
| DL-079 | WP-06 · 2026-09-21 | 09v10:1053, 1089 · 09v10:888 | `prescriptionId` es obligatorio al registrar ejecución y no se puede descubrir | ABIERTA |
| DL-080 | WP-06 · 2026-09-21 | 09v10:549, 612, 328, 330, 1092, 1095, 1244, 1323, 406 | Once objetos `{}` en requests de escritura de entrenamiento | ABIERTA |
| DL-081 | WP-06 · 2026-09-21 | 06:5614-5632 · 06:80, 4103 · 09v12:326-332 | Las 17 zonas musculares no tienen operación de descubrimiento, y DEC-047 no está en el repositorio | **CERRADA** 2026-11-02 por pedido de Dirección · las 17 zonas con los nombres e identificadores del set de capas de Dirección, API-ZON-01 y las zonas de cada ejercicio con su rol (WP-CATALOGO-VISUAL, rama `wp-catalogo-visual`, #225, integrada en `main` el 2026-11-02 con #229, `91a894c`, y desplegada en `test`); DEC-047 sigue fuera del repositorio |
| DL-082 | WP-06 · 2026-09-21 | 06:4651-4663 · 06:4958-4965 · 06:226 | No existe una regla equivalente a REG-06-125 para entrenamiento | ABIERTA |
| DL-083 | WP-06 · 2026-09-21 | 08:238-246 · 08:304 · 08:291-293 | La matriz de pertinencia del 08 §11-bis no está instanciada para ENTRENAMIENTO | ABIERTA |
| DL-084 | WP-06 · 2026-09-21 | DV-05:1128-1129 · DL-042 | Las variantes de entrenamiento de los adversariales 7 y 8 no tienen ID de test y nunca se ejecutaron | **RESUELTA** 2026-09-21 con el provisorio (opción A) · las variantes de entrenamiento del 7 y del 8 pasan en CI y en vivo contra `test` (API 0.6.0, `c50fdd9`; evidencia en #56) |
| DL-085 | WP-06 · 2026-09-21 | B10-06:46, 773-776 · B10-10:53, 457-461 | Tres vocabularios para la misma distinción entre lo planificado y lo ejecutado | ABIERTA |
| DL-086 | WP-06 · 2026-09-21 | 04:482, 378 · 04:1144 · 04:1130 · DL-056 | wger, Open Food Facts y el compromiso de dos APIs externas | **CERRADA** 2026-09-25 · el compromiso se cumplió con WP-08: Open Food Facts y wger, integrados en `main` con #72 (`e83245d`) después de que Dirección confirmara la cobertura del acta, y en la APK 0.10.0 (ver el cierre en la entrada) |
| DL-087 | WP-06 · 2026-09-21 | 04:511 · 04:681-689 · DL-051 | RF-041 es P0 y su criterio de aceptación depende de RF-066, que es P1 | ABIERTA |
| DL-088 | WP-06 · 2026-09-21 | 09v10 completo · DL-080 | Las formas que el contrato de entrenamiento no fija, decididas al escribirlo | ABIERTA |
| DL-089 | WP-06 · 2026-09-21 | 08:199 · 08:58 · 05:8944 | Revocado el consentimiento, el asesorado deja de ver su propia historia de entrenamiento | **CERRADA** 2026-09-24 · opción A (PR #67) |
| DL-090 | WP-06 · 2026-09-21 | 04:266-275 · B10-06:149-177 · adenda B10 v0.5:1290-1310 | RF-071 es P0 y ningún paquete lo tenía | **CERRADA** 2026-09-22 · WP-07 (PRs #58 a #65) |
| DL-091 | WP-06 · 2026-09-21 | B10-06:1145-1148 · B10-10:36, 164-165, 376 | Cuatro patrones de pantalla corregidos en entrenamiento y no en nutrición ni antropometría | **CERRADA** 2026-09-24 · opción A (PRs #66, #68, #69) |
| DL-092 | WP-07 · 2026-09-21 | 04:1176, 1297-1313 · 05 · 06 §20 · 08 §56 · 09 v0.16.1 · 10 Adenda v0.5 | El núcleo operable de RF-071 vive en seis documentos «NO APROBADO» | **DECIDIDA** 2026-09-21 · opción A |
| DL-093 | WP-07 · 2026-09-21 | 06:8524-8529 (REG-06-210) · 09:1610-1618 | La Solicitud de formulario queda con dos estados, sin cancelar ni rechazar | **DECIDIDA E IMPLEMENTADA** 2026-09-21 · el estado no se guarda: sale de la respuesta, que es una sola y de solo agregar, en la base (#60) y en la API (#61) |
| DL-094 | WP-07 · 2026-09-21 | 11A:604-610 · 11A:194, 348-349 | Los siete TEST-FRM eran títulos de una línea | **CERRADA** 2026-09-22 · escritos en `docs/paquetes/WP-07-ORACULOS.md` |
| DL-095 | WP-07 · 2026-09-22 | 09v16.1 §22.1-§22.8 · 08 §11-bis | Contratos de FRM con forma no definida en el 09 | ABIERTA |
| DL-096 | Consolidación · 2026-09-24 | 08:199 · 08:58 · DL-089 · 09v10 TRN-08/09/19 | La APK no muestra la historia de entrenamiento que DL-089 le garantiza al asesorado | **CERRADA** 2026-09-27 · verificada en dispositivo con la APK 0.11.3 |
| DL-097 | WP-08 · 2026-09-24 | 09v12 §5-§7 (09v12:184-188, 360-364, 369, 390) | Las formas de la importación controlada que el 09 no fija | ABIERTA (hallada al implementar) |
| DL-098 | WP-08 · 2026-09-24 | 09v12:190 · B10-05 §19 · B10-06 §22 | La búsqueda por texto en los proveedores no tiene contrato | ABIERTA |
| DL-099 | WP-08 · 2026-09-24 | 04 RF-060 (04:701-708) · 08 licencias | La procedencia externa llega hasta la elección, no hasta el ítem del plan | ABIERTA (hallada en la revisión de calidad) |
| DL-100 | PF-01/02 · 2026-09-27 | B10-06 §4 (CAND-10-TRN-A) · 04 RF-071 · WP-07 | Plantilla «Antecedentes para entrenamiento» con seis conceptos | **DECIDIDA** 2026-09-27 · ratificada tal cual. La precarga de esas seis desde Entrenamiento queda reemplazada por DL-165 D-29 (2026-11-06): llega el formulario completo |
| DL-101 | PF-01/02 · 2026-09-27 | 09v16.1 §22 · DL-095 | Los campos NUMBER aceptaban cualquier número | **DECIDIDA** 2026-09-27 · mínimo, máximo y entero |
| DL-102 | PF-01/02 · 2026-09-27 | 09v10 TRN-01 · CA-FOR-04 del plan | La evaluación de entrenamiento no puede citar respuestas de forma verificable | **DECIDIDA** 2026-09-27 · referencias verificadas (opción A) |
| DL-103 | PF-01/02 · 2026-09-27 | Plan Funcional §12.3 · DEC-04 | Alcance del primer incremento de contexto | **DECIDIDA** 2026-09-27 · solo entrenamiento, equipamiento en texto |
| DL-104 | PF-01/02 · 2026-09-28 | DL-101 · 09v16.1 §22.7/§22.8 · auditoría del PR #100 | Un valor fuera de rango en un formulario no le dice a la persona qué corregir | EN CURSO (opción A integrada y publicada en la APK 0.12.0; falta la validación de Dirección en el teléfono) |
| DL-105 | PF-03 · 2026-09-28 | 04 RF-040/042/045 · 05 UC-P17 · ficha PF-03 (PF03-D-1) | La APK no muestra lo que el profesional planificó, y la web no lo compara con lo registrado | **DECIDIDA** 2026-09-28 · incremento 1 «Lo planificado, visible y comparable», con el contrato actual |
| DL-106 | PF-03 · 2026-09-29 | 06 REG-06-131/132 · 09v10 TRN-15 a 20 · orden de Dirección del 2026-09-29 (comparación visual) | Una serie planificada que falta en un registro por serie no se puede declarar como no realizada | ABIERTA · la comparación la muestra como «sin dato» (provisorio, del lado que no inventa) |
| DL-107 | PF-07 · 2026-09-30 | REG-06-145/150 · B10-08 §8.4 · 10-B04:1171-1176 · ficha `docs/propuestas/PF-07_vista-de-cartera.md` | El profesional no tiene una vista de cartera: entra asesorado por asesorado sin saber a quién mirar hoy | **DECIDIDA** 2026-09-30 · API-DSH-04 «Pendientes», los siete tipos, ventana de 7 días, actividad solo como dato, orden fijo, arriba de «Tus asesorados» · implementada en #120 |
| DL-108 | Plantillas · 2026-09-30 | DL-047 · RF-060 · INV-06-109 · ficha `docs/propuestas/PLANTILLAS-DEL-PROFESIONAL_ficha.md` | Todo plan empieza en blanco o desde el plan anterior de la misma persona: no hay reutilización entre asesorados | **DECIDIDA** 2026-09-30 (D-1, D-2, D-3, D-5) · implementada en #121 (entrenamiento y comidas), **integrada** en `main` el 2026-09-30 (`d2405ce`) y desplegada en `test` |
| DL-109 | PF-09 · 2026-09-30 | ficha «Plantillas del profesional» (mejora C «Mis habituales») · DL-108 · 06 REG-06-111 | Lo que el profesional repite de a pedazos (un ejercicio, un alimento, una sesión, una comida) se vuelve a buscar y a escribir en cada plan | **DECIDIDA** 2026-09-30 · «Mis habituales»: elementos y bloques; reguardar con el mismo nombre reemplaza, con aviso · implementada en #122 |
| DL-110 | Crítica de negocio · 2026-09-30 | REG-06-209 · UC-P32 · WP-07 D-D · T-06-33 · UC-P19 · DIR-10-MET-A · REG-06-151/157/162/168 | Formularios propios (mejora D) y protocolos propios de antropometría (mejora E) | **DECIDIDA** 2026-09-30 · D postergada (exclusión de P0 vigente); E: catálogo real de BE, sin protocolos ni fórmulas del profesional; contenido pendiente de Dirección |
| DL-111 | Pedido de Dirección · 2026-09-30 | DL-110 · DL-073 · 06 REG-06-156/157/162/203/204/205 · RF-048/049 · TEST-PRJ-009 | El catálogo antropométrico real (perfil completo y 40 fórmulas con fuente), la lámina del compositor en el website y la figura con los resultados en la APK | **IMPLEMENTADA, A RATIFICAR** 2026-10-01 · decisiones del ejecutor: sitios de la ficha, métodos por sexo, edad como dato de la toma, una métrica por familia, resultados en la evolución sin cambiar su forma |
| DL-112 | Pedido de Dirección · 2026-10-01 | DL-111 · 06 REG-06-205 · RF-048 · DL-072 (especificaciones de solo agregar) | El catálogo ofrece demasiados métodos para elegir: 40 métodos, 28 resultados | **DECIDIDA** 2026-10-01 (la purga) · la lista la armó el ejecutor, A RATIFICAR · 21 vigentes, 23 retirados y 4 nuevos; lo calculado sigue en la historia |
| DL-113 | Pedido de Dirección · 2026-10-01 | B10-10 · RNF-ACC-001 · TEST-PRJ-009 · 06 REG-06-156/158 · DL-111 | Mucho texto a la vista, avisos fuera de la vista en el teléfono, la APK sin navegación fija y pliegues del catálogo fuera de la figura | **IMPLEMENTADA, A RATIFICAR** 2026-10-01 · pulido y corrección de los puntos anatómicos 2026-10-02 · guía `docs/ux/GUIA-UX-UI.md` · falta la prueba de Dirección en el teléfono |
| DL-114 | CI del PR #128 · 2026-10-01 | WP-01 §2 (auditoría de dependencias: falla con altos o críticos) | Un aviso alto sin versión corregida (node-forge, GHSA-86w9-cpqp-85rv) en la CLI de Expo bloquea toda integración, también `main` | **RENOVADA** por Dirección el 2026-10-24 hasta el 2026-11-30 (#208, `82da4d9`) · braces (GHSA-vfj7-8cjw-p6xm) retirada: GitHub retiró el aviso · el zod 3 de la CLI de Expo (GHSA-mrhx-c7xc-m3w5) y node-forge (GHSA-86w9-cpqp-85rv), solo en `@be/mobile`, con la procedencia comprobada en cada auditoría y fuera del bundle de Android · vencían el 2026-12-01 00:00 UTC (21:00 ART del 30/11) · **RETIRADAS LAS DOS** el 2026-11-11 con UF-12 de WP-USO-FINAL (UF-D13, ratificada por Dirección ese día), en el PR #253 sin integrar: node-forge pasa a la 1.4.3, fuera del aviso, y la CLI de Expo 57.0.33 (SDK 57) ya no pide zod; sin excepciones, la auditoría no vence · **DECLARADA** por Dirección el 2026-11-18: picomatch (GHSA-fc5q-39xc-vjpf, ReDoS, sin versión corregida), en `@be/api` y `@be/mobile`, **vence el 2026-12-15** |
| DL-115 | Matriz de DV-05 · 2026-10-02 | 08:406 (08 §13) · DL-089 · TEST-AUTH-003 · TEST-AUTH-004 | Revocado el A3, el titular sigue leyendo su evolución antropométrica (API-ANT-06-PROPIA) y el detalle de sus formularios con la respuesta (API-FRM-05). Nutrición y entrenamiento sí lo cortan | **DECIDIDA** 2026-10-02 · opción A · implementada en la rama `fix/a3-titular-antropometria-formularios` (#133), integrada en `main` el 2026-10-03 con la candidata 0.13.2 (#140, `2f0c140`) y publicada en la APK 0.13.2 |
| DL-116 | Fichas de perfil y administración · 2026-10-02 | 09 v0.11 §16 (API-DSH-04, línea temporal) · DL-107 | `openapi.ts` usa API-DSH-04 para «Pendientes» (`GET /me/portfolio`), y en el 09 ese ID es la línea temporal, que no está implementada | **ABIERTA** 2026-10-02 · severidad media (trazabilidad) · espera la decisión de Dirección · la solución preparada (opción A, API-CAR-01) está en `main` desde el 2026-10-03 (#135, con la candidata 0.13.2, `2f0c140`) |
| DL-117 | Decisión de Dirección · 2026-10-04 | B10-10 §9 · 08 §33 · DL-113 · DL-049 · DL-077 · DL-115 | La APK no tiene un Inicio que reúna lo disponible de los módulos, y Cuenta ocupa un lugar de la barra | **DECIDIDA** 2026-10-04 · Inicio personal y barra Inicio, Nutrición, Entrenamiento, Evolución, Información; Cuenta en el avatar. Implementación integrada en `main` el 2026-10-06 (#146, `d727226`) |
| DL-118 | Decisión de Dirección · 2026-10-05 | DL-117 · DL-111 · DL-113 · REG-06-162/165/166 · TEST-PRJ-009 | «Mi evolución» de la APK tiene cuatro vistas con mucho desplazamiento, gráficos ilegibles y vistas vacías; la lectura del asesorado es más técnica de lo necesario | **DECIDIDA** 2026-10-05 · tres vistas (Mapa corporal, Progreso por Torso y Piernas, Indicadores); Comparar sale como apartado móvil. Implementación integrada en `main` el 2026-10-06 (#146, `d727226`) |
| DL-119 | Encargo de Dirección · 2026-10-05 | REG-06-135 (inciso 2) · 06:4228-4394, 4554-4621 · RF-027 | Recetas como preparaciones propias del profesional, catálogo de referencia USDA y método de cálculo de energía y macros | **DECIDIDA** 2026-10-05 · familia REC, método `SUM_SOURCE_PER_100G_V1`. **IMPLEMENTADA** el 2026-10-06 en `wp-nutricion-recetas` (#147) y **probada localmente**. **Integrada** en `main` el 2026-10-06 (#146, `d727226`) y en las APK candidatas desde la 0.15.0-candidata.1; validada en parte en el teléfono el 7 y el 8/10 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`) |
| DL-120 | Encargo de Dirección · 2026-10-05 | 08 §21 (08:519-531, 395, 451) · 07 §25 (07:939-965) · 09v12 §24 · 09v9 §28 · REG-06-133 · T-06-65 | Medios privados activados en el MVP sintético; almacenamiento en PostgreSQL detrás de una interfaz, en lugar de S3 | **DECIDIDA** 2026-10-05 la activación, con persistencia en la base existente. **IMPLEMENTADA** el 2026-10-06 en `wp-nutricion-recetas` y **probada localmente**. **Integrada** en `main` el 2026-10-06 (#146, `d727226`) y en las APK candidatas desde la 0.15.0-candidata.1; validada en parte en el teléfono el 7 y el 8/10 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`). Para la demo sigue PostgreSQL (decisión del 2026-10-06), y S3 (07 §25) queda abierto. **Pendiente normativo aislado:** el acto `EVIDENCIA_VISUAL` (08 §12.4) tiene desde el precierre del 2026-10-06 un texto **propuesto**, su flujo y su mapeo a MED-01 y MED-03, sin activar (DL-125) |
| DL-121 | Encargo de Dirección · 2026-10-05 | DL-049 · DL-050 · 06:1422-1462 · CONS:564-630 | Registro v2 de comidas: estado de las cantidades, anulación y rectificación del titular, y clave natural con secuencia | **DECIDIDA** 2026-10-05 · familia ING, endpoints nuevos. Resuelve DL-050; lo que lee la APK instalada no cambia. **IMPLEMENTADA** el 2026-10-06 en `wp-nutricion-recetas` y **probada localmente**. **Integrada** en `main` el 2026-10-06 (#146, `d727226`) y en las APK candidatas desde la 0.15.0-candidata.1; validada en parte en el teléfono el 7 y el 8/10 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`). Decidido el 2026-10-06: una entrada efectiva por comida y fecha; en el contraste, fuera de la prescripción y con los dos hechos dichos |
| DL-122 | Encargo de Dirección · 2026-10-06 | REG-06-111, 112, 128 · 09v10 §5-§6 · PF03-D-2 · DL-105 | Objetivos efectivos por serie: RIR, carga sugerida y descanso con herencia, y base de la carga y de las repeticiones | **DECIDIDA** 2026-10-06 por el encargo · familia SER, lecturas nuevas; lo que lee la APK 0.13.2 no cambia. **IMPLEMENTADA** el 2026-10-06 en `wp-entrenamiento-series` y **probada localmente**, con la CI en verde. **Integrada** en `main` el 2026-10-06 (#146, `d727226`); pendiente en el teléfono. Precierre del 2026-10-06 (§2): sin versión mínima, un plan que exige objetivos por serie no se activa ni se entrega a una app que no declare la capacidad (`X-BE-Capabilities`); la 0.13.2 y las candidatas reciben «no disponible». **IMPLEMENTADO y probado localmente** (integración y recorrido) |
| DL-123 | Encargo de Dirección · 2026-10-06 | REG-06-134, 135, 136 · 09v10 §9 · DL-120 | Imagen del ejercicio: medio `EXERCISE_REFERENCE`, asociación de solo agregar, licencia honesta, procedencia y revisión técnica | **DECIDIDA** 2026-10-06 por el encargo · familia EJE. **IMPLEMENTADA** el 2026-10-06 en `wp-entrenamiento-series` y **probada localmente** (las tres imágenes del paquete por el flujo real), con la CI en verde. **Integrada** en `main` el 2026-10-06 (#146, `d727226`). API-TRN-13 sigue con `didacticResources` vacío |
| DL-124 | Encargo de Dirección · 2026-10-06 | REG-06-130, 131 · paquete de Dirección (DECISIONES_Y_TIEMPOS) | Tiempos de la sesión como eventos idempotentes con calidad: medido, estimado, incompleto o sin dato | **DECIDIDA** 2026-10-06 por el encargo · familia TIE. **IMPLEMENTADA** el 2026-10-06 en `wp-entrenamiento-series` y **probada localmente** (el guion de tiempos del paquete, de punta a punta), con la CI en verde. **Integrada** en `main` el 2026-10-06 (#146, `d727226`). Pendiente en Android: pantalla bloqueada, muerte del proceso y reloj monotónico durante la suspensión. Precierre del 2026-10-06 (§1, §3, §4): estados honestos del guardado local, cifrado AES-256-GCM con la clave en el almacén seguro y fuera del respaldo de Android; reloj desde el arranque con su base en cada instante (`ELAPSED_SINCE_BOOT`). **IMPLEMENTADO**; Android pendiente |
| DL-125 | Encargo de Dirección · 2026-10-06 (precierre, §6) | 08 §12.2, §12.4 (08:386, 08:395), §13, §21 · 08:451 · DL-120 · DL-116 | El acto `EVIDENCIA_VISUAL` no tenía texto versionado, ni registro, ni lo exigían MED-01 y MED-03 | **PROPUESTA**, sin activar · texto versionado propuesto (`evidencia-visual-2026-10-propuesta`), acto registrable por alcance de Nutrición, familia propia EVI (API-EVI-01 a 04) y mapeo a MED-01 y MED-03 detrás de `BE_EVIDENCIA_VISUAL_EXIGIDA` (por defecto `false`). **Punto de aprobación pendiente:** Dirección aprueba el texto, con la validación jurídica, y decide activar la exigencia |
| DL-126 | Encargo de Dirección · 2026-10-08 (entorno profesional) | 09 v0.11 §18-§23 · B10-09 §15-§28 · 11A TEST-PRJ-001 · encargo §8-§13 | «Analizar» con hasta tres métricas sobre API-PRJ-01: el 09 define ocho proyecciones con resultado propio, y solo tres tienen una derivación definida en BE | **PROPUESTA** en `wp-dashboard-profesional`, integrada en `main` el 2026-10-16 (#153, `97b9da7`) · las 8 claves en el contrato; 3 derivadas con el cálculo canónico del dominio; 5 responden `INSUFFICIENT_INFORMATION` con `SPECIFICATION_PENDING`. Diccionario de métricas versionado |
| DL-127 | Encargo de Dirección · 2026-10-08 (entorno profesional) | 09 v0.11 §16 · B10-08 §11-§12 · T-06-24 · DL-054 · DL-116 | API-DSH-04 (línea de tiempo) sin implementar: fuentes, forma de la entrada y filtros que el 09 no fija | **PROPUESTA** en `wp-dashboard-profesional`, integrada en `main` el 2026-10-16 (#153, `97b9da7`) · ruta del 09; `occurredDate` para los hechos sin hora; extensiones de filtro `state`, `quality`, `planVersionId` y `exerciseId`; búsqueda en el cuerpo de API-DSH-04-BUSQUEDA (`POST …/timeline/search`), nunca en una URL |
| DL-128 | Encargo de Dirección · 2026-10-08 (entorno profesional) | encargo §8 y §16 («guardar una vista personal») · 09 sin operación · 08 (preferencias sin datos de salud) | Vistas de análisis guardadas e indicadores fijados del Resumen: no existen en el 09 ni en el modelo | **PROPUESTA** en `wp-dashboard-profesional`, integrada en `main` el 2026-10-16 (#153, `97b9da7`) · familia propia VAN (API-VAN-01 a 04), tabla aditiva `vista_de_analisis` con configuración sin datos de salud; los permisos se revalidan al abrir |
| DL-129 | Encargo de Dirección · 2026-10-09 (comprensión profesional) | 09 v0.11 §15-§16, §19-§20 · B10-08 §8, §10-§12 · DL-126 · DL-127 · DL-128 · encargo §3-§9 | Comprender, investigar y actuar: el 09 no tiene «desde la última revisión», etapas de planificación ni preguntas profesionales | **PROPUESTA** en `wp-dashboard-comprension`, integrada en `main` el 2026-10-16 (#154, `f481dd3`) · extensiones aditivas de lectura (DSH-03, DSH-04 `since`, PRJ-01) y reglas del dominio (síntesis, etapas, preguntas); API-ANT-06 y las APK sin cambios |
| DL-130 | Encargo de Dirección · 2026-10-09 (§3.C) | 09v9:648-654 (API-NUT-13) · 09v10:838-854 (API-TRN-13) · DL-127 | La búsqueda en los catálogos de alimentos y ejercicios lleva el texto en la URL | **PROPUESTA** en `wp-dashboard-comprension`, integrada en `main` el 2026-10-16 (#154, `f481dd3`) · variantes `API-NUT-13-BUSQUEDA` y `API-TRN-13-BUSQUEDA` (POST con el texto en el cuerpo); el GET se conserva con su contrato |
| DL-131 | Decisión de Dirección · 2026-10-12 (WP-ESCRITORIO-AREAS, F-05) | 09v16.1:1518-1528 (API-FRM-03, precondiciones) · 05:15096-15105 (§13.6.7) · 05 §13.6.8 (pasos 6 a 8) · DL-100 | Al elegir un formulario en «Pedir información», el website no traía ninguna pregunta marcada: había que marcarlas de a una. La implementación de WP-07 lo fundaba en «una plantilla con campos más amplios no amplía B2» | **DECIDIDA** 2026-10-12 · vienen todas marcadas y el profesional desmarca las que no necesita; ninguna viene como requerida; la API sigue evaluando la pertinencia de cada pregunta al crear la solicitud. **IMPLEMENTADA** en `wp-escritorio-areas` (parte 4), integrada en `main` el 2026-10-16 (#156, `2d762a6`) |
| DL-132 | Hallazgo de implementación · 2026-10-12 (WP-ESCRITORIO-AREAS, parte 5) | DL-119 (lo implementado) · DL-108 | «Guardar como plantilla» responde distinto con una opción de receta: en la versión en preparación dice que no se guarda; en el plan activo la guarda como una opción común, con los ingredientes de una porción, sin avisar | **ABIERTA** · se recomienda A (que el plan activo responda como el editor). Sin cambios en el código: es el comportamiento de `main` |
| DL-133 | Pedido de Dirección · 2026-10-16 (WP-NOVEDADES-Y-AVISOS) | 04 RF-061, RF-062 · 05 UC-P30, UC-E08 · 06 §5.11 · 07 §23-24 · 09v12 §20-21 · B10-04 §42 | Novedades y avisos: la familia NOV, el envío después de confirmar, el cron de la plataforma y los recordatorios diarios de registro | **DECIDIDA** 2026-10-16 (Expo Push y recordatorios); D-1 a D-10 a ratificar · implementada en #163 |
| DL-134 | Mandato de Dirección · 2026-10-16 (REV-A) | 08 §6.2, 08:495, §14.3, 08:406 · 09v12:844 · 04 RF-035, RF-046 · propuesta REV-A | La persona lee las revisiones que sus profesionales registraron sobre ella | **IMPLEMENTADA** 2026-10-16 con las opciones A; a ratificar |
| DL-135 | Mandato de Dirección · 2026-10-16 (WP-TVCC-30) | 02 §16 · 04 RF-058 · 05 UC-S01 · 06 B-12 (REG-06-186 a 201) · 07 §24, §42.1 · 09 ANA-P1, TRACE-DEBT-12-001 · 11A §21 · 12 §12-27 | TVCC-30: qué es un ciclo en BE, su ancla, las cuentas demo, la corrida interna y la conservación del resultado | **IMPLEMENTADA** 2026-10-16 (#167, `567fb4a`) · **RATIFICADA** 2026-11-06: D-1 a D-9, como están escritas · la especificación del 12 sigue candidata; la huella de la conservación se corrige con DL-159 |
| DL-136 | Aprobación de Dirección · 2026-10-16 (WP-INVITACION) | 06 §7.3, §7.4 (REG-06-44, 45, 46; INV-06-55, 56) · 05 UC-P04 V04, UC-P05 V01 · 08 §24.3, §24.5 · 09v8 REL-01 · DL-023 · DL-035 | Invitación de vínculo por enlace, QR o código: la familia INV, un solo uso, 7 días, anulable, sin datos personales | **IMPLEMENTADA** 2026-10-16 · la API (#171), el website (#172) y la APK (#173), integrados en `main` ese día; validada por una persona el 2026-10-17 con la APK 0.17.0-candidata.2 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`) |
| DL-137 | Pedido de Dirección · 2026-10-16 (WP-AGENDA-DE-ENTRENAMIENTO) | 06 B-08 (REG-06-111, 114, 115, 126, 131) · DL-077 · DL-088 · DL-133 D-5 · WP-06 §9.2 | El plan de entrenamiento no tenía días: el recordatorio llegaba todos los días y BE no sabía qué sesión tocaba ni cuál quedó pendiente | **IMPLEMENTADA** 2026-10-16: días de cada sesión, lo pendiente, saltear y los avisos de las 10 y las 22 (API #174; editor del website y pantalla de la APK); falta la APK en un teléfono · **RATIFICADA** 2026-11-06: D-1 a D-9, tal cual |
| DL-138 | Aprobación de Dirección · 2026-10-16 (WP-ACCESO-GOOGLE) | 04 RF-001, RF-003 · 05 UC-E05 · 06 §5.6 (REG-06-21; INV-06-21, 24) · 08 §24.1, §24.5, §24.6, §24.7 a, §42 ítem 22 · 09 §12 y 09v12 §11 (bosquejo) · DL-012 · DL-023 | Entrar con Google verificado por la API (la familia GOO), vincular solo con la contraseña, y la declaración de mayoría de edad en toda alta | **IMPLEMENTADA** 2026-10-16 (API, web y APK en `wp-acceso-google`), integrada en `main` ese día (#176, `4a546cb`); validada por una persona el 2026-10-17 con la APK 0.17.0-candidata.2 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`) |
| DL-139 | Pedido de Dirección · 2026-10-16 (WP-BUSQUEDA) | 09v9:648-654 (API-NUT-13) · 09v10:838-854 (API-TRN-13) · B10-05 §18 · B10-06 `CAND-10-TRN-05` · 07 §53 · DL-130 · DL-098 | El buscador de los catálogos exigía lo escrito tal cual: no toleraba el orden de las palabras, el plural ni los errores de tipeo | **IMPLEMENTADA** 2026-10-16 en `wp-busqueda` e integrada en `main` ese día (#177, `284affa`; migración aditiva con `pg_trgm`); D-1 a D-8 a ratificar |
| DL-140 | Aprobación de Dirección · 2026-10-16 (WP-NOTAS-DE-COORDINACION) | 04 RF-057 · 05 UC-E07 (§11.8) · 06 T-06-43 · 08 §9.15, 08:495, §11-bis.3, Q-005 y §14, VJR-5 · 09 §11.6 (API-CRD-01) · 11A TEST-RF-057, TEST-UC-E07 · propuesta NOTAS-DE-COORDINACION | La nota de coordinación entre los profesionales de una persona: quién la recibe, quién la lee, el texto libre acotado, lo citado y que solo se agrega | **IMPLEMENTADA** 2026-10-17 con las opciones recomendadas CRD-D1 a CRD-D8 (API, web y APK en `wp-notas-de-coordinacion`, integrada en `main` el 2026-10-17, #178, `de3a306`); E-1 a E-11 a ratificar; falta la APK en el teléfono |
| DL-141 | Aprobación de Dirección · 2026-10-16 (WP-CATALOGO-BASE, tanda 3) | 04 RF-060 · 05 UC-I07 · 06 REG-06-99 a 101, REG-06-112, INV-06-143 · 08 (licencias de los proveedores) · DL-097 · DL-098 · DL-099 · DL-139 | Lo importado de wger y de Open Food Facts lo veía solo quien lo importó, y se repetía; no había nombres alternativos («bench press», «aguacate»); faltaba un catálogo base de fuentes libres | **INTEGRADO el tramo 1** 2026-10-17 (#180): lo importado es de todos, uno por ítem externo (D-1), y los nombres alternativos con el buscador (D-2); **INTEGRADOS** también los tramos 2 y 3, el catálogo de wger y el de USDA, el 2026-10-19 (#184), y D-6 a D-8 el 2026-10-19 y el 2026-10-20 (#185 y #189) · D-1 **RATIFICADA** 2026-11-06, junto con DL-162; D-2 a D-8, a ratificar, y D-9, a decidir |
| DL-143 | Pedido de Dirección · 2026-10-17 (al probar la invitación) | 04 RF-021, RF-023 · 08 §24 (A3 como acto aparte) · 10-B02 §7 · 10-B04 §10-§14, §41 · CAND-10-CON-02 · UC-I02 E05 · DL-136 | Una persona aceptó el vínculo y autorizó al profesional, pero sin el tratamiento de datos de salud (A3) el acceso no era efectivo: la APK decía «Activo» y el profesional, «Acceso no disponible» | **INTEGRADO** 2026-10-17 (#181): el último paso A3 en el mismo recorrido, el recordatorio en Inicio y una pista general para el profesional; **Dirección eligió A** el 2026-10-18 |
| DL-144 | Pedido de Dirección · 2026-10-18 | 04 RF-071 · 08 (minimización y finalidad) · DL-100 · DL-102 · DL-143 | Dirección propuso un formulario base que la persona complete sin que el profesional se lo mande; hoy los formularios base (Salud, Hábitos, Antecedentes para entrenamiento) se mandan a mano | **PROPUESTA** 2026-10-18: opción A recomendada (BE los pide al aceptar el vínculo), para después de la entrega; a decidir |
| DL-145 | Pedido de Dirección · 2026-10-18 (análisis de UX del espacio profesional) | B10-06 · 10-B04 · DL-025 · DL-047 · DL-113 · DL-137 · DL-140 · DL-143 | El profesional no encontraba dónde crear el plan: el plan exige un objetivo y el objetivo una evaluación, y la pantalla no lo guiaba; 32 ayudas explicaban las pantallas | **IMPLEMENTADO** 2026-10-18: «Empezar el plan», los verbos de los pendientes, la Guía del espacio profesional, la limpieza de textos y la ficha según el momento; a ratificar |
| DL-146 | Pedido de Dirección · 2026-10-19 (sobre DL-145) | DL-145 · DL-113 · DL-047 · 10-B04 §28, §41 · B10-05 CAND-NUT-D · WCAG 2.2 1.4.13 | Dirección no quiere sacar la ayuda de las pantallas, sino achicarla a los conceptos complejos, y suma las pistas al pasar el mouse; delega el resto de las correcciones del análisis | **IMPLEMENTADO** 2026-10-19: la ayuda corta en cada pantalla, las pistas, el área ya elegida al invitar, «Mis ejercicios» en grilla, la evaluación más corta y «Activo · con acceso» y «Nueva versión del plan»; a ratificar |
| DL-147 | Encargo de consolidación de Dirección · 2026-10-19 (bloque 3) | 07:789 y §43-bis · 08 §26 · DL-012 · DL-030 · DL-138 · OWASP Session Management | Recargar el website obligaba a volver a entrar: el token vivía solo en memoria (DL-012, opción A) | **IMPLEMENTADO** 2026-10-19: reanudación con cookie HttpOnly, Partitioned y rotativa, solo para /api/v1/auth/sessions; el Bearer sigue en memoria; integrado en `main` el 2026-10-19 (#186, `ad12d54`) · **RATIFICADO** 2026-11-06: D-1 a D-7, tal cual · falta verificarlo en el despliegue |
| DL-148 | Encargo de consolidación de Dirección · 2026-10-19 (bloque 3, borradores) | B10-06:1145-1148 · DL-047 · DL-147 · `expectedVersion` (09) | Los editores no decían de forma inequívoca si lo escrito estaba guardado, y un 409 de otra pestaña se leía como un error cualquiera | **IMPLEMENTADO** 2026-10-19: cuatro estados de escritura, autoguardado de los planes en preparación, conflicto explícito, aviso al salir con algo sin guardar; inventario en docs/ux/BORRADORES.md; a ratificar |
| DL-149 | Encargo de consolidación de Dirección · 2026-10-19 (bloque 5) | Maqueta 01 · B10-01 · DL-145 · DL-146 · DL-109 · DL-140 · WCAG 2.2 1.4.13 y 2.4.11 | El encabezado de la ficha tenía acciones de igual peso; los habituales estaban lejos de donde se agrega; vacíos, fallas parciales y «Reintentar» repetidos; dos puntos del bloque 3 (cambiar de asesorado, dirección sin conexión) | **IMPLEMENTADO** 2026-10-19: la acción del momento y «Más», habituales donde se agrega, pistas sin tacto, área sugerida, un solo «Reintentar» por lectura y fallas que no se dicen como ausencia; a ratificar |
| DL-150 | Encargo de consolidación de Dirección · 2026-10-19 (bloque 6) | 07 §35 · DL-036 · DL-146 · DL-147 · DL-148 · DL-149 | No había recorridos de navegador en la CI: lo que protege el trabajo diario se probaba a mano o con herramientas locales | **IMPLEMENTADO** 2026-10-19: once recorridos con cuentas propias, en un trabajo de la CI, con capturas; protocolo de la prueba con profesionales (sin hacer); a ratificar |
| DL-151 | Pedido de Dirección · 2026-10-19 | 09v10:1116-1121 · REG-06-130 · B10-06:762-778 · DL-085 · DL-122 a DL-124 · DL-130 · DL-141 | La APK 0.13.2 deja sustituir un ejercicio durante la sesión; las candidatas 0.15 a 0.17 no, porque se quitó al rehacer la sesión enfocada (e6bd769) sin una decisión | **RATIFICADO** por Dirección el 2026-10-25 (R-1 a R-6) e **INTEGRADO** en main (#195, `0be86b3`): la sustitución alcanza a todas las series de ese ejercicio en la sesión y no modifica el plan; la traen las APK candidatas 0.18.0-candidata.1 (2026-10-26) y 0.19.0-candidata.1 (2026-11-03); falta la prueba en el teléfono |
| DL-152 | Pedido de Dirección · 2026-10-20 (antes de promover una candidata) | 09v7 T19 · C01 · D10 · DL-122 · DL-138 D-10 · DL-151 | La prueba de compatibilidad congelaba 16 lecturas de la 0.13.2; la estable lee 44 operaciones y la 0.17.0-candidata.3, 80, todas con esquemas estrictos | **INTEGRADA** el 2026-10-24 (#198, `2811991`) y desplegada en test: lo que lee cada APK, congelado por versión desde su tag y leído contra las respuestas reales de la API de hoy; regla: no se promueve una candidata con la regresión de la sustitución (#195), sin las pruebas del teléfono o con esta prueba en rojo · **ENMENDADA** el 2026-11-11 (DL-169, UF-00 de WP-USO-FINAL, PR #253 sin integrar): mientras no haya una estable, `VIGENTES` tiene solo la última distribuida (la 0.23.0-candidata.2; desde el 2026-11-12, la 0.24.0-candidata.1; desde el 2026-11-13, la 0.27.0-candidata.1; desde el 2026-11-14, la 0.28.0-candidata.1, que lee las mismas 98 operaciones, y ese mismo día la 0.29.0-candidata.1, que lee esas 98 y tres más: API-RES-01, API-TRN-25 y API-TRN-25-PROPIA), y C01 y D10 se retiran |
| DL-153 | Encargo de consolidación de Dirección · 2026-10-23 (punto 3; UX-01 de la auditoría) | 09 v0.11 §11 y §22 · REG-06-125 · INV-06-135 · DL-121 · DL-126 · GUIA-UX-UI II.4 | Un día con una comida del plan sin registrar salía «sin faltantes» si sus registros tenían cantidades, y el Resumen no lo contaba como subtotal | **RATIFICADA** por Dirección el 2026-10-24 (D-1 a D-4, con criterios) e **INTEGRADA** (#200, `cddd005`), desplegada en test: las comidas del plan se cuentan por la cobertura del registro (la opción del plan o una comida diferente, con el desglose), el subtotal dice cuál falta y «sin determinar» cuando no se puede saber; la media no cambia; falta la prueba con profesionales y con un lector de pantalla |
| DL-154 | Encargo de consolidación de Dirección · 2026-10-23 (punto 4; UX-02 de la auditoría) | UC-P13 · UC-P18 · REG-06-141 · 09v9:904-910 · 09v10:1375-1381 · DL-134 · DL-152 | La evidencia de una revisión se guardaba y la API la devolvía, pero el website no mostraba ni el período, ni el autor, ni en qué se apoyó la revisión | **RATIFICADA** por Dirección el 2026-10-24 (D-1 a D-3, con criterios) e **INTEGRADA** (#203, `8aaec16`), desplegada en test: API-NUT-19-EVIDENCIA y API-TRN-23-EVIDENCIA, solo del website, resuelven lo guardado con el permiso de hoy y dicen lo que cambió después; al abrir, el panel avisa que es el estado de hoy o, si solo se activó otra versión, que es la misma que se revisó; la forma de la revisión, que lee la APK, no cambia; falta la prueba con profesionales y con un lector de pantalla |
| DL-155 | Encargo de Dirección · 2026-10-25 (WP-ADMINISTRACION, D-1 a D-7) | 09v8 PRO-09 a 13 · B10-03 §14, §21 y ADV-10-PRO-11 · 08 §25, §28, §29 · DL-036 · DL-020 | La administración de profesionales por área no tenía operación viable: PRO-09 a 13 resuelven «presentaciones» que no existen sin el alta (PRO-01 a 08), y B10-03 no permitía una lista de profesionales que el 09 no expone | **INTEGRADO** el 2026-10-25 (#210, `ea70404`) y desplegado en test, con el alcance que ratificó Dirección ese día: familia ADM (API-ADM-01 a 13), con TOTP, identidad administrativa separada y comando interno, sobre los perfiles profesionales que ya existen; el alta completa de profesionales nuevos sigue pendiente; falta incorporar al primer administrador y la prueba con personas |
| DL-156 | WP-ADMINISTRACION · 2026-10-25 | 05 UC-P02 §4.6.10 · REG-06-38 · INV-06-43 | Toda resolución identifica la versión revisada de una presentación, y en esta versión no hay presentaciones | **RATIFICADO** por Dirección el 2026-10-25 e **INTEGRADO** (#210): la versión revisada es la de la trayectoria del área al decidir (`version_previa` del hecho), con el control de conflictos previsto (`expectedVersion`) |
| DL-157 | WP-ADMINISTRACION · 2026-10-25 | 08 §26.3 · 09v8 PRO-12 («sesiones vigentes del profesional se revocan conforme a 08») · 08 §26.4 | Suspender una verificación revoca las sesiones del profesional, pero revocarlas corta también sus otras áreas, contra el criterio de Dirección del 2026-10-25 | **RATIFICADO** por Dirección el 2026-10-25 e **INTEGRADO** (#210): la suspensión opera por área y no cierra las sesiones globales del profesional; el servidor rechaza las operaciones del área suspendida desde el pedido siguiente (la sesión autentica, no autoriza) |
| DL-158 | Encargo de Dirección · 2026-10-25 (ampliación, etapa C; propuesta C de AMPLIACIONES_2026-10-19, #193) | REG-06-105 · REG-06-125 · INV-06-135 · NOTA_DE_LO_PREVISTO · DL-126 · DL-153 · GUIA-UX-UI II.4 | «Analizar» mostraba lo registrado y solo el objetivo de calorías; los macros del objetivo y lo que indicaba el plan no se veían al lado | **RATIFICADA** por Dirección el 2026-10-25 e **INTEGRADA** (#211, `7079677`), desplegada en test (C-D1 opción A y C-D2): tres capas con su nombre y su forma —registrado, objetivo del profesional (también los macros en gramos) e indicado en el plan (por día solo si el plan no deja elegir; por comida, la opción registrada)—; con alternativas no se inventa un total diario, y la comparación no se presenta como adherencia; falta la prueba con profesionales y con un lector de pantalla |
| DL-159 | Hallazgo de implementación · 2026-10-28 (#222, la cartera por conjuntos) | 12 §22 · REG-06-196 · REG-06-198 · DL-135 D-9 | La huella de una corrida de la TVCC-30 no se puede recalcular desde la fila conservada cuando el resultado trae un cociente de 17 dígitos | **DECIDIDA** por Dirección el 2026-11-06: opción A (la forma canónica sin los cocientes derivados), después del tablero · **RATIFICADA** por Dirección el 2026-11-11 con la integración de #222, que trae a `main` el diagnóstico y la reproducción · la opción A, a programar |
| DL-160 | Decisión de Dirección · 2026-11-02 (registro rápido y «Ya la hice») | B10-06 §57 · B10-06 §29 · DL-137 · DL-161 | La regla «el día de hoy se entrena con los cronómetros» no está en el legajo: es un comentario de la APK, y B10-06 §57 dice que el temporizador no es requisito P0 | **DECIDIDA** por Dirección el 2026-11-02: el registro rápido y «Ya la hice» valen también el mismo día; los cronómetros quedan como ayuda opcional. La API ya lo admite (confirmar la sesión de hoy no pide eventos de tiempo); la APK lo toma con «Ya la hice» (PA-03), integrada en `main` el 2026-11-02 (#224, `b62ce90`) y en la 0.19.0-candidata.1; falta el teléfono · **RATIFICADA** 2026-11-06, tal cual como la decidió el 2026-11-02 |
| DL-161 | Decisión de Dirección · 2026-11-02 (registro por niveles) | B10-06 §56 · 09v10:1099-1101 · INV-06-152 · DL-152 · C01 | La persona carga desde un toque hasta todo el detalle, y el profesional tiene que ver cómo cargó cada serie; el contrato no lo decía | **IMPLEMENTADA** el 2026-11-02 en la rama `wp-registro-por-niveles` e **INTEGRADA** en `main` ese día (la API y el website con #229, `91a894c`; la APK y el escritorio con #224, `b62ce90`) y desplegada en `test`: `recordedAs` y `durationSeconds`, opcionales, en la serie ejecutada; la API los guarda y los devuelve solo si existen; el website del profesional muestra la marca, la duración y el nivel de detalle; la APK, integrada con #224 y en la 0.19.0-candidata.1; queda documentado el caso de una ejecución nueva leída por una APK anterior; el mismo día Dirección decidió cómo se lee en el escritorio (lo tildado sin escribir no se compara y va hueco en los gráficos; la carga completa se destaca), hecho en la rama `wp-escritorio-niveles` (#230, integrada con #224) · **RATIFICADA** 2026-11-06: I-1 a I-9, e I-10 con el cambio (una sesión con una serie menos y nada escrito pasa a decir «Carga rápida con cambios»), **a programar** |
| DL-162 | Encargo de Dirección · 2026-11-02 (WP-CATALOGO-VISUAL, frente C) | REG-06-134 · REG-06-135 inciso 1 · 09v10 §9 · DL-123 · DL-141 D-1 · DL-152 | Un ejercicio del catálogo de todos (sembrado o importado) no podía tener imagen: solo los propios de un profesional | **IMPLEMENTADA** 2026-11-02 en la rama `wp-catalogo-visual` (#225), integrada en `main` ese día con #229 (`91a894c`) y desplegada en `test` · **RATIFICADA** 2026-11-06: D-1 a D-5, junto con DL-141 D-1: la cura BE con un comando del operador, la ve cualquier profesional de Entrenamiento y el asesorado con un plan que la cita, y la APK instalada ya la muestra |
| DL-163 | Pedido de Dirección · 2026-11-03 (WP-TABLERO-ALTA-GAMA; D-1 a D-21 y el alcance, ratificados el 2026-11-05) | RF-052 a RF-055 · UC-P23 · UC-P24 · 08 §11, §11-bis, C-11 · API-DSH-01 y 02 (09 v0.11 §13 y §14) · B10-08 · B10-10 · GUIA-UX-UI I y I.7 · DL-107 · DL-152 · DL-158 · DL-165 | El inicio del profesional y el Resumen de la ficha se veían sosos y con puntos burdos; Dirección pidió barras de avance, rostro, decisiones guiadas, ver las otras áreas, un mapa corporal, programas propios, más datos y planificar más fácil, y autorizó desafiar el legajo con fundamento | **RATIFICADA** 2026-11-05 · D-1 a D-21, todas como se recomendaron (la D-9 original, reemplazada por la D-9 nueva), y el alcance completo, las partes TB-00 a TB-49 (TB-49, «Lo que contó al empezar», se sumó con el sí) · D-11, modificada por Dirección el 2026-11-07 (kilos con el % al lado, TB-51), con TB-50 sumada el mismo día · D-13, ampliada por Dirección el 2026-11-07 (el plan completo de solo lectura, los comentarios y el pedido; TB-52 a TB-56; TA-79, TA-87 y TA-95 decididas el mismo día); el mismo día Dirección decidió un texto distinto por nivel (reemplaza TA-99; TA-109 a TA-112) y ratificó que el fundamento del objetivo se muestra (VJR-5 suma esa pregunta) · paquete declarado e integrado en `main` el 2026-11-06 (#239, `758b4d8`) · la etapa A, integrada en `main` el 2026-11-07 con la autorización de Dirección: primero la API (#243, `1b6fc8b`: la cartera, la cola de revisiones, el descarte de borradores y la familia RES, con TA-56 a TA-70 y TA-96 a TA-112 a ratificar) y después el website (#240, con TA-01 a TA-55, TA-71 a TA-95 y TA-120 a TA-129 a ratificar) · con personas reales, D-13 y el control semanal de D-16, después de la revisión legal; el texto de «resumen», además, después de TB-29 (TEST-TAG-041) |
| DL-164 | Encargo de Dirección · 2026-11-04 (WP-FORMULARIOS-DE-INICIO, ratificado el mismo día) | RF-071 · UC-P32 · UC-P33 · REG-06-210 · REG-06-212 · 09v16.1 §22 · DL-152 · DL-137 D-7 | Los formularios de inicio piden seis tipos de respuesta que P0 no tiene, preguntas condicionales y que el profesional cargue lo que la persona le cuenta para que ella lo confirme; el 09 no tiene esas operaciones | **RATIFICADA** 2026-11-04 · **INTEGRADA** en `main` el 2026-11-05 (#234, `92db513`), con su cierre (#235, `bbfe316`), y publicada en la APK 0.20.0-candidata.1 · D-10 a D-15, de la implementación, **RATIFICADAS** 2026-11-05 («Ratifico las seis») |
| DL-165 | Prueba de Dirección · 2026-11-05 (WP-FORMULARIOS-RONDA-2, ratificada el mismo día, pregunta por pregunta) | RF-071 · RNF-SEC-006 · UC-P32 · UC-P33 · REG-06-209 · 08 §11, C-11, C-12 · DL-164 · DL-152 · DL-122 | Después de probarlos, los formularios de inicio piden pantallas por parte, ayudas plegadas, otra forma de pedir los días y que la persona pueda compartir sus hábitos con todos sus profesionales; el legajo hace que cada área vea solo lo suyo | **RATIFICADA** 2026-11-05 · **INTEGRADA** en `main` el 2026-11-05: FR-01 y FR-02 (#236, `3231364`) y FR-03 a FR-10 (#237, `bdbf490`), con la sección común de hábitos (familia API-HBT); publicada en la APK 0.21.0-candidata.1, con su cierre (#238, `b91dc3f`). D-10 a D-13 ratificadas el 2026-11-05. **Ronda 2.1:** **INTEGRADA** en `main` el 2026-11-06 (#241, `67d7f61`) y publicada en la APK 0.22.0-candidata.1, con su cierre (#242, `47522b8`); D-15 y D-17 nuevas de Dirección («Tus hábitos» aparte y «Pedir acceso a sus hábitos»). **RATIFICADAS** 2026-11-06: D-14, D-16 y D-18; D-19, tal como está programada (retirar también pide confirmar); D-20 a D-28, en bloque. **D-29**, nueva y **RATIFICADA** 2026-11-06: desde Entrenamiento, «Antes de entrenar» llega completo; integrada en `main` ese día (#244, `33dcad9`). Con personas reales, después de la revisión legal y del gate del 08 §42 |
| DL-166 | Decisión de Dirección · 2026-11-07 (WP-APP-VUELTA-DE-ROSCA; PV-1 a PV-12, ratificadas el mismo día) | TEST-PRJ-009 · RNF-ACC-001 · B10-10 §9 · 08 §33 · 10-B04 · B10-06 §57 · DL-117 · DL-124 · DL-122 · DL-152 · WP-ENTRENAMIENTO-SERIES §7.3 y §7.4 · PA-02 | La APK se lee más de lo que se toca: Inicio e «Información» explican antes de llevar a la acción, lo de la persona está repartido en tres lugares y, en la sesión, el descanso se maneja a mano y en dos toques | **DECIDIDA 2026-11-07 por Dirección · etapas 1 y 2 (solo app) INTEGRADAS en `main` el 2026-11-07 (#247, `64508a8`) y publicadas en la APK 0.23.0-candidata.1 el 2026-11-08, con su cierre (#249), y en la 0.23.0-candidata.2 el 2026-11-11, con el arreglo del cierre al empezar un entrenamiento (#250): la «latest» que ofrece el website, que lee lo mismo que la .1**: Perfil en lugar de «Información», Inicio con acciones, «Quién ve qué», la regla de los desplegables (GUIA-UX-UI III.7), el descanso automático con su barra y su engranaje, y la fila fija de la sesión. Modifica §7.3 y §7.4 de WP-ENTRENAMIENTO-SERIES. Tocan el servidor y la base solo PV-8 («Arranca sola», AV-15) y AVD-1 («Eligió no responder», un estado nuevo de la solicitud que ve el profesional, AV-19). PV-13 (la sesión con letra grande) la eligió el continuador y está a ratificar. Las partes AV-01 a AV-19 esperan el sí de Dirección. **RATIFICADAS** por Dirección el 2026-11-07: AVD-1 y AVD-3 (el descanso automático solo entre series del mismo ejercicio), con la alternativa, y AVD-5 y AVD-8, como se recomendaba. AVD-2, AVD-4, AVD-6, AVD-7 y AVD-9, a ratificar |
| DL-167 | Pedido de Dirección · 2026-11-11 (WP-EDITORES-PROFESIONAL; actualizado el mismo día con el paquete V3 y sus decisiones) | RF-030 · RF-039 a RF-041 · UC-P10 · UC-P11 · UC-P15 · UC-P16 · UC-I04 · UC-P32 · REG-06-119 y 120 · INV-06-133 · REG-06-145 · B10-05 · B10-06 · B10-10 · DL-108 · DL-109 · DL-119 · DL-148 · DL-152 · DL-161 · DL-163 (D-17 a D-21) · DL-168 · DL-169 · DL-170 · DL-171 | Los editores del profesional piden mucho desplazamiento, no muestran totales, no dejan descartar un borrador, avisan tarde lo que impide activar y obligan a salir del plan para crear una receta; Dirección pide crear con un asistente de cuadros y presets, y editar en una estación de trabajo, antes de congelar el 25/11 | **DECIDIDA por Dirección el 2026-11-11 y APROBADA el 2026-11-12 · la etapa 1, en programación**: «todo el rediseño antes de congelar la app el 25/11», con la dirección de diseño del mismo día (crear con un asistente por pasos, los cuadros enfocados y los presets de primera clase; la estación de tres zonas para editar). Paquete declarado en `docs/paquetes/WP-EDITORES-PROFESIONAL.md` (ED-00 a ED-76, con lo que suma V3, seis defectos P0, el vidrio del website y la vertical de fuerza), en borrador. Ratificadas el 11/11: DJ-1, DJ-2, DJ-4 a DJ-11 y DJ-13 a DJ-16, ED-D5, ED-D7, ED-D9, ED-D10 y ED-D12. El 2026-11-12, Dirección aprobó la página de maquetas v3 entera: el alcance de las 53 partes, las maquetas, el resto de las ED-D como se recomendaban y las recomendaciones de Claude del 11/11 (R1 a R13) |
| DL-168 | Hallazgo de las capturas de Dirección · 2026-11-11 (B28 de los flujos de planificación; carril rápido autorizado por Dirección el mismo día) | 09v7 §4.1 (400 INVALID_REQUEST) · WP-02 (el límite de 16 KB) · API-NUT-07 y 10 · API-TRN-07 y 10 · API-REC-01 y 04 · DL-148 · DL-152 · GHSA-mrhx-c7xc-m3w5 | Un plan de Nutrición realista no se guardaba: la API aceptaba 16 KB por pedido en todas las rutas, el editor manda el borrador entero en cada guardado, y el rechazo se veía como «El servicio no está disponible» | **ARREGLADA e integrada en `main` (#252, 6a05fee)**: 700 KB solo para las seis escrituras de planes y recetas; el 400 dice TOO_BIG en `(body)`; la web lo dice claro y conserva lo escrito. **Ampliación a las plantillas** (API-TPN-01 y 04, API-TPL-01 y 04, con el mismo límite y el mismo mensaje en «Guardar como plantilla») integrada en `main` con #254 |
| DL-169 | Encargo de Dirección · 2026-11-11 (WP-USO-FINAL; la regla de las APK anteriores, el mismo día) | 08 §42 · 08 §33 · 08 §12 · 08 §19 · 04 RF-005 · 09 v0.12 (ACC-P1, RGT, EXP) · 09 v0.8 (PRO-01 a 08) · DL-009 · DL-040 · DL-024 · DL-036 · DL-138 · DL-152 · DL-155 · DL-114 | El nombre era optativo y varias partes se pensaron para datos de prueba: el alta sin nombre, sin recuperación de contraseña ni entrada para profesionales reales, con textos legales de demostración y sin producción | **DECIDIDA por Dirección el 2026-11-11**: el nombre es obligatorio, y las APK anteriores quedan en suspenso (enmienda de DL-152). **UF-D1 a UF-D13 RATIFICADAS** el mismo día · la **etapa 1** (UF-12, UF-00, UF-01 y UF-08) **integrada** el 2026-11-12 (#253, main `549f41e3`); la **etapa 2** (UF-09, UF-11, UF-04, UF-06, UF-07, UF-03, UF-05 y UF-02) declarada ese día, en un PR en borrador y **sin integrar**, con las decisiones técnicas nuevas (UF-T15 en adelante) a ratificar (`docs/paquetes/WP-USO-FINAL.md` §13); la **primera mitad** (UF-09, UF-11, UF-04 y UF-06) programada ese día en el PR #257 |
| DL-170 | Decisión de Dirección · 2026-11-11 (WP-APP-VUELTA-2) | TEST-PRJ-009 · RNF-ACC-001 y B10-10 (WCAG 2.2 AA) · 08 §33 · REG-06-158 · DL-166 (PV-2, PV-5, PV-11 y AVD-2) · DL-117 · DL-152 · DL-169 (UF-00, UF-01 y UF-08) · DL-167 · WP-ENTRENAMIENTO-SERIES §7.7 · GUIA-UX-UI I.6, I.8, III.3 y III.4 · F-143 | La APK se siente plana: el fondo es liso, las tarjetas son mates y opacas y el botón principal es casi blanco. Además, el Inicio de la 0.23 tiene seis errores de lógica: «Empezar» con una sesión en curso, «la que sigue» sin mirar lo hecho hoy, la figura cortada en Evolución, «Cómo se lee» desalineado, ceros en Tu historial y una actividad que se lee de dos maneras | **DECIDIDA por Dirección el 2026-11-11 · etapa A programada, sin integrar (#255)**: «Sí, Inicio + glassy en toda la app», en la misma APK que UF-01 y antes del congelamiento del 25/11; primero, el Inicio real en el teléfono de Dirección. Aprobadas la etapa A (AV2-01 a AV2-18), AV2-D1 (paso 1), AV2-D2 y AV2-D11; la etapa B espera el visto bueno a la muestra (`docs/paquetes/WP-APP-VUELTA-2.md` §10) |
| DL-171 | Decisión de Dirección · 2026-11-11 (WP-EDITORES-PROFESIONAL; DJ-1 y DJ-2 del juicio del paquete V3) | 09v10:356 · 06:5431 · REG-06-182 · INV-06-192 · REG-06-202 a 207 · B10-06:426-431 · B10-08 · INV-06-152 · DL-126 · DL-161 · DL-167 | El legajo dice que BE no fija una fórmula de repetición máxima, y un RIR registrado puede ser el del plan sin marca; Dirección pide seguir la fuerza desde lo que se hizo, no desde lo indicado | **DECIDIDA por Dirección el 2026-11-11 y APROBADA el 2026-11-12 · el método, en programación (etapa 1)**: Epley v1 (n/30, bandas sobre las repeticiones equivalentes, RIR de 0 a 2), solo para el profesional y en el website, desde una serie que observa el profesional o que escribió la persona, con la procedencia por campo en la APK de esta actualización; el profesional elige un % y BE sugiere los kilos, que él confirma. Enmienda 09v10:356 sin tocar el legajo. ED-70 a ED-76; ED-D17 a ED-D21, decididas el 2026-11-12 como se recomendaban; el website le explica al profesional la regla del RIR de 0 a 2 (R3) |
| DL-172 | Pedido de Dirección · 2026-11-13 («ve adelantando las cosas según prioridad»; WP-RF068-RF004) | 04 RF-068 y RF-004 · 05 UC-P28 y UC-E06 · 06 T-06-06, REG-06-21 y 22 · 09 v0.16.1 §4 · 09 v0.12 §12 y §16 · 08 §24.5, §24.6 y §25 · DL-017 · DL-138 · DL-155 · DL-169 | El 09 vigente (v0.16.1 §4) les da familia (`ACC-P2` y `ADM-P1`) sin IDs ni contratos; el v0.12 bosqueja las rutas. RF-068 estaba fuera de WP-USO-FINAL y RF-004 en parte | **PROGRAMADA en `wp-rf068-rf004` (PR en borrador) · D-1 a D-12 a ratificar**: familias propias INC (API-INC-01 a 05) y MET (API-MET-01 a 03) con las rutas del bosquejo; dos migraciones que solo agregan |
| DL-173 | Pedido de Dirección · 2026-11-13 («Armá el paquete con sus IDs y decime cuándo sale cada cosa»; WP-PULIDO-GRANDES) | TEST-PRJ-009 · RNF-ACC-001 y B10-10 · B10-06 (feedback háptico opcional) · B10-01 §36 · 02 §14 · REG-06-131 · DL-049 · DL-077 · DL-096 · DL-117 · DL-136 · DL-137 D-7 · DL-140 · DL-152 · DL-166 · DL-167 · DL-169 · DL-170 | De la página «Pulido como las grandes», Dirección eligió quince ideas, y al probar la 0.27 dejó cuatro de Inicio, la carga y la cabecera; ninguna tenía ID ni fecha de salida | **DECLARADA el 2026-11-13, sin programar** (`docs/paquetes/WP-PULIDO-GRANDES.md`, PR en borrador): 19 partes (PG-01 a PG-04, las de Inicio; PG-05 a PG-19, las quince elegidas). Tanda A, APK 0.28, objetivo martes 17/11 (PG-01 a PG-10 y PG-14); tanda B, APK 0.29, objetivo viernes 20/11 (PG-11 a PG-13 y PG-15 a PG-17); después del 25/11, PG-18 y PG-19. Desde el 23/11, solo arreglos; lo de la B que no esté estable el 20/11 pasa a después del 25/11. PG-D1 a PG-D15, a ratificar, salvo PG-D1 (decidida por Dirección el 2026-11-13) y PG-D10 y PG-D11 (aprobadas el 2026-11-14: «Tienes mi sí para las notas») |
| DL-174 | Pedido de Dirección · 2026-11-14 («Aprobadas las 25 sugerencias de gráficos»; WP-GRAFICOS) | TEST-PRJ-009 · RNF-ACC-001 y B10-10 · RF-025 · REG-06-105 · REG-06-162 · REG-06-165 y 166 · B10-07 · B10-08 §21-§23 · B10-09 §15-§28 · 09 v0.11 §18-§23 · INV-06-153 · INV-06-192 · M-11 · DL-126 · DL-128 · DL-137 D-7 · DL-152 · DL-153 · DL-158 · DL-161 · DL-163 · DL-165 · DL-167 · DL-169 · DL-171 · DL-173 | La propuesta de gráficos (25 gráficos y ocho cruces) no tenía IDs ni fases fechadas en el repo. Dirección sumó ver los gráficos alineados o superpuestos si comparten la x (DL-126 solo deja superponer con la misma familia y unidad) y un conjunto de gráficos favoritos por persona o por plan, que no tiene operación | **DECLARADA el 2026-11-14** (`docs/paquetes/WP-GRAFICOS.md`, sin integrar): GR-01 a GR-27 y SP-01 a SP-08. Fase 1 (GR-01, GR-04 y GR-16) en `wp-graficos-fase-1`, antes del 23/11; fase 2 adelantada, programada desde el 14/11 en cinco ramas: antes del 23/11 entra solo lo sólido, y lo demás, desde el 26/11; fases 3 a 5, en 2027. Familia propia GRF (API-GRF-01 a 07, los enfoques), con una migración que solo agrega. Amplía DL-126 (dos unidades en «Superpuestas», GR-T04). GR-D0 a GR-D10, tomadas por la delegación de Dirección según la recomendación; GR-T01 a GR-T19, a ratificar |
| DL-175 | Decisión de Dirección · 2026-11-15 («Programarlo»; WP-HISTORIA-ANTERIOR) | 08 §14.1 («Cambio de profesional») · REG-06-55 · RF-025 · 05 §5.8.2.1.4 (escenario 4) · 08 §12.2 · 08 §19.7 · RNF-PRI-002 · PG-12 · PG-16 · DL-034 · DL-115 · DL-137 D-7 · DL-152 · DL-163 D-13 · DL-167 (DJ-14) · DL-174 (GR-D6) | El 08 prevé que el profesional nuevo vea la historia previa de la persona solo si ella lo consiente; no estaba programado: cada lectura del profesional se acota a sus propios planes y `hayRegistrosDeOtros` solo avisa. DJ-14 y GR-D6 lo habían dejado para después del piloto | **INTEGRADA en `main` (#284), con la revisión adversaria arreglada · HA-T01 a HA-T16 a ratificar · HA-T01 actualizada por DL-176** (la historia anterior va preseleccionada en la pantalla única de consentimiento; la tarjeta opcional al aceptar se retiró): la persona autoriza desde la app, por profesional y por área, que el profesional de hoy vea su historia anterior de esa área (planes activados, lo registrado, las tomas con su método y las decisiones de las revisiones), en solo lectura, marcada como de otro profesional y sin las notas privadas; la retira cuando quiere y ve cuándo la miró. Familia propia HIA (API-HIA-01 a 04), con una migración que solo agrega (`docs/paquetes/WP-HISTORIA-ANTERIOR.md`). Amplía DJ-14 y GR-D6: los gráficos siguen desde el inicio del acompañamiento hasta la segunda etapa |
| DL-176 | Decisión de Dirección · 2026-11-15 («casi por default»; WP-COMPARTIR) | Ley 25.326 art. 5 y art. 7 · 08 §12.2, §12.3, C-12 y §14.1 · 10-B04 §7-§9 («Aceptar y compartir datos», CAND-10-CON-A) · INV-06-53 · 10-B02 §7 · RNF-PRI-002 · DL-115 · DL-137 D-7 · DL-152 · DL-163 D-13 · DL-165 D-9 y D-25 · DL-175 (HA-T01 y HA-T16) | Compartir entre áreas no tenía pantalla (la API lo permitía, nadie lo escribía), la historia anterior se pedía como opt-in y aceptar a un profesional eran varios actos separados (el vínculo, el B2, el A3 y los hábitos aparte); Dirección pide que lo único con rozamiento sea conectar y que lo demás sea «casi como aceptar todo» | **PROGRAMADA en `wp-compartir` (PR abierto, sin integrar) · CMP-D1 a CMP-D16 a ratificar**: después de aceptar el vínculo (que sigue siendo aparte, 10-B04), una sola pantalla de consentimiento con todo preseleccionado (su área, el A3 si falta, el resumen y el plan de las otras áreas para ese profesional y lo de su área para los demás, la historia anterior y los hábitos si corresponde), «Aceptar y compartir» y «Elegir qué compartir»; un toque escribe todos los actos en una transacción, cada uno con su texto, su versión y su auditoría. «Quién ve qué» suma un interruptor por cosa y los pedidos para responder; quien ya tiene vínculos ve una tarjeta única en Inicio. Familia propia CMP (API-CMP-01 a 03), sin migración (`docs/paquetes/WP-COMPARTIR.md`). Actualiza HA-T01 de DL-175 |
| DL-177 | Decisión de Dirección · 2026-11-18 (el profesional sin el autenticador) | 08 §25 · 08 §42 (condición 6) · Ley 25.326 art. 9 · RNF-PRI-002 · DL-155 · DL-169 (UF-11, UF-D12 y UF-T56) · DL-172 | Para actuar como profesional había que configurar el autenticador y escribir el código de 6 dígitos en cada sesión; Dirección quiere que el profesional entre con su contraseña (o con Google) y, más adelante, con un código por correo | **DECIDIDA por Dirección el 2026-11-18 · PROGRAMADA en `wp-sin-autenticador-profesional` (PR abierto, sin integrar)**: «solo contraseña hasta tener correo», con una constante del dominio (`SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO = false`). Administración sigue con contraseña y autenticador; API-ADM-19 queda en el contrato y fuera de la consola; sin migraciones. A ratificar: la transición, la suspensión de 08 §25 y de la condición 6 de 08 §42, y el riesgo (una sola llave para datos de salud) |
| DL-178 | Decisión de Dirección · 2026-11-18 (las series de calentamiento) | 06 REG-06-105 · 09v10 (comparación serie por serie) · DL-122 · DL-152 · DL-161 · DL-171 (BE-E1RM, Epley v1) | El plan y el registro no tenían un tipo de serie: un calentamiento entraba en la cuenta de series, en la barra de la sesión, en «La vez pasada», en el historial, en Analizar y en el 1RM estimado | **DECIDIDA por Dirección el 2026-11-18 · PROGRAMADA en `wp-series-de-calentamiento` (PR abierto, sin integrar), a ratificar D-1 a D-6**: `setKind` (`WORKING` por omisión, `WARM_UP`) en la serie indicada y en la registrada, sin reescribir nada (la ausencia es efectiva); explícito solo para el cliente que declara `training-set-kinds-1`; el calentamiento arriba, con «C», fuera de todo cálculo; las lecturas nuevas de la APK se congelan con la próxima candidata (DL-152) |
| DL-180 | Decisión de Dirección · 2026-11-16 (el segundo tramo de la planificación de Nutrición: los alimentos del catálogo) | REG-06-99 a 101 · REG-06-135 · RF-027 · RF-060 · DL-119 y DL-120 (el patrón de las recetas) · DL-141 (D-1, D-6) · DL-155 (WP-ADMINISTRACION) · DL-169 (UF-09) | Un alimento cargado a mano con un error no se podía corregir ni retirar; el buscador no distinguía lo verificado de lo cargado por cualquiera; Administración no tenía cómo revisar lo cargado a mano; los alimentos no tenían ícono por grupo; la imagen de la receta recién se ofrecía después del primer guardado | **PROGRAMADA en `wp-nutricion-alimentos` (PR en borrador contra `wp-nutricion-planificacion`, sin integrar) · NUA-D01 a NUA-D23 a ratificar** (NUA-D05 y D13, sin efecto por la decisión de Dirección del 2026-11-19): corregir emite una versión nueva y retirar una versión RETIRADO, en la cadena de siempre; **lo cargado a mano es de quien lo cargó** (segundo tramo, `wp-nutricion-alimentos-2`, PR en borrador contra `wp-nutricion-alimentos`); «Verificado» (la tabla oficial, el canon o lo certificado) y «Tuyo» en el buscador; Administración ve todas las cargas con el nombre de quien las cargó, las agrupa por nombre parecido, certifica con una fuente, marca equivalentes y **suma al canon**; un ícono por grupo; la imagen de la receta al crearla; los campos del asistente; las **medidas caseras** (NUA-08, en el website). Familia propia ALI (API-ALI-01 a 09), cinco migraciones aditivas. Micronutrientes y platos argentinos (NUA-09 y 10), declarados como el tramo siguiente (`docs/paquetes/WP-NUTRICION-ALIMENTOS.md`) |
| DL-183 | Decisión de Dirección · 2026-11-19 (terminar e integrar la rama E de los gráficos: «Patrones» y los enfoques) | RF-053 · RF-054 · RF-034 · RF-045 · 08 §12.2 · RNF-PRI-002 · DL-126 · DL-128 · DL-152 · DL-163 (TB-16, TB-25) · DL-174 (GR-27, GR-T01 a GR-T19) · DL-175 · DL-176 | La entrega (00, 03, 09, 10, 12, 17 y «Cómo probar BE») describe «Patrones» y los enfoques como hechos, pero solo estaba la API, en una rama sin integrar; la ficha tenía «Resumen», «Línea de tiempo» y «Analizar» | **PROGRAMADA en `wp-graficos-patrones-y-enfoques` (#277, en borrador, sin integrar) · GR-T60 a GR-T64 y GR-VE01 a GR-VE14 a ratificar**: «Patrones» como segunda vista de la ficha (la cinta fija, «En el tiempo» con un solo cursor, «Comparaciones», «Ver la relación» a pedido, «Agregar un gráfico» y «Lo que falta»), el menú del enfoque con «Deshacer», la edición con el aviso de los otros lugares, «Guardar lo que ves como enfoque…», «Mis enfoques» y la pestaña «Patrones» de los editores de Entrenamiento y Nutrición. Sin operaciones nuevas: usa la familia GRF de DL-174 (API-GRF-01 a 07, una migración que solo agrega). Lee solo con el acceso propio, nunca lo compartido de otras áreas (DL-176). Detalle: `docs/paquetes/WP-GRAFICOS.md` §13.6 |
| DL-185 | Pedido de Dirección · 2026-11-19 («En la evaluación inicial: poder vincular los formularios que la persona ya respondió») | RF-026 · RF-036 · RF-071 · REG-06-97 · 06 §4.4 · 08 §11 y §19.7 · DL-057 · DL-102 · DL-137 D-7 · DL-145 · DL-152 · DL-179 (CTX-D09, CTX-D10) | La evaluación inicial solo podía citar respuestas sueltas; no había forma de dejar constancia de qué formularios de la persona se usaron, ni de saber si ella los corrigió después | **PROGRAMADA en `wp-evaluacion-y-formularios` (PR en borrador, sin integrar) · EVF-D01 a EVF-D13 a ratificar**: la familia EVF (API-EVF-01 a 04), una tabla que solo agrega, y el website en «Empezar el plan» y en Resumen de Nutrición y de Entrenamiento. Por referencia, nunca por copia; la persona no ve nada nuevo. Detalle: `docs/paquetes/WP-EVALUACION-Y-FORMULARIOS.md` |
| DL-186 | Pedido de Dirección · 2026-11-19 (el objetivo con una toma de Antropometría de referencia y el calculador de macros) | REG-06-123 · INV-06-133 · B05:312-318 · REG-06-157 · REG-06-205 · RNF-PRI-002 · DL-111 · DL-163 (D-17, TB-39) · DL-176 · la decisión de Dirección del 2026-11-13 («Último peso, guardado en gramos») · DL-185 (en paralelo) | El objetivo no se relacionaba con ninguna toma; el profesional calculaba el gasto y los macros fuera de BE y los copiaba; el texto del objetivo decía «BE no calcula requerimientos»; los rangos de cada comida se escribían uno por uno | **PROGRAMADA en `wp-objetivo-y-calculador` (PR en borrador, sin integrar) · OBC-D01 a OBC-D17 a ratificar**: el calculador en «Nueva versión de objetivo» (cinco métodos del gasto en reposo con su fórmula, sus datos y su cita; el factor, con otro para el día de descanso; el ajuste; los macros en g/kg con los carbohidratos por diferencia); el objetivo guardado con su toma y su cálculo (familia propia OBC, API-OBC-01 a 03, una migración que solo agrega), con el aviso de una toma más nueva; la propuesta de rangos por día y por comida, volcada por API-PLN-03 sin pisar lo escrito. Detalle: `docs/paquetes/WP-OBJETIVO-Y-CALCULADOR.md` |
| DL-187 | Pedido de Dirección · 2026-11-20 (los gráficos por período corto o por versión del plan, la franja de lo indicado y lo indicado frente a lo hecho del volumen) | DL-174 · DL-181 · DL-122 · DL-178 · TB-16 (DL-163 D-7) · 09v10:356 · 09v10:1285-1295 · B10-06 (la lista de términos de Entrenamiento) · B05 | El historial del ejercicio ofrecía 12 semanas, 6 meses o desde el vínculo; la ficha, 7, 30 y 90 días o un año; ningún gráfico elegía una versión del plan; el rango de repeticiones indicado no se dibujaba; BE no calculaba volumen y la palabra estaba prohibida en pantalla; «Patrones» tomaba siempre el ejercicio más registrado | **PROGRAMADA en `wp-graficos-por-fase` (PR en borrador, sin integrar) · GPF-D01 a GPF-D13 a ratificar**: un solo selector de período en los gráficos (4 y 12 semanas, 6 meses, un año, desde que la acompañás, a medida y por versión del plan con «La anterior» y «La siguiente»); la franja de lo indicado en GR-03; series y carga × repeticiones indicadas y hechas por sesión o semana (en el historial y en «Armá tu gráfico»), con una convención declarada; el ejercicio elegible en «Patrones». Sin operaciones nuevas en la API. Detalle: `docs/paquetes/WP-GRAFICOS-POR-FASE.md` |
| DL-188 | Pedido de Dirección · 2026-11-21 (el recorrido de la planificación de Nutrición en el escritorio profesional: «ponete a solucionar todo, empezá ya») | DL-186 · DL-146 · DL-163 (TB-07) · ED-02 · NUP-06 a 08 · NUP-10 · B10-01 · B10-10 §6-§8 · REG-06-157 · la decisión de Dirección del 18/11 (el «%» con su base) | La cabecera de un área ocupaba tres renglones, con un enlace largo para volver, «Actualizar» y la hora de la consulta; el acceso se partía; un error en línea movía su campo; el calculador tenía textos largos, un desplegable cortado, el ajuste con signo y la distribución por comida en el objetivo; las cantidades no llevaban ícono; la cuenta de los gramos ocupaba dos renglones; no estaba ten Haaf (2014) | **PROGRAMADA en `wp-recorrido-plan-pulido` (frente 1; PR en borrador, sin integrar) · RP-D01 a RP-D17 a ratificar · RP-19 «Sin saltos» (22/11) en `wp-recorrido-sin-saltos`, RP-D18 a RP-D26 a ratificar · RP-24 «Cierre de Nutrición» (22/11) en `wp-cierre-de-nutricion`, RP-D90 a RP-D99 a ratificar · RP-25 «Guardar como receta» (23/11) en `wp-opcion-como-receta`, RP-D100 a RP-D105 a ratificar**: la cabecera en una franja con la vuelta como botón, el acceso en un chip y la revalidación al volver a la pestaña («Hay datos nuevos · Ver»); las filas de campos alineadas por arriba; el calculador más corto, con lo largo detrás de «?» y «Fuente», los g/kg con límites y paso 0,1 y el ajuste sin signo; el reparto por comida a la vista en cada día tipo; el ícono con el número y la abreviatura; la cuenta de los gramos detrás de un «?»; ten Haaf y Weijs (2014) en sus dos variantes. Sin operaciones nuevas ni migraciones. Detalle: `docs/paquetes/WP-RECORRIDO-PLAN-PULIDO.md` |
| DL-189 | Pedido de Dirección · 2026-11-21 (la evaluación inicial «no le cierra»: un pantallazo del caso en lugar de la planilla) | RF-026 · RF-036 · RF-071 · REG-06-97 · REG-06-109 · DL-048 · DL-145 · DL-146 · DL-164 (D-3, D-4, D-6) · DL-165 (D-1, D-7) · DL-169 · DL-173 · DL-185 · DL-186 · Ley 26.529 art. 14 | La evaluación inicial era una planilla de «Concepto / Valor / Unidad / Fuente» con pastillas y el texto «BE no calcula»; los tres pasos de «Empezar el plan» ocupaban media pantalla; la fecha se escribía a mano; «Cargar con la persona» solo se abría desde una solicitud ya enviada y traía todas las preguntas a la vez | **PROGRAMADA en `wp-evaluacion-inicial-2` (PR en borrador, sin integrar) · EI-D01 a EI-D16 a ratificar**: la franja de los pasos, la fecha automática, la evaluación de Nutrición en tres bloques («Lo que contó», «Lo medido», «Lo que necesita el cálculo»), «Anotaciones» privadas, «Completarlo ahora con la persona» y lo crítico primero. Sin operaciones nuevas en la API ni cambios en la APK. Detalle: `docs/paquetes/WP-EVALUACION-INICIAL-2.md` |
| DL-190 | Decisión de Dirección · 2026-11-21 (Kerr de cinco componentes y elegir el método antes de medir; WP-ANTROPOMETRIA-METODO-Y-KERR) | DL-110 · DL-111 (decisiones 5 a 7) · DL-112 · REG-06-152 · REG-06-157 · REG-06-203/204/205 · RF-048 · RF-049 · ficha de métodos D-1 y D-3 · DL-152 | El método se elegía después de medir, sobre un único protocolo de 30 mediciones; Kerr quedaba en reserva (D-3 sin resolver) y faltaban siete mediciones para sus cinco masas | **PROGRAMADA en `wp-antropometria-metodo-y-kerr` (PR en borrador, sin integrar) · AK-D01 a AK-D14 a ratificar**: Kerr (1988) en seis métodos (la piel por sexo; adiposa, muscular, ósea y residual) con la tabla 4.3 y el apéndice A de la tesis, D-3 resuelta (muslo a 1 cm del pliegue glúteo, pecho mesoesternal, cintura mínima), siete mediciones nuevas en el catálogo del dominio (no en una versión del protocolo, que cortaría la comparabilidad), una migración que solo agrega y, en la toma, la suma frente al peso medido en kg y en %; elegir uno o varios métodos al empezar la toma, con la unión de lo que piden más peso, talla y edad, el habitual de la última toma (API-MHA-01, familia propia MHA, sin migración), «+ Otra medición» y la nota del suprailíaco de Jackson y Pollock (D-1). La APK 0.31 no se rompe. Detalle: `docs/paquetes/WP-ANTROPOMETRIA-METODO-Y-KERR.md` |
| DL-191 | Decisión de Dirección · 2026-11-22 («tus recomendaciones me parecieron perfectas, aplicalas así»; WP-RECETARIO-E-IMAGENES) | DL-119 · DL-120 · DL-180 (el patrón del canon) · DL-152 · REG-06-135 inciso 2 · 08 §21 · Ley 25.326 · Ley 11.723 | Cada foto de una receta se bajaba entera (un JPEG de 1600 px, unos 300 kB) aunque se mostrara en una miniatura; la imagen solo se cargaba en «Mis recetas»; no había recetas de BE para todos ni una forma de proponer una con su foto | **PROGRAMADA en `wp-recetario-e-imagenes` (PR en borrador, sin integrar) · REC-D01 a REC-D17 a ratificar**: la imagen de una receta en dos WebP de calidad 78 (1200 y 400 px), pedidas por variante; los medios de antes, con sus variantes perezosas e idempotentes, y sin variante lo guardado (la APK publicada sigue igual); una sola copia por huella del mismo dueño; el website achica antes de subir; el Recetario de BE (familia propia RCT): lista con rutas firmadas guardables de 6 a 7 horas, copiar con el mismo medio, proponer con la cesión de la foto versionada y registrada, Administración con autor y parecidas; la semilla de las 66 como comando (no se corrió en test); la imagen desde el cajón del plan. Una migración que solo agrega. Pendiente legal: la cesión, con el abogado. Detalle: `docs/paquetes/WP-RECETARIO-E-IMAGENES.md` |
| DL-193 | Decisión de Dirección · 2026-11-22 (sacar el asistente de 7 pasos de Nutrición; WP-SIN-ASISTENTE-DE-NUTRICION) | RF-030 · RF-031 · UC-P10 · UC-P11 · B10-05 §12 · DL-145 · DL-167 (ED-30) · EDC-11 · EDC-12 | El asistente de Nutrición (ED-30) repetía, en siete pasos, lo que el editor ya hacía; Dirección lo encontró engorroso y anticuado frente a la forma normal | **PROGRAMADA en `wp-sin-asistente-de-nutricion` (PR en borrador, sin integrar) · SAN-D01 a SAN-D10 a ratificar**: sin el asistente de Nutrición (el de Entrenamiento no se toca); todo camino que llevaba a él va a la vista del plan o al editor, y una dirección vieja con `asistente=N` abre la misma vista sin ese parámetro; lo que solo tenía el asistente pasa al editor: «Empezar en blanco» con una versión activa, el objetivo con su versión y su fecha y lo que está en proporción, y «Usarla ahora» para pasar al objetivo vigente. Sin cambios en la API ni en la base: el asistente no guardaba estado propio. Detalle: `docs/paquetes/WP-SIN-ASISTENTE-DE-NUTRICION.md` |
| DL-194 | Decisión de Dirección · 2026-11-22 (la app para la APK 0.32; WP-APP-0-32) | DL-170 (AV2-21) · DL-173 (PG-04) · DL-188 (RP-07) · DL-190 · DL-191 · DL-192 · DL-152 · B10-06 | Nutrición · Hoy cambiaba de opción con segmentos y una miniatura de 72 dp; el título grande ocupaba lo primero de Nutrición y Entrenamiento; los macros no tenían los íconos del website; la app no mostraba Kerr con sus nombres probados, no preguntaba en RPE ni pedía imágenes livianas | **PROGRAMADA en `wp-app-0-32` (PR en borrador, sin integrar) · A32-D01 a A32-D15 a ratificar**: el carrusel con imán, flechas, «Opción n de m» y puntitos, sin asomo; la foto grande a todo el ancho; el título fijo en la cabecera; los macros con ícono, número y abreviatura; Kerr con sus nombres; la notación RPE con la capacidad `training-effort-notation-1`, mandando el RIR; las imágenes por variante, tolerantes a una API sin DL-191, y la foto de una comida achicada en el teléfono; el script de congelado corregido. La APK 0.32 no se armó en el paquete. Detalle: `docs/paquetes/WP-APP-0-32.md` |
| DL-195 | Pedido de Dirección · 2026-11-23 («un tutorial para las primeras veces que se usan las interfaces»; WP-RECORRIDOS-GUIADOS) | DL-146 (ayudas cortas) · DL-145 · DL-167 (ED-15, la barra fija) · DL-188 (RP-19 y RP-24) · B10-10 §7 · RNF-ACC-001 | Los editores de los planes se explicaban en «Cómo se lee esta vista» y en la Guía, pero nada mostraba el flujo zona por zona la primera vez; no había un lugar para recordar, por usuario, una preferencia de la pantalla | **PROGRAMADA en `wp-recorridos-guiados` (PR en borrador, sin integrar) · GUI-D01 a GUI-D12 a ratificar**: una pieza propia del website (sin librería) que oscurece todo menos la zona del paso y pone al lado un cartel con «Paso n de m», «Omitir», «Anterior» y «Siguiente»/«Terminar», modal y manejable con el teclado; los recorridos de los editores de Entrenamiento y de Nutrición, de seis pasos cada uno, anclados con `data-recorrido`; aparece solo la primera vez, recordado por usuario en la API (API-RGU-01 y 02, familia propia RGU, una tabla nueva con su migración que solo agrega), con el navegador como respaldo; «Ver el recorrido» en la barra de cada editor. La APK no se tocó (anotado cómo hacerlo). Detalle: `docs/paquetes/WP-RECORRIDOS-GUIADOS.md` |
| DL-196 | Recorrido de Dirección · 2026-11-23 (E1 a E20: «la pantalla está muy sobrecargada», «hacerlo como Nutrición»; WP-EDITOR-ENTRENAMIENTO, parte A) | DL-122 · DL-137 · DL-178 · DL-181 · DL-188 (RP-19, RP-22, RP-24) · DL-192 · DL-195 · B10-06 · B10-10 · RNF-ACC-001 | El editor tenía tres columnas con acciones repetidas, sin fechas de inicio y fin ni duración de las fases, con «Antes de activar» como pestaña y trabas por la versión de la app de la persona; el calentamiento era una «C» sin cálculo | **PROGRAMADA en `wp-editor-entrenamiento-a` (PR en borrador, sin integrar) · EE-D01 a EE-D17 a ratificar**: dos columnas como Nutrición; el plan con inicio, duración o fin, objetivo y anotaciones privadas; las fases por semanas en desplegables, con sus días y «Copiar la fase anterior»; el almanaque y el panel contextual; «Antes de activar» al lado del botón; las aproximaciones «Por porcentaje» o «A mano» con redondeo por implemento; la máscara mm:ss y las acciones rápidas; ninguna traba por la versión de la app (quedan solo los recortes de forma de la APK 0.32). La planificación va en el JSON de la versión (sin migración), solo para el profesional. **Parte B PROGRAMADA en `wp-editor-entrenamiento-b` (PR en borrador) · EE-D30 a EE-D43 a ratificar:** progresiones y descargas como regla de la fase con vista previa, copiar + progresión, gráficos X/Y, carga para N repeticiones, la distribución por músculo con la silueta (**desvío de REG-06-139 decidido por Dirección, EE-D34**), frecuencia, equilibrios, estructuras, zonas a cuidar, el catálogo por músculo y los favoritos del plan. Detalle: `docs/paquetes/WP-EDITOR-ENTRENAMIENTO.md` |
| DL-197 | Recorrido de Dirección · 2026-11-25 (F1 a F25 sobre el editor de DL-196 y la estructura del prototipo que eligió: «Fases del plan» con su barra, cuadros para configurar, las sesiones como tarjetas; WP-EDITOR-ENTRENAMIENTO-TANDA-1) | DL-141 · DL-178 · DL-188 (RP-19) · DL-192 · DL-196 · B10-06 · REG-06-128 · RNF-ACC-001 | La tarjeta del plan descuadrada, el panel que se desbordaba, fases que sumaban más que el plan y se podían activar, aproximaciones que repetían cargas y heredaban el RIR y el descanso común, una planilla con columnas cortadas y demasiados controles a la vista, y un catálogo que no listaba nada hasta buscar ni se podía filtrar | **PROGRAMADA en `wp-editor-entrenamiento-tanda-1` (PR en borrador, sin integrar) · ET1-D01 a ET1-D20 a ratificar:** la barra de fases y los cuadros «Configurar plan», «Editar fase», «Días de la semana», «Agregar ejercicios», «Aproximaciones», «Editar todas las series» y «Más opciones», cada uno con su «?» y un ejemplo resuelto; **con fases de más no se activa** (`PHASES_EXCEED_PLAN_WEEKS`); la intensidad del plan elegida una vez y heredada; aproximaciones que nunca repiten ni llegan a la de trabajo, sin RIR y con su descanso; la clasificación del catálogo (migración aditiva `20261125120000`, **la de los 186 a validar por Elián**); «Catálogo de BE» en «Mis ejercicios»; los ejes desde 0. Detalle: `docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-1.md` |
| DL-198 | Decisiones de Dirección · 2026-11-25 (el 1RM con tres orígenes y la calibración del día cero; lo que la tanda 1 dejó para la tanda 2; WP-EDITOR-ENTRENAMIENTO-TANDA-2) | DL-171 · DL-192 · DL-196 · DL-197 · DL-152 · DL-108 · DL-182 · B10-06 · REG-06-128 · RNF-ACC-001 | El % RM sin un 1RM numérico, la persona que veía siempre la carga de la semana 1, ninguna forma de ver el plan como le llega, el esfuerzo de la sesión afuera (RPE-D09), plantillas que perdían la planificación, la clasificación de un propio que no se podía cambiar y desplegables desparejos | **PROGRAMADA en `wp-editor-entrenamiento-tanda-2` (sale de #324; PR en borrador, sin integrar) · ET2-D01 a ET2-D17 a ratificar:** el 1RM de referencia (`BE-E1RM` v2) con la calibración, el último registro en rango y lo declarado, el más reciente y el aviso si se aleja más del 10 % (API-RMX-01 y 02); el % RM con su base; la carga de cada semana en las lecturas del titular, en los mismos campos; «Ver como la persona»; el esfuerzo de la sesión (Foster, API-ESF-01 y 02); las plantillas con su planificación; la clasificación de un propio (API-EJE-06); migraciones aditivas `20261125125900` y `20261125130000`. Detalle: `docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-2.md` |
| DL-199 | Encargo de Dirección · 2026-11-25 (la prueba completa del editor de Entrenamiento; WP-EDITOR-ENTRENAMIENTO-TANDA-3) | DL-191 · DL-196 · DL-197 · DL-198 · DL-178 · DL-152 · DL-155 · B10-06 · REG-06-128 · RNF-ACC-001 | Sin planes completos de BE para empezar, ninguna sugerencia desde lo que hizo la persona, el cardio cargado como series × repeticiones × kg, sin reordenar arrastrando ni «Deshacer», lo BAJA de las tandas 1 y 2 y un editor sobrecargado (E5) | **PROGRAMADA en `wp-editor-entrenamiento-tanda-3` (PR en borrador, sin integrar) · ET3-D01 a ET3-D39 a ratificar:** las Plantillas de BE (cuatro, propuesta a validar por Elián) con las cargas en % RM resueltas con el 1RM de la persona (API-TPB-01 a 04, Administración las ofrece o las retira; migración aditiva `20261126120000`); la sugerencia «+2,5 kg la próxima» con su motivo; el cardio con duración, distancia e intensidad en los parámetros de siempre; reordenar arrastrando o con el teclado y «Deshacer» (Ctrl+Z); lo BAJA; la pasada de densidad. Detalle: `docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-3.md` |
| DL-200 | Pedido de Dirección · 2026-11-25 («hay que tildar casilleros para tener más de un resultado… no es práctico»; WP-ANTROPOMETRIA-RESULTADOS) | DL-111 · DL-112 · DL-190 · REG-06-156/157/158 · REG-06-203/204/205 · RF-048 · RF-049 · TEST-PRJ-009 | Cada resultado era una corrida aparte, elegida en una lista y calculada de a una; «Qué vas a calcular» se tildaba por métrica; la densidad no se veía; las masas, el fraccionamiento y lo retirado por DL-112 no estaban; Kerr iba aparte; los resultados no decían su cambio; doce acciones subrayadas | **PROGRAMADA en `wp-antropometria-resultados` (PR en borrador, sin integrar) · AR-D01 a AR-D16 a ratificar**: la cadena de derivaciones del dominio (lo medido, la ecuación, la conversión con Siri y Brožek, las masas y el fraccionamiento en cuatro componentes con Rocha y Würch) para 20 métodos, con las mismas reglas publicadas; la toma con el resumen arriba y cada método en su desplegable, cada valor con su origen, su «?» con la cuenta y lo que le falta, y su cambio desde la anterior; «Qué vas a calcular» por método; guardar en la historia al registrar y desde la toma. Sin API ni migración; la APK 0.32 no cambia. Detalle: `docs/paquetes/WP-ANTROPOMETRIA-RESULTADOS.md` |
| DL-201 | Pedido de Dirección · 2026-11-26 («Progresión…» en un cuadro ancho y por ejercicio, con el patrón de la intensidad; WP-PROGRESION-POR-EJERCICIO) | DL-196 parte B (EE-D30) · DL-197 (ET1-D11, ET1-D17, ET1-D20) · DL-199 · B10-06 | «Progresión…» se abría en el panel lateral angosto, con desplazamiento; la regla era una por fase y «Los ejercicios elegidos» dejaba a los demás sin regla: no se podía dar a un ejercicio una progresión distinta de la de su fase ni dejarlo quieto | **PROGRAMADA en `entrenamiento/progresion-por-ejercicio` (PR en borrador, sin integrar) · PE-D01 a PE-D16 a ratificar:** un cuadro ancho en dos columnas (la configuración y la vista previa en vivo), con el «?» pegado al título; la regla de la fase (`prescriptionIds` en `null`) la hereda cada ejercicio y una regla propia la pisa, o lo deja «Sin progresión»; como mucho una propia por ejercicio, validado en el contrato; hasta 200 reglas; se abre también desde el «Más» del ejercicio; «Deshacer», «Duplicar fase» y las Plantillas de BE las llevan; la regla propia vive con su fase: un ejercicio que termina en otra la pierde al guardar (PE-D16). Sin migración; la APK no cambia. Detalle: `docs/paquetes/WP-PROGRESION-POR-EJERCICIO.md` |
| DL-202 | Decisión de Dirección · 2026-11-26 («Pedir el esfuerzo de cada serie»; WP-ESFUERZO-POR-SERIE) | DL-192 · DL-196 · DL-198 · DL-178 · DL-161 · DL-171 · REG-06-129 · INV-06-152 | La app preguntaba siempre el esfuerzo de cada serie, también de las aproximaciones y a quien no lo usa; el plan no tenía cómo decir que no; Registros decía «RIR: sin dato» en cada serie de quien no lo escribe | **PROGRAMADA en `entrenamiento/esfuerzo-por-serie` (PR en borrador, sin integrar) · EP-D01 a EP-D09 a ratificar:** la casilla en «Configurar plan», apagada por defecto, con el texto en la notación del plan (`planning.askSetEffort`); los planes de antes, encendidos solo si la persona ya declaró esfuerzos en ese plan (lo resuelve la API en API-SER-01 y API-SER-02); la app sin el campo apagada (la sesión, «Ya la hice», la corrección sin esfuerzos registrados), las aproximaciones nunca, y lo que no se pregunta no se registra; la capacidad `training-set-effort-1`; Registros sin el RIR vacío. Sin migración; la APK no se construyó. Detalle: `docs/paquetes/WP-ESFUERZO-POR-SERIE.md` |
| DL-203 | Decisiones y pedido de Dirección · 2026-11-26 (sacar los microciclos; arreglar la galería de presets; «reutilizar patrones en cada nivel y adaptarlos después»; WP-PRESETS-POR-NIVEL) | DL-109 · DL-167 (ED-11, ED-13) · DL-192 · DL-196 · DL-198 (ET2-D05, ET2-D18) · DL-199 · ED-D2 · B10-06 · 09v10:281-283 | Los microciclos se armaban desde cero, semana por semana; los presets de BE decían «RIR 2» en un plan en RPE o en % RM; «Elegí un preset» repetido y el «?» sin ejemplo; solo se reutilizaban un plan entero y unas series, no una fase ni una sesión | **PROGRAMADA en `entrenamiento/presets-por-nivel` (PR en borrador sobre #329, sin integrar) · PN-D01 a PN-D17 a ratificar**: sin microciclos nuevos (los viejos se leen y se editan); los presets de BE en la intensidad del plan o del ejercicio, con la carga del 1RM en % RM; los presets de fase y de sesión del profesional, sin cargas ni notas, con una sola galería por niveles (Plan, Fase, Sesión, Series) y un solo «Deshacer». API-HAB-06 a 08 con `kind`, sin migración. Detalle: `docs/paquetes/WP-PRESETS-POR-NIVEL.md` |
| DL-204 | Pedido de Dirección · 2026-11-26 (la progresión en «La carga por semana», un gráfico «Serie por serie» y lo anterior y lo realizado en los dos; WP-GRAFICOS-DEL-EJERCICIO) | DL-196 parte B (E7, E18) · DL-197 (ET1-D17, ET1-D20) · DL-198 · DL-201 · DL-174 · B10-06 · RNF-ACC-001 | El gráfico del ejercicio no decía qué progresión lo regía ni llevaba a cambiarla; no había forma de ver las series una por una con su carga y su parte del 1RM; lo de antes del plan y lo realizado no se veían junto a lo planificado | **PROGRAMADA en `entrenamiento/graficos-del-ejercicio` (PR en borrador sobre #332, con #330 unida; sin integrar) · GE-D01 a GE-D12 a ratificar:** la regla que rige con su origen y «Cambiar progresión…» (el cuadro ancho de DL-201 con el ejercicio elegido); hasta 12 semanas antes del inicio, lo planificado antes (la instantánea de cada sesión registrada) y lo realizado (lo más alto de cada semana), con el separador y la leyenda fija; «Serie por serie» con A1… y S1…, desde 0, el 1RM punteado, «25 kg · 25 % del 1RM», el selector de semana y lo realizado encima. Sin API nueva ni migración; la APK no cambia. Detalle: `docs/paquetes/WP-GRAFICOS-DEL-EJERCICIO.md` |

---

## DL-001 — Autorización de implementación no formalizada

**Qué dice el legajo.** 07 §0.2: «Autorización de implementación — **NO OTORGADA** por este documento; requiere acto separado». `actas/BORRADOR_ACTA_DIR_034_v0.1.1_GATE_IMPLEMENTACION_NO_FIRMADA_2026-09-09.md`: «Estado: `NO FIRMADA · NO AUTORIZA IMPLEMENTACIÓN`».

**Qué pasó.** WP-01 se ejecutó por orden directa de Dirección del 2026-09-16 (decisión de abandonar `be-health` y arrancar limpio). Además, el paquete WP-01 menciona `ACTA-DIR-001 … 035`, pero la entrega contiene solo `021…033` y el borrador `034`.

**Por qué importa.** Un tribunal puede preguntar con qué acto se autorizó escribir código si el propio 07 dice que no estaba otorgado.

**Opciones.**
- **A.** Firmar ACTA-DIR-034 (o emitir ACTA-DIR-035) que autorice la implementación y deje constancia de WP-01 como primer paquete, con referencia a este registro.
- **B.** Emitir un acta acotada a infraestructura sin datos reales (WP-01) y reservar el gate 034 para el primer paquete con lógica de negocio.

**Provisorio en código.** Ninguno. WP-01 no contiene lógica de negocio ni datos.

**Resolución — CERRADA el 2026-09-18.** Dirección firmó `actas/ACTA_DIR_034_v1.0_GATE_IMPLEMENTACION_FIRMADA_2026-09-18.md`, una variante de la opción A:
- autoriza la implementación en el alcance WP-01 a WP-07, cada paquete con sus IDs fijados antes del primer commit;
- **ratifica** WP-01, que se ejecutó antes de la firma por orden directa de Dirección;
- el borrador v0.1.1 se conserva sin cambios porque integra el manifiesto.

La observación sobre las actas 001–020 no incluidas en la entrega queda como nota de inventario (ACTA-DIR-034 §14, Nota 3) y no bloquea.

---

## DL-002 — Versiones del 07 vs versiones decididas en WP-01

**Qué dice el legajo.** 07 §13.1 y §15 describen Node 20, NestJS 10.4.22, Prisma 5.22.0, Next 15.5.19, TS 5.9.3. 07 §34: «runtime Node 20 slim». 07 §21: PostgreSQL «versión objetivo: la mayor estable soportada por la plataforma» (Render: 18).

**Qué decidió WP-01.** Node 22 LTS, NestJS 11, Prisma 6, Next ≥ 15.5.24 (Next 15.5.19 tiene dos RCE críticas: `GHSA-p293-qw3h-jr36`, `GHSA-2xp9-vwfh-vxw4`), PostgreSQL 16 alineado con el harness.

**Opciones.**
- **A.** Refinar 07 §15/§21/§34 con las versiones de `DECISIONES_TECNICAS.md` (el 07 pasa a reflejar lo desplegado).
- **B.** Declarar 07 §13/§15 como AS-IS histórico de `be-health` y `DECISIONES_TECNICAS.md` como fuente de versiones vigentes, con referencia cruzada.

**Provisorio en código.** Versiones de WP-01 (ver `DECISIONES_TECNICAS.md`).

---

## DL-003 — Estructura mínima de `Identidad BE` vs schema mínimo de WP-01

**Qué dice el legajo.** 06 §5.4.2, estructura conceptual mínima de Identidad BE: identificador de dominio · **referencia a Perfil propio (exactamente una después de un registro exitoso)** · referencias a métodos de acceso · estado operativo de cuenta · **autoría de creación** · momento de ocurrencia · momento de registro · **procedencia**. `INV-06-22`: «Una Identidad BE registrada exitosamente posee un único Perfil propio» — se viola cuando existen cero.

**Qué pidió WP-01.** Solo `Identidad` con estado (`T-06-02`) y par temporal (`T-06-24`); ningún modelo más.

**Por qué no se puede tal cual.** Con solo `Identidad`, cualquier fila creada (incluido un seed) sería una identidad sin Perfil propio, autoría ni procedencia: viola `INV-06-22` y deja incompleto 06 §5.4.2.

**Opciones.**
- **A.** Mantener el schema mínimo de WP-01 y **no crear filas de Identidad** hasta el paquete de M-01 (UC-P25), que incorpora Perfil propio, Método de acceso, autoría y Procedencia (`T-06-23`) en una sola migración aditiva.
- **B.** Ampliar WP-01 con `PerfilPropio` y una estructura mínima de `Procedencia`, para que el seed sintético pueda crear identidades completas.

**Provisorio en código.** Opción A: schema mínimo, **sin seed de Identidad**. La base no está vacía: contiene `_prisma_migrations`.

**Cierre (2026-09-19, WP-02).** La migración aditiva `20260918200000_identidad_y_sesiones` completa la estructura del 06 §5.4.2: Perfil propio (1:1, con INV-06-22 verificado por un constraint trigger diferido), métodos de acceso, autoría de creación y procedencia. La única forma de crear una Identidad es el registro (UC-P25), que crea todo en una transacción. Pruebas: `schema.int-spec.ts` (INV-06-22) y `registro.int-spec.ts` (TEST-UC-P25).

---

## DL-004 — `/health` fuera del prefijo obligatorio `/api/v1`

**Qué dice el legajo.** 09 §3.1: «prefijo obligatorio `/api/v1`». 09 no contrata ninguna operación de salud. 07 §13.2 documenta `api/v1` con `exclude health`, y 07 §30 define `/health`, `/health/live`, `/health/ready`.

**Opciones.**
- **A.** Agregar al 09 una excepción explícita para señales de infraestructura (`/health*`), con su forma de respuesta (la implementada: `{ data: { estado, ambiente, version, dependencias } }` y 503 `DB_UNAVAILABLE` con ErrorEnvelope).
- **B.** Mover las señales a `/api/v1/health*` y ajustar `healthCheckPath` en `render.yaml`.

**Provisorio en código.** Según 07: fuera del prefijo. Cubierto por prueba (`health no queda bajo /api/v1`).

---

## DL-005 — Sin código de error para falla interna inesperada

**Qué dice el legajo.** 09 §3.2 enumera 401, 403, 404, 409, 422, 429 y 503. No hay código para un error interno no previsto (500).

**Opciones.**
- **A.** Agregar `500 INTERNAL_ERROR` al catálogo del 09, con `message` genérico y sin `details`.
- **B.** Declarar que toda falla no prevista se expone como `503 DEPENDENCY_UNAVAILABLE`.

**Provisorio en código.** WP-01 no tiene operaciones que puedan producirlo; se implementó solo el ErrorEnvelope para `404 RESOURCE_NOT_FOUND` y `503 DB_UNAVAILABLE`. No se inventó un código.

**Hallazgo (WP-02, 2026-09-18).** El código sí existe en el legajo, aunque no en el consolidado: el contrato transversal lo lista como «500 | `INTERNAL_ERROR`» (09v7:185), y la semántica «500 | falla no clasificada» está en 09v7:207 y 09v8:1837. Lo que falta es su incorporación al §3.2 consolidado del 09. **Provisorio en WP-02:** `500 INTERNAL_ERROR` con `message` genérico y sin `details`, citando 09v7:185. **Condición de cierre:** el 09 consolida el código en §3.2.

---

## DL-006 — Pre-deploy de migraciones en Render plan gratuito

**Qué dice el legajo.** 07 §36: fases «build → **pre-deploy: `prisma migrate deploy`** (si falla, el deploy aborta y la versión anterior sigue) → readiness gate → switch».

**Por qué no se puede tal cual.** Documentación de Render (consultada 2026-09-16): «The pre-deploy command is available for paid web services». El ambiente `test` usa plan gratuito.

**Qué se implementó.** El contenedor ejecuta `prisma migrate deploy` como primer paso del arranque y solo después levanta la API. Si la migración falla, el proceso termina, `/health/ready` nunca responde 200 y Render cancela el deploy conservando la versión anterior («If any new instance fails to become healthy during this process, Render cancels the entire deploy»). Además `/health/ready` verifica que las migraciones embebidas estén aplicadas.

**Opciones.**
- **A.** Aceptar en 07 §36 la equivalencia «migración en arranque + readiness gate» para planes sin pre-deploy.
- **B.** Pasar la API a instancia paga (Starter) y usar `preDeployCommand`.

---

## DL-007 — Runtime del website

**Qué dice el legajo.** 07 §34: «imagen OCI del Web (Dockerfile multi-stage con `next build` `output: 'standalone'`)». 07 CAND-07-J (aprobada condicionada): preferencia **C → A → B**, C = export estático + ruteo por path de la plataforma.

**Qué se verificó.** Render Static Site admite rewrite de path a URL externa y cabeceras propias (docs Render, 2026-09-16). La app compila con `output: 'export'`.

**Opciones.**
- **A.** Actualizar 07 §34 para reflejar la opción C (sin imagen del web).
- **B.** Volver a la opción A (runtime Next en contenedor) cuando aparezca una necesidad de SSR.

**Provisorio en código.** Opción C: Render Static Site con rewrite `/api/*` hacia la API.

**Nota (2026-09-19).** El export estático se mantiene, pero la topología pasa de la opción C a la **B de CAND-07-J** («export estático + CORS») por decisión de Dirección (DL-030): el website llama a la API directo para que la API vea la IP real (08 §12.2). Con eso, la opción A de esta entrada queda así: actualizar 07 §34 para reflejar la opción B, sin imagen del web y con CORS.

---

## DL-008 — La sincronización del Blueprint despliega sin esperar a la CI

**Qué dice el legajo.** 07 §36: «`test` ← auto-deploy "After CI Checks Pass" sobre main». La CI tiene que pasar antes de que un artefacto llegue a `test`.

**Qué se observó (2026-09-18).** Con el push de `eaf785c` (solo cambiaba `CORS_ALLOWED_ORIGINS` en `render.yaml`), el Blueprint sincronizó la variable y Render reconstruyó `be-api`: `/health` informa `construidoEn: 17:25:44Z`, mientras la CI de ese commit corrió de 17:25:22Z a 17:27:04Z. El deploy que dispara el Blueprint no respeta `autoDeployTrigger: checksPass`, que solo gobierna los deploys por código. Esta vez la CI terminó en verde, así que no hubo daño.

**Por qué importa.** Un cambio en `render.yaml` junto con código roto puede llegar a `test` antes de que la CI lo rechace. La API igual tiene red: si la migración o el arranque fallan, el readiness gate cancela el deploy. Pero una regresión funcional pasaría.

**Opciones.**
- **A.** Aceptar la excepción en 07 §36: los cambios de configuración de plataforma se aplican al integrarse, y el readiness gate es la única barrera. Todo cambio a `render.yaml` va en un PR propio, sin código.
- **B.** Desactivar la sincronización automática del Blueprint y aplicarla a mano («Manual Sync») solo después de que la CI de ese commit esté en verde.

**Provisorio.** Ninguno en código. Hasta la decisión, los cambios de `render.yaml` se integran en commits sin cambios de código.

---

## Entradas abiertas en WP-02 (2026-09-18)

> Formato ampliado desde WP-02, según el 12:402-405: prioridad, condición de cierre y evidencia. Cada entrada cita `archivo:línea` con abreviaturas (09v7 = 09_AUX v0.7, 09v8 = 09_AUX v0.8, 09v12 = 09_AUX v0.12, 10-B02 / 10-ADD / 10-B10 = documentos de UX). Definición del paquete: `docs/paquetes/WP-02.md`.

## DL-009 — Perfil propio sin campos aprobados

**Prioridad:** media · **Documento:** 06 §5.5 y §5.12 · 05 UC-P25 · 09v8 ACC-01/06 · **Estado:** DECIDIDA E IMPLEMENTADA (2026-10-15)

**Qué dice el legajo.**
- UC-P25 exige que «el perfil propio queda asociado» (05:14047-14053).
- ACC-01 «crea una identidad BE única + perfil propio» (09v8:264).
- INV-06-22 exige exactamente un Perfil propio (06:2435).
- Ningún documento aprueba sus campos: «B-01 no inventa datos personales que 04/05 no aprobaron» (06:2034-2046). 05 dice «sin fijar aquí su estructura» (05:14045), y 09v8 marca los «campos exactos del profile común» como deliberadamente no cerrados (09v8:1955).
- §5.12 fija «Identidad BE — Versión de Perfil propio 1 : 1..N» (06:2397), mientras §5.5.2 dice «exactamente una cuando existe contenido confirmado» (06:2042).

**Por qué no tal cual.** Sin campos no hay contenido que versionar. Crear una versión vacía para cumplir §5.12 sería inventar contenido.

**Opciones.**
- **A.** Perfil propio 1:1 creado en la transacción del alta, sin versión mientras no haya campos aprobados. ACC-06 queda diferida.
- **B.** Aprobar un campo mínimo, por ejemplo el nombre visible (C3), emitir la Versión 1 en el alta y habilitar ACC-06.

**Provisorio en código.** A. `PerfilPropio` existe con `versionEfectivaId = null`; INV-06-22 se cumple y DL-003 se cierra.

**Condición de cierre.** Dirección aprueba los campos del perfil propio, o declara que el perfil no tiene contenido en el MVP y corrige §5.12.

**Decisión de Dirección (2026-10-15).** «Pongámosle nombres, ya no id o esa “matrícula”; empecemos a usar datos,
aunque sean sintéticos, lo más parecido a la realidad». Se implementó la opción B con un solo campo, en el PR #159:
- **El nombre visible** (C3, «contacto mínimo del vínculo», 08 §11): optativo, de 1 a 60 caracteres, sin caracteres
  de control ni invisibles. Lo declara, lo cambia o lo quita la persona, en «Cuenta» del website.
- **Con historia** (§5.5; REG-06-20): cada cambio es una `VersionDePerfilPropio`, que la base solo deja agregar, y el
  perfil apunta a la última. No hay versión en el alta: una persona sin nombre no tiene contenido que versionar
  (§5.5.2, «exactamente una cuando existe contenido confirmado»). El alta no cambia.
- **API-ACC-06** (`PATCH /me/profile`, con `expectedVersion`; 409, 422 y 400 como dice el 09v8:509-554) y su lectura,
  **API-ACC-06-PROPIA** (`GET /me/profile`), una extensión declarada. `/me` no cambia: su respuesta es estricta, y la APK
  instalada la valida campo por campo (ficha 1 de las fichas del 2026-10-02). La APK lo suma en su próxima versión.
- **Pruebas:** `contratos-perfil-propio.test.ts` (dominio) y `perfil-propio.int-spec.ts` (integración, en la CI).

**Lo que sigue abierto.** Otros campos del perfil (altura, nacimiento: DL-023 y DL-095) y §5.12 («1 : 1..N»), que
el 06 tendría que leer como «1 : 0..N» mientras el contenido sea optativo.

## DL-010 — El registro distingue identificador nuevo de existente (201 frente a 409)

**Prioridad:** alta · **Documento:** 09v8 ACC-01 · 08 §24.5 · 04 RNF-SEC-003 · **Estado:** ABIERTA

**Qué dice el legajo.**
- ACC-01 responde 201 con `identityId` o `409 REGISTRATION_NOT_AVAILABLE`, «deliberadamente neutral» (09v8:271-295).
- También exige que «no se filtra públicamente que una cuenta concreta ya exista» (09v8:269).
- El 08 lo extiende a todos los flujos: «sin revelar existencia de cuentas en ningún flujo» (08:570).

**Por qué no tal cual.** Aunque el mensaje sea neutral, la diferencia 201/409 es un oráculo de existencia. Una salida sin oráculo exige un canal fuera de banda (un correo de confirmación), y el correo no tiene RF activo ni se presupone (08:569).

**Opciones.**
- **A.** Usar el contrato literal: 409 con un mensaje único para cualquier causa, trabajo de hash equivalente en las dos ramas y rate limiting por IP.
- **B.** Responder de forma uniforme sin crear nada y confirmar el alta por un canal fuera de banda. Contradice el 201 de ACC-01 y requiere un RF de canal.

**Provisorio en código.** A.

**Condición de cierre.** Dirección acepta el riesgo residual o aprueba un canal de confirmación.

## DL-011 — Unicidad del identificador: global, incluye cuentas cerradas

**Prioridad:** media · **Documento:** 06 INV-06-24, REG-06-19, §5.7.2 · 08 §16 · **Estado:** ABIERTA

**Qué dice el legajo.**
- CERRADA es terminal y sin reapertura (06:2129; 08:436).
- REG-06-19 manda «conservar la identidad existente» (06:1986-1995).
- Ningún documento decide si el correo de una cuenta cerrada vuelve a estar disponible.

**Opciones.**
- **A.** Índice único global sobre `(tipo, referencia)`. Quien cerró su cuenta no puede volver a registrarse con el mismo correo y recibe el mismo 409 neutral.
- **B.** Índice parcial que excluye las cuentas CERRADAS. Libera el correo, a costa de crear una identidad paralela para la misma persona.

**Provisorio en código.** A: índice `metodo_de_acceso_tipo_referencia_key`.

**Condición de cierre.** El 08 decide la reversibilidad y la liberación del identificador tras el cierre.

## DL-012 — Sesión: formato, transporte, TTL y renovación

**Prioridad:** media · **Documento:** 07 §43-bis, 07:537, 07:786-789 · 08 §26 · 09v7 T01 · 09v8 ACC-02 · **Estado:** DECIDIDA (2026-10-03)

**Qué dice el legajo.**
- Las sesiones son revocables server-side (08:589).
- El 07 aprueba la opción «A+B»: tabla de sesiones más `tokenVersion` (07:1785-1795).
- La revocación «no dependa del TTL del JWT» (07:1799).
- El acceso dura ≤24 h sin renovación (08:590, PROPUESTA BE).
- JWT en memoria en el MVP, «hasta refresh rotativo» (07:789).
- El transporte, cookie o Bearer, queda abierto (09v8:336, 1957).
- ACC-02 devuelve `renewable: true`, pero no existe ninguna operación de renovación.

**Opciones.**
- **A.** JWT corto con la fila de sesión verificada en cada request, Bearer en memoria en website y APK, sin renovación. Recargar el website o reiniciar el APK obliga a volver a iniciar sesión (07:537). No hay superficie de CSRF.
- **B.** Cookie httpOnly en el website y SecureStore en el APK, con refresh rotativo (T-10 del 07).

**Provisorio en código.** A, con TTL de 12 h y `renewable: false`.

**Sustituida en el website por DL-147 (2026-10-19).** Una recarga ya no obliga a volver a entrar: la cookie de reanudación (HttpOnly) devuelve un token de la misma sesión. La APK sigue con lo decidido el 2026-10-03 (abajo).

**Condición de cierre.** Se implementa el refresh rotativo (T-10) o Dirección ratifica A para el MVP.

**Nota del 2026-10-03: por qué la APK vuelve a la bienvenida.** Dirección informó, en la prueba de la 0.13.1, que la APK
vuelve a la bienvenida después de cerrarla y también después de un tiempo que no se midió
(`EVIDENCIA/PRUEBA-MANUAL-0.13.1`). Que vuelva a la **bienvenida**, y no a Iniciar sesión con un aviso, quiere decir que
se perdió la memoria de la app. La API no rechazó la sesión. Hay dos causas:
- **El proceso se cierra.** Pasa al cerrar la app desde Recientes, o cuando Android cierra una app en segundo plano para
  liberar memoria, cosa frecuente en teléfonos con poca. Es la opción A de esta deuda, que sigue vigente: el token vive
  solo en memoria.
- **La actividad se recrea.** Android la recrea al cambiar el tamaño de letra o de visualización, el idioma o la negrita
  del sistema. El proceso sigue vivo, pero React vuelve a montar la raíz y la sesión estaba en su estado. **Esta causa
  se corrigió** en la rama `apk/sesion-y-navegacion`, ~~sin integrar~~ integrada en `main` el 2026-10-03 con la candidata 0.13.2 (`2f0c140`): la sesión vive fuera del árbol de React, siempre en
  memoria.

Además:
- La API no transforma una falla pasajera en un rechazo de sesión. El secreto de firma es obligatorio y no se genera al
  arrancar.
- La APK solo sale de la sesión ante un código de sesión. Un 403, un 429, un 5xx o la falta de red no la cierran, y
  ahora una prueba lo fija.
- La sesión vence a las 12 h del inicio, aunque se use, y no por inactividad. Al vencer, la APK lo dice.

**Propuesta, a decidir por Dirección: continuidad en el teléfono dentro de la misma sesión.**
- **Qué se guarda.** El token que ya existe se guarda en el almacenamiento seguro de Android (Keystore, con
  `expo-secure-store`) hasta su `expiresAt`, como mucho 12 h. No se guarda la contraseña.
- **Qué no cambia.** No hay renovación ni otro mecanismo de autenticación. La API sigue verificando la fila de sesión en
  cada request, así que «Cerrar todas las sesiones» y la revocación siguen cortando en el pedido siguiente.
- **Cuándo se borra.** Al cerrar la sesión, al vencer y ante cualquier código de sesión.
- **Qué cambia.** Reiniciar la APK ya no obliga a volver a iniciar sesión, cosa que hoy fija el 07:537. Por eso decide
  Dirección.
- **Qué hace falta.** Una dependencia nativa nueva y una APK nueva. Es la mitad de la opción B (SecureStore sin refresh
  rotativo).
- **Riesgo.** Con el teléfono desbloqueado, alguien que tome la app entra hasta que la sesión venza o se la revoque.
- **Alternativa.** Ratificar A tal como está. Para la demostración, conviene no cerrar la app ni cambiar de aplicación
  por mucho tiempo.

**Decisión de Dirección del 2026-10-03 (tanda de cierre de la candidata 0.13.2).** Se aprueba la propuesta: el token de
sesión se guarda en el almacenamiento seguro del teléfono hasta su vencimiento, sin guardar la contraseña y sin
renovación automática.
- **Qué rige en la APK.** La credencial va a `expo-secure-store` (Keystore de Android), fuera del respaldo automático de
  Android. Son el token, la identidad, `expiresAt` y la vigencia. No se guardan datos de salud ni la pantalla.
- **Un token guardado no es una sesión autorizada.** Al abrir la app se verifica con la API (API-ACC-05, `/me`) antes de
  mostrar nada protegido.
  - Si la API dice que venció o que no sirve, se borra y se va a Iniciar sesión con su aviso.
  - Sin red, con 429 o con 5xx, no se borra: la app dice que no pudo verificarla y deja reintentar.
- **Se borra** al cerrar la sesión, al cerrar todas las sesiones, al vencer y ante cualquier código de sesión.
- **Qué no cambia.**
  - La duración: 12 h desde el inicio, con `renewable: false`.
  - La verificación de la fila de sesión en cada request, y la revocación.
  - El website, que sigue con la opción A: la sesión vive en memoria.
- **Relación con el legajo.** La decisión se aparta de 07:537 («reiniciar el APK obliga a volver a iniciar sesión») y
  de 07:789 («JWT en memoria en el MVP»). Esos textos están protegidos por el manifiesto y no se modifican: la decisión
  rige desde este registro hasta la próxima versión del legajo.
- **Implementación y pruebas.**
  - El código está en `apps/mobile/src/sesion-persistente.ts` y `almacen-seguro.ts`, en la rama
    `apk/sesion-y-navegacion` (#136), ~~sin integrar~~ integrada en `main` el 2026-10-03 con la candidata 0.13.2 (`2f0c140`) y publicada en la APK 0.13.2.
  - `scripts/sesion-persistente.test.mjs` cubre los ocho casos de la tanda con un almacén falso.
  - **Un mock no prueba que Android conserve el valor al cerrar el proceso**: se comprueba en el teléfono con la APK
    0.13.2.
- **Riesgo aceptado.** Con el teléfono desbloqueado, quien tome la app entra hasta que la sesión venza o se la revoque.
  «Cerrar todas las sesiones», desde otro dispositivo, corta en el pedido siguiente.

## DL-013 — No hay política de contraseñas en el legajo

**Prioridad:** media · **Documento:** 08 §24.2 · 09v8:1953-1964 · **Estado:** ABIERTA

**Qué dice el legajo.** Solo fija el hash: «bcrypt costo 10 — se conserva como mínimo» (08:567). No fija longitud, composición ni listas de contraseñas prohibidas.

**Opciones.**
- **A.** Mínimo técnico provisional: 12 caracteres (OWASP ASVS 2.1.1) y máximo 72 bytes (límite de bcrypt), sin reglas de composición.
- **B.** Que el 08 fije la política y se la adopte.

**Provisorio en código.** A, validado igual en `@be/domain` para la API y los dos clientes. Si no cumple, `400 INVALID_REQUEST` con `issues`.

**Condición de cierre.** El 08 fija la política.

## DL-014 — Neutralidad del login: sin tolerancia de tiempo normada; cuentas no operativas

**Prioridad:** alta · **Documento:** 09v8:361-373, 1849 · 09:230 · 04 RF-006 · 11A:522 · **Estado:** ABIERTA

**Qué dice el legajo.**
- Identificador inexistente y contraseña incorrecta deben ser «observacionalmente neutral» (09v8:1849).
- Las diferencias de timing se admiten «más allá de tolerancias operativas inevitables», sin un umbral (09:230).
- Para una «cuenta no utilizable cuando revelarlo sea sensible», 401 neutral, sin decir cuándo lo es.
- RF-006 pide informar el estado de la cuenta (04:139).

**Opciones.**
- **A.** Todas las ramas ejecutan exactamente una comparación bcrypt (con un hash señuelo si no hay credencial) y una escritura de auditoría, y responden `401 INVALID_CREDENTIALS` con el mismo cuerpo. Esto incluye las cuentas SUSPENDIDA y CERRADA. La prueba compara medianas con una tolerancia declarada: el máximo entre 50 ms y un 35 % de la mediana.
- **B.** Aserción bloqueante solo sobre código y cuerpo, y el tiempo como medición informativa.

**Provisorio en código.** A. La causa real queda solo en la auditoría interna (09v7 T16). El hash señuelo toma el costo **más frecuente entre los hashes guardados**, no el configurado: si `BCRYPT_COST` sube (el 08 lo declara «parámetro revisable»), los hashes existentes conservan su costo, y un señuelo más caro haría que el tiempo delatara qué cuentas existen (hallazgo de la revisión adversarial, 2026-09-19; prueba en `sesiones.int-spec.ts`).

**Condición de cierre.** 11A fija la tolerancia y el 09 decide si una cuenta no operativa tiene código propio.

## DL-015 — Rate limiting con umbrales provisionales

**Prioridad:** media · **Documento:** 08 §24.5 y §38 · 09v12:1000-1018 · 07 R-07-08 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El rate limiting es obligatorio en ACC-02 (09v8:337).
- Umbrales PROPUESTA BE: 5 intentos cada 15 min por cuenta+IP, con lockout progresivo (08:786). Los valores numéricos «pertenecen a configuración/11A» (09v12:1018).
- Un lockout «por cuenta» revelaría existencia si solo se aplicara a cuentas reales.

**Opciones.**
- **A.** Throttler con la clave IP + identificador normalizado, independiente de la existencia de la cuenta, y 429 idéntico. Contadores en la memoria de la instancia única, sin lockout progresivo.
- **B.** Contadores persistentes en PostgreSQL con lockout progresivo.

**Provisorio en código.** A, configurable por entorno:
- login: 5 cada 15 min por red + identificador;
- login: además, **100 cada 15 min por red**, sin importar el identificador (08:786, «global por IP: generoso»). Frena el *password spraying* desde una sola red;
- registro: 10 por hora por red.

«Red» es la dirección IPv4, o el prefijo /64 si es IPv6: quien controla un /64 no obtiene un cupo por dirección. Estos dos puntos (el cupo global y la agregación IPv6) surgieron de la revisión adversarial del 2026-09-19.

**Medido (2026-09-19):** detrás del rewrite `/api/*` del website, la API no ve la IP del cliente. Ver DL-030.

**Condición de cierre.** 11A calibra los umbrales, o se escala a más de una instancia (lo que obliga a B).

## DL-016 — Cierre síncrono; ACC-P1-04 inalcanzable; forma del contrato de cierre

**Prioridad:** media · **Documento:** 09v12:582-617 · 06 §5.7.4 · 08:591 · 10-ADD:57-96 · **Estado:** ABIERTA

**Qué dice el legajo.**
- ACC-P1-03 produce efectos «cuando el cierre se hace efectivo según 06/08» (09v12:597).
- CerrarCuenta ocurre al confirmar (06:2147) y la revocación de sesiones es «inmediata» (08:591).
- El body, la respuesta y los estados de la solicitud no están definidos. El 10 prohíbe «inventar enum/etapas» (10-ADD:88-96).

**Por qué no tal cual.** Si el cierre es inmediato, la sesión que lo ejecuta queda revocada, y ACC-P1-04 («estado actual») solo sería alcanzable antes de cerrar, cuando todavía no hay solicitud.

**Opciones.**
- **A.** Cierre síncrono en una sola transacción. Request `{consequencesAcknowledgement:{versionId}, confirmed:true}` y respuesta `201` con `{id, identityId, accountOperationalState:"CERRADA", requestedAt}`. ACC-P1-04 no se implementa en WP-02.
- **B.** Cierre en dos fases, con un estado pendiente que ni el 06 ni el 09 definen.

**Provisorio en código.** A. El `versionId` de las consecuencias hace verificable la guarda «consecuencias presentadas».

**Condición de cierre.** El 09 cierra el contrato P1 del cierre.

## DL-017 — Step-up del cierre sin MFA

**Prioridad:** media · **Documento:** 09v12:589-593 · 09v7 T14 · 08:487 · 07:1799 · **Estado:** ABIERTA

**Qué dice el legajo.**
- ACC-P1-03 exige `SESSION_STEP_UP` (09v12:589).
- `SESSION_STEP_UP` es una «reautenticación/step-up reciente» (09v7:546-547).
- El 08 considera suficiente la sesión propia (08:487).
- MFA está fuera de alcance, y crear una operación de reautenticación contradice 10-B02:580.

**Opciones.**
- **A.** Step-up por sesión reciente: la sesión se autenticó hace ≤10 minutos; si no, `403 STEP_UP_REQUIRED` y la UI pide volver a iniciar sesión.
- **B.** Enviar la credencial en el body del cierre, un campo no contratado que exige rate limiting propio.

**Provisorio en código.** A.

**Condición de cierre.** Implementación de MFA o de step-up según el 09.

## DL-018 — TEST-AUTH-013 (a): «el cierre finaliza vínculos por eventos» no es demostrable sin vínculos

**Prioridad:** alta · **Documento:** 11A:534 · 06:2191 · 05:14513 · **Estado:** CERRADA (2026-09-19)

**Qué dice el legajo.**
- TEST-AUTH-013 afirma «cierre finaliza vínculos por eventos, no delete silencioso» (11A:534).
- 11A admite solo PASS, FAIL, BLOCKED y NOT_RUN (11A:105-114).
- WP-02 excluye los vínculos.

**Por qué no tal cual.** Sin modelo de vínculos, la parte (a) sería verdadera solo en vacío, y reportar PASS sería falso.

**Opciones.**
- **A.** Reportar TEST-AUTH-013 como **BLOCKED**, con la parte (b) («no delete silencioso») como evidencia parcial ejecutada, y volver a ejecutarla completa en el paquete de vínculos. `CuentaCerrada` queda como hecho consumible.
- **B.** Que 11A la divida en TEST-AUTH-013a y TEST-AUTH-013b.

**Provisorio.** A. La parte (b) tiene su propia prueba automatizada en CI.

**Condición de cierre.** El paquete de vínculos ejecuta la parte (a) completa.

**WP-03 (2026-09-19).** WP-03 es el paquete de vínculos. Ejecuta la parte (a) completa, con dos alcances activos (Nutrición y Entrenamiento) antes del cierre: el cierre finaliza cada alcance con `FinalizarAlcance`, actor sistema y motivo `CIERRE_DE_CUENTA`, e invalida las solicitudes pendientes, en la misma transacción (T13 de `docs/paquetes/WP-03.md`). La deuda se cierra cuando esa prueba pase en CI.

**Cierre (2026-09-19).** TEST-AUTH-013 (a) pasa en la CI de `main` `08cdd08` (corrida 35443841420). Lo prueban:
- `cierre.int-spec.ts`, con dos casos: el cierre del asesorado, con dos alcances vivos (uno pausado) y una solicitud pendiente, y el cierre del profesional;
- `concurrencia-wp03.int-spec.ts`, con el cierre concurrente contra REL-01, REL-03 y pausas en bucle: sin deadlocks ni solicitudes pendientes hacia la cuenta cerrada.

La parte (b) sigue en PASS. Evidencia: `EVIDENCIA/WP-03/resultados-integracion-main-08cdd08.md`.

## DL-019 — Supresión del hash al cierre y retención posterior

**Prioridad:** alta · **Documento:** 08 R-01, R-02, R-03, §17, §18 · 06 REG-06-24, INV-06-29, 06:1578 · **Estado:** ABIERTA

**Qué dice el legajo.**
- R-02 exige «Supresión inmediata (tokens al expirar; hash de password al cierre)» (08:445).
- Toda supresión se asienta en el registro de supresiones y se audita (08:453, 468, 642).
- R-01 y R-03 mandan «Suprimir/anonimizar salvo defensa de reclamos: conservar mínimo [PARÁMETRO — VJR] bloqueado» (08:444-446).
- El 06 exige preservar Identidad, Perfil propio e historia (06:2192-2193, 2442) y pide coordinarlo con el 08 (06:1578).

**Opciones.**
- **A.** En la transacción del cierre: suprimir el hash, asentarlo en un registro de supresiones mínimo (categoría, sujeto, fundamento R-02, ejecutor, momento) y auditarlo. Todo lo demás se preserva y queda fuera de toda superficie. La anonimización de R-01/R-03 se difiere hasta que la VJR fije los plazos.
- **B.** Anonimizar además el identificador local en el mismo acto.

**Provisorio en código.** A, completa: el registro de supresiones y la auditoría (`SUPRESION`, recurso `CredencialLocal`, fundamento R-02) se escriben en la misma transacción del cierre. La auditoría se agregó por un hallazgo de la revisión adversarial del 2026-09-19. Las filas de sesión revocadas se conservan sin el token (el token nunca se persiste), y su purga por R-02 se difiere.

**Condición de cierre.** Los plazos VJR de R-01, R-03 y R-06 y la coordinación 06↔08.

## DL-020 — Suspensión y restablecimiento sin caso de uso ni operación

**Prioridad:** media · **Documento:** 06 §5.7.4 · 05 · 09 · 08 §25 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El actor de SuspenderCuenta y RestablecerCuenta es el «habilitado por la política de 08» (06:2145-2146).
- No hay UC en el 05 ni operación en el 09.
- Una operación administrativa exige MFA (08:580).

**Opciones.**
- **A.** Transiciones solo en el dominio y en un servicio interno, sin endpoint, ejercitadas por pruebas.
- **B.** Endpoint administrativo, que requiere rol, MFA y acta.

**Provisorio en código.** A.

**Condición de cierre.** Exista un UC administrativo aprobado.

## DL-021 — Actos A1/A2 y datos del alta fuera del modelo del 06

**Prioridad:** media · **Documento:** 08 §12.2, §12.4 · 06 §5.4.2, REG-06-24 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El 06 no modela A1, A2 ni A3; su único consentimiento es el B2 por vínculo (06:3127-3137).
- El 08 exige evidencia por acto, con estado VIGENTE/REVOCADO, y declara TERMINOS «Revocable: Cierre de cuenta» (08:374, 390).
- REG-06-24 no incluye esa revocación entre los efectos del cierre.
- `registrationIntent` está en el contrato (09v8:152-157), pero no en la estructura de Identidad (06:1969-1984).

**Opciones.**
- **A.** Tabla `ActoRegistrable` según la taxonomía del 08, inmutable salvo la transición `VIGENTE → REVOCADO`. El cierre revoca A1 con un evento `ActoRevocado`. `registrationIntent` vive en el evento `IdentidadCreada`.
- **B.** Que el 06 incorpore A1/A2 a la estructura de Identidad y liste la revocación de A1 en REG-06-24.

**Provisorio en código.** A.

**Condición de cierre.** El 06 reconcilia su modelo con el 08 §12.4.

**WP-03 (2026-09-19).** A3 pasa a otorgarse, consultarse y revocarse (API-CON-06, 07 y 08). Sigue siendo un acto registrable, no una entidad del 06.
- El reotorgamiento es un acto nuevo que preserva el revocado, como lo modela el 09 (09:2508, 09:2607). B2 sigue otra semántica (DL-038).
- Del flujo único de revocación de A3 (08:406), WP-03 cumple el paso 1: la suspensión inmediata de toda operación sensible del titular, incluido el acceso profesional.
- Quedan pendientes el paso 2 (re-otorgar, exportar o cerrar la cuenta, con plazo de 30 días) y el paso 3 (procesamiento por defecto del §17): no hay exportación ni datos de salud.

## DL-022 — Canal o superficie sin campo contractual

**Prioridad:** baja · **Documento:** 08 §12.2 · 05:14247 · 05:15920 · 09v7 T12 · **Estado:** ABIERTA

**Qué dice el legajo.**
- La evidencia de A1 y A2 y la auditoría de sesión exigen el «canal/superficie» (08:374; 05:14247).
- ACC-01 y ACC-02 no tienen ese campo, y el schema estricto rechaza campos desconocidos.

**Opciones.**
- **A.** Header opcional `X-BE-Surface: WEB|APK`. Es un cambio «normalmente compatible» (09v7 T19). Se registra como procedencia declarada y nunca autoriza.
- **B.** Inferir la superficie en el servidor a partir del proxy.

**Provisorio en código.** A. Si el header falta, la superficie se registra como no declarada (`null`), no como un valor inventado.

**Condición de cierre.** El 09 incorpora el header o un campo equivalente.

## DL-023 — Alta por invitación y declaración de mayoría de edad

**Prioridad:** media · **Documento:** 08 §24.3 y §24.7 · 04 RF-001 · 09v8 ACC-01 · **Estado:** ABIERTA

**Qué dice el legajo.**
- «Alta del asesorado por invitación con token de un solo uso» (08:568), frente a RF-001: «crear una cuenta propia» (04:94).
- «el alta requiere declaración de fecha de nacimiento/mayoría de edad» (08:572), que es condición del gate §42-22 (08:852). ACC-01 no tiene ese campo, y el gate «no necesita cumplirlo para la demo sintética» (08:864).

**Opciones.**
- **A.** Autorregistro abierto, sin declaración de edad, mientras los datos sean sintéticos.
- **B.** Implementar ahora la invitación y la declaración de edad, con campos no contratados.

**Provisorio en código.** A.

**Condición de cierre.** Antes de cualquier dato real (gate 08 §42), el 09 incorpora los campos y el 10 las pantallas.

**Avance del 2026-10-16 (DL-136).** La invitación con token de un solo uso, vencimiento y hash (08:568) está en la API: la familia INV. Falta la declaración de mayoría de edad del alta.

**Avance del 2026-10-16 (DL-138).** La declaración de mayoría de edad está en la API, en toda alta: la local (API-ACC-01) y la de Google (API-GOO-03). Es un acto `MAYORIA_DE_EDAD` con la versión del texto que la persona vio («Declaro que tengo 18 años o más. BE es solo para personas adultas.»), sin fecha de nacimiento (minimización: el 08:572 admite «fecha de nacimiento/mayoría de edad»). Sin la declaración no hay alta. Quedan la casilla en la web y en la APK, y el procedimiento ante un menor que declaró falsamente (08 §24.7 c), que el gate §42-22 pide ensayado.

**Avance del 2026-10-16, la web y la APK (DL-138).** La casilla está en las dos altas de las dos apps, la de correo y la de Google: la tercera casilla, con el texto de la versión vigente como etiqueta, nunca premarcada; sin marcarla no se envía el alta. Está en la rama `wp-acceso-google`, ~~sin integrar~~ integrada en `main` el 2026-10-16 (#176, `4a546cb`). Queda el procedimiento ante un menor descubierto (08 §24.7 c).

## DL-024 — Desvíos de copy y de UI

**Prioridad:** baja · **Documento:** 10-B02 · 10-ADD · 10-B01 · **Estado:** ABIERTA

| Desvío | Copy del 10 | Qué se implementa | Motivo |
|---|---|---|---|
| Registro no disponible | «…Podés intentar iniciar sesión o recuperar el acceso.» (10-B02:159-162) | «…Podés intentar iniciar sesión.» | La recuperación está fuera de alcance; «ningún flujo declara éxito sin confirmación» (05:843) |
| Cuenta sin A3 | «…revisá y autorizá el tratamiento correspondiente.» (10-B02:341-343) | Copy literal, **sin CTA** | Otorgar A3 está fuera de alcance |
| Cierre | Copy literal de 10-ADD:75-86 | Se agrega: «El cierre no se puede deshacer.» | 08:436: «la reapertura queda no ofrecida en MVP», y el titular debe estar informado |
| Intención de registro | El 10 la pide «cuando corresponda» (10-B02:117) | La UI registra solo ADVISEE; la API acepta ambos valores por contrato | El onboarding profesional está fuera de alcance (10-B01:935-958) |

**Opciones.**
- **A.** Mantener estos desvíos hasta que existan las capacidades.
- **B.** Corregir el 10 para reflejarlos.

**Condición de cierre.** Existen las capacidades (recuperación y A3) o se corrige el 10.

**WP-03 (2026-09-19).**
- A3 pasa a tener CTA («Autorizar tratamiento de mis datos de salud», 10-B02:274-280). Se cierra la mitad A3 del desvío «Cuenta sin A3: copy literal, sin CTA».
- El 10 no tiene copy para reotorgar un B2 ni para aceptar una versión nueva de B2 (DL-038). Se usa copy neutral, derivado del de A3 («Autorizar nuevamente», 10-B02:429).
- El 10 no tiene copy para `422 RELATIONSHIP_NOT_READY_FOR_CONSENT` ni para los 422 de REL-01. Se usan mensajes neutrales, sin códigos técnicos, como en WP-02.

## DL-025 — Superficie web del asesorado

**Prioridad:** baja · **Documento:** 05:1021 · 10-B01:82-96, 722-771 · 04:148-149 · **Estado:** ABIERTA

**Qué dice el legajo.**
- La superficie del asesorado es el APK; el website es «profesional/administrativo» (05:1021).
- El 10 no define una ruta de Cuenta web para el asesorado.
- WP-02 exige el recorrido completo en los dos canales.

**Opciones.**
- **A.** Identidad y sesión como recorridos transversales, con la ruta web neutral `/account` (no `/dashboard`, `/pro` ni `/admin`). Después del login se aterriza en Cuenta, que funciona como configuración segura (10-B02:525).
- **B.** Cuenta y cierre solo en el APK.

**Provisorio en código.** A.

**Condición de cierre.** El 10 define la jerarquía web de identidad.

**WP-03 (2026-09-19).** Se suman rutas neutrales del asesorado para vínculos, consentimientos y A3, siempre bajo `/account` y nunca bajo `/pro` (10-B01, criterio 11A n.º 1: «asesorado nunca entra al shell profesional»). El APK sigue siendo la superficie primaria del asesorado.

**Pedido de Dirección (2026-10-17), al probar el website.**
- **Qué observó:**
  - después de iniciar sesión, el profesional caía en Cuenta (nombre, identificador, privacidad, seguridad) y tenía que tocar «Ir al espacio profesional»;
  - con la sesión abierta, la portada seguía diciendo «Comenzar» y «Ya tengo una cuenta».
- **Qué pidió:** que el profesional entre directo a su espacio, y que Cuenta quede donde ya está, en el menú de la cuenta.
- **Qué cambió en el website:**
  - sin un retorno pedido, el login lleva al profesional a `/pro` y al resto a `/account`;
  - la portada con la sesión abierta lleva a ese mismo inicio;
  - la capacidad la informa la API (ACC-05) y solo elige la página, no autoriza nada: `/pro` vuelve a preguntar;
  - el asesorado sigue sin entrar nunca al espacio profesional (criterio 11A n.º 1);
  - un retorno pedido (`?volver=`) se respeta como antes.
- **Recargar la página** sigue cerrando la sesión del website (DL-012): la portada sin sesión no cambia.

## DL-026 — Idempotencia y códigos no definidos

**Prioridad:** media · **Documento:** 09:253-262 · 09v7 T07 · 09v8 ACC-01 · **Estado:** ABIERTA

**Qué dice el legajo.**
- ACC-01 y ACC-P1-03 marcan `Idempotency-Key` como «required», pero no se define el error cuando falta.
- El namespace es «{actor autenticado × operación}» (09:259-261), y ACC-01 es PUBLIC.
- No se define la respuesta para una key en vuelo concurrente.
- No se define el código para un identificador o una credencial inválidos.

**Opciones.**
- **A.** Cinco reglas:
  1. Key ausente → `400 INVALID_REQUEST` con `details.header`.
  2. Namespace de las operaciones PUBLIC: `operación × key`.
  3. La huella excluye la credencial: nunca se guarda nada derivado de la contraseña salvo su hash bcrypt.
  4. Una key en vuelo se serializa en la base: el índice único bloquea hasta que la primera termina, y después se hace replay.
  5. Datos inválidos → `400 INVALID_REQUEST` con `issues`.
- **B.** Códigos nuevos (`IDEMPOTENCY_KEY_REQUIRED`, `VALIDATION_FAILED`).

**Provisorio en código.** A. Los registros de idempotencia no se purgan en WP-02.

**Condición de cierre.** El 09 fija esos códigos y el TTL de retención.

**WP-03 (2026-09-19).** Las escrituras REL-01, 03, 04, 07, 08 y 09, CON-02 y CON-06 exigen `Idempotency-Key`, con el mismo servicio y el mismo ámbito (el actor autenticado). CON-04 y CON-08 son idempotentes por semántica y no llevan key (09v8:1758; 09:2582-2594).

## DL-027 — Oráculos de prueba ausentes en 11A y traza de UC-P26

**Prioridad:** baja · **Documento:** 11A:257-294, 519-535 · 12:227 · 05:14230 · **Estado:** ABIERTA

**Qué dice el legajo.**
- Los TEST-AUTH son títulos de una línea sin oráculo.
- Los oráculos de TEST-RNF figuran como «NOT VERIFIED — texto no extraído».
- UC-P26 se traza a RF-002/005/006 en 11A y el 12, y a RF-002/006/007 en el 05.

**Opciones.**
- **A.** Los oráculos de WP-02 se derivan del texto normativo citado en cada prueba y se declaran en `DEFENSA/WP-02.md`.
- **B.** Dejar esas pruebas como BLOCKED_BY_SOURCE.

**Provisorio.** A.

**Condición de cierre.** 11A incorpora los oráculos.

**WP-03 (2026-09-19).**
- Los oráculos de TEST-AUTH-003 a 008 y 013 (a) se derivan del texto normativo que cita cada prueba y se declaran en `DEFENSA/WP-03.md`.
- El legajo no fija umbral para el corte. Se reporta el conteo de operaciones permitidas después de revocar (tope del 08 §13: ≤ 1) y los milisegundos hasta la primera denegación.
- ReanudarAlcance, CaducarSolicitud, InvalidarSolicitud, AceptarNuevaVersion y OtorgarNuevamente no tienen prueba en ninguna fuente. Se prueban con oráculo derivado del 06.

## DL-028 — Textos A1, A2, A3 y consecuencias del cierre: sintéticos

**Prioridad:** alta (antes de datos reales) · **Documento:** 08 R-08-05, §42-1, §12.1 · **Estado:** ABIERTA

**Qué dice el legajo.**
- Los textos legales no existen: «Alta (hoy no existen)» (08:931).
- El gate §42-1 los exige antes de datos reales.
- La evidencia exige el id y el hash de la versión mostrada (08:374).

**Opciones.**
- **A.** Textos sintéticos versionados, con id y hash, marcados «texto de demostración, no es texto legal». Viven en `@be/domain` y se siembran por migración.
- **B.** Esperar los textos definitivos.

**Provisorio en código.** A. La API rechaza cualquier versión distinta de la vigente con `422 TERMS_VERSION_NOT_ACCEPTABLE` o `422 PRIVACY_VERSION_NOT_ACCEPTABLE`.

**Condición de cierre.** Textos legales aprobados (VJR).

**WP-03 (2026-09-19).** Se suman los textos sintéticos de B2, uno por perfil profesional (sanitario y no sanitario, 08 §12.3), con id, hash y la misma marca «texto de demostración». El alcance y la finalidad no van dentro del texto: quedan como evidencia propia del consentimiento (08:374).

## DL-029 — Logout idempotente frente a AuthN SESSION

**Prioridad:** baja · **Documento:** 09v8:397-427 (ACC-03) · 09v7 T14 · **Estado:** ABIERTA

**Qué dice el legajo.**
- API-ACC-03 declara AuthN `SESSION` (09v8:397-427). 09v7 T14 define `SESSION` como «Sesión activa y cuenta operativa».
- La misma ficha dice que «repetir después de una pérdida de respuesta es semánticamente idempotente».

**Por qué no se puede tal cual.** Si ACC-03 exigiera una sesión activa, el reintento de un logout que ya se aplicó (se perdió la respuesta) respondería 401. El cliente no sabría si su sesión quedó cerrada, y la idempotencia que pide la misma ficha no se cumpliría.

**Opciones.**
- **A.** ACC-03 reconoce el token (firma válida, sesión existente del mismo titular, aunque esté vencido) y responde 204 aunque la sesión ya no esté activa. Sin token o con uno irreconocible, 401. El no-op no se audita como éxito.
- **B.** AuthN `SESSION` estricta: 401 si la sesión no está activa, y el cliente trata ese 401 como «sesión ya cerrada».

**Provisorio en código.** A (`SesionService.finalizarActual`). El 204 de una sesión que ya no estaba activa queda en la auditoría como `RECHAZO` con motivo `SESION_YA_NO_ACTIVA`, nunca como éxito (hallazgo de la revisión adversarial, 2026-09-19). El OpenAPI declara los 401 reales de la operación.

**Condición de cierre.** El 09 define el AuthN del logout idempotente.

## DL-030 — Detrás del rewrite del website, la API no ve la IP del cliente

**Prioridad:** media · **Documento:** 07 CAND-07-J opción C (07:704-705) · 08 §12.2 (evidencia del acto: IP y user-agent) · 08 §38 (límites por IP) · **Estado:** DECIDIDA por Dirección el 2026-09-19 — opción B

**Qué dice el legajo.**
- El website entra a la API «por el proxy del Web BE (same-origin, sin CORS)». En WP-01, con el export estático (DL-007), ese proxy es el rewrite `/api/*` del sitio estático de Render.
- La evidencia de cada acto registra IP y user-agent (08 §12.2).
- Los límites de intentos son por IP, y por cuenta + IP (08 §38).

**Qué se midió (2026-09-19, ambiente `test`, IPv4 forzado).** Evidencia en `EVIDENCIA/WP-02/medicion-ip-proxy.txt`.
- **A. Directo:** 5 logins fallidos contra un identificador inexistente dan 401 y el 6.º, 429. Un 7.º intento por el rewrite, con el mismo identificador, da **401**: la API lo ve desde otra red.
- **B. Por el rewrite:** 6 logins fallidos contra otro identificador dan **seis 401** y ningún 429. Las requests llegan desde **varias** direcciones del proxy (un pool), no desde una sola.
- **Registro:** después de agotar el cupo directo (429), un registro por el rewrite dio 201.

**Por qué no se puede tal cual.** Con el rewrite, lo que la API ve como IP del cliente es la del proxy:
- la IP que queda como evidencia de A1/A2 en los registros web es del proxy, no de la persona;
- los cupos «por IP» y «por cuenta + IP» se diluyen en el tamaño del pool.

Confiar en más saltos de `X-Forwarded-For` no sirve: la API también recibe tráfico directo (el APK), y ahí el cliente podría falsificar esa cabecera.

**Opciones.**
- **A.** Mantener el rewrite (07 CAND-07-J C) y compensar:
  - un cupo por identificador que no depende de la red (20 cada 15 min, neutral: también para identificadores inexistentes). Acota el ataque a una cuenta desde el pool;
  - declarar que la IP de la evidencia de los actos web es la del proxy.
  - Costo: el *password spraying* contra muchas cuentas por el website queda limitado solo por el pool, y la evidencia web no identifica la red de la persona.
- **B.** El website llama a la API directo (CORS). La API ya admite ese origen (`CORS_ALLOWED_ORIGINS`, WP-01), así que la API vuelve a ver la IP real y los cupos quedan iguales para las dos superficies.
  - Cambios necesarios: `connect-src` de la CSP y la URL de la API en el build del website.
  - Se aparta de «same-origin, sin CORS» de CAND-07-J C.

**Decisión de Dirección (2026-09-19): opción B.** Es un **desvío fundamentado** de 07 CAND-07-J C, no una excepción: **BE se aparta de CAND-07-J C (website same-origin por rewrite, sin CORS) para poder cumplir 08 §12.2. La evidencia de A1/A2 necesita la IP real de la persona**, y detrás del rewrite la API solo ve direcciones del proxy. De las dos reglas en conflicto prevalece la del 08, porque es la que protege al titular: evidencia del acto y límites contra abuso. La del 07 es una preferencia de topología.

**Dentro del propio 07.** La topología resultante es la **opción B de CAND-07-J** («B. Export estático + CORS», 07:817-829), que el 07 deja disponible con la cláusula «B se descarta **salvo necesidad**». La necesidad es 08 §12.2. La opción A (runtime Next como proxy), que el 07 pone como fallback antes que la B, no resuelve el problema: al ser un proxy, también le ocultaría la IP a la API, y además agrega el segundo runtime que CAND-07-J busca evitar. El 07 ya prevé la allowlist de CORS «por ambiente de todos modos» (07:704-707), y está configurada desde WP-01.

**Cómo queda.**
- El website se sigue sirviendo como export estático (CAND-07-J, DL-007). Sus llamadas van directo al origen de la API, con CORS restringido al origen del website (`CORS_ALLOWED_ORIGINS`) y sin cookies (Bearer en memoria).
- `BE_API_BASE_URL` se inyecta en el build de be-web. El build en Render falla si falta, así nunca se publica un website roto.
- La CSP de be-web permite `connect-src` hacia la API.
- El rewrite `/api/*` se retira: dejarlo sería un segundo camino que oculta la IP. La especificación del Blueprint de Render preserva las reglas de ruteo que se omiten del archivo, así que sacarlo de `render.yaml` no alcanza: además hay que **borrar la regla en el dashboard** (be-web → Redirects/Rewrites). Después se verifica en negativo que `/api/*` en el website ya no llega a la API.
- Efecto de la llamada cross-origin, corregido: los errores del body parser (JSON inválido, cuerpo > 16 kB) salían antes del middleware de CORS, y el navegador los habría leído como error de red. En `bootstrap.ts`, CORS y `X-Request-Id` quedan antes del parser, con prueba en `cors.int-spec.ts`.
- El cupo por identificador de la opción A se mantiene como defensa en profundidad.

**Secuencia (regla de DL-008).**
1. PR solo de configuración: CSP y `BE_API_BASE_URL`.
2. PR del website.
3. PR solo de configuración que retira el rewrite de `render.yaml`, y borrado de la regla en el dashboard de Render (Dirección).
4. Medición de nuevo en `test` y verificación negativa del rewrite.

**Condición de cierre.** Se cumplen tres cosas:
1. ✅ (2026-09-19 04:19Z) la medición en `test` muestra que los intentos por el website se agrupan en la red del cliente: 401 ×5 y 429 al 6.º; antes eran seis 401 (`EVIDENCIA/WP-02/medicion-ip-proxy.txt` §3);
2. ✅ (2026-09-19 04:40Z) `/api/*` en el website ya no responde con la API. Dirección borró la regla en el dashboard, y la verificación negativa da 404 del sitio estático sin ninguna cabecera ni cuerpo de la API (`EVIDENCIA/WP-02/dl-030/verificacion-negativa-rewrite.txt`);
3. la próxima revisión del 07 incorpora el paso a la opción B en CAND-07-J (y en §34, DL-007).

## DL-031 — Recurso protegido para demostrar el acceso sin dominios de salud

**Prioridad:** alta · **Documento:** 09v11 §15 (09v11:895-950) · 09:2654-2668 · 11A:526-529 · brief WP-03 · **Estado:** DECIDIDA 2026-09-19 · opción A

**Qué dice el legajo.**
- El PDP evalúa cada operación protegida (04 RF-021; 05 UC-I02). TEST-AUTH-005 a 008 presuponen que el profesional lee algo del asesorado (11A:526-529; DV-05).
- El 09 no tiene ninguna lectura por alcance fuera de los dominios. API-REL-06 la ve cualquier participante, incluso con el vínculo pausado (09v8:1362-1369), y no evalúa B2 ni A3.
- El inventario P0 está cerrado en 122 operaciones (09:2654-2668); una familia contractual nueva es no conformidad (09:2717-2719).
- El brief de WP-03 excluye los dominios de salud.

**Por qué no tal cual.** Sin un recurso protegido, las pruebas del PDP serían verdaderas en vacío, que es lo que DL-018 prohibió reportar como PASS.

**Opciones.**
- **A.** API-DSH-03 (dashboard interdisciplinario) sin datos de dominio.
  - Por cada alcance autorizado muestra el estado del vínculo y del consentimiento, y el dominio «sin datos todavía» (RF-053: «los faltantes se muestran como tales»).
  - Si el PDP no autoriza ningún alcance, responde 404, igual que para un asesorado inexistente.
  - Es una operación del inventario. Suma RF-053 y UC-P24 como parciales.
  - Con datos sintéticos alcanza `SESSION` (08:581; 09:715).
- **B.** Sonda fuera del contrato: una ruta solo en `test`, fuera de `/api/v1` y del OpenAPI, que se retira con el primer dominio.

**Resolución — DECIDIDA el 2026-09-19.** Dirección eligió A.

**Condición de cierre.** El paquete de dominio (WP-04) agrega los resúmenes por dominio de DSH-03 y sus operaciones protegidas propias.

**Condición de cierre cumplida — 2026-09-24** (tramo de consolidación, `docs/paquetes/WP-CONSOLIDACION.md` §4, PR #70). WP-04, WP-05 y WP-06 agregaron cada uno sus operaciones protegidas, pero ninguno volvió a DSH-03: el dashboard siguió respondiendo `summary: null` para los tres dominios hasta este tramo. Ahora cada alcance que el PDP permite trae el resumen factual de su propio read model —plan vigente, objetivo con su autoría, última revisión, próxima revisión, conteo de registros del período— y un dominio sin datos sigue siendo `summary: null` (RF-053). Un alcance denegado no se consulta: no puede filtrar ni un conteo al resumen de otro (`test/integration/dashboard.int-spec.ts`).

**Lo que DSH-03 sigue sin traer, y por qué no es deuda nueva.** El 09 v0.11 §15 incluye también `reviews{}`, `nextActions[]` y `projectionAvailability[]`. No se agregan: pertenecen a la cola de revisiones (B10-08 §6), a la coordinación (§13) y a las proyecciones (B10-09), que son el resto de WP-10 y quedaron fuera de la entrega por la decisión de alcance del 2026-09-22. El contrato los omite en vez de devolverlos vacíos, para que ningún cliente los confunda con «no hay revisiones pendientes».

## DL-032 — Las siete dimensiones del PDP y el lugar de A3

**Prioridad:** alta · **Documento:** 04:317 · 04:231 · 06:3183-3191 · 05:4783-4795 · 08:601, 08:305, 08:406 · 09:2603, 09:2625-2639 · **Estado:** DECIDIDA 2026-09-19 · opción A

**Qué dice el legajo.**
- RF-021 nombra siete dimensiones: «rol, especialidad, estado, vínculo, consentimiento, finalidad y alcance» (04:317). El 06 §7.8 y el 05 UC-I02 repiten la lista con «situación aplicable» en lugar de «estado» (06:3183-3191; 05:4783-4795). El 06 no define «situación aplicable».
- RF-015 enumera otras seis condiciones: «identidad, especialidad verificada, habilitación comercial o académica, vínculo, consentimiento y autorización de datos» (04:231).
- El 08 §27.3 lista «identidad, rol, estado profesional/verificación, Alcance habilitado, Vínculo vigente, consentimiento vigente, finalidad/recurso», con la pertinencia como filtro posterior (08:601, 08:305).
- Ninguna lista nombra A3. El efecto de A3 sobre el acceso profesional sale del 08 §13, «suspensión inmediata de toda operación sensible del servicio para ese titular (registro y acceso profesional incluidos)» (08:406), y del 09: los B2 «quedan sin capacidad efectiva mientras A3 no satisfaga el PDP» (09:2603; precedencia en 09:2625-2639).

**Opciones.**
- **A.** Siete dimensiones con los nombres de RF-021.
  - «Situación» abarca: la cuenta del actor y la del titular, la verificación y la habilitación del alcance, y el A3 del titular.
  - La pertinencia se evalúa después, como filtro.
  - La auditoría registra la dimensión desfavorable.
- **B.** Una lista propia de nueve condiciones, sin agrupar: la unión de RF-015, RF-021 y el 08 §27.3, más A3.

**Provisorio en código.** A. Dirección aprobó los nombres el 2026-09-19.

**Resolución — DECIDIDA el 2026-09-19.** Dirección aceptó el provisorio: opción A. El código no cambia.

**Condición de cierre.** El 08 §27.3 incorpora A3 y el 06 define «situación aplicable».

## DL-033 — Máquinas del §7: actor habilitado, motivo y eventos

**Prioridad:** media · **Documento:** 06:3105-3111 · 06:3272 · 06:367 (CONV-06-03) · 06:2191 · 04:342, 04:345 · 05:3316, 05:3440, 05:3644 · 08:412-424 · 09v8:1395-1494 · **Estado:** DECIDIDA 2026-09-19 · opción A

**Qué dice el legajo.**
- Actor:
  - `PausarAlcance`, `ReanudarAlcance` y `FinalizarAlcance` los ejecuta el «actor habilitado por 08» (06:3108-3111), y el §7.15 manda «actores habilitados → 08» (06:3272).
  - El 08 §14 fija los efectos, no los actores (08:412-424).
  - RF-024: «Profesional o asesorado según política» (04:342); el 05: «Quién puede pausar o finalizar en cada situación: DERIVAR 08» (05:3644).
- Motivo:
  - El 06 lo exige al pausar: «decisión + motivo» (06:3108).
  - El 04 y el 05 lo exigen también al finalizar (04:345; 05:3440).
  - El request de REL-07 es solo `{ expectedVersion }` (09v8:1408-1412), y REL-08 y REL-09 no tienen request definido.
- Eventos: CONV-06-03 exige que toda máquina declare sus eventos (06:367), pero el §7 no los nombra.
- Cierre de cuenta: REG-06-24 inciso 5 exige finalizar los vínculos activos (06:2191), y el 08 §14.1 dice que el cierre «corta todos los accesos profesionales» (08:419). El §7.5.2 no nombra al sistema como actor.

**Opciones.**
- **A.** Actores, motivo y eventos provisorios:
  - pausar y finalizar: cualquiera de los dos participantes;
  - reanudar: solo quien pausó;
  - el sistema finaliza por cierre de cuenta;
  - campo `reason` obligatorio al pausar y al finalizar, de una lista cerrada y sin texto libre (08:646: la auditoría no copia contenido):
    - para pausar: `DECISION_PERSONAL`, `DISPONIBILIDAD`, `OTRO`;
    - para finalizar: `DECISION_PERSONAL`, `OBJETIVO_CUMPLIDO`, `CAMBIO_DE_PROFESIONAL`, `OTRO`;
    - `CIERRE_DE_CUENTA` queda reservado al sistema;
  - eventos con nombres derivados, en participio: `SolicitudDeVinculoCreada`, `AlcanceDeVinculoPausado`, `ConsentimientoRevocado` y los demás.
- **B.** Solo el asesorado pausa, reanuda y finaliza, y el profesional solo puede finalizar. Motivo opcional, en texto libre.

**Provisorio en código.** A.

**Resolución — DECIDIDA el 2026-09-19.** Dirección aceptó el provisorio: opción A. El código no cambia.

**Condición de cierre.** El 08 fija los actores habilitados y el 09 agrega el campo de motivo.

## DL-034 — `relationshipId` del 09 frente al Vínculo multialcance del 06

**Prioridad:** media · **Documento:** 06:3014 · 06:3091-3093 · 06:3115 (REG-06-47) · 06:427 (REG-06-05) · 06:3230 (INV-06-58) · 09v8:1267-1270, 1338-1344, 1398 · **Estado:** DECIDIDA 2026-09-19 · opción A

**Qué dice el legajo.**
- El 06: la solicitud es «atómica por Alcance» (06:3014), el «Vínculo agrupa 1..N componentes de Alcance» y la máquina «opera por Alcance» (06:3091-3093).
- El 09: un `relationshipId` con un solo `scope`, y pausa, reanudación y finalización por `relationshipId` (09v8:1267-1270, 1338-1344, 1398).
- El 06 no declara unicidad del Vínculo ni del componente, y REG-06-05 prohíbe inventarla (06:427). INV-06-58 prohíbe reabrir un componente finalizado (06:3230).

**Opciones.**
- **A.** El `relationshipId` del 09 es el componente de Vínculo por Alcance.
  - El Vínculo agrupa por (profesional, asesorado) y se crea con el primer alcance aceptado.
  - Un índice parcial admite un solo componente no FINALIZADO por (vínculo, alcance).
  - Volver a operar un alcance finalizado exige una solicitud nueva y un componente nuevo.
- **B.** El `relationshipId` es el Vínculo agregador y el alcance pasa a ser parámetro de las operaciones. Cambia las rutas del 09.

**Provisorio en código.** A.

**Resolución — DECIDIDA el 2026-09-19.** Dirección aceptó el provisorio: opción A. El código no cambia.

**Condición de cierre.** El 09 aclara que `relationshipId` designa un componente por alcance.

## DL-035 — Cómo identifica el profesional al asesorado

**Prioridad:** media · **Documento:** 09v8:1127-1130 · 06:3012, 06:3044 · 09:325 (RF-051) · 10-B04:188 · 09v7:589-624 · **Estado:** ABIERTA

**Qué dice el legajo.**
- REL-01 exige el `target.identityId` de la contraparte (09v8:1127-1130).
- No hay descubrimiento en P0 (RF-051 es P1, 09:325), ni invitación por token (DL-023), ni búsqueda por correo.
- El 10 menciona «Buscar asesorado permitido» sin definirlo (10-B04:188).
- Buscar por correo permitiría enumerar cuentas (09v7:589-624).

**Opciones.**
- **A.** El asesorado ve su identificador BE en Cuenta y se lo pasa al profesional por fuera de BE. El identificador es un UUID aleatorio: no se puede adivinar ni enumerar.
- **B.** Búsqueda por correo exacto, con respuesta neutral y límite de intentos.

**Provisorio en código.** A.

**Condición de cierre.** El 09 o el 10 definen el mecanismo: invitación o descubrimiento.

**Avance del 2026-10-16 (DL-136).** Dirección aprobó la invitación por enlace, QR o código, y está en la API (familia INV). La opción A sigue hasta que la web y la APK la ofrezcan.

## DL-036 — Verificación y habilitación mínimas sin operación viable

**Prioridad:** alta · **Documento:** 06:207 · 06:2782-2788 · 06:2802 (REG-06-33) · 06:2829-2840 · 09v8:987-1098 (PRO-11…13) · 08:580 · 08:887 (G-12) · **Estado:** ABIERTA

**Qué dice el legajo.**
- La verificación es por (identidad, alcance), con los estados «como mínimo PENDIENTE, VERIFICADO, RECHAZADO, SUSPENDIDO» (06:207; máquina en 06:2829-2840).
- La habilitación es una dimensión separada, que requiere concesión explícita (06:2782-2788; REG-06-33).
- La resolución (PRO-11), la suspensión (PRO-12) y la rehabilitación (PRO-13) son operaciones administrativas con `SESSION_MFA` (09v8:987-1098). No hay operación P0 para conceder la habilitación (RF-066 es P1).
- El 08 declara como gap una verificación booleana (08:887).

**Opciones.**
- **A.** Servicio interno, sin endpoint (el patrón de DL-020).
  - Aplica `VerificarAlcance`, `SuspenderAlcance` y `RehabilitarAlcance` con los estados del 06, y concede o retira la habilitación por (identidad, alcance).
  - El perfil profesional mínimo (tipo sanitario o no sanitario y nombre visible) también lo carga ese servicio.
  - En local y en CI lo invocan las pruebas.
  - En `test`, lo invoca la API al arrancar para una lista de correos `example.invalid` declarada en `render.yaml`. Se niega a correr si `APP_ENV` no es `test` o `development`.
- **B.** Adelantar PRO-09 a 13, con rol administrador y MFA.

**Provisorio en código.** A.

**Condición de cierre.** Existen el caso de uso administrativo de verificación (UC-P01 a P03) y su operación.

## DL-037 — Solicitud: caducidad sin plazo, invalidación y respuesta al duplicado

**Prioridad:** media · **Documento:** 06:3035-3040 (REG-06-45) · 06:3121 (REG-06-49) · 09v8:1165-1176, 1222, 1281-1286, 1960 · 09:853 (CAND-09-S03) · 07:3060 · **Estado:** ABIERTA

**Qué dice el legajo.**
- Caducidad: `CaducarSolicitud` existe (06:3035), pero «B-03 define la transición, no la duración» (06:3040), y el 09 deja abierta la «caducidad exacta de solicitudes» (09v8:1960).
- Invalidación: `InvalidarSolicitud` la ejecuta el «sistema/actor propietario» (06:3036) cuando falla la reevaluación al aceptar (REG-06-49, 06:3121). REL-03 no tiene código propio para ese caso (09v8:1281-1286).
- Duplicado: ante una solicitud equivalente pendiente, el 09 devuelve la existente con `200 deduplicated: true` (09v8:1165-1176). Esa conducta es CAND-09-S03, «PENDIENTE DE RATIFICACIÓN INTEGRAL» (09:853).

**Opciones.**
- **A.** Evaluación perezosa y dedup del 09:
  - Plazo parametrizado: `BE_CADUCIDAD_DE_SOLICITUD_DIAS`, 30 días por defecto.
  - La solicitud vencida pasa a CADUCADA, con actor sistema, en la primera operación que la toca.
  - El sistema invalida al aceptar, si la reevaluación falla, y al cerrar la cuenta.
  - El duplicado responde `200 deduplicated: true`.
- **B.** Job periódico de caducidad; el duplicado responde `409`.

**Provisorio en código.** A. Aceptar o rechazar una solicitud caducada o invalidada responde `422 INVALID_STATE_TRANSITION`.

**Condición de cierre.** El 08 fija el plazo y el 09 ratifica CAND-09-S03.

## DL-038 — B2: nueva versión y reotorgamiento sin contrato

**Prioridad:** media · **Documento:** 06:3170-3175 · 06:3159 (REG-06-50) · 06:1286-1288 · 09v8:1570-1660 · 09:2437-2519, 2607 · 08:404 · 05:4253 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El 06 tiene `AceptarNuevaVersion` (VIGENTE → VIGENTE) y `OtorgarNuevamente` (REVOCADO → VIGENTE) (06:3173-3175). Cada decisión emite una Versión nueva del mismo Consentimiento (REG-06-50), y la vigencia se resuelve por referencia explícita, no por fecha (06:1286-1288).
- CON-02 no dice qué pasa con un B2 activo al aceptar una versión sucesora, ni con el reotorgamiento después de CON-04. Tampoco tiene `CONSENT_ALREADY_ACTIVE` (09v8:1649-1654).
- Para A3, el 09 modela el reotorgamiento como un acto nuevo que preserva el revocado (09:2508, 09:2607), con `409 CONSENT_ALREADY_ACTIVE` (09:2514). El 06 no modela A3 (DL-021).
- El 05 pide distinguir «vigente, revocado o reemplazado» (05:4253).
- El 08: «La revocación es siempre re-otorgable (OtorgarNuevamente) por decisión del titular» (08:404).

**Opciones.**
- **A.** B2 sigue al 06 y A3 sigue al 09:
  - hay un solo Consentimiento por (alcance de vínculo, finalidad), con una cadena lineal de versiones;
  - CON-02 aplica `OtorgarConsentimiento`, `AceptarNuevaVersion` u `OtorgarNuevamente` según el estado, y la versión anterior queda «reemplazada»;
  - si ya está vigente con la misma versión, CON-02 responde 200 con el consentimiento existente;
  - la versión de texto aplicable es la cabeza de una cadena explícita de sucesión (cada versión declara a cuál reemplaza);
  - en A3, cada otorgamiento es un acto nuevo.
- **B.** B2 igual que A3: cada otorgamiento es un Consentimiento nuevo.

**Provisorio en código.** A.

**Condición de cierre.** El 09 define CON-02 para la versión sucesora y el reotorgamiento.

## DL-039 — Finalidad y categorías pertinentes sin catálogo

**Prioridad:** media · **Documento:** 06:251, 06:262 (Q-003 → 08) · 09v8:1518-1562, 1962 · 08:307, 08:368, 08:374 · 07 R-07-19 · **Estado:** SIMPLIFICACIÓN DECLARADA del alcance implementado (Dirección, 2026-09-19)

**Qué dice el legajo.**
- La finalidad es un atributo estructural, y su catálogo pertenece al 08 (Q-003) (06:251, 06:262). El 09 deja abierto el «catálogo exacto de `purpose`» (09v8:1962).
- CON-01 devuelve `pertinentCategories` derivadas de la matriz de pertinencia vigente, con «ausencia de regla = deny» (09v8:1558).
- La evidencia de B2 incluye la versión de la matriz y las categorías autorizadas (08:374), y la decisión de acceso registra la versión de la matriz (08:307).
- Sin dominios no hay categorías ni matriz.

**Opciones.**
- **A.** Una finalidad sintética por alcance, con su etiqueta legible:
  - `ACOMPANAMIENTO_NUTRICIONAL`;
  - `PLANIFICACION_DEL_ENTRENAMIENTO`;
  - `EVALUACION_ANTROPOMETRICA`.

  `pertinentCategories` queda vacío. Los campos de la versión de matriz existen en la evidencia y en la decisión, en nulo.
- **B.** Finalidad en texto libre y categorías sintéticas por alcance.

**Provisorio en código.** A.

**Resolución — SIMPLIFICACIÓN DECLARADA el 2026-09-19.** Dirección confirmó una finalidad por alcance, sin categorías de información, y pidió registrarlo como simplificación del alcance implementado, no como deuda pendiente.

- **Qué se construyó:** el consentimiento es por alcance y finalidad. Cada alcance tiene su finalidad, y cada vínculo por alcance tiene su propio consentimiento B2.
- **Qué quedó especificado y no construido:** la granularidad por categoría de información dentro de un mismo alcance. Requiere la matriz de pertinencia (08 §27.3; 09v8:1558), que el legajo no desarrolla. `pertinentCategories` viaja vacío y los campos de versión de matriz quedan en nulo.
- **Por qué alcanza para el caso que importa:** una profesional de nutrición con capacidad antropométrica opera con dos alcances distintos, cada uno con su consentimiento (DEC-044: el 05 §4.11.3.1, condición 6, exige un «consentimiento específico cuyo alcance sea la capacidad antropométrica»). El asesorado puede autorizar uno y no el otro. Lo que queda fuera es subdividir dentro de un mismo alcance.
- **Dónde se declara:** `DEFENSA/WP-03.md` §4.1 y `docs/mesa/MESA_01/ESTADO_PUNTOS_5_14_WP-03.md`.

**Condición para retomarla.** El 08 publica la matriz de pertinencia. No es condición de cierre de ningún paquete.

## DL-040 — Nombre visible de las partes sin campos de perfil aprobados

**Prioridad:** media · **Documento:** 09v8:161-170 (ActorSummary) · 09v8:1523-1526 · 11A:196 · DL-009 · **Estado:** DECIDIDA E IMPLEMENTADA (2026-10-15)

**Qué dice el legajo.**
- Los modelos de lectura de REL y CON muestran la contraparte como `ActorSummary { identityId, displayName }` (09v8:161-170), y CON-01 muestra `professional.displayName` (09v8:1523-1526).
- TEST-RF-018: «el destinatario conoce quién solicita y para qué» (11A:196).
- No hay campos de perfil aprobados, ni para el perfil propio ni para el profesional (DL-009).

**Opciones.**
- **A.** Nombre visible y referencia neutral:
  - El perfil profesional mínimo tiene un nombre visible. Lo carga el servicio interno de DL-036 y es sintético en las cuentas demo.
  - El profesional ve al asesorado con una referencia neutral derivada del identificador («Asesorado · a1b2c3»), sin el correo.
- **B.** Mostrar el correo de cada parte.

**Provisorio en código.** A.

**Condición de cierre.** El 04 y el 05 aprueban los campos del perfil propio y del perfil profesional (DL-009).

**Decisión de Dirección (2026-10-15).** El profesional ve a la persona por su nombre visible (DL-009, opción B), en el
`displayName` de cada modelo de lectura: la cabecera de la ficha, «Tus asesorados», «Pendientes», la línea de tiempo,
las sesiones, las solicitudes de vínculo y de información. Lo resuelve una sola función de la API
(`nombresDeAsesoradosPorPar`, en `vinculo/lectura.ts`), con una regla:
- **con un vínculo vigente** entre los dos (algún alcance aceptado o en pausa), el nombre que la persona declaró;
- **sin vínculo vigente** (una solicitud pendiente, que todavía no aceptó; un vínculo que terminó) **o sin nombre,** la
  referencia neutral de siempre («Asesorado · c36743»). El correo, nunca.

En la ficha, la referencia va al lado del nombre, chica, como en la maqueta 01: distingue a dos personas que se llaman
igual. «Tus asesorados» busca por nombre o por referencia («Buscar por nombre o referencia», el texto de la maqueta,
que volvió). El nombre del profesional ya era visible (perfil profesional, DL-036); los datos de prueba dejaron de
decir «(sintética)».

## DL-041 — El profesional sin Cartera

**Prioridad:** media · **Documento:** 10-B01:645-663 · 10-B01:742-755 · 10-B01:1019-1031 · 10-B01:1310-1319 (CAND-10-NAV-E) · 10-B04:153-177 · brief WP-03 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El profesional entra al asesorado «siempre por Cartera o Revisiones» (10-B01:645-663). La Cartera es API-DSH-01 (RF-052), que el paquete excluye.
- El 10 no tiene una pantalla «mis vínculos» del profesional fuera de la Cartera, y admite «una representación mínima del vínculo en Cartera/estado» (10-B01:1025).
- CAND-10-NAV-E prohíbe una ruta profesional distinta por vínculo o alcance (10-B01:1310-1319). La ruta del workspace es `/pro/advisees/:adviseeId` (10-B01:746).
- El website es un export estático: no puede prerenderizar `/pro/advisees/:adviseeId` para identificadores arbitrarios.

**Opciones.**
- **A.** Lista mínima y workspace por query:
  - `/pro` muestra una lista mínima de vínculos (REL-05) y de solicitudes enviadas (REL-02);
  - el workspace del asesorado vive en `/pro/advisees?id=…`, la forma más cercana a `/pro/advisees/:adviseeId` (10-B01:746) que admite un export estático, con el encabezado del vínculo y el Resumen (DSH-03);
  - no hay Cartera.
- **B.** Implementar DSH-01 mínimo.

**Provisorio en código.** A.

**Condición de cierre.** El paquete de Cartera (DSH-01) reemplaza la lista mínima, y el website define cómo resolver rutas dinámicas.

## DL-042 — Casos adversariales de DV-05 que dependen de dominios

**Prioridad:** alta · **Documento:** DV-05 (DV05.md:1116-1133) · brief WP-03 · **Estado:** **CERRADA** 2026-09-20, con la condición de cierre cumplida en WP-05. Antes: ASIGNADA a WP-04 por Dirección (2026-09-19)

**Qué dice el legajo.**
- DV-05 propone diez casos adversariales para ejecutar en vivo ante el tribunal (DV05.md:1116-1133).
- Cuatro necesitan antropometría, planes o evaluaciones (DV05.md:1127-1131):
  - 6: anular dos veces una medición;
  - 7: evolución con un hueco de datos;
  - 8: editar un plan activado;
  - 10: borrador de evaluación de otro profesional.
- El brief de WP-03 excluye los dominios de salud.

**Opciones.**
- **A.** WP-03 habilita seis: 1, 2, 3 (variante profesional), 4, 5 y 9. Los otros cuatro pasan al criterio de cierre del primer paquete de dominio.
- **B.** Adelantar en WP-03 lo mínimo de antropometría y planes para ejecutarlos.

**Resolución — ASIGNADA el 2026-09-19.** Dirección eligió A. Los casos 6, 7, 8 y 10 quedan asignados a WP-04.

**Reasignación — 2026-09-19.** Al leer las fuentes de WP-04 se vio que dos casos no son de nutrición:
- el **6** (anular dos veces una medición) es TEST-ANT-006 (11A:581);
- el **10** (borrador de evaluación de otro profesional) usa el estado `EN_PREPARACION` de la evaluación antropométrica (06:8593-8630; 08 §56.5).

WP-04 habilita el **8** (editar un plan activado) y el **7** en su variante nutricional: un día sin registro se muestra «sin registro», nunca cero (INV-06-135). Dirección dejó el orden de los dominios a criterio del ejecutor: **WP-05 es antropometría**, y ahí van el 6, el 10 y el 7 en su variante de evolución de mediciones (INV-06-176).

**Condición de cierre.** WP-04 deja ejecutables el 8 y el 7 nutricional; WP-05, el 6, el 10 y el 7 de mediciones.

**Estado — 2026-09-20.** La parte de WP-04 está cumplida. El 8 y el 7 nutricional pasan en CI y en vivo contra `test` con `node scripts/adversariales-wp04.mjs` (`EVIDENCIA/WP-04/adversariales-test.json`). La corrida del 7 encontró un defecto del contraste, corregido en el PR #25 (`DEFENSA/WP-04.md` §5). DL-042 se cierra cuando WP-05 deje ejecutables el 6, el 10 y el 7 de mediciones.

**Cierre (2026-09-20; anotado el 2026-10-16).** WP-05 los dejó ejecutables: el 6, el 10 y el 7 de mediciones pasan en CI y en vivo contra `test` (API 0.5.1, `4e5503f`, el merge de #43), con `node scripts/adversariales-wp05.mjs`. La corrida está en `EVIDENCIA/WP-05/adversariales-test.json` (rehecha en #44) y la lectura, en `DEFENSA/WP-05.md` §8. Con eso se cumple la condición de cierre.

## DL-043 — Contratos de REL con forma no definida en el 09

**Prioridad:** media · **Documento:** 09v8:1161-1163 · 09v8:1208-1220 · 09v8:1309-1311 · 09v8:1389 · 09v8:1447-1490 · 09v8:1764-1778 · **Estado:** ABIERTA (hallada al implementar)

**Qué dice el legajo.**
- REL-01: el `201` no tiene body definido; solo el caso deduplicado tiene forma (09v8:1161-1176).
- REL-04 no define la respuesta de éxito ni los errores (09v8:1309-1321). REL-08 y REL-09 no definen request, éxito ni errores (09v8:1447-1490).
- REL-06 describe su contenido («estado relacional, alcance, finalidad, contraparte y resumen de B2/efectividad», 09v8:1389) sin forma JSON.
- El ítem de solicitud no dice quién la inició (09v8:1208-1220). El 10 necesita separar «recibidas» de «enviadas» (10-B04:216-225).
- Las lecturas REL-02, 05 y 06 no declaran clase de auditoría (09v8:1764-1778), aunque 09v7 T18 exige que cada operación la indique.

**Opciones.**
- **A.** Definirlas en `@be/domain` (`contratos-vinculo.ts`), con la forma mínima coherente con el resto del 09:
  - el `201` de REL-01 es un ítem de REL-02;
  - REL-04 devuelve `{ relationshipRequestId, state, version }`;
  - REL-07, 08 y 09 devuelven el ítem de vínculo actualizado;
  - REL-06 es el ítem más `consent` y un historial mínimo;
  - la solicitud agrega `initiatedBy`;
  - las lecturas REL se auditan como `BEST_EFFORT_TECHNICAL` (línea de log técnico), como las lecturas CON.
- **B.** Esperar la próxima versión del 09 y dejar esas operaciones fuera del paquete.

**Provisorio en código.** A. El OpenAPI generado (`docs/api/openapi.json`) publica esas formas y el contract test las verifica.

**Condición de cierre.** El 09 fija las formas de REL-01 (201), REL-04, REL-06, REL-08 y REL-09, y la clase de auditoría de las lecturas REL.

## DL-044 — Qué ve el profesional de un vínculo finalizado

**Prioridad:** media · **Documento:** 08 §13 · 08 §14.1 · 09v8:1385-1391 · **Estado:** DECIDIDA 2026-09-19 · opción B

**Qué dice el legajo.**
- Después de FINALIZADO, el profesional no tiene «ningún acceso posterior, ni lectura histórica» a los datos del asesorado (08 §14.1).
- La revocación «no notifica contenido al profesional más allá de la pérdida de acceso» (08 §13).
- REL-06 muestra a las dos partes el estado relacional, el consentimiento y un historial mínimo (09v8:1385-1391). No distingue qué ve cada parte después de finalizar.

**Qué pasa hoy.** El vínculo finalizado sigue visible para el profesional en REL-05 y REL-06. Si después de finalizar el asesorado revoca el consentimiento, el profesional ve esa revocación y su fecha. No accede a ningún dato del asesorado: el PDP deniega todo.

**Opciones.**
- **A.** Congelar la vista del profesional al finalizar: historial y estado del consentimiento hasta el hecho de finalización. Lo que el asesorado decide después no le llega.
- **B.** Mantener la vista actual: las dos partes ven el estado vigente del vínculo y del consentimiento.

**Provisorio en código.** B. No es acceso a datos del asesorado, y A requiere decidir qué es «notificar» para metadatos del vínculo.

**Resolución — DECIDIDA el 2026-09-19.** Dirección aceptó el provisorio: opción B. El código no cambia.

**Condición de cierre.** Dirección decide si los metadatos del vínculo posteriores a la finalización son «contenido» en el sentido del 08 §13 y §14.1.

## DL-045 — Solicitud iniciada por el asesorado: el profesional no acepta

**Prioridad:** media · **Documento:** 05:2840-2845 (UC-P04 V02) · 06 §7.3.2 · INV-06-52 · **Estado:** DECIDIDA 2026-09-19 · opción A

**Qué dice el legajo.**
- En V02 el asesorado propone el vínculo, y la solicitud queda pendiente de la decisión expresa del asesorado (05:2840-2845).
- Solo el asesorado acepta o rechaza una solicitud (06 §7.3.2; INV-06-52).

**Qué pasa hoy.** Implementado literal: si el asesorado inicia la solicitud y la acepta, y después otorga B2 y A3, el profesional queda con acceso sin haber aceptado el vínculo. En WP-03, V02 existe solo en la API: ninguna pantalla lo ofrece (DL-035).

**Opciones.**
- **A.** Literal. El profesional puede pausar o finalizar el vínculo en cualquier momento.
- **B.** El profesional acepta las solicitudes que inicia el asesorado. Cambia la máquina del 06: `AceptarSolicitud` tendría como actor a la contraparte de quien inició.

**Provisorio en código.** A.

**Resolución — DECIDIDA el 2026-09-19.** Dirección aceptó el provisorio: opción A. El código no cambia.

**Condición de cierre.** El 05 y el 06 definen quién acepta una solicitud iniciada por el asesorado.

## DL-046 — `planId` del 09: Plan o Versión de plan

**Prioridad:** media · **Documento:** 09v9:201-205, 09v9:513-562 · 06:224, 06:4136-4137 (T-06-28, T-06-29) · 06:4274-4282 (REG-06-102) · **Estado:** ABIERTA

**Qué dice el legajo.**
- El 06 distingue el Plan profesional (T-06-28), que agrupa versiones, de la Versión de plan (T-06-29), que tiene el estado `BORRADOR`/`ACTIVADA` (06:4288).
- El 09 tiene una sola ruta, `/nutrition/plans/{planId}`, y el recurso trae `state` y `version` (09v9:201-205). No dice si una versión sucesora es un `planId` nuevo o una versión nueva del mismo.

**Opciones.**
- **A.** El `planId` de las rutas designa una **Versión de plan**, porque tiene estado. La respuesta agrega `nutritionPlanId`, que identifica el Plan que agrupa las versiones. Una sucesora es un `planId` nuevo del mismo `nutritionPlanId`.
- **B.** El `planId` designa el Plan, y la versión viaja como parámetro o en el cuerpo. Cambia las rutas del 09.

**Provisorio en código.** A.

**Condición de cierre.** El 09 aclara qué designa `planId`.

## DL-047 — Versión sucesora fuera de una revisión, sin operación en el 09

**Prioridad:** alta · **Documento:** 05:5869-5873 (UC-P10 V07) · B05:1301-1339 (CAND-NUT-D) · 06:4305-4309 · 09v9:476-499, 914-961 · **Estado:** ABIERTA

**Qué dice el legajo.**
- UC-P10 V07: editar después de activar crea un borrador nuevo (05:5869-5873). B10-05 muestra la versión activada en solo lectura con «Crear nueva versión a partir de esta» «si se habilita» (B05:1325-1339).
- El 06: «una continuidad crea otra Versión» (06:4307-4309).
- El 09 no tiene operación para crear una sucesora desde la versión activa. La única vía es aplicar una revisión con ADJUST o REPLACE, que «crea versiones necesarias» (09v9:938).

**Opciones.**
- **A.** API-NUT-07 acepta un `basedOnPlanId` opcional, que es la versión efectiva. Crea un borrador sucesor con la misma estructura y con `predecessorPlanId`, sin tocar la activada. Aplicar AJUSTAR o SUSTITUIR usa el mismo mecanismo (DL-052).
- **B.** Solo la revisión crea sucesoras. Corregir un error en un plan activado exige registrar y aplicar una revisión.

**Provisorio en código.** A. Es el camino que el 05 y el 10 describen para un error del profesional, y no saltea ninguna garantía: la activación de la sucesora sigue pasando por `ActivarVersion`.

**Condición de cierre.** El 09 define la operación, o decide que la sucesora solo nace de una revisión.

## DL-048 — Contenido de la evaluación nutricional sin campos definidos

**Prioridad:** media · **Documento:** 04:360-367 (RF-026) · 06:4183-4201 (REG-06-97), 06:4421-4429 (REG-06-109) · 09v9:158, 09v9:345 (`assessment:{}`) · B05:229 · **Estado:** ABIERTA

**Qué dice el legajo.**
- La evaluación tiene autoría, ocurrencia, registro, contexto y fuentes. Cada dato marca si es informado, observado o calculado (04:364-366; 06:4425-4427).
- El 09 deja `assessment` como objeto opaco (09v9:345). El 10 pide solo «campos respaldados por dominio» (B05:229). El 05 no fija el contenido mínimo (05:6773-6777).

**Opciones.**
- **A.** La evaluación es una lista de datos. Cada dato tiene `concepto` (texto), `valor`, `unidad` opcional y `fuente` (`INFORMADO`, `OBSERVADO` o `CALCULADO`). Se suman el contexto, las notas profesionales separadas y las referencias de evidencia. Un dato `CALCULADO` exige declarar el método en texto, porque BE no calcula.
- **B.** Un conjunto cerrado de campos nutricionales (antecedentes, hábitos, recordatorio de 24 h, etc.), definido por el ejecutor.

**Provisorio en código.** A. No inventa contenido clínico que el legajo no aprobó (REG-06-110).

**Condición de cierre.** El 06 o el 09 fijan el contenido mínimo de la evaluación.

## DL-049 — Ingesta prescripta: ocurrencia planificada, clave de unicidad y día tipo en «Hoy»

**Prioridad:** alta · **Documento:** 06:4368-4394 (REG-06-106, 107), 06:4447, 06:4566 · CONS:564-628 · 09v9:680, 09v9:1135 · B05:768-782 · **Estado:** ABIERTA

**Qué dice el legajo.**
- La ingesta referencia la Versión activada y «la parte u ocurrencia planificada cuando corresponda». La vertical declara una clave lógica de unicidad (06:4376, 06:4388).
- El Día tipo «no se agenda en fechas» (06:4566). Para `PRESCRIBED`, el CONS exige una «ocurrencia planificada canónica» sin nombrar el campo (CONS:620).
- «Hoy» no elige un día tipo sin regla canónica: expone la decisión pendiente (09v9:680; B05:768-782).

**Opciones.**
- **A.** Una ingesta `PRESCRIBED` referencia versión, `dayTypeId`, `mealId` y `optionId` de la instantánea, y `localDate` en la zona horaria del asesorado. La clave es (asesorado, versión, `localDate`, `mealId`). Si el plan tiene un solo día tipo, «Hoy» lo muestra; si tiene varios, el asesorado elige con un selector explícito, sin que BE elija en silencio.
- **B.** El profesional asigna un día tipo por día de la semana y «Hoy» lo resuelve solo. Agrega una regla que el legajo no tiene.

**Provisorio en código.** A.

**Condición de cierre.** El 09 nombra el campo de la ocurrencia planificada y la clave.

## DL-050 — Corregir una ingesta prescripta: sin operación ni UC

**Prioridad:** media · **Documento:** 09v9:762 · CONS:641-672 · 05:719 (UC-E02, solo entrenamiento) · 06:4468 · **Estado:** ABIERTA

**Qué dice el legajo.**
- No hay operación para editar una ingesta (09v9:762). API-NUT-21 corrige solo las libres (`OUTSIDE_PRESCRIPTION` + `FREE_DESCRIPTION`), como estimación profesional (CONS:641-672).
- El único UC de corrección de ejecución es de entrenamiento (UC-E02, 05:719). La ingesta usa la Corrección trazable de B-06 (06:4468), pero ningún contrato la expone para `PRESCRIBED`.

**Opciones.**
- **A.** En WP-04, una ingesta prescripta no se corrige. Un segundo registro incompatible para la misma comida y fecha devuelve `409 EXECUTION_ALREADY_REGISTERED_INCOMPATIBLY`. Si el asesorado se equivocó, lo cuenta con una ingesta fuera del plan, que queda como hecho aparte.
- **B.** Agregar una corrección de la ingesta prescripta por el asesorado con el patrón de B-06. Es una operación que el 09 no tiene.

**Provisorio en código.** A.

**Condición de cierre.** El 05 y el 09 definen la corrección de la ingesta prescripta.

**Resolución (2026-10-05).** El encargo de Dirección pide «completar o corregir» las cantidades y «deshacer registro» con
operaciones autorizadas y auditables. Se toma la opción B por DL-121: la anulación y la rectificación del titular, de solo
agregar, con el patrón de B-06. ~~Queda sin integrar hasta que Dirección apruebe el paquete.~~ Se integró en `main` el 2026-10-06 (#146, `d727226`).

## DL-051 — Capacidad sin actor que la configure

**Prioridad:** media · **Documento:** 06:3667, 06:3751-3769 (REG-06-82, 83), 06:3961 · 04:681-686 (RF-066, P1) · 05:6053 (UC-P11 → UC-I10) · DV-05 TEST-RF-031 paso 3 · **Estado:** ABIERTA

**Qué dice el legajo.**
- Activar un Proceso nuevo consulta la capacidad (REG-06-104; UC-P11). Sin banda configurada, el modo efectivo es `SIN_LIMITE` (REG-06-82).
- Ningún documento define quién configura la capacidad ni con qué operación: el 06 remite a UC-I10 y a una «configuración académica» (06:3667, 06:3961). RF-066 es P1.
- TEST-RF-031, paso 3, prueba el rechazo con un límite de 1 ya ocupado.

**Opciones.**
- **A.** Capacidad versionada por profesional, con `SIN_LIMITE` por defecto y la regla REG-06-91 completa. La configura un servicio interno. En `test` se declara por identidad demo, como la verificación de WP-03 (DL-036), para demostrar el rechazo.
- **B.** No evaluar la capacidad hasta que exista RF-066 completo. TEST-RF-031 paso 3 queda sin ejecutar.

**Provisorio en código.** A.

**Condición de cierre.** El 05 o el 09 definen quién configura la capacidad y con qué operación.

## DL-052 — Efectos de aplicar AJUSTAR, SUSTITUIR y CAMBIAR_OBJETIVO

**Prioridad:** alta · **Documento:** 06:4405-4411 (REG-06-108), 06:5940-5949 (REG-06-147) · 05:7556, 05:7564, 05:7595 (UC-I06) · 09v9:925, 09v9:938 · **Estado:** ABIERTA

**Qué dice el legajo.**
- REG-06-108 dice que AJUSTAR y SUSTITUIR «preparan» continuidad. REG-06-147 dice que «crea/sucede versión». UC-I06 V02 «inicia el recorrido de nueva versión» y V04 «inicia» el cambio de objetivo.
- El 06 dice que CAMBIAR_OBJETIVO «emite nueva Versión de objetivo» (06:4408, 5948).
- `apply` solo recibe `expectedVersion` y «crea versiones necesarias» (09v9:925, 938). No dice cuáles ni a qué recurso pertenece la versión esperada.

**Opciones.**
- **A.** Al aplicar, en una sola transacción con el evento:
  - AJUSTAR y SUSTITUIR crean un **borrador sucesor** de la versión efectiva, con la misma estructura, y referencian la revisión;
  - CAMBIAR_OBJETIVO emite la nueva versión de objetivo con el contenido que trae `nextAction.objective` de la revisión;
  - MANTENER y REPROGRAMAR_REVISION registran la próxima acción y la próxima revisión;
  - FINALIZAR cierra el Proceso;
  - `expectedVersion` es la versión de la revisión.
- **B.** Aplicar solo registra la intención y el evento. El profesional crea después el borrador o el objetivo con las operaciones de siempre.

**Provisorio en código.** A. Con B, el evento declararía aplicada una consecuencia que todavía no existe, lo que va contra REG-06-75 y REG-06-77.

**Condición de cierre.** El 09 detalla los efectos de `apply` por resultado.

## DL-053 — Q-007: abierta en el 04 y el 11A, resuelta en el 06

**Prioridad:** baja · **Documento:** 04:446, 04:1141 · 11A:213 · 06:3504, 06:3612-3619, 06:7714 · **Estado:** ABIERTA

**Qué dice el legajo.**
- El 04 marca Q-007 como ABIERTA, y RF-035 y TEST-RF-035 dicen que el cierre cumple lo que resuelva Q-007 (04:446, 04:1141; 11A:213).
- El 06 la da por **RESUELTA en M-04**, con el evento `ContinuidadOCierreAplicado` (06:3504, 06:3612-3619, 06:7714).

**Opciones.**
- **A.** Implementar la resolución del 06, el documento de dominio y el más reciente en esto. El oráculo de TEST-RF-035 usa REG-06-74 a 77.
- **B.** Tratar Q-007 como abierta y dejar el cierre sin evento.

**Provisorio en código.** A.

**Condición de cierre.** El 04 y el 11A actualizan el estado de Q-007.

## DL-054 — Pendiente de revisión y timeline sin Cartera

**Prioridad:** media · **Documento:** 05:7117 (UC-P13 paso 1), 05:7075-7094 (postcondiciones 7 a 10) · 06:5967-5982 (REG-06-150) · 06:237 (T-06-41, M-11) · brief WP-04 · **Estado:** ABIERTA

**Qué dice el legajo.**
- UC-P13 empieza en los «ciclos nutricionales pendientes de revisión» (UC-P23, Cartera). Termina actualizando el timeline, resolviendo el pendiente y dejando el evento para UC-S01.
- El brief excluye la Cartera, el dashboard y TVCC-30.

**Opciones.**
- **A.** El predicado REG-06-150 se calcula y se muestra en el Resumen de la pestaña Nutrición («Revisión pendiente desde…»). La revisión se inicia desde ahí. Los eventos (`ProcesoOperativoAbierto`, `ContinuidadOCierreAplicado`, `ProcesoOperativoCerrado`) quedan persistidos y consultables como fuente del futuro timeline y de UC-S01. Sin Cartera.
- **B.** Adelantar API-DSH-01 (Cartera) y el timeline.

**Provisorio en código.** A.

**Condición de cierre.** El paquete de Cartera y timeline consume los eventos persistidos.

## DL-055 — Contratos NUT con forma no definida en el 09

**Prioridad:** media · **Documento:** 09v9:158, 175-179, 308, 601-644, 671, 804-806, 862 · CONS:655 · 09v9:1028 · **Estado:** ABIERTA (mismo patrón que DL-043)

**Qué dice el legajo.**
- Estas operaciones no declaran la respuesta de éxito: NUT-04, 07, 10, 12, 15, 18, 20 y 21.
- Estas otras son solo una ruta, sin errores ni schema: NUT-02, 05, 06, 08 y 13.
- Hay objetos opacos: `assessment`, `macronutrientDistribution`, `activePlan`, `descriptiveContrast`, `nextAction`, `structuredEstimate.items` y `composition`.
- Del contrato de NUT-10 falta la semántica de `changes`, y de NUT-11, los códigos de `issues` (hay un solo ejemplo).
- `OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE` está en el registro de errores, pero ninguna operación lo declara.
- Ningún contrato NUT lista el efecto de A3, aunque la precedencia es obligatoria (CONS:2625-2640).

**Opciones.**
- **A.** Definirlos en `@be/domain` (`contratos-nutricion.ts`) con la forma mínima coherente con el resto del 09:
  - las escrituras devuelven el recurso creado o actualizado;
  - `changes` reemplaza la jerarquía entera;
  - los `issues` usan un catálogo de códigos con su `path`;
  - `OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE` corresponde a NUT-07;
  - A3 ausente produce el mismo 404 que el PDP.

  El OpenAPI generado lo publica y el contract test lo verifica.
- **B.** Esperar la próxima versión del 09.

**Provisorio en código.** A. Además, para cumplir el 10 y el 06 sin inventar reglas:
- `GET /me/nutrition/executions`: la lista de registros propios del asesorado, que pide la pantalla «Registros» del APK (B10-05 NUT-11; 10-B01:351-357) y el 09 no declara;
- `dayTypeId` como parámetro de «Hoy» (API-NUT-14), para que el asesorado elija el día tipo sin que BE lo elija en silencio (DL-049);
- `planState: NOT_AVAILABLE` en «Hoy», cuando hay plan pero el acceso está suspendido (UC-P12 E06);
- `nextReviewAt` en el borrador del plan y en `nextAction`, porque la próxima revisión la fija una versión de plan o una revisión (REG-06-145);
- `objectiveVersionId` en API-NUT-10, para pasar un borrador al objetivo vigente después de CAMBIAR_OBJETIVO;
- el cuerpo de éxito de API-NUT-20 (`{ reviewId, application }`);
- `NUTRITION_SCOPE_NOT_OPERATIONAL` no se emite: la precedencia del 09 (09:213-233) lo vuelve el mismo 404 que el PDP.

El OpenAPI generado publica todo y el contract test lo verifica.

**Condición de cierre.** El 09 fija esas formas.

## DL-056 — RF-028 (Open Food Facts), P0 de compromiso académico, sin paquete asignado

**Prioridad:** alta · **Documento:** 04:378-385 (RF-028) · 05:5777, 05:5921 · 11A:206 · 12 (fila RF-028) · brief WP-04 · **Estado:** CERRADA 2026-09-25 (ver «Cierre», al final de esta entrada)

**Qué dice el legajo.**
- RF-028 es P0, «Compromiso académico de integración»: consulta e importación controlada desde Open Food Facts, con fallback a catálogo propio y carga manual.
- El 05 lo hace opcional en cada operación (05:5777), pero lo mantiene como compromiso (05:5921).
- El brief de WP-04 excluye la integración con catálogos externos.

**Opciones.**
- **A.** Asignar RF-028, UC-I07, UC-I08 y API-INT-NUT-02 y 03 a un paquete posterior, antes de la entrega.
- **B.** Incluirlo en WP-04.

**Provisorio en código.** Ninguno: WP-04 deja el catálogo propio y la carga manual, que son el fallback que el mismo RF exige.

**Resolución — DECIDIDA el 2026-09-19.** Dirección eligió A: RF-028, UC-I07, UC-I08 y API-INT-NUT-02 y 03 van a un paquete de integraciones posterior a WP-04, antes de la entrega.

**Condición de cierre.** RF-028 queda asignado a un paquete o se declara fuera de la entrega con fundamento.

**Cierre (2026-09-25; verificado el 2026-10-16).** RF-028 quedó asignado a WP-08, que se integró en `main` con #72 (`e83245d`), #84 y #85, y salió en la APK 0.10.0. Ver DL-086, también cerrada. La búsqueda por texto en Open Food Facts sigue abierta en DL-098.

## DL-057 — Datos nutricionales de otro profesional del mismo alcance

**Prioridad:** media · **Documento:** 08:145, 08:197-198, 08:215 · 06:4274-4282 (REG-06-102) · 04:463 (RF-025) · **Estado:** ABIERTA (hallada al implementar)

**Qué dice el legajo.**
- El nutricionista accede a los datos «de su Alcance, con el detalle que su práctica requiere» (08:145). La matriz marca Nutrición Ⓐ para evaluación, objetivo, plan e ingesta (08:197-198) y agrega: «en caso dudoso, deny» (08:215).
- El Plan se relaciona con el profesional que lo emitió (REG-06-102), y un profesional nuevo no hereda acceso (RF-025).
- Nada dice qué ve un segundo nutricionista con su propio vínculo, B2 y A3 vigentes con el mismo asesorado: si la evaluación, el plan y la ingesta del primero son «de su Alcance».

**Opciones.**
- **A.** Cada profesional ve solo lo propio: sus evaluaciones, objetivos, planes, las ingestas registradas contra sus planes y sus revisiones. Lo del otro profesional responde el mismo 404 que un recurso inexistente. La decisión queda auditada con el titular, para que el asesorado pueda saber quién lo intentó (08:491). Además, dos nutricionistas no pueden tener planes vigentes a la vez con el mismo asesorado (409 ACTIVE_PLAN_CONFLICT; RF-031: sin vigencias contradictorias).
- **B.** Todo profesional con B2 vigente en Nutrición ve todo lo nutricional del asesorado, también lo del otro profesional.

**Provisorio en código.** A: es el lado que no viola una garantía (08:215).

**Condición de cierre.** El 08 define si los datos de un alcance se comparten entre profesionales del mismo alcance.

## DL-058 — El núcleo operable de antropometría vive en material declarado «NO APROBADO»

**Prioridad:** alta · **Documento:** 06 §20 · 04 v0.4.2.1 · 08 §56 · 10 B10-07 · **Estado:** DECIDIDA 2026-09-20 (opción A)

**Qué dice el legajo.**
- Las dos máquinas que hacen operable el dominio —`EN_PREPARACION → REGISTRADA` (REG-06-214) y `VIGENTE → ANULADA` (REG-06-217/218)— viven íntegras en el parche §20 del 06, que cierra con «BORRADOR DE PARCHE TRANSVERSAL — NO APROBADO» e «IMPLEMENTACIÓN: NO AUTORIZADA» (06:8941-8986).
- El 04 del repositorio es el parche v0.4.2.1: «NO APROBADO», «Canonización de esta versión: NO AUTORIZADA» (04:6, 04:17).
- El §56 del 08 (retoma del borrador, actor de la anulación, no reversibilidad) está en la misma condición (08:1703-1706).
- Y sin embargo el inventario del 09 v0.16.1 y el 11A ya dan esas operaciones y esas pruebas por vigentes.

**Por qué importa.** Sin ese material no hay borrador (adversarial 10), no hay anulación (adversarial 6) y RF-050 —P0, «núcleo no recortable»— queda cubierta a medias.

**Opciones.**
- **A.** Dirección declara por acta del paquete que WP-05 implementa el §20 del 06 y el §56 del 08 como material vigente para implementación, con la cita de cada REG e INV usado. Es el mismo criterio con el que WP-03 y WP-04 usaron el 10, no canónico, aprobado por hash en ACTA-DIR-026.
- **B.** Implementar solo la baseline aprobada: evaluación sin borrador y medición sin anulación. No cierra DL-042 y contradice E2E-06.

**Resolución — 2026-09-20.** Dirección delegó la elección en el ejecutor. Se tomó la **opción A**: WP-05 implementa el §20 del 06 (ANT-DRAFT y ANT-VOID) y el §56 del 08 como material vigente para implementación, con la cita de cada REG e INV en el código y en las pruebas. Es el mismo criterio con el que WP-03 y WP-04 usaron el 10, no canónico. Si Dirección prefiriera la opción B, el cambio es acotado: se quitan las operaciones de borrador y la de anulación, y DL-042 queda sin cerrar.

**Condición de cierre.** El acta del paquete, o la canonización del parche §20.

## DL-059 — Qué responde la segunda anulación de la misma medición

**Prioridad:** alta · **Documento:** DV-05:1127 · 05:10879-10881 · 09v16:1959-1974 · **Estado:** DECIDIDA 2026-09-20 (opción A)

**Qué dice el legajo.**
- DV-05 garantiza, y es uno de los casos que se ejecutan **en vivo ante el tribunal**: «La segunda no produce un segundo efecto ni un error nuevo» (DV-05:1127).
- El 05 dice «BE no produce un segundo efecto silencioso» (05:10879-10881).
- El 09 consolidado tipifica un error para ese caso (09v16:1959-1974), y el 11A lo enuncia como «doble anulación no duplica efecto lógico» (11A:581).

**Por qué importa.** Un 422 en vivo contradice la promesa que el propio documento de defensa le hace al tribunal.

**Opciones.**
- **A.** Idempotencia en dos capas: con la misma `Idempotency-Key` se replica la respuesta original; con una clave nueva sobre una medición ya anulada se responde `200` con la anulación existente, sin segundo evento ni segundo recálculo. El código tipificado del 09 queda para los rechazos reales (medición inexistente, actor sin autorización).
- **B.** Error tipificado siempre (`422 ANTHROPOMETRY_ANNULMENT_NOT_ALLOWED`). Cumple el 09 literal y contradice a DV-05.

**Provisorio en código.** A: es la única lectura que satisface los tres textos a la vez.

**Resolución — 2026-09-20.** Dirección delegó la elección en el ejecutor. Se tomó la **opción A**: idempotencia en dos capas. Con la misma `Idempotency-Key` se replica la respuesta original; con una clave nueva sobre una medición ya anulada se responde `200` con la anulación existente y `alreadyAnnulled: true`, sin segundo evento ni segundo recálculo. El código tipificado del 09 queda reservado para los rechazos reales. Es la única lectura que satisface a la vez a DV-05, al 05 y al 09.

**Condición de cierre.** Dirección elige, o el 09 reconcilia su código de error con DV-05.

## DL-060 — Sin fila de pertinencia para antropometría, y «ausencia de fila: Deny»

**Prioridad:** alta · **Documento:** 08:200 · 08:304 · **Estado:** DECIDIDA 2026-09-20 (opción A)

**Qué dice el legajo.**
- La matriz de acceso del §11 otorga a Prof. Nutrición y a Prof. Entrenamiento «Ⓐ si su Alcance lo habilita» sobre «Mediciones/cálculos antropométricos» (08:200).
- Pero la matriz de pertinencia del §11-bis es una allowlist: «**Ausencia de fila: Deny**» (08:304), y no existe fila para antropometría.
- Esa matriz es «**Propietario: Dirección, por acta**» (08:304): no la define el ejecutor ni el producto.

**Por qué importa.** Define quién ve el dato más sensible del paquete (C4 SENSIBLE/SALUD, 08:162).

**Opciones.**
- **A.** Safe default: registrar, corregir, anular y **leer** exigen capacidad antropométrica habilitada sobre ese asesorado, con vínculo, B2 del alcance ANTROPOMETRIA y A3 vigentes. Un profesional de Nutrición o Entrenamiento sin la capacidad recibe el mismo 404 que ante lo inexistente.
- **B.** Habilitar la lectura por el alcance propio (Nutrición o Entrenamiento), publicando la fila de pertinencia por acta.

**Provisorio en código.** A: es el default que pide el propio 08 y no concede un acceso que nadie escribió.

**Resolución — 2026-09-20.** Dirección delegó la elección en el ejecutor. Se tomó la **opción A**: safe default. Registrar, corregir, anular **y leer** exigen capacidad antropométrica habilitada sobre ese asesorado, con vínculo, B2 del alcance ANTROPOMETRIA y A3 vigentes. Un profesional de Nutrición o Entrenamiento sin la capacidad recibe el mismo 404 que ante lo inexistente. Si Dirección publica la fila de pertinencia habilitando la lectura por alcance propio, el cambio es una condición más en el PDP.

**Condición de cierre.** Dirección publica la fila de pertinencia de antropometría, o ratifica el safe default.

## DL-061 — `formulaVersionId` obligatorio en el derivado y sin operación que lo descubra

**Prioridad:** media · **Documento:** 09v11:272 · 09v11:202-216 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El schema `DerivedAnthropometricResult` obliga a persistir `formulaVersionId` (`frmv_…`, 09v11:272) junto al `methodVersionId`. Ninguna operación lo descubre: `AnthropometrySpecificationSummary` expone `specificationId` y `versionId`, no la fórmula (09v11:202-216). Un grep de `frmv_` sobre el consolidado v0.16 devuelve cero ocurrencias.

**Por qué importa.** Es un campo obligatorio que el cliente no puede obtener de ninguna parte.

**Opciones.**
- **A.** La especificación expone sus fórmulas con su versión, y `formulaVersionId` sale de ahí: API-ANT-01 devuelve, por método, las versiones de fórmula admitidas.
- **B.** `formulaVersionId` es interno: lo resuelve el servidor a partir de `methodVersionId` y no viaja en el request.

**Provisorio en código.** A, porque hace reproducible el resultado sin que el cliente invente identificadores.

**Materializado en WP-05.** La versión de método publica su regla de dominio con identificador versionado (`ruleId`, en API-MTH-01 y API-MTH-02), y la corrida la guarda tal como se aplicó (`ejecucion_de_calculo.regla`). El cliente no inventa nada y no la envía: la elige eligiendo la versión del método. Con eso, REG-06-156 queda satisfecho —«Fórmula/regla de dominio aplicable identificada y versionada»— sin crear un identificador `frmv_` que el legajo no define en ninguna operación. La deuda sigue abierta porque el nombre del campo en el 09v11 es otro; lo que está resuelto es la garantía.

**Decisión de Dirección (2026-09-20): opción A.** La regla versionada que publica el método (`ruleId`) cumple el rol de identificar la fórmula aplicada. REG-06-156 queda satisfecho y auditable. Lo que permanece como diferencia es el **nombre del campo**: el 09v11 lo llama `formulaVersionId` con formato `frmv_…`, y ninguna operación del 09 lo entrega.

## DL-062 — `preparationReference` obligatorio en la importación, sin entidad ni API

**Prioridad:** baja · **Documento:** 09v11:309-332 · 09v16:1980-2000 · 06:6507 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El origen `CONTROLLED_IMPORT` exige `source.preparationReference` (`prep_…`) con procedencia reconstruible, pero el consolidado aclara que el parche «no crea una entidad/API de import-preparation» y que la referencia puede ser opaca. INV-06-167 se viola si se exige un formato o columnas concretas (06:6507).

**Opciones.**
- **A.** WP-05 implementa solo el valor de origen y la conservación de procedencia; el flujo de carga va al paquete de integraciones, con RF-028 (DL-056).
- **B.** Definir acá una entidad de preparación mínima.

**Provisorio en código.** A.

**Decisión de Dirección (2026-09-20): opción A.** El flujo de carga va al paquete de integraciones, junto con RF-028 (DL-056). WP-05 conserva el valor de origen `CONTROLLED_IMPORT` y la referencia de preparación como texto opaco. El legajo **prohíbe** fijar formato o columnas (INV-06-167), así que diseñar la entidad sin un caso real de importación sería inventar una forma que después habría que deshacer.

## DL-063 — El borrador antropométrico no tiene plazo de expiración declarado

**Prioridad:** media · **Documento:** 08:1368, 1374, 1482, 1497 (R-18) · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** R-18 dice que los residuos de preparación quedan «suprimidos tras [PARÁMETRO: plazo operativo corto a fijar antes de datos reales]» (08:1368) y que «el parámetro debe quedar configurado antes del primer dato real» (08:1374). El riesgo R-08-17 queda abierto.

**Por qué importa.** Un borrador con datos de salud que no expira es un residuo permanente.

**Opciones.**
- **A.** WP-05 no implementa expiración —el ambiente es sintético— y deja el punto declarado, con el campo de momento de creación listo para aplicarla.
- **B.** Fijar un plazo provisorio (por ejemplo, 30 días) y purgar.

**Provisorio en código.** A, con la constancia explícita de que el parámetro debe fijarse antes de cualquier dato real.

**Decisión de Dirección (2026-09-20): opción A.** No se implementa expiración mientras el ambiente sea sintético.

> **Condición que sobrevive a esta decisión.** Es la única deuda del paquete con un vencimiento que no controlamos: el plazo **tiene que quedar fijado antes de que entre el primer dato real de una persona**, y hasta entonces R-08-17 sigue abierto. Decidir «no implementar» no cierra el riesgo, lo posterga con fecha. Si BE sale de datos sintéticos sin este parámetro, un borrador con datos de salud queda como residuo permanente.

## DL-064 — La «evaluación de compatibilidad» es obligatoria y no está modelada como objeto

**Prioridad:** media · **Documento:** 06:6350-6359 · 06:6513 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** REG-06-162 exige, para comparar dos observaciones, «una evaluación explícita y justificable de compatibilidad» que conserve especificación, versionado y fundamento sobre protocolo, método, versión y unidad. El 06 no la modela como entidad y el 09 la deja como `comparabilityMetadata: {}` (09v11:664-706).

**Opciones.**
- **A.** Modelarla como metadato calculado por tramo: la serie declara, por cada par de puntos consecutivos, si son comparables y por qué no, sin persistir una entidad nueva.
- **B.** Entidad persistente de evaluación de compatibilidad, con autoría y fundamento.

**Provisorio en código.** A: cubre el invariante (lo no comparable se marca y no se fuerza) sin inventar una entidad que el 06 no declara.

**Decisión de Dirección (2026-09-20): opción A.** La compatibilidad se resuelve como metadato calculado por tramo: cada punto declara su grupo y, si no es comparable con el anterior, por qué no. Cubre el invariante —lo no comparable se marca y no se fuerza— sin crear una entidad que el 06 no declara. La alternativa habría exigido que un profesional firme cada comparación entre dos puntos consecutivos.

## DL-065 — Siete de los once TEST-ANT son solo un título de una línea

**Prioridad:** alta · **Documento:** 11A:573-587 · 11A:155-169 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección) · los siete oráculos, escritos y en verde (#47); falta que el 11A los incorpore

**Qué dice el legajo.** El 11A §16 enuncia los once escenarios como títulos, sin ninguno de los trece campos que su propia §6 declara obligatorios (11A:155-169). DV-05 materializa cuatro y lo admite: «Antropometría | 4 | 11» (DV-05:1144). TEST-ANT-005 a 011 no tienen oráculo en ninguna parte.

**Por qué importa.** Un paquete P0 no puede cerrarse contra pruebas que no existen.

**Opciones.**
- **A.** WP-05 escribe los siete oráculos faltantes con la plantilla de 11A §6, como entregable de legajo del paquete, y los implementa.
- **B.** Implementar según el título y dejar el oráculo sin escribir.

**Provisorio en código.** A.

**Decisión de Dirección (2026-09-20): opción A.** Se redactan los siete oráculos faltantes (TEST-ANT-005 a 011) con la plantilla de 11A §6 y quedan como entregable de legajo. El comportamiento ya está cubierto por pruebas que pasan; lo que falta es la **declaración de qué tenían que probar**, que es lo que una mesa puede exigir. Queda como trabajo pendiente del próximo tramo.

**Hecho (2026-09-20; anotado el 2026-10-16).** El PR #47 (`3b9f50c`) escribió los siete oráculos, TEST-ANT-005 a 011, con la plantilla de 11A §6, en `docs/paquetes/WP-05-ORACULOS.md`. También sumó las pruebas de los dos que faltaban, TEST-ANT-005 y TEST-ANT-011: los siete pasan. Según ese archivo, la deuda se cierra cuando el 11A los incorpore y reemita su hash, y eso espera la reemisión del legajo.

## DL-066 — El adversarial 10 no tiene test que pruebe el borrador **de otro profesional**

**Prioridad:** alta · **Documento:** DV-05:1131 · 08:1330-1341 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El adversarial 10 («Consultar un borrador de evaluación de otro profesional» → «No aparece: ni como bloqueado, ni como existente») declara como fuente «TEST-ANT-\* · 08 §56.5». Los dos candidatos del 11A —TEST-ANT-002 «draft no aparece como registrada» y TEST-DOM-004 «EN_PREPARACION ≠ REGISTRADA»— prueban otra cosa: que el borrador **propio** no cuenta como registrado, no que el **ajeno** sea indistinguible de inexistente.

**Opciones.**
- **A.** WP-05 deriva el oráculo del 08 §56.5 y lo escribe como TEST-ANT-012, con el mismo criterio de oráculo derivado que WP-04 usó para «reabrir una versión activada falla» (DL-027).
- **B.** Reinterpretar TEST-ANT-002 en sentido amplio.

**Provisorio en código.** A.

**Decisión de Dirección (2026-09-20): opción A.** Se escribe el oráculo derivado del 08 §56.5 como **TEST-ANT-012**, con el mismo criterio que WP-04 usó en DL-027. Ya está implementado y pasa en CI y en vivo (captura `web-19`). Reinterpretar TEST-ANT-002 habría sido afirmar que está probado algo que no lo está, y justo en la garantía de privacidad más fuerte del sistema: la diferencia entre «no lo ves» y «no existe».

## DL-067 — El adversarial 7 de mediciones no tiene ID de test asignado

**Prioridad:** media · **Documento:** DV-05:1128 · 11A:540, 584, 625 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** DL-042 asigna a WP-05 «el 7 en su variante de evolución de mediciones (INV-06-176)» sin nombrar un TEST. Hay cuatro candidatos con el mismo invariante detrás: TEST-DOM-001, TEST-ANT-009, TEST-ANT-010 y el de proyecciones.

**Opciones.**
- **A.** El oráculo ejecutable es **TEST-ANT-009** («SIN_DATO no se transforma en cero») complementado con TEST-ANT-010 («no comparable no forma línea continua»), y así se declara en la evidencia.
- **B.** Ejecutar el de proyecciones, que está fuera de alcance.

**Provisorio en código.** A.

**Decisión de Dirección (2026-09-20): opción A.** El oráculo ejecutable es **TEST-ANT-009** complementado con **TEST-ANT-010**, y así queda declarado en la evidencia. El candidato de proyecciones está fuera de alcance: son M-11 e INV-06-182 prohíbe que B-10 modele proyección.

## DL-068 — Nadie define quién autoriza **crear** y **registrar** la evaluación

**Prioridad:** alta · **Documento:** 08:200, 1332, 1385, 1525 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El 08 gobierna con lista de condiciones la retoma del borrador (§56.5.1), la anulación (§56.6.1) y la ejecución de métodos (§56.3.1), pero no hay lista equivalente para el acto de **registrar** la evaluación. La fila del §11 solo declara quién puede ver.

**Opciones.**
- **A.** Se aplica la misma lista que el 08 fija para la retoma del borrador: capacidad antropométrica habilitada, vínculo aceptado, B2 del alcance y A3 vigentes, evaluadas en la transacción de escritura. Es el conjunto que ya evalúa el PDP.
- **B.** Esperar a que el 08 publique la lista.

**Provisorio en código.** A.

**Decisión de Dirección (2026-09-20): opción A.** Se aplica la misma lista que el 08 fija para la retoma del borrador: capacidad antropométrica habilitada, vínculo aceptado, B2 del alcance y A3 vigentes, evaluados dentro de la transacción de escritura. **Registrar es más sensible que retomar**, no menos: es el acto que vuelve el dato inmutable e histórico, y dejarlo con menos gobierno que la operación previa habría sido el peor resultado.

## DL-069 — Objetos `{}` vacíos en los contratos de lectura de ANT-03, ANT-04 y ANT-06

**Prioridad:** media · **Documento:** 09v11:534-538, 563-569, 726-748 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** Varias respuestas dejan la forma sin definir: ANT-03 con `author{}` y `summary{}`; ANT-04 con `specification{}` y `comparabilityMetadata{}`; ANT-06 con `period{}` y `comparability{}`. No se puede escribir una prueba de contrato sobre un objeto vacío.

**Opciones.**
- **A.** WP-05 define la forma mínima de cada uno, la declara en el paquete y la publica en `docs/api/openapi.json`, como WP-04 hizo con DL-055.
- **B.** Devolver los objetos vacíos tal cual.

**Provisorio en código.** A, con la forma declarada en esta definición.

**Decisión de Dirección (2026-09-20): opción A.** WP-05 define la forma mínima de cada objeto y la publica en `docs/api/openapi.json`, generado desde `@be/domain`. Mismo criterio que WP-04 con DL-055. Sobre un objeto vacío no se puede escribir una prueba de contrato, y el contrato es la mitad de la evidencia del proyecto.

## DL-070 — La evolución devuelve un bloque por métrica y el 09 declara una por respuesta

**Prioridad:** media · **Documento:** 09v11:713-757 · 04:583 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** API-ANT-06 se declara `GET …/progress?metric=&periodStart=&periodEnd=` y su respuesta lleva `metricCode` en la raíz, con una sola serie: una métrica por llamada (09v11:713, 726-748).

**Qué hace BE.** Devuelve `metrics`, un array con un bloque por métrica, cada uno con la forma que el 09 declara para una: `metricCode`, `series`, `gaps` y `comparability.groups`.

**Por qué importa.** No es un capricho: **el asesorado no tiene ninguna operación para descubrir sus métricas**. RF-049 lo nombra como actor de su propia evolución y la APK consume la lectura propia, que es una extensión de BE (04:583) y no está en el inventario del 09. Con una métrica obligatoria por llamada, la app no sabría qué pedir. El profesional sí podría descubrirlas por ANT-03, que publica `summary.metrics`.

**Opciones.**
- **A.** Mantener `metrics[]` en las dos lecturas, como está, y registrar la diferencia.
- **B.** Exigir `metric` en API-ANT-06 y sumar una operación de descubrimiento de métricas para el asesorado, que el 09 no declara.

**Provisorio en código.** A. La forma de cada bloque es exactamente la del 09, así que la diferencia es de cardinalidad, no de modelo: un cliente que pida una métrica recibe un array de uno.

**Decisión de Dirección (2026-09-20): opción A.** Se mantiene `metrics[]` en las dos lecturas. La razón decisiva: **el asesorado no tiene ninguna operación en el 09 para descubrir qué métricas tiene** —el profesional sí, por ANT-03— y la lectura propia es una extensión de BE que el inventario no cubre. Con una métrica obligatoria por llamada, la APK no sabría qué pedir. La forma de cada bloque es exactamente la del 09: la diferencia es de cardinalidad, no de modelo.

## DL-071 — ANT-05 no acepta el lote de correcciones ni los metadatos reconstruibles

**Prioridad:** media · **Documento:** 09v11:592-605, 664 · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El request de API-ANT-05 lleva un array `corrections`, cada una con su `targetType` y su `targetId`, y admite corregir «metadatos reconstruibles cuando el patrón canónico lo permita» (09v11:605). Declara además un `422 CORRECTION_CHAIN_NOT_RESOLVABLE` (09v11:664).

**Qué hace BE.** La ruta es la del legajo —sobre la evaluación— y el cuerpo lleva un solo `targetId`, siempre una medición directa. La cadena no resoluble no se emite porque la base impide construirla: no hay forma de bifurcar una cadena de correcciones (índices `una_raiz` y `correccion_previa_id` únicos).

**Opciones.**
- **A.** Sumar el lote y `targetType` en un paquete posterior, cuando exista más de un tipo de objetivo corregible.
- **B.** Implementarlo ahora, con un solo `targetType` posible, que sería una lista de un elemento con un campo constante.

**Provisorio en código.** A: hoy el único objetivo corregible es la medición directa, y un lote de un solo tipo no agrega garantía. El día que haya metadatos corregibles, el cuerpo cambia a la forma del 09.

**Decisión de Dirección (2026-09-20): opción A.** ANT-05 corrige de a un objetivo. El lote y `targetType` entran cuando exista más de un tipo corregible; hoy sería una lista de un elemento con un campo constante. El `422 CORRECTION_CHAIN_NOT_RESOLVABLE` que el 09 declara **no se emite porque la base impide construir el estado**: los índices `una_raiz` y `correccion_previa_id` únicos hacen imposible bifurcar una cadena. Es una garantía más fuerte que el error.

## DL-072 — ANT-01 filtra por `kind` y el 09 declara `status`

**Prioridad:** baja · **Documento:** 09v11:336-339 · **Estado:** **DECIDIDA E IMPLEMENTADA** 2026-09-20, opción A (Dirección) · #47

**Qué dice el legajo.** `GET /anthropometry/specifications?limit=&cursor=&status=`.

**Qué hace BE.** Publica `kind` con enum `PROTOCOL|METHOD`, que es lo que la pantalla necesita para separar protocolos de métodos, y no publica `status`, porque la vigencia se deriva de la cadena de versiones: el catálogo lista solo las terminales.

**Opciones.**
- **A.** Sumar `status` como filtro y conservar `kind`.
- **B.** Reemplazar `kind` por `status` y separar protocolos de métodos por otra vía.

**Provisorio en código.** A pendiente: hoy está solo `kind`. El costo de sumarlo es bajo, y la decisión de qué significa `status` para una especificación versionada conviene tomarla junto con DL-064.

**Decisión de Dirección (2026-09-20): opción A.** Se suma `status` como filtro y se conserva `kind`. Con DL-064 ya decidida, `status` para una especificación versionada significa vigente o histórica, **derivado de la cadena de versiones**, nunca una columna editable. **Es la única de las trece con trabajo pendiente de implementar**: hoy el catálogo publica solo `kind`.

**Implementada (2026-09-20; anotado el 2026-10-16).** El PR #47 (`3b9f50c`) sumó a ANT-01 el filtro `status` (`CURRENT` o `HISTORICAL`) y conservó `kind`. El estado sale de la cadena de versiones, nunca de una columna (`apps/api/src/antropometria/especificaciones.service.ts`). Lo prueba `antropometria.int-spec.ts`, en el bloque «DL-072 · el catálogo declara y filtra por estado», que pasa en la CI de `main` (`EVIDENCIA/ENTREGA/resultados-integracion-796a5fe.md`).

## DL-073 — El 10 declara la carga en formulario y Dirección pide la carga sobre la figura

**Prioridad:** media · **Documento:** 10-B10-07 · `docs/direccion/UI-ANTROPOMETRIA.md` · **Estado:** **DECIDIDA** 2026-09-20, opción A (Dirección)

**Qué dice el legajo.** El B10-07 declara la toma antropométrica como un formulario: una lista de métricas con su valor y su unidad, con el protocolo y el momento a nivel de la evaluación. Es lo que WP-05 implementó y lo que prueban las capturas `web-04` a `web-08`.

**Qué pide Dirección.** Una silueta con los puntos de toma marcados, donde el valor se escribe en el punto mismo o en un campo pegado a él, con tema claro y azul (`#2E8FFF`). La referencia es `docs/direccion/BE-VIS-Compositor_v13.3.html`, recibida el 2026-09-20, después del cierre funcional de WP-05.

**Por qué es una tensión y no solo un cambio de pantalla.** La figura introduce una superficie donde cada punto del cuerpo puede recibir estado visual, y el paso de «acá va el pliegue subescapular» a «este pliegue está alto» es de un color. RF-048 y INV-06-06 prohíben esa lectura. Cualquier implementación de esta instrucción tiene que dejar la figura como **ubicación**, nunca como **calificación**.

**Opciones.**
- **A.** Implementarla en un paquete de refinamiento de UI posterior al circuito funcional, reutilizando intactos los contratos ANT de WP-05: la figura cambia cómo se escribe el valor, no qué se manda ni qué se garantiza. La prueba de cero juicio se extiende al color y a las etiquetas de la figura.
- **B.** Implementarla ahora, reabriendo las pantallas de WP-05 antes de seguir con las verticales que faltan.

**Provisorio en código.** Ninguno: WP-05 quedó con el formulario del 10, que cumple la garantía. La instrucción queda registrada con su referencia versionada para que el paquete de UI la tome completa. Recomendación del ejecutor: **A**, porque el circuito funcional todavía tiene verticales sin cubrir y la figura no agrega ninguna garantía que el formulario no dé; agrega ergonomía, que rinde más cuando ya están todas las pantallas que la van a usar.

**Decisión de Dirección (2026-09-20): opción A.** La figura entra en un paquete de refinamiento de UI posterior al circuito funcional. WP-05 no se reabre y la vertical de entrenamiento (WP-06) sigue primero.

> **Condición que hereda el paquete de UI.** La figura es **ubicación, nunca calificación**. Un punto del cuerpo pintado por rango —verde, amarillo, rojo— sería el juicio que RF-048 e INV-06-06 prohíben, y llegaría por un camino que ninguna prueba de copy mira hoy, porque el color no es texto. Cuando se implemente, la prueba de cero juicio tiene que extenderse al color y a las etiquetas de la figura, no solo al copy.

**Cierre (2026-09-24, tramo D de `docs/paquetes/WP-IDENTIDAD-VISUAL.md`).** La toma de «En preparación» se hace sobre la figura, y la tensión con el 10 se resolvió con el propio 10: B10-07 §18 admite «ilustraciones, maniquíes, marcadores» como ayuda de interacción, con la regla «asset visual ≠ definición del punto/medición».
- **Qué se mide lo declara el protocolo.** La figura dibuja los puntos de las métricas del protocolo elegido que sabe ubicar (`SITIOS_DE_LA_FIGURA` en `@be/domain`), y nada más. El protocolo de laboratorio de WP-05 solo declara peso y talla, así que se agregó un segundo protocolo sintético, «Pliegues y perímetros (demostración)», con nombre y familia por métrica (B10-07 §15) y el mismo rótulo de REG-06-157 (migración `20260924130000_protocolo_de_pliegues_y_perimetros`).
- **Ubicación, nunca calificación.** `puntosDeLaFigura` recibe qué claves tienen dato, no los valores: por construcción, un punto no puede pintarse por rango. Lleno o vacío, siempre del mismo color; el que se está cargando lleva un halo. La prueba de cero juicio se extendió a la figura (`figura-antropometrica.test.ts`: un punto solo lleva sitio, nombre y si tiene dato), y el recorrido en el navegador verificó que dos pliegues con 8,5 mm y 31 mm se ven idénticos.
- **La tabla equivalente obligatoria** (B10-10 §11) es la lista densa de B10-07 §16, agrupada por familia: es también el camino del teclado y del lector de pantalla. Tocar un punto lleva a su campo.
- **Los contratos de WP-05 no cambiaron.** Lo que el protocolo no declara se sigue cargando libre, en «Otras mediciones».
- Dirección había pedido **tema claro y azul** para esta pantalla: la figura usa el azul de su referencia (`#2E8FFF`) sobre una tarjeta blanca, con su contraste verificado por `scripts/contraste.test.cjs`. La silueta es propia: las imágenes del compositor no se usaron porque su origen y su licencia no están documentados.

## DL-074 — El núcleo operable de entrenamiento vive en material no aprobado

**Prioridad:** alta · **Documento:** 05:109-113 · 05:9969 · B10-06:8-10 · **Estado:** **DECIDIDA** 2026-09-21 · opción A, como DL-058

**Qué dice el legajo.** - El candidato **05 v0.15 está «NO APROBADO / NO CANONIZADO»** (05:109-113), mientras la baseline v0.14 sí está aprobada y canonizada.
- El bloque §9 del 05, que es el circuito entero de entrenamiento, cierra con **«PENDIENTE DE REVISIÓN DE DIRECCIÓN»** (05:9969) y lista diez puntos que Dirección debe confirmar (05:9939-9952). Esa acta no está registrada.
- Los tres documentos de UX son **«BORRADOR UX — NO CANÓNICO»** con **«Implementación: NO AUTORIZADA»** (B10-06:8-10).

**Por qué importa.** Es exactamente la condición que WP-05 resolvió con DL-058: todo el contenido técnico del paquete está ahí, y no hay otro.

**Opciones.**
- **A.** Implementar con el material disponible y declararlo, como en WP-05. La aprobación formal queda como el trámite de Dirección que es, sobre lo ya construido.
- **B.** Esperar la aprobación formal antes de escribir código.

**Decisión de Dirección (2026-09-21): opción A.** Misma solución que DL-058. B detiene el proyecto sin cambiar el contenido de lo que hay que construir.

## DL-075 — Los seis TEST-TRN son títulos de una línea, y entrenamiento no figura en la matriz de DV-05

**Prioridad:** alta · **Documento:** 11A:562-571 · 11A:151-169 · DV-05:1137-1148 · **Estado:** **DECIDIDA** 2026-09-21 · opción A · se escriben los seis oráculos

**Qué dice el legajo.** El 11A §15 enuncia los seis escenarios de entrenamiento como **títulos de una línea** (11A:562-571), sin ninguno de los trece campos que su propia §6 declara obligatorios (11A:151-169). Y la matriz de cobertura de DV-05 (DV-05:1137-1148) enumera nueve alcances: **entrenamiento no es uno de ellos**. La cadena `TEST-TRN` aparece en **un solo archivo de todo el repositorio**.

**Por qué importa.** Es peor que antropometría en proporción —allá eran siete de once y DV-05 al menos declaraba su déficit («Antropometría | 4 | 11»)— aunque el número absoluto sea menor. Acá el hueco es menos visible porque nadie lo declaró, no porque sea menor. Un paquete P0 no puede cerrarse contra pruebas que no existen.

> **Y el problema es más grande que entrenamiento.** Un barrido del repositorio completo muestra que **la §6 del 11A nunca se aplicó a ninguna de las tres familias de dominio**:
>
> | Familia | Estado en el 11A | Qué pasó |
> |---|---|---|
> | `TEST-NUT-001` a `006` (11A:554-559) | Seis títulos de una línea | **WP-04 los materializó a mano sin declarar deuda** |
> | `TEST-ANT-001` a `011` (11A:576-586) | Once títulos; DV-05 materializó cuatro | WP-05 escribió los siete faltantes — DL-065 |
> | `TEST-TRN-001` a `006` (11A:565-570) | Seis títulos de una línea | Esta deuda |
>
> Entrenamiento sería el **tercer paquete consecutivo** en escribir a mano los oráculos que el 11A declara obligatorios y no porta. Eso ya no es una excepción por dominio: es un hueco estructural del propio documento de pruebas, que su DoD no detecta porque exige que todo RF tenga un `TEST-RF` y todo UC un `TEST-UC`, **pero no exige que los escenarios de dominio porten los trece campos de su propia §6** (11A:777-793).
>
> **Condición de cierre de esta deuda, entonces, es más amplia:** que el 11A incorpore los oráculos de las tres familias y corrija su DoD, no solo los seis de entrenamiento.

**Opciones.**
- **A.** WP-06 escribe los seis oráculos con la plantilla de 11A §6, como entregable de legajo del paquete, y los implementa. Mismo formato y método que `docs/paquetes/WP-05-ORACULOS.md`, ya autorizado por DL-065.
- **B.** Implementar según el título y dejar los oráculos sin escribir.

**Decisión de Dirección (2026-09-21): opción A.** Las seis reglas del 06 de las que se derivan existen y son citables (REG-06-113, 115, 116, 129, 130, 131): no hay que inventar norma, hay que leerla y escribir qué se observa.

## DL-076 — Quién puede corregir una ejecución de entrenamiento

**Prioridad:** alta · **Documento:** 05:9174 · 05:9318-9319 · 08:421 · **Estado:** ABIERTA

**Qué dice el legajo.** El 05 declara el actor de UC-E02 como «Asesorado o profesional autorizado, **según la política que defina el Documento 08**» (05:9174) y lo deriva explícitamente en sus decisiones abiertas (05:9318-9319). **El 08 no define esa política.** El único lugar donde menciona corregir en entrenamiento es para negarlo después de finalizado el vínculo (08:421).

**Por qué importa.** Es el mismo patrón de DL-068 en antropometría: una operación de escritura sin lista de condiciones declarada. Sin decisión, UC-E02 no es implementable sin inventar política.

**Opciones.**
- **A.** El asesorado corrige su propia ejecución, y el profesional con alcance ENTRENAMIENTO también, con la misma lista que gobierna cualquier escritura sobre el dato: especialidad habilitada, vínculo aceptado, B2 y A3 vigentes, evaluados dentro de la transacción. Cuando corrige el profesional, **la autoría real se conserva**: el dato no se atribuye al asesorado (05:9209-9224, V02).
- **B.** Solo el asesorado corrige lo suyo. Deja sin resolver el caso en que el profesional detecta un error de carga.

**Provisorio en código.** A. La variante V02 del propio 05 ya describe la corrección por el profesional y exige conservar la autoría real: el legajo la contempla, solo que no dice quién autoriza. Aplicar la lista de la escritura es el precedente de DL-068, ya decidido.

**Implementado** (API-TRN-20): corrigen el asesorado y el profesional del plan, cada uno con el PDP evaluado en la transacción. Cada corrección guarda su autor y su rol (`ADVISEE` / `PROFESSIONAL`), y la del profesional no se le atribuye al asesorado. Otro profesional del mismo asesorado recibe el mismo 404 que lo inexistente. Pruebas en `entrenamiento.int-spec.ts` («DL-076 · el profesional también corrige…»).

## DL-077 — «Ocurrencia planificada» nunca se define estructuralmente

**Prioridad:** alta · **Documento:** 06:5225 · 06:5235 · **Estado:** ABIERTA

**Qué dice el legajo.** REG-06-115 exige **máximo una** ejecución `REGISTRADA` por (asesorado, versión activada, sesión planificada/**ocurrencia identificable**) (06:5225), y aclara: «Un nuevo intento deliberadamente distinto requiere una ocurrencia identificable distinta; **B-08 no la inventa por timestamp**» (06:5235). Pero el 06 nunca dice qué constituye una ocurrencia ni quién la genera.

**Por qué importa.** Es exactamente el dato que falta para la clave única de la base. Sin definirlo no se puede implementar la unicidad que la regla exige.

**Opciones.**
- **A.** La ocurrencia es (sesión planificada + fecha local de ejecución), declarado explícitamente. Dos ejecuciones de la misma sesión el mismo día chocan; en días distintos, no.
- **B.** La ocurrencia la asigna la planificación: cada sesión lleva su ocurrencia prevista y el asesorado ejecuta contra ella.

**Provisorio en código.** A para P0. B es más fiel a un plan con calendario, pero el 06 no fija que la sesión planificada tenga fecha concreta —el 10 advierte justamente que no se confunda sesión con fecha (B10-06:364-375)—, así que B exigiría inventar una estructura que el modelo no declara.

**Es la misma regla que ya rige en nutrición (DL-049).** Allá la ocurrencia de una ingesta prescripta es (asesorado, versión, fecha local, comida), y «Hoy» no elige en silencio cuando hay más de un día tipo: el asesorado elige con un selector explícito. Entrenamiento hace exactamente lo mismo: la ocurrencia es (asesorado, versión activada, sesión planificada, fecha local), y si el plan tiene varias sesiones, «Hoy» las muestra y el asesorado elige cuál hace — BE no decide por él. Dos dominios, una sola regla: es REG-06-07 aplicado.

**Implementado en la base** (migración `20260921100000`): la unicidad por ocurrencia está **dos veces**, como índice único sobre el borrador de ejecución y otro sobre la ejecución registrada, y además la ejecución es única por borrador. Hay una prueba para cada red en `maquinas-wp06.int-spec.ts`.

**Ampliado al cierre** (migración `20260921210000`): la auditoría del paquete encontró que la unicidad por versión dejaba un hueco el día en que se activa una sucesora. La sucesora conserva los identificadores de sesión, así que ese día la misma sesión existía en las dos versiones y se podía registrar dos veces (06:5233: «un reintento no duplica la sesión»). Ahora, para la persona, la ocurrencia es (asesorado, plan, sesión, fecha local):
- «Hoy» y la lectura por período muestran cada sesión **una vez**: la de la versión donde ya se empezó o se registró, y si no, la de la versión más nueva que regía ese día;
- abrir la de la otra versión es `422 OCCURRENCE_NOT_EXECUTABLE` (`SESSION_STARTED_IN_OTHER_VERSION`), y la base lo vuelve a exigir con un trigger y un cerrojo que serializa dos inserciones simultáneas;
- el horario declarado tiene que caer mientras la versión regía, desde su activación hasta la de su sucesora (06:4351): si no, `OCCURRED_AT_OUTSIDE_PLAN_VERSION`.

**Avance del 2026-10-16 (DL-137).** Con la agenda del plan, la sesión planificada tiene fechas previstas: la opción B entra como una capa de planificación encima de la clave de la opción A, que no cambia. La ejecución sigue siendo una por sesión y por fecha local de ejecución.

## DL-078 — No hay operación para llegar a una ocurrencia que no sea la de hoy

**Prioridad:** alta · **Documento:** 09v10:924 · 09v10:886 · 09v10:188-189, 915 · **Estado:** **DECIDIDA** 2026-09-21 · opción A · se suma la operación

**Qué dice el legajo.** `API-TRN-15` exige un `{occurrenceId}` en la ruta (09v10:924) y **la única operación que lo expone es `GET /me/training/today`** (09v10:886). No existe listado de ocurrencias por rango de fechas ni consulta por identificador.

**Por qué importa.** Consecuencia directa: **no se podría registrar la sesión de anteayer.** Eso choca con dos cosas del propio legajo: la doble temporalidad `occurredAt` / `recordedAt` que consagra (09v10:188-189, 1178-1179), y la regla de que la ausencia de registro no es `NOT_COMPLETED` (09v10:915) — si no hay forma de registrar en diferido, la ausencia se vuelve permanente **por limitación técnica, no por un hecho**, que es justo lo que la regla prohíbe.

**Opciones.**
- **A.** Sumar una lectura de ocurrencias por período, declarada como diferencia con el 09.
- **B.** Ceñirse al contrato: solo se registra la sesión del día, y la limitación queda declarada.
- **C.** Ampliar «Hoy» para que devuelva también las ocurrencias sin registrar de los últimos N días, sin crear una operación nueva.

**Decisión de Dirección (2026-09-21): opción A.** C cambia la semántica de una operación que se llama «today», y B convierte una limitación técnica en un hecho sobre la persona. La operación nueva es aditiva y no toca ninguna ruta declarada.

**Implementado** como `GET /me/training/occurrences?periodStart=&periodEnd=` (`API-TRN-14-PERIODO` en el OpenAPI): hasta 31 días, nunca después de hoy, con el mismo `planState` que «Hoy» para que una lista vacía por acceso suspendido no se confunda con un período sin sesiones. Solo lista los días en que el plan regía. La APK lo usa en «Registrar otro día».

**Al cierre:** la lectura no pagina. El tope de 31 días hace de límite, y el OpenAPI lo dice junto a `periodEnd`, que ahora figura como obligatorio igual que `periodStart` (el servidor ya respondía `400 PERIOD_REQUIRED` sin ellos).

## DL-079 — `prescriptionId` es obligatorio al registrar ejecución y no se puede descubrir

**Prioridad:** alta · **Documento:** 09v10:1053, 1089 · 09v10:888 · **Estado:** ABIERTA

**Qué dice el legajo.** Las dos granularidades del borrador de ejecución exigen `prescriptionId` (09v10:1053 y 1089), y la sustitución de ejercicio se apoya en él (09v10:1110). El único lugar donde podría venir es `plannedSession` dentro de la respuesta de «Hoy»… que está declarado como objeto vacío `{}` (09v10:888).

**Por qué importa.** `API-TRN-09` sí reconstruye el plan desde la instantánea, pero eso obligaría al APK a levantar el plan entero y correlacionar a mano, cosa que el contrato no declara en ningún lado. **Es exactamente el tipo de hueco que en WP-05 produjo el desvío de rutas.**

**Opciones.**
- **A.** Declarar la forma mínima de `plannedSession`, incluyendo las prescripciones con su identificador, y publicarla en el OpenAPI. Mismo criterio que DL-069.
- **B.** Dejar que el cliente correlacione contra el plan completo.

**Provisorio en código.** A. B pone en el cliente una correlación que el contrato no describe, y que cada superficie resolvería distinto.

**Implementado**: `plannedSession` es la sesión de la instantánea con sus prescripciones —identificador, ejercicio, series, criterio, carga sugerida y parámetros—, ubicada en su bloque y su microciclo (`SesionDeOcurrenciaSchema`). Está en el OpenAPI.

## DL-080 — Once objetos `{}` en requests de escritura de entrenamiento

**Prioridad:** media · **Documento:** 09v10:549, 612, 328, 330, 1092, 1095, 1244, 1323, 406 · **Estado:** ABIERTA

**Qué dice el legajo.** El contrato declara sin forma: `assessment` (09v10:549), `objective` (612), `intensity.target` y `target.reference` (328, 351), `professionalParameters` (330), `executionSummary` y `sessionSummary` (1092, 1095), `correction` (1244), `nextAction` (1323), `provenance` (406) y `authorship` (505).

**Por qué importa.** Varios son **deliberados y normativos**, no un olvido: «contenido profesional no fijado por 09» (09v10:202), «no se fija número de series, reps, descansos, cargas o frecuencia; el profesional decide» (09v10:339-340). Eso no los hace implementables. Caso aparte y más grave: **`intensity.target` es el corazón de la prescripción** y el contrato exige validar `INTENSITY_CRITERION_INVALID` (09v10:753) sobre una estructura cuya mitad no está definida.

**Opciones.**
- **A.** Una sola política: se persisten como JSON validado por allowlist, salvo donde el 06 fija estructura —criterio de intensidad, condición de sesión, granularidad—, que sí van tipados. Se declara la forma mínima en el OpenAPI.
- **B.** Fijarle forma a los once, inventando estructura donde el legajo decidió no fijarla.

**Provisorio en código.** A. B contradice la decisión explícita del 09 de no fijar contenido profesional.

## DL-081 — Las 17 zonas musculares no tienen operación de descubrimiento, y DEC-047 no está en el repositorio

**Prioridad:** media · **Documento:** 06:5614-5632 · 06:80, 4103 · 09v12:326-332 · **Estado:** **CERRADA** 2026-11-02 (ver «Cierre», al final)

**Qué dice el legajo.** REG-06-137 fija **17 zonas** con identificador estable y la cardinalidad «9 anterior + 10 posterior − 2 ambas» (06:5614), nombra solo antebrazo y deltoides, y remite las otras quince a `DEC-047`: «B-08 no fija en esta revisión la lista concreta de las otras quince denominaciones» (06:5632). **`DEC-047` no está en el repositorio**: solo se lo referencia por hash (06:80, 06:4103). Y `API-INT-TRN-01` exige `muscleZones[].zoneId` en el request (09v12:326-332) sin que **ninguna de las 27 rutas** liste las zonas.

**Por qué importa.** No se puede poblar un selector ni crear el primer ejercicio sin los identificadores, y no se pueden nombrar las zonas sin el documento que las nombra.

**Opciones.**
- **A.** WP-07 implementa la estructura completa (17 zonas, relación versionada con rol `PRINCIPAL`/`SECUNDARIO`) y suma la operación de descubrimiento que falta, con un catálogo **sintético rotulado como demostración**, igual que el de protocolos y métodos de WP-05. Las denominaciones reales entran cuando llegue DEC-047.
- **B.** Pedir DEC-047 a Dirección antes de empezar WP-07.

**Provisorio en código.** A. La estructura es lo que el paquete garantiza; los nombres son contenido, y rotular el catálogo como sintético ya es el precedente de REG-06-157 en WP-05. **Conecta con DL-073**: REG-06-138 declara que la Zona es entidad de dominio y **no un archivo gráfico**, y que el conjunto femenino reutiliza los mismos 17 identificadores (06:5636) — o sea que la silueta que Dirección pidió para antropometría tiene un uso declarado también acá, sin que una silueta obligue a migrar datos.

**Cierre (2026-11-02, pedido de Dirección: «zonas musculares en el escritorio del profesional esta semana, con sus imágenes»).**
- **De dónde salen los nombres.** Del set de capas que entregó Dirección («BE-TRAIN · set de capas musculares», modelo
  masculino, vistas frontal y posterior, versión 1.0 del 2026-08-13): 9 máscaras de frente y 10 de espalda, con su
  `registro-m-front.json` y `registro-m-back.json`. Es lo que reemplaza a DEC-047, que sigue fuera del repositorio.
- **Las 17 zonas.** El identificador es el nombre del grupo en el archivo de la máscara (`be-mask-{sexo}-{vista}-{zona}.png`),
  sin sexo ni vista, y el nombre visible es el de la columna derecha:

  | Identificador | Nombre visible | Frente | Espalda |
  |---|---|---|---|
  | `trapecio` | Trapecio | | ✓ |
  | `deltoides` | Deltoides | ✓ | ✓ |
  | `pectoral` | Pectoral | ✓ | |
  | `romboides` | Romboides | | ✓ |
  | `dorsal` | Dorsal ancho | | ✓ |
  | `biceps` | Bíceps | ✓ | |
  | `triceps` | Tríceps | | ✓ |
  | `antebrazo` | Antebrazo | ✓ | ✓ |
  | `recto-abdominal` | Recto abdominal | ✓ | |
  | `oblicuos` | Oblicuos | ✓ | |
  | `erectores` | Erectores espinales | | ✓ |
  | `gluteos` | Glúteos | | ✓ |
  | `cuadriceps` | Cuádriceps | ✓ | |
  | `aductores` | Aductores | ✓ | |
  | `isquios` | Isquiotibiales | | ✓ |
  | `tibial` | Tibial anterior | ✓ | |
  | `gemelos` | Gemelos | | ✓ |
- **Dónde viven.** En el dominio (`packages/domain/src/zonas-musculares.ts`, con su versión `zonas-be-2026-11-02`), en la
  base (`zona_muscular`, sembrada por la migración `20261102120000_catalogo_visual`, con las vistas como lista de la
  enumeración `VistaAnatomica` y sin booleanos, y una prueba de integración compara las dos listas) y en la operación de
  descubrimiento que faltaba, **API-ZON-01** (`GET /training/muscle-zones`, familia propia ZON en la guardia de DL-116).
- **Las zonas de un ejercicio** (REG-06-139). Una asignación por cambio, numerada y para una versión del ejercicio, con su
  procedencia; cada zona con su rol PRIMARY o SECONDARY (PRINCIPAL y SECUNDARIO en la base) y sin porcentajes. Lo cargado a
  mano lo asigna su profesional al cargarlo (API-INT-TRN-01) o después (**API-EJE-04**); lo sembrado y lo importado de wger lo
  cura BE con el comando del operador (DL-162). Viajan en `muscleZones` de API-TRN-13 y su búsqueda, con la forma que leen las
  APK instaladas (DL-152), y en la ficha visual (**API-EJE-05**).

**Contraste con 09v10 §8 y B10-06 §21, §22 y §59.**
- **Coincide:** 17 zonas, 9 de frente y 10 de espalda, antebrazo y deltoides en las dos (09v10:468-484); la zona no es un
  archivo y las máscaras citan su identificador, sin un catálogo por sexo (09v10:486-494; REG-06-138); el color de la figura
  no es un peso (B10-06 §21: el LEEME del set dice lo mismo del área de cada máscara); nada se deduce de la imagen ni se
  calcula (B10-06 §59; REG-06-139).
- **No coincide del todo, y lo decidí así (a corregir si Dirección prefiere otra cosa):**
  - El identificador. 09v10:458 da `zone_...` de ejemplo y 09v10:482-483 nombra «forearm / antebrazo» y «deltoid /
    deltoides». El legajo no fija el formato (REG-06-137 pide «identificador estable»): usé el nombre del grupo del set, que es
    lo que cita cada máscara. Ni `zone_…` ni el inglés.
  - Los nombres cortos del set. «isquios», «erectores», «dorsal» y «tibial» se muestran como «Isquiotibiales», «Erectores
    espinales», «Dorsal ancho» y «Tibial anterior», que es lo que dice el LEEME de cada vista. El identificador no cambia.
  - B10-06 §22 pone «mapear/corregir zonas» dentro de la importación de wger, a cargo del profesional. Desde DL-141 D-1 lo
    importado es de todos, así que ese mapeo fijaría contenido para todos los profesionales: lo cura BE (DL-162), y la
    importación sigue sin zonas. Las de wger nunca se copian (09v12:397-401).
  - El LEEME pide la nota «capa profunda» para romboides y erectores. El legajo no la menciona: queda como texto de la
    pantalla, no del dominio.
- **Lo que falta:** el set femenino (pendiente en el propio LEEME; usa los mismos 17 identificadores), la carga de las zonas
  de la demostración (`EVIDENCIA/CATALOGO-VISUAL`; ~~después de que Dirección revise la propuesta~~ la propuesta quedó revisada por
  delegación de Dirección del 2026-11-02 y se integró el 2026-11-03, #231) y que el website las muestre
  (etapa 2). Si DEC-047 aparece y nombra distinto alguna zona, manda DEC-047 y se corrige el nombre visible.

## DL-082 — No existe una regla equivalente a REG-06-125 para entrenamiento

**Prioridad:** media · **Documento:** 06:4651-4663 · 06:4958-4965 · 06:226 · **Estado:** ABIERTA

**Qué dice el legajo.** REG-06-125 —«Contraste nutricional descriptivo, nunca evaluativo», con sus cuatro prohibiciones (06:4651-4663)— está redactada **específicamente para nutrición**, y **B-08 no la reutiliza**: la lista de reglas que adopta por referencia es REG-06-97 a 108 (06:4958-4965). Lo más cercano en entrenamiento es `T-06-30`, «sin fórmulas de puntuación» (06:226), que es glosario, no regla del bloque.

**Por qué importa.** La prohibición sí existe, pero **en la UX y no en el modelo**: el 10 declara `score de entrenamiento` prohibido (B10-06:920), `score global` prohibido como invariante (B10-10:56) y `Cumplimiento 85 %` con sustituto `Prescripto vs registrado` (B10-10:134). Una garantía que vive solo en la capa de presentación es más frágil que una que vive en el modelo.

**Opciones.**
- **A.** Aplicar la prohibición por analogía con REG-06-125 y con la lista explícita del 10, y declararla en la definición del paquete en vez de dejarla implícita. Se verifica en contratos, en copy y en respuestas reales, como en los otros dos dominios.
- **B.** Aplicar solo lo que el 10 dice, sin extender la regla del modelo.

**Provisorio en código.** A. Los equivalentes funcionales sí están en el modelo, repartidos: REG-06-131 e INV-06-141 (la ausencia de registro no se infiere como condición), REG-06-130 (el desvío no se clasifica como error) e INV-06-153 con el control falsable `sin_M11`. Lo que falta es el enunciado único.

## DL-083 — La matriz de pertinencia del 08 §11-bis no está instanciada para ENTRENAMIENTO

**Prioridad:** alta · **Documento:** 08:238-246 · 08:304 · 08:291-293 · **Estado:** ABIERTA

**Qué dice el legajo.** El §11-bis del 08 se titula literalmente «Acceso por pertinencia e *Información relevante para la seguridad del entrenamiento*» (08:219): **entrenamiento es su caso testigo**. Enumera en prosa las categorías permitidas —condiciones metabólicas, cardiovasculares y respiratorias, dolor, lesiones, restricciones funcionales, medicación con relevancia directa (08:238-246)— y define la *forma* de la tabla `alcance × categoría → {permitido, nivel_de_detalle}` (08:304). **Pero no publica las filas**, y declara: «**Ausencia de fila → Deny. La matriz es una allowlist, nunca una denylist**» (08:304). La matriz es propiedad de **Dirección, por acta**.

**Por qué importa.** Un PDP literal hoy denegaría incluso la diabetes que la propia prueba P-1 exige permitir (08:999). La contradicción prosa↔allowlist es más aguda que en antropometría (DL-060), porque acá sí hay una lista enumerada que el ejecutor podría verse tentado a codificar **sin acta**.

**Opciones.**
- **A.** WP-06 no implementa la matriz de pertinencia: aplica el safe default que el propio 08 fija mientras VJR-1/VJR-4 sigan abiertas (08:291-293) —solo lo explícitamente clasificado, dudoso → deny— y el plan y la ejecución de entrenamiento se gobiernan con la fila C4 del §11 (08:199), que sí existe. La matriz queda pendiente de acta de Dirección.
- **B.** Codificar las categorías que el §11-bis enumera en prosa, como si fueran la matriz.

**Provisorio en código.** A. B sería que el ejecutor fije por su cuenta el ancho de lo accesible sobre datos de salud, que es exactamente lo que el 08 reserva a Dirección: «el ancho de lo accesible se cambia solo modificando la matriz, por acta» (08:251-255).

## DL-084 — Las variantes de entrenamiento de los adversariales 7 y 8 no tienen ID de test y nunca se ejecutaron

**Prioridad:** media · **Documento:** DV-05:1128-1129 · DL-042 · **Estado:** **RESUELTA** 2026-09-21 con el provisorio (opción A), en WP-06. Antes: ABIERTA

**Qué dice el legajo.** El adversarial **8** (buscar un plan ya activado e intentar editarlo) es el propio de entrenamiento y cita `INV-06-04` como fuente (DV-05:1129), que es una regla, no un ID de test. Lo mismo el **7** (DV-05:1128), que cita `INV-06-176`.

**Por qué importa.** Lo que se ejecutó del 8 en WP-04 fue la **variante nutricional**: el plan activado que se intenta editar es un plan de nutrición. La variante de entrenamiento (RF-041) nunca corrió. Con el 7 pasa lo mismo: corrió la nutricional en WP-04 y la de mediciones en WP-05, nunca la de progresión de entrenamiento. La afirmación de MESA-01 de que «los 10 adversariales son ejecutables en vivo» es cierta para las variantes asignadas por DL-042; estas dos son adicionales.

**Opciones.**
- **A.** WP-06 ejecuta las dos variantes de entrenamiento y les asigna oráculo derivado, con el mismo criterio de DL-067.
- **B.** Darlas por cubiertas con las variantes ya ejecutadas en los otros dominios.

**Provisorio en código.** A. Es el adversarial propio del dominio: darlo por cubierto con la variante de otra vertical sería afirmar que está probado algo que no se probó.

**Ejecutada (2026-09-21; anotado el 2026-10-16).** WP-06 corrió las dos variantes de entrenamiento en CI y en vivo contra `test` (API 0.6.0, `c50fdd9`, el merge de #55), con `node scripts/adversariales-wp06.mjs`, y las dos pasan:
- el 8: editar un plan de entrenamiento ya activado da `422 PLAN_NOT_EDITABLE`, y la versión activada no cambia;
- el 7: una sesión sin registro es «sin dato», nunca un cero.

La corrida está en `EVIDENCIA/WP-06/adversariales-test.json` (#56). El oráculo de cada caso está en `docs/mesa/MESA_01/ESTADO_PUNTOS_5_11_WP-06.md`: INV-06-109 para el 8; H-09-TRN-01 y TEST-RF-045 para el 7.

## DL-085 — Tres vocabularios para la misma distinción entre lo planificado y lo ejecutado

**Prioridad:** baja · **Documento:** B10-06:46, 773-776 · B10-10:53, 457-461 · **Estado:** ABIERTA

**Qué dice el legajo.** El B10-06 enuncia el invariante como `planificado ≠ ejecutado` (B10-06:46) pero la etiqueta de pantalla dice `Prescripto:` / `Realizado:` (B10-06:773-776). El B10-10 declara el invariante como `prescripto ≠ registrado` (B10-10:53) y el léxico de dominio como `Planificado / Ejecutado / Sustituido / Sin registro` (B10-10:457-461).

**Por qué importa.** Hay que elegir uno para el código y para el diccionario de la prueba de copy, o el control de términos se vuelve inconsistente.

**Opciones.**
- **A.** Adoptar el léxico del B10-10, por ser el más tardío y el transversal.
- **B.** Adoptar el del B10-06, por ser el específico del dominio.

**Provisorio en código.** A.

**Implementado** en `packages/domain/src/copy-entrenamiento.ts`: `Planificado`, `Ejecutado`, `Sustituido`, `Sin registro`. Las pantallas del website y de la APK lo toman de ahí.

## DL-086 — wger, Open Food Facts y el compromiso de dos APIs externas

**Prioridad:** alta · **Documento:** 04:482, 378 · 04:1144 · 04:1130 · DL-056 · **Estado:** **CERRADA** 2026-09-25 · WP-08 integró Open Food Facts y wger (#72). Antes: **DECIDIDA** 2026-09-21 · wger se implementa en WP-07, no se difiere a un paquete indefinido

**Qué dice el legajo.** RF-038 (wger) es **P0 con la etiqueta «Compromiso académico de integración»** (04:482), *la misma etiqueta literal* que RF-028, Open Food Facts (04:378). Q-API-001 fija: «mínimo adoptado: 2 APIs externas; **Open Food Facts y wger satisfacen el compromiso**» (04:1144). La regla transversal 6 los ata juntos: «deberán demostrar importación, procedencia, caída y fallback» (04:1091).

**Por qué importa.** Es un efecto acumulado que ninguna decisión miró de frente. WP-04 difirió Open Food Facts a un paquete de integraciones (DL-056). Si entrenamiento hiciera lo mismo con wger, **el compromiso académico quedaría en cero**, sin que ninguna de las dos decisiones lo hubiera resuelto. Cada una fue razonable por separado.

**Opciones.**
- **A.** wger se implementa en **WP-07**, el paquete inmediatamente siguiente, no en un paquete de integraciones indefinido. El 04 respalda la secuencia: «implementar luego de diseño con catálogo propio y fallback» (04:1130), que es exactamente el corte entre WP-06 y WP-07.
- **B.** Diferir wger junto con Open Food Facts a un paquete de integraciones, aceptando el cero temporal.

**Decisión de Dirección (2026-09-21): opción A.** Con esto, **Open Food Facts queda como la única integración pendiente** después de WP-07, y el compromiso de Q-API-001 se cumple a la mitad con fecha, en vez de quedar en cero sin fecha.

**Actualización del 2026-09-24 — el efecto acumulado volvió a pasar.** Dos hechos posteriores a esta decisión la dejaron sin ejecutar, otra vez sin que ninguno la mirara de frente:
1. El 2026-09-21 RF-071 tomó el número WP-07 (DL-090) y wger pasó a **WP-08**. ACTA-DIR-034 autoriza «WP-01 a WP-07»: cuando se firmó (2026-09-18), el WP-07 de la ruta *era* wger; con la renumeración quedó fuera del rango literal del acta.
2. El 2026-09-22 Dirección eligió «consolidar y pulir» para los nueve días finales y declaró WP-08 fuera de la entrega.

Resultado: **hoy el compromiso de Q-API-001 está en cero** —ni wger ni Open Food Facts—, que es exactamente lo que esta deuda advertía. RF-028 y RF-038 son P0 «Compromiso académico de integración», y el 09 v0.12 §5-§7 tiene sus cuatro operaciones completas (API-INT-NUT-02/03, API-INT-TRN-02/03). **Pendiente de Dirección:** confirmar si la integración entra en la entrega y bajo qué cobertura del acta.

**Preparado el 2026-09-24:** WP-08 (`docs/paquetes/WP-08.md`) implementa las dos integraciones completas —Open Food Facts y wger, con candidato, revisión, procedencia y fallback— en el PR #72, **sin integrar a `main`** hasta esa confirmación (D-A del paquete). Si Dirección lo confirma, el compromiso de Q-API-001 queda cumplido entero.

**Cierre (2026-09-25; anotado el 2026-10-16).** Dirección confirmó el 2026-09-25, en el PR #72, que ACTA-DIR-034 cubre WP-08. El paquete se integró en `main` ese mismo día (`e83245d`), junto con #84 y #85, y salió en la APK 0.10.0 (`be-apk-0.10.0`). Con Open Food Facts y wger en `main`, el compromiso de Q-API-001 quedó cumplido entero.

## DL-087 — RF-041 es P0 y su criterio de aceptación depende de RF-066, que es P1

**Prioridad:** media · **Documento:** 04:511 · 04:681-689 · DL-051 · **Estado:** ABIERTA

**Qué dice el legajo.** La verificación de aceptación de RF-041 dice «la activación de un proceso nuevo se rechaza cuando excede la capacidad configurada en **RF-066**, sin interrumpir procesos vigentes» (04:511). Pero RF-066 es **P1 — Alta prioridad** (04:681-689). El 04 no resuelve qué pasa con RF-041 si RF-066 se difiere.

**Por qué importa.** Un criterio de aceptación P0 no debería depender de un RF diferible. La misma tensión existe en UC-P11 nutricional, así que conviene resolverla una sola vez.

**Opciones.**
- **A.** Se evalúa la capacidad con lo ya implementado en DL-051: capacidad versionada por profesional con `SIN_LIMITE` por defecto, configurada por servicio interno. En `test` se declara un límite por identidad demo para poder demostrar el rechazo, igual que en WP-04.
- **B.** No evaluar capacidad en la activación del plan de entrenamiento hasta que exista RF-066 completo.

**Provisorio en código.** A. Es el mismo provisorio que ya rige en nutrición por DL-051, y reutilizarlo evita dos comportamientos distintos para la misma regla.

## DL-088 — Las formas que el contrato de entrenamiento no fija, decididas al escribirlo

**Prioridad:** media · **Documento:** 09v10 completo · DL-080 · **Estado:** ABIERTA

**Qué dice el legajo.** El 09 v0.10 fija rutas, tokens y errores, pero deja sin forma buena parte de lo que viaja, a veces a propósito («contenido profesional no fijado por 09», 09v10:202) y a veces por omisión. DL-080 fijó la política general —JSON validado por allowlist, salvo donde el 06 fija estructura— y esta entrada registra **cada decisión concreta** que tomó el código al escribir `packages/domain/src/contratos-entrenamiento.ts`, para que ninguna quede implícita.

**Las decisiones, una por una.**

1. **`planId` designa una versión y `trainingPlanId` el Plan**, con `basedOnPlanId` y `nextReviewAt` al crear. Es DL-046, DL-047 y DL-055 aplicadas por homología (REG-06-07): el 09 dice que entrenamiento «reutiliza el patrón vertical común» y que la diferencia vive en los schemas del dominio (09v10:111-122).
2. **El `occurrenceId` es opaco, lo emite el servidor, y no se guarda: se codifica.** Una ocurrencia existe aunque nadie la haya registrado; guardarla al leer «Hoy» haría que una lectura escriba. Decodificarlo no autoriza nada: el servidor verifica igual que la versión sea del asesorado, que estuviera vigente ese día y que la sesión exista en su instantánea.
3. **El identificador de un nodo del plan tiene alfabeto restringido** (`A-Z a-z 0-9 _ -`, hasta 64). El de la sesión forma parte del `occurrenceId`, y un separador adentro lo volvería ambiguo. Nutrición acepta cualquier texto; acá no se puede.
4. **Abrir el borrador de una ocurrencia ya registrada devuelve `200` con el borrador en `REGISTERED` y el `executionId`**, no un error: «repetir la misma intención devuelve el mismo draft lógico» (09v10:933-935), y el APK necesita llegar a la ejecución.
5. **El borrador solo lo ve su titular.** El profesional ve las ejecuciones registradas, nunca los borradores: un borrador no es evidencia (09v10:980).
6. **`occurredAt` es opcional en el borrador y nunca se inventa.** Si no se declara, al confirmar se usa el comienzo del borrador **solo si fue el mismo día local de la ocurrencia**; si no, confirmar pide declararlo (`OCCURRED_AT_REQUIRED`). La base exige además que el instante caiga en la fecha de la ocurrencia.
7. **`NOT_COMPLETED` se registra sin granularidad y sin datos de entrenamiento.** Obligar a elegir «por serie» o «por ejercicio» para decir que no se entrenó sería registrar un hecho que no ocurrió (REG-06-132). La base lo sostiene con un CHECK en las dos direcciones.
8. **La falta de criterio de intensidad no es un problema al validar.** El B10-06 da «falta criterio de intensidad» como ejemplo de issue (B10-06:582), con la salvedad «cuando aplique» (B10-06:408); REG-06-128 es condicional —«cada Prescripción *que declare* criterio»— y el 06 prevalece sobre el ejemplo de UX.
9. **Rangos de significado, no valores prescriptos:** un %RM está en (0, 100], un RIR objetivo en [0, 10], el esfuerzo percibido registrado en [0, 10], y la carga en `kg` o `lb`. El valor concreto lo decide el profesional; el rango solo descarta lo que no significa nada.
10. **Formas mínimas de los `{}`:** las series prescriptas son una lista con repeticiones fijas o en rango; los «parámetros» del profesional son pares etiqueta–valor, con unidad obligatoria si el valor es numérico (REG-06-111); el resumen agregado y el de sesión son texto; el objetivo es un enunciado.
11. **La corrección lleva el registro corregido completo**, validado con las mismas reglas que la confirmación. El original no se toca, y la vista efectiva es la de la corrección terminal (REG-06-16).
12. **Criterio, condición y granularidad viajan como texto en la entrada**, para que un valor fuera de la taxonomía sea el `422` específico que declara el 09 (`INTENSITY_CRITERION_INVALID`, `SESSION_CONDITION_INVALID`, `EXECUTION_GRANULARITY_INVALID`) con su motivo, y no un `400` que no diga qué se violó. Es lo que ya hace `result` en la revisión.
13. **`missingData` son los días del período sin ninguna ejecución registrada**, como en nutrición. Se presentan como «sin registro», nunca como sesiones no realizadas: el plan no fija qué días se entrena.

**Opciones.**
- **A.** Adoptar el conjunto como está, publicado en el OpenAPI y cubierto por pruebas de dominio.
- **B.** Revisarlas una por una antes de exponer las operaciones.

**Provisorio en código.** A. Ninguna agrega una ruta ni cambia una declarada; todas completan formas que el 09 dejó abiertas, y cada una cita la regla que la sostiene. Las que más pesan para la defensa son la 2, la 6 y la 7, porque son las que impiden que BE invente un hecho.

**Sumadas al cierre, después de la auditoría del paquete contra el 09** (cuatro revisores independientes, `DEFENSA/WP-06.md` §5). Son desvíos que el código ya tenía y que solo estaban en comentarios; ahora quedan declarados.

14. **Nombres de campo.** La evaluación devuelve `professional: {identityId, displayName}` en lugar de `professionalId`, y `evidenceReferences` en lugar de `evidence`; el `authoredBy` del objetivo es un objeto con el nombre visible. Es la forma que ya usan nutrición y antropometría para cualquier actor: un identificador suelto obligaría a cada pantalla a pedir el nombre aparte.
15. **Unidades y rangos son forma, no dominio.** Una carga sin unidad, un RIR de 25 o un parámetro numérico sin unidad son `400 INVALID_REQUEST` con la ruta exacta —la validación de forma que el consolidado ubica antes del PDP (09 v0.16.1:231)—, no el `422` del dominio. La decisión 12 es distinta: allá el 09 nombra un código propio para cada taxonomía. Y `order` no se acepta en la entrada: el orden es la posición en el arreglo, y aceptar los dos permitiría que se contradigan.
16. **Aplicar AJUSTAR o SUSTITUIR con un borrador ya abierto no se aplica** (`422 CONTINUITY_ACTION_NOT_APPLICABLE`). El 09 dice «crea/actualiza draft sucesor» (09v10:1409-1411), pero el 05 lo declara excepción: «combinación incompatible» (UC-I06 E02), sin transición parcial ni evento. Se adopta la lectura estrecha del 05 porque «actualizar» un borrador que el profesional está editando pisaría su trabajo sin avisarle. El camino es activar ese borrador o seguir sobre él.
17. **`SESSION_MFA` se sirve con sesión simple, y `TRAINING_SCOPE_NOT_OPERATIONAL` es el 404 no revelador.** Lo primero, porque el 08 §25 deja el segundo factor opcional en la demo sintética (el mismo criterio que WP-04, WP-05 y DL-055). Lo segundo, porque un 422 que diga «tu Especialidad de Entrenamiento está suspendida» sobre un asesorado ajeno revelaría que el recurso existe (09 v0.16.1 §3.2.1).
18. **`isEffective` es la versión efectiva de un seguimiento abierto.** Después de FINALIZAR la versión sigue ACTIVADA —la historia no se reescribe—, pero ya no rige (06:4297), y el contrato define `isEffective` como «la que ve el asesorado». El contexto de revisión tampoco la lista como plan activo de un período posterior al cierre.
19. **TRN-08 tiene la vista del asesorado** (09v10:696, «proyección según actor»): el titular lista solo las versiones ACTIVADAS de los planes cuyo profesional conserva el acceso, nunca un borrador.
20. **Un reintento con la misma Idempotency-Key vuelve a pasar por el PDP.** No es una forma sino una regla de orden (09 v0.16.1:220-221), y el cambio es transversal: vale para nutrición y antropometría. Revocado el consentimiento, el reintento recibe el mismo 404 que cualquier otro pedido, y con otro cuerpo tampoco hay un 409 que confirme nada.

## DL-089 — Revocado el consentimiento, el asesorado deja de ver su propia historia de entrenamiento

**Prioridad:** media · **Documento:** 08:199 · 08:58 · 05:8944 · **Estado:** **CERRADA** 2026-09-24 · opción A (PR #67)

**Qué dice el legajo.** Dos cosas que tiran para lados distintos. La matriz de acceso del 08 le da al titular acceso pleno a «Plan entrenamiento + ejecución» (08:199), y el fin del vínculo corta al profesional «sin destruir la historia del asesorado» (08:58). Pero UC-P17 pide, para ejecutar, «vínculo y consentimiento vigentes» (05:8944).

**Qué pasa hoy.** Las lecturas del titular —su ejecución registrada (TRN-19) y su plan activado (TRN-09)— pasan por el PDP evaluado sobre su profesional. Si revoca B2 o pausa el vínculo, recibe 404 sobre lo que él mismo registró, y «Hoy» pasa a `NOT_AVAILABLE`. Nutrición y antropometría lo resolvieron distinto: su lectura propia exige solo el consentimiento A3 (`nutricion/ingestas.service.ts`, `antropometria/evolucion.service.ts`).

**Opciones.**
- **A.** Las lecturas del historial registrado del titular (TRN-19, y TRN-09 sobre versiones ACTIVADAS) exigen solo A3, como en los otros dos dominios. Lo que opera sobre el plan vigente —«Hoy», abrir un borrador, confirmar, corregir— sigue bajo el PDP de su profesional (UC-P17 E03).
- **B.** Mantenerlo: toda lectura de entrenamiento pasa por el PDP del profesional, y la historia vuelve a verse al reotorgar B2.

**Provisorio en código.** B, que es lo que ya hace y lo más restrictivo. **Recomendación: A**, por coherencia con los otros dos dominios y porque el derecho de acceso del titular a sus propios datos no debería depender de mantener abierto un acceso de terceros. La encontró la auditoría de seguridad del cierre de WP-06.

**Resolución — CERRADA el 2026-09-24, opción A** (PR #67), dentro del tramo de consolidación que Dirección aprobó el 2026-09-22 (`docs/paquetes/WP-CONSOLIDACION.md` §3). Las lecturas de la historia ya registrada del titular exigen solo su A3 vigente, como en nutrición y antropometría: API-TRN-19 (su ejecución), API-TRN-09 sobre una versión ACTIVADA (su plan tal como lo aceptó) y **también API-TRN-08** para el titular. Este último no estaba en el texto de la deuda y se sumó a propósito: sin él, TRN-09 devolvía 200 sobre una versión que la lista ya no ofrecía, y la pantalla habría mostrado vacía una historia que el titular sí conserva. Lo que *opera* sobre el plan vigente —«Hoy», abrir un borrador, confirmar, corregir— sigue bajo el PDP del profesional (UC-P17 E03), y revocado el A3 se corta también lo propio (08:406). Cuatro pruebas nuevas en `test/integration/entrenamiento.int-spec.ts` fijan las cuatro caras.

> **Nota del 2026-10-02.** La frase «como en nutrición y antropometría» no es cierta para antropometría: su lectura propia no mira el A3. Ver DL-115.

## DL-090 — RF-071, «Solicitar y completar información profesional pertinente», es P0 y ningún paquete lo tiene

**Prioridad:** alta · **Documento:** 04:266-275 · B10-06:149-177 · adenda B10 v0.5:1290-1310 · **Estado:** **CERRADA** 2026-09-22 · WP-07 (PRs #58 a #65)

**Qué dice el legajo.** RF-071 es **P0 — Núcleo no recortable** (04:269): el profesional le pide al asesorado información estructurada para una finalidad, y el asesorado la completa conservando solicitante, finalidad, versión de la estructura, estado y procedencia. El B10-06 le dedica una pantalla dentro de entrenamiento («Solicitar datos», B10-06:149-177), y la adenda de formularios lo desarrolla (v0.5:1290-1310). El propio 04 lo incorporó como candidato «sujeto a contrarrevisión y aprobación de Dirección» (04:1176).

**Qué pasa hoy.** Ningún paquete lo implementa ni lo declara pendiente. WP-05 lo dejó fuera en su tabla de alcance («CAP-DAT y formularios», `docs/paquetes/WP-05.md:193`) sin abrir una deuda, y WP-06 tampoco lo menciona en su §8. La auditoría de UX del cierre de WP-06 lo encontró al recorrer el B10-06 sección por sección. Hoy la evaluación de entrenamiento registra lo informado por el asesorado como un dato con fuente «Informado por el asesorado», cargado por el profesional: la frontera de procedencia está, pero el acto de pedir y completar no.

**Opciones.**
- **A.** Un paquete propio, transversal (plantillas versionadas, solicitud, respuesta, historia, PDP), antes del cierre de la entrega: es P0 y atraviesa nutrición, entrenamiento y antropometría.
- **B.** Sumarlo a WP-07 junto con el enriquecimiento del catálogo.
- **C.** Declararlo fuera de la entrega de 2026-10-01 con Dirección, apoyándose en que el 04 lo marca como candidato sujeto a aprobación.

**Provisorio en código.** Ninguno: no hay nada implementado. **Recomendación: A**, con la decisión de Dirección sobre si entra en la entrega; B mezclaría una capacidad transversal con un enriquecimiento de dominio.

**Decisión de Elián (2026-09-21): opción A, ahora, antes que todo lo demás.** Dado el plazo (10 días al 2026-10-01) y que RF-071 es P0 núcleo no recortable, entra como paquete propio antes de lo que se venía llamando «WP-07» (zonas musculares, wger), que corre a WP-08. **Cerrada:** ver `docs/paquetes/WP-07.md`, que registra la definición completa.

## DL-091 — Cuatro patrones de pantalla que el cierre de WP-06 corrigió en entrenamiento siguen iguales en nutrición

**Prioridad:** media · **Documento:** B10-06:1145-1148 · B10-10:36, 164-165, 376 · **Estado:** **CERRADA** 2026-09-24 · opción A (PRs #66, #68, #69)

**Qué dice el legajo.** Una operación denegada limpia el contenido en la interacción siguiente (B10-06:1145-1148); un error se asocia a su campo (B10-10:164-165); un error de lectura ofrece la alternativa segura, no un reintento que repite lo mismo (B10-10:376).

**Qué pasa hoy.** La auditoría de UX del cierre encontró en entrenamiento cuatro patrones que se corrigieron ahí y que nutrición comparte, porque las pantallas se escribieron sobre el mismo molde:
1. una **escritura** denegada (404) muestra un aviso pero deja el contenido en pantalla;
2. el período de la revisión no se elige: son los últimos 7 días;
3. los formularios tienen resumen de errores, pero no marcan el campo (`aria-invalid`, error asociado);
4. los números con decimales se muestran con punto («72.5 kg») en todas las pantallas del proyecto, no con la coma del español rioplatense.

**Opciones.**
- **A.** Un PR transversal que lleve los cuatro arreglos a nutrición y antropometría, con el formateo de números en un solo lugar del dominio.
- **B.** Dejarlo para cuando cada dominio vuelva a tocarse.

**Provisorio en código.** Entrenamiento ya tiene 1 y 2, y 3 en el filtro de período. **Recomendación: A**, inmediatamente después de WP-06: son arreglos chicos y conocidos, y dejarlos haría que el mismo producto se comporte distinto según la pestaña.

**Resolución — CERRADA el 2026-09-24, opción A** (PRs #66, #68 y #69), dentro del tramo de consolidación que Dirección aprobó el 2026-09-22 (`docs/paquetes/WP-CONSOLIDACION.md` §2). Los cuatro patrones quedaron en nutrición y antropometría, en el website y en la APK, y el formato de números vive en un solo lugar del dominio (`packages/domain/src/formato-numeros.ts`).

Una revisión de calidad independiente del tramo —escrito en parte por agentes y verificado hasta entonces solo con el compilador— encontró cinco fallas que ninguna prueba cubría, y se corrigieron antes de integrar:
- `leerNumero("1.850")` devolvía 1,85: con la pantalla mostrando «1.850 kcal», copiar el número guardaba un objetivo de 1,85 kcal. Un entero de 1 a 3 cifras seguido de grupos de tres separados por punto ahora es **ambiguo** y se rechaza con un aviso que explica cómo escribirlo.
- El formato redondeaba a 2 decimales por defecto: una talla de 1,755 m se veía 1,76, y un cálculo con 3 decimales declarados perdía uno. REG-06-158 prohíbe el redondeo silencioso; ahora se muestran todos los decimales del dato, y los cálculos, con la precisión que declara el método.
- Una cantidad ilegible en el editor de plan dejaba guardar en silencio el último valor válido; en Formularios de la APK, un número ilegible se omitía como si el campo estuviera vacío. Los dos se señalan ahora en su campo.
- **API-ANT-06 aceptaba cualquier período y cortaba la serie en silencio en el día 92** mientras `period` informaba el rango entero: lo que caía después desaparecía sin figurar siquiera como hueco. Ahora responde `400 PERIOD_TOO_LONG`, como API-NUT-17 y API-TRN-21 (prueba en `antropometria.int-spec.ts`).
- Menores: avisos que quedaban en la fila equivocada al quitar una medición, un valor de parámetro que no dejaba escribir «1,05», una escritura más después de un 404 en la APK, y el lector de pantalla repitiendo el error.

**Lo que no se hizo, y por qué.** La APK de entrenamiento no tenía selector de período, así que no se agregó en nutrición ni en antropometría de la APK: el patrón 2 es de la superficie profesional, donde la revisión elige el período.

## DL-092 — El núcleo operable de RF-071 vive en seis documentos marcados «NO APROBADO»

**Prioridad:** alta · **Documento:** 04:1176, 1297-1313 · 05 v0.15 (encabezado y cierre) · 06 v0.1.1 §20 · 08 v0.1.5 §56 · 09 v0.16.1 (encabezado) · 10 Adenda v0.5 (encabezado) · **Estado:** DECIDIDA 2026-09-21

**Qué dice el legajo.** RF-071 se incorporó por un parche transversal (ACTA-DIR-021 en 04; ACTA-DIR-023 en 06; ACTA-DIR-025 en 08 y 09). Cada uno de los seis documentos propietarios declara, en su propio encabezado y en su cierre, que la versión que contiene el material de RF-071 es `BORRADOR DE PARCHE TRANSVERSAL — NO APROBADO`, `NO CANONIZADO`, con `Implementación: NO AUTORIZADA`. En 04, RF-071 figura puntualmente como `CANDIDATO … sujeto a contrarrevisión y aprobación de Dirección` (04:1176).

**Por qué importa.** Es la misma condición que atravesaron WP-04, WP-05 y WP-06: el contenido técnico más nuevo y más específico del legajo vive, sistemáticamente, en material que el propio legajo todavía no canonizó formalmente.

**Opciones.**
- **A.** Implementar sobre este material, porque es el único contenido técnico que existe, y declararlo.
- **B.** Esperar la aprobación formal de Dirección antes de escribir código.

**Decisión de Elián (2026-09-21): opción A**, la misma que DL-058/074/086. B detiene el paquete sin cambiar el contenido de lo que hay que construir, y con 10 días al 1/10 no es una opción real.

## DL-093 — La máquina de estados de la Solicitud queda con dos estados, sin cancelar ni rechazar

**Prioridad:** media · **Documento:** 06:8524-8529 (REG-06-210) · 09:1610-1618 (API-FRM-06) · **Estado:** **DECIDIDA E IMPLEMENTADA** 2026-09-21 · en la base (#60) y en la API (#61)

**Qué dice el legajo.** REG-06-210 declara «Estados mínimos: PENDIENTE, RESPONDIDA», sin tabla de transiciones, sin actor de creación nombrado y sin estados de caducidad, rechazo o retiro — a diferencia de la Solicitud de vínculo de B-03, que sí tiene cinco eventos con actor y guarda cada uno (06:3010-3040). El 09 no agrega ninguna operación para cancelar, rechazar o hacer caducar una Solicitud: API-FRM-06 expone en cambio `respondable: true/false` como «una proyección calculada con política actual; no crea un estado de dominio nuevo».

**Por qué importa.** Sin esta decisión, no queda claro qué pasa con una Solicitud que el asesorado nunca responde, o que deja de ser respondible porque se pausó el vínculo mientras estaba `PENDIENTE`.

**Opciones.**
- **A.** Dos estados persistidos (`PENDIENTE → RESPONDIDA`, sin retorno) y `respondable` como proyección de solo lectura del PDP, sin agregar un tercer estado.
- **B.** Agregar estados propios de dominio (`CADUCADA`, `RECHAZADA`, `RETIRADA`) que el legajo no declara.

**Decisión de Elián (2026-09-21): opción A.** Es lo que el propio 09 ya resuelve con `respondable` como proyección, y sostiene el patrón «solo agregar» (sin DELETE) que rige el resto de BE. **Registrado** en `docs/paquetes/WP-07.md` §7.2, D-B, y ahora también en código: `packages/domain/src/formularios.ts` declara las dos transiciones con `TransicionDeMaquina` (mismo patrón CONV-06-03 que el resto del proyecto) y `contratos-wp07.test.ts` prueba que no hay retorno ni tercer estado. **Falta sostenerlo en la base** (constraint/trigger de Prisma) y en el servicio de la API — ninguno de los dos existe todavía.

**Sostenido en la base y en la API (2026-09-21; anotado el 2026-10-16).** Los dos llegaron con WP-07, el mismo día:
- **Base** (#60, `5716956`, migración `20260921220000_formularios_de_informacion_profesional`): el estado no se guarda en una columna. La Solicitud está RESPONDIDA cuando existe su respuesta, y hay una sola por Solicitud (índice único sobre `solicitud_id`). Las dos tablas son de solo agregar (triggers `be_solo_agregar`): sin tercer estado y sin vuelta atrás.
- **API** (#61, `4ad6a6a`, `apps/api/src/formularios/respuestas.service.ts`): responder una Solicitud que ya no se puede responder da `422 FORM_REQUEST_NOT_RESPONDABLE`, y nunca queda una segunda respuesta (`formularios-recuperacion.int-spec.ts`).

## DL-094 — Los siete TEST-FRM son títulos de una línea, sin los trece campos de 11A §6

**Prioridad:** media · **Documento:** 11A:604-610 (§18, TEST-FRM-001 a 007) · 11A:194, 348-349 (matriz, oráculo genérico) · **Estado:** **CERRADA** 2026-09-22 (oráculos escritos)

**Qué dice el legajo.** Mismo patrón que TEST-TRN (DL-075), TEST-NUT y TEST-ANT (DL-065): `TEST-RF-071`, `TEST-UC-P32` y `TEST-UC-P33` llevan el oráculo-frase genérico compartido con otras 54 filas de la matriz, y los siete `TEST-FRM-001` a `007` de §18 son un título de una línea cada uno, sin `STEPS`/`EXPECTED`/`NEGATIVE_ASSERTIONS`.

**Opciones.**
- **A.** Escribir los siete con el molde completo de 11A §6, mismo formato que `WP-06-ORACULOS.md`.
- **B.** Dejarlos como títulos y cubrir por comportamiento, sin materializar el oráculo.

**Decisión de Elián (2026-09-21): opción A.** Avanza también la condición de cierre de DL-075, que ya señalaba que el hueco de la §6 del 11A era estructural, no exclusivo de un dominio. **Escritos** en `docs/paquetes/WP-07-ORACULOS.md` (2026-09-22): los siete, con los trece campos. Seis con automatización completa; **TEST-FRM-004 quedó declarado como parcial** en su propio campo `AUTOMATION` — `profileSourceRef` se acepta como referencia opaca, sin verificación cruzada contra el dato de origen (ver DL-095). Se dejó el oráculo entero en vez de recortarlo para que coincidiera con lo implementado.

## DL-095 — Contratos de FRM con forma no definida en el 09

**Prioridad:** media · **Documento:** 09v16.1 §22.1-§22.8 · 08 §11-bis · **Estado:** ABIERTA (hallada al implementar)

**Qué dice el legajo.** El contrato de FRM-01 a 08 no tiene huecos de operación (WP-07.md, nota de versiones citables), pero sí deja varias formas de detalle sin fijar:
- `purpose`, tanto de la Plantilla como de la Solicitud, no tiene catálogo cerrado: el único ejemplo del 09 (`"NUTRITION_EVALUATION"`) es conceptual, no un valor literal declarado en ningún enum (09:1500).
- El 08 define una política de pertinencia por categoría (§11-bis) para datos de salud ya almacenados, pero no fija qué categorías aplican a los campos de una Plantilla de FRM ni una matriz alcance×categoría específica para este paquete — y su propia validación clínica/jurídica (VJR-1, VJR-4, VD-1) «no se declara resuelta» (08:382).
- El tipo de dato de un campo de Plantilla no tiene catálogo cerrado en el 09 («tipos/unidades», 09:1479, sin enumerar cuáles).
- La forma exacta del éxito `201` de FRM-08 (rectificar) no está dada: el 09 solo fija Request, Reglas, Errores y Audit (09:1628-1644), sin JSON de éxito.
- El segundo token de estado de la Solicitud no tiene forma literal en el 09: el único ejemplo dado es `"status": "PENDING"` (09:1508); el que sigue a `RESPONDIDA` (REG-06-210) no aparece escrito en inglés en ningún lado.

**Opciones.**
- **A.** Definirlas en `@be/domain` (`contratos-formularios.ts`, `formularios.ts`), con la forma mínima coherente con el resto del proyecto:
  - `purpose` es texto libre acotado (300 caracteres en la Solicitud), sin enum;
  - categorías cerradas en cuatro valores (`SALUD_Y_SEGURIDAD`, `HABITOS_Y_CONTEXTO`, `OBJETIVOS_Y_PREFERENCIAS`, `DATOS_GENERALES`), con una matriz alcance×categoría explícita y **maximally permissive** en P0 — clasifica, no filtra por criterio clínico que nadie con competencia clínica revisó (§9.5 de WP-07.md ya acepta el riesgo residual R-08-12 en los mismos términos que el 08); el límite de acceso real sigue siendo Vínculo+Alcance+B2+PDP, nunca esta matriz;
  - tipo de campo cerrado en `TEXT`/`NUMBER`/`BOOLEAN`, sin `CHOICE` ni multi-select (WP-07.md §9.3);
  - éxito de FRM-08 simétrico al de una corrección de entrenamiento: `{ formResponseId, rectificationId, version, recordedAt }`, con `expectedVersion` agregado al request para sostener el `409 VERSION_CONFLICT` que el 09 sí declara;
  - segundo token de estado: `RESPONDED`, par natural en inglés de `PENDING`;
  - `422 FORM_RESPONSE_INVALID` también en FRM-07 (09:1585-1593 solo lo declara para FRM-08): la misma validación de forma — cada `fieldCode` existe en la plantilla y tiene el tipo declarado, sin duplicados, sin exceder lo solicitado — se aplica al enviar y al rectificar, y no tendría sentido rechazar una forma inválida solo la segunda vez;
  - `templateId` en la Solicitud, además de `templateVersionId`: sin él, quien responde no puede pedirle su estructura a FRM-02. Apareció al escribir la pantalla de la APK, no antes;
  - **`profileSourceRef` se acepta como referencia opaca**, sin verificar que apunte a un dato propio del actor y de tipo compatible (09:1583-1585 lo pide; P0 no lo implementa). Es lo que deja a `TEST-FRM-004` declarado como parcial en `docs/paquetes/WP-07-ORACULOS.md`.
- **B.** Esperar una versión del 09 que fije estas formas y dejar el paquete sin avanzar.

**Provisorio en código.** A. El OpenAPI generado (`docs/api/openapi.json`) publica esas formas y `contratos-wp07.test.ts` las verifica, incluida la matriz maximally-permissive y el rechazo de `value: null` en una respuesta.

**Condición de cierre.** El 09 fija las formas listadas, o VJR-1/VJR-4/VD-1 se resuelven y el 08 publica una matriz de pertinencia específica para FRM que reemplace la provisoria.

## DL-096 — La APK no muestra la historia de entrenamiento que DL-089 le garantiza al asesorado

**Prioridad:** media · **Documento:** 08:199 · 08:58 · DL-089 · 09v10 (TRN-08, TRN-09, TRN-19) · **Estado:** **CERRADA** 2026-09-27 — opción A autorizada por Dirección el 2026-09-25; implementada (#86) y publicada en la APK 0.11.0; correcciones de la validación en teléfono en la 0.11.1 (#89), la 0.11.2 (#94) y la 0.11.3 (#97); **verificada en dispositivo con la APK 0.11.3**

**Qué dice el legajo.** El titular tiene acceso pleno a «Plan entrenamiento + ejecución» (08:199), y el fin del vínculo no destruye su historia (08:58). DL-089 lo llevó a la API: revocado el B2, el titular sigue leyendo sus ejecuciones, su plan activado y la lista de sus planes.

**Qué pasa hoy.** La garantía existe y está probada en la API, pero **ninguna pantalla de la APK la usa**: la sección de entrenamiento del asesorado es «Hoy» y el registro en diferido, que operan sobre el plan vigente y por eso —correctamente— pasan a «no disponible» con el B2 revocado. Además, el 09 no declara una operación para **listar** las ejecuciones propias: TRN-19 las lee de a una, por identificador, y la única lectura por período (API-TRN-14-PERIODO, DL-078) opera sobre el plan vigente. Nutrición resolvió lo mismo con una lista propia fuera del 09 (API-NUT-16-LISTA, DL-055).

**Opciones.**
- **A.** Una sección «Tu historial» en la APK con lo que el contrato ya da: la lista de planes (TRN-08) y cada plan tal como se aceptó (TRN-09). Para las sesiones registradas, una lectura propia por período exigiendo solo A3, declarada como desvío igual que DL-055.
- **B.** Dejarlo en la API hasta que el 09 declare una lectura de historia del titular.

**Provisorio en código.** B: nada nuevo en la APK. **Recomendación: A**, en el paquete que siga a la entrega, porque es la única forma de que el asesorado **vea** lo que la garantía le reconoce; sin pantalla, el derecho existe pero no se puede ejercer desde el teléfono.

**Decisión (2026-09-25).** Dirección autoriza la **opción A**: acceso del asesorado a sus planes históricos y ejecuciones propias desde la APK, con la lectura propia por período que faltaba.

**Qué se hizo.**
- **API:** `GET /me/training/executions` (**API-TRN-19-LISTA**), lista de las sesiones registradas propias por período. Exige solo el A3 vigente del titular (08:199, 08:58, 08:406; DL-089): no depende de un plan activo ni del acceso del profesional. Es la lista que TRN-19 no da (lee de a una) y que TRN-14-PERIODO tampoco (opera sobre el plan vigente). Declarada como desvío del 09, igual que API-NUT-16-LISTA (DL-055): está en el OpenAPI generado y `contratos-wp06.test.ts` la cuenta. Ventana de hasta un año; no pagina, con un tope de seguridad de filas.
- **APK:** una sección **«Tu historial»** (acceso desde Cuenta, siempre alcanzable): sus **planes** (TRN-08) y cada plan tal como se aceptó (TRN-09), reutilizados sin cambio, y sus **sesiones registradas** por período con su detalle (la pantalla de ejecución existente, TRN-19, que muestra original y correcciones). De solo lectura.
- **Pruebas:** seis casos de integración (titular consulta lo propio; otro usuario no; con B2 revocado se conserva la lectura y «Hoy» pasa a no disponible; A3 revocado da 403; la corrección no oculta el original; sin plan vigente, un período sin registros devuelve la lista vacía).

**Condición de cierre.** No se cierra como verificada hasta la comprobación visual de «Tu historial» en el teléfono. La pantalla está desde la **APK 0.11.0**, y las correcciones de la validación en teléfono (#89), en la **APK 0.11.1** (`be-apk-0.11.1`, commit `44bea3a`). La corrección del período de 21 a 24 h (#94) está en la **APK 0.11.2**, y la del teclado (#97), en la **APK 0.11.3** (`be-apk-0.11.3`, commit `13280e6`). Faltaba esa evidencia en dispositivo con la 0.11.3; se obtuvo el 2026-09-27 (ver «Cierre»). Trazabilidad: `docs/paquetes/WP-HISTORIAL-ENTRENAMIENTO.md`; evidencia de publicación: `EVIDENCIA/HISTORIAL-ENTRENAMIENTO/`.

**Cierre (2026-09-27).** Se cumplió la condición de cierre: Dirección validó «Tu historial» en el teléfono con la **APK 0.11.3** (commit `13280e6`) entre las 21:43 y las 21:50, y confirmó que todos los puntos funcionaron. El registro separa lo observable en las siete capturas, lo confirmado por Dirección y las pruebas automatizadas: `EVIDENCIA/HISTORIAL-ENTRENAMIENTO/validacion-0.11.3.md`. Quedaron cerrados los cinco hallazgos de la validación: volver al origen, fecha civil, área inferior, carga de 21 a 24 h y teclado. **Limitaciones conocidas que se conservan:** ventana automática de 90 días, sin selector de período ni paginación, y el desplazamiento se reinicia al volver del detalle. Van a una revisión funcional posterior (Plan Funcional, PF-07, DEC-09).

## DL-097 — Las formas de la importación controlada que el 09 no fija

**Prioridad:** media · **Documento:** 09v12 §5-§7 (09v12:184-188, 360-364, 369, 390) · **Estado:** ABIERTA (hallada al implementar WP-08)

**Qué dice el legajo.** El 09 v0.12 da el request y el éxito de API-INT-NUT-02/03 y dice «mismo patrón» para API-INT-TRN-02/03 (09v12:369, 390). No fija el formato del identificador externo de cada proveedor, la forma del contenido del candidato ni la del contenido revisado, el éxito de TRN-03, ni qué responde BE cuando el proveedor contesta que no conoce el identificador.

**Opciones.**
- **A.** Definirlas en `@be/domain` (`contratos-integraciones.ts`), con la forma mínima coherente con el resto del contrato:
  - identificador: código de barras de 8, 12, 13 o 14 dígitos en Open Food Facts; entero positivo en wger;
  - candidato con `null` en cada dato que el proveedor no trajo —también la base, cada 100 g o cada 100 ml, cuando el proveedor no la declara sin ambigüedad—, y `expiresAt` además de lo que muestra el 09;
  - contenido revisado con la misma forma que el candidato, y su completitud validada en el servicio: así un faltante da el `422 REVIEWED_CONTENT_INVALID` del 09 con la ruta de lo que falta, en vez de un `400` de forma;
  - éxito de NUT-03 = el del 09 más `candidateId`, `correctedFields` y `resolvedAt`; el de TRN-03, con `exercise: { exerciseId, versionId }`;
  - identificador desconocido: `422 IMPORT_SOURCE_NOT_FOUND`, código nuevo, porque no es una caída y el profesional tiene que poder distinguirlo;
  - `externalSource` en cada elemento de los dos catálogos (`null` en lo sembrado y lo manual), para la procedencia visible de RF-060.
- **B.** Esperar una versión del 09 que las fije.

**Provisorio en código.** A, en el PR #72 (WP-08). El OpenAPI generado publica las formas y `contratos-wp08.test.ts` las fija.

**Condición de cierre.** El 09 fija estas formas, o Dirección ratifica las de `@be/domain`.

## DL-098 — La búsqueda por texto en los proveedores no tiene contrato

**Prioridad:** media · **Documento:** 09v12:190 · B10-05 §19 («buscar/importar candidato») · B10-06 §22 («buscar candidato») · **Estado:** ABIERTA

**Qué dice el legajo.** El 10 pide «buscar candidato» en los dos dominios, y el 09 admite «búsqueda first-party mediante parámetros allowlist sin convertir la API BE en passthrough del proveedor» (09v12:190), pero no la especifica: el único `lookup` definido es `externalId`.

**Qué pasa hoy.** WP-08 consulta por identificador: el código de barras del envase en Open Food Facts y el número del ejercicio en wger. Es suficiente para el circuito y para el compromiso académico, pero encontrar un ejercicio de wger exige ir a buscar su número a wger.de. Agregar una búsqueda por texto sin contrato sería una familia contractual nueva, que el 09 prohíbe (09:2717-2719).

**Opciones.**
- **A.** Especificar la búsqueda en el 09 —parámetros permitidos, cuántos resultados, qué se muestra de cada uno— e implementarla en un paquete posterior.
- **B.** Dejar la consulta por identificador como la única forma.

**Provisorio en código.** B, con la ayuda en pantalla de dónde encontrar el identificador. **Recomendación: A**, porque es lo que el 10 describe y lo que hace usable la importación de ejercicios.

## DL-099 — La procedencia externa llega hasta la elección, no hasta el ítem del plan

**Prioridad:** media · **Documento:** 04 RF-060 (04:701-708) · 08 (licencias) · **Estado:** ABIERTA (hallada en la revisión de calidad de WP-08)

**Qué dice el legajo.** RF-060: BE tiene que «permitir identificar proveedor, fecha y referencia suficiente de un dato externo **en los contextos donde se utiliza**», para el profesional, el asesorado o el administrador «según autorización». Las licencias de los dos proveedores (ODbL en Open Food Facts; CC BY-SA en wger, con su autor) piden citar la fuente donde se muestra el contenido.

**Qué pasa hoy.** WP-08 muestra la procedencia donde el elemento **se elige**: el buscador del catálogo en los dos editores y el sustituto de un ejercicio en la APK dicen «Importado de Open Food Facts» o «de wger», con la fecha. Una vez en el plan, el ítem no la muestra —ni en el editor, ni en el plan activado, ni en lo que ve el asesorado—, porque las respuestas del plan (`ItemPrescripto`, `Prescripcion`) llevan el nombre y la versión del catálogo, no su fuente. La procedencia no se pierde: está en la versión del catálogo que el plan cita.

**Opciones.**
- **A.** Sumar `externalSource` al ítem prescripto y a la prescripción, resuelto desde la versión del catálogo que el plan congela, y mostrarlo en el editor, en el plan y en las pantallas del asesorado, con el identificador, la licencia y el autor. Es un cambio aditivo en respuestas estrictas: se despliega con la APK nueva, como el resto de WP-08 (§9 de `docs/paquetes/WP-08.md`).
- **B.** Dejar la procedencia en el punto de elección y en el catálogo.

**Provisorio en código.** B. **Recomendación: A**, en el mismo paquete que integre WP-08 o en el siguiente: es lo que RF-060 describe y lo que las licencias piden.

## DL-100 — Plantilla «Antecedentes para entrenamiento» con seis conceptos

**Prioridad:** alta · **Documento:** B10-06 §4 (CAND-10-TRN-A, «RATIFICAR») · 04 RF-071 · WP-07 · **Estado:** DECIDIDA 2026-09-27

**Qué pasa hoy.** El catálogo de formularios tiene solo FRM-SALUD y FRM-HABITOS, sintéticas y transversales. No hay ninguna plantilla de entrenamiento, aunque B10-06 §4 prevé pedir «Antecedentes para entrenamiento» desde la evaluación.

**Decisión de Dirección.** Se ratifica la plantilla `FRM-ENTRENAMIENTO` v1 tal como la propone `docs/propuestas/PF-01-02_contexto-de-entrenamiento.md` §2:
- **Obligatorios:** objetivo declarado, experiencia, días por semana, minutos por sesión, y lugar y equipamiento.
- **Opcional:** preferencias.

Son preguntas de producto, no un instrumento clínico. Los textos pueden ajustarse después con una versión 2 de la plantilla, si lo pide una revisión profesional.

**Nota (2026-11-06): la precarga de las seis quedó reemplazada.** Desde la evaluación (PF-02, CA-FOR-06) el escritorio precargaba estas seis preguntas, con estos cinco obligatorios. Desde DL-165 D-29, ratificada por Dirección el 2026-11-06 («Que venga completo»), desde Entrenamiento llega «Antes de entrenar» en su versión vigente con todas sus preguntas y, requeridas, las que sugiere la plantilla, como desde «Más». La v1 y sus seis códigos no cambian: las versiones siguientes los conservan, y sus respuestas se siguen leyendo y citando.

## DL-101 — Los campos NUMBER aceptaban cualquier número

**Prioridad:** media · **Documento:** 09v16.1 §22 · DL-095 · **Estado:** DECIDIDA 2026-09-27

**Qué pasa hoy.** Un campo `NUMBER` solo exige un número finito (`lectura-formularios.ts`): «9 días por semana» o «-1 minutos» se aceptan.

**Decisión de Dirección.** Se agregan restricciones opcionales al campo `NUMBER` de la plantilla (mínimo, máximo y entero), validadas en el servidor al responder y al rectificar. Para FRM-ENTRENAMIENTO:
- **días por semana:** de 1 a 7, entero;
- **minutos por sesión:** de 1 a 600, entero.

Las plantillas existentes no cambian. Amplía la forma provisoria de DL-095. **El plan proponía admitir 0 días; Dirección fijó el mínimo en 1.**

**Limitación conocida:** el rechazo no dice qué campo ni qué rango, y la APK muestra un mensaje genérico. Queda como **DL-104**.

## DL-102 — La evaluación de entrenamiento no puede citar respuestas de forma verificable

**Prioridad:** alta · **Documento:** 09v10 TRN-01 · CA-FOR-04 del Plan Funcional · **Estado:** DECIDIDA 2026-09-27

**Qué pasa hoy.** `evidenceReferences` de la evaluación es una lista de textos sin validar, y el website siempre la manda vacía. Solo la revisión tiene evidencia tipada, y no incluye respuestas de formulario.

**Opciones.**
- **A.** Un campo nuevo de referencias a respuestas concretas, validado en el servidor. La respuesta tiene que ser de la misma persona y del alcance, y el profesional tiene que poder leerla en ese momento. Al leer la evaluación, cada referencia se resuelve con las reglas de FRM-05, con aviso neutral si ya no es legible.

**Nota de implementación (PR #101).** Las condiciones de una cita (mismo asesorado, Solicitud del mismo profesional, alcance ENTRENAMIENTO) coinciden con las de FRM-05, y la evaluación ya exige el PDP de ENTRENAMIENTO para ese par. Por eso una cita se lee exactamente cuando se lee su evaluación: si se revoca B2 o A3, o se pausa o finaliza el vínculo, la evaluación entera da 404 neutral y no hay un aviso por cita. La base repite la pertenencia en un trigger. La versión vigente al citar la fija la API.

**Precondición de versión (auditoría del PR #102, 2026-09-28).** El website muestra un valor, pero antes enviaba solo `formResponseId` y `fieldCode`: si la persona rectificaba entre la carga de la pantalla y el envío, la API citaba en silencio la versión nueva, un valor distinto del que el profesional eligió. Ahora cada cita puede llevar `expectedVersion`, la versión que el profesional vio (el `version` de FRM-05):
- la API la compara contra **la misma lectura** con la que fija la cita, **después** del PDP y de la pertenencia. Una respuesta ajena o inexistente sigue dando el 422 neutral;
- si cambió, responde **409 `VERSION_CONFLICT`** (issue `FORM_RESPONSE_VERSION_CHANGED`) y **no registra ni la evaluación ni ninguna cita**;
- el website la envía siempre que cita. Ante el conflicto conserva la evaluación escrita, pide actualizar el contexto y desmarca las respuestas que cambiaron, para que el profesional las revise antes de volver a enviar;
- es opcional en el contrato, para los clientes anteriores.

Es distinta de la carrera entre transacciones concurrentes, cuya prueba real sigue pendiente.
- **B.** Una convención sobre los textos libres, que no se valida.
- **C.** Copiar el valor como dato `REPORTED`, que mezcla la declaración con la observación.

**Decisión de Dirección.** A. `evidenceReferences` no se toca.

## DL-103 — Alcance del primer incremento de contexto

**Prioridad:** media · **Documento:** Plan Funcional §12.3 · DEC-04 · **Estado:** DECIDIDA 2026-09-27

**Decisión de Dirección.** El primer incremento cubre solo entrenamiento, con los tipos actuales: lugar y equipamiento van como texto. La selección simple o múltiple y el patrón para nutrición (PF-04) y antropometría (PF-06) quedan para después, reutilizando lo que deje este incremento.

## DL-104 — Un valor fuera de rango en un formulario no le dice a la persona qué corregir

**Prioridad:** media · **Documento:** DL-101 · 09v16.1 §22.7 (FRM-07) y §22.8 (FRM-08) · auditoría del PR #100 (2026-09-28) · **Estado:** EN CURSO (opción A integrada y publicada en la APK 0.12.0; falta la validación de Dirección en el teléfono)

**Qué pasa hoy.**
- Con DL-101, la API rechaza un número fuera de los límites de la plantilla (por ejemplo, «9» en días por semana) con `422 FORM_RESPONSE_INVALID`. La respuesta trae solo el código y un mensaje de texto: **no trae un issue que nombre el campo ni el rango**.
- La APK 0.11.3 no tiene un caso para ese código y muestra el mensaje genérico «El servicio no está disponible en este momento. Probá de nuevo más tarde.».
- La persona solo conoce el rango por el `helpText` del campo, que ve antes de responder. El rechazo no le dice qué dato corregir.
- Pasa igual al responder (FRM-07) y al rectificar (FRM-08).

**Criterio de aceptación.** Ante un valor fuera de rango, la interfaz indica **qué dato corregir y qué rango admite**, tanto **al responder** como **al rectificar**.

**Opciones.**
- **A.** La API agrega al 422 un issue por campo (código de campo y límites), declarado en el contrato. La APK traduce ese issue a un mensaje junto al campo, con el rótulo y el rango. Requiere APK nueva.
- **B.** La APK valida antes de enviar. No es viable sin exponer los límites en FRM-02, y eso rompe a la APK instalada (DL-101).

**Provisorio.** Sin cambios: el rechazo en el servidor protege el dato, y el `helpText` anticipa el rango. Por decisión de Dirección (auditoría del PR #100), **no se amplía el PR #100 ni se construye otra APK por este punto**. **Recomendación: A**, en la próxima tanda que incluya una APK.

**Decisión (Dirección, 2026-09-28): opción A.** Errores estructurados por campo en la API y mensajes comprensibles en la APK. No cambian los rangos aprobados (DL-101) ni la obligatoriedad de los campos.

**Implementación (PR independiente, ~~sin integrar~~ #104, integrado en `main` el 2026-09-28, `db9fcda`).**
- **API (FRM-07 y FRM-08).**
  - Un número que no respeta los límites de su campo se sigue rechazando con `422 FORM_RESPONSE_INVALID`. Ahora `error.details.issues` trae **un issue por campo, todos a la vez**, con el formato `{ code, path, fieldCode, limits }`.
  - Códigos de issue: `FORM_ANSWER_NOT_INTEGER`, `FORM_ANSWER_BELOW_MINIMUM` y `FORM_ANSWER_ABOVE_MAXIMUM`. `path` apunta a la respuesta enviada (`answers[2].value`), y `limits` son los límites de la plantilla.
  - **No repite el valor enviado.** Los límites son del catálogo, iguales para todos: no revelan nada de nadie. FRM-07/08 son operaciones propias del titular (09:1652-1658).
  - Los demás rechazos del mismo código siguen igual y **sin detalle**: otro tipo de valor, falta un requerido, un campo repetido o no pedido.
- **Contrato.**
  - `ProblemaDeRespuestaSchema` y `DetalleDeRespuestaFueraDeLimitesSchema` están en `contratos-formularios.ts`. OpenAPI los declara en el 422 de API-FRM-07 y API-FRM-08, sobre el `ErrorEnvelope` común.
  - No se amplió el `ValidationIssueSchema` transversal.
  - **Las respuestas exitosas de FRM no cambian.**
- **Compatibilidad con la APK 0.11.3.**
  - El detalle viaja dentro de `error.details`, que ese cliente no valida: sigue reconociendo el `FORM_RESPONSE_INVALID` y muestra lo mismo que antes.
  - Una clave nueva en `error` o en la raíz lo habría convertido en un resultado incierto. Por eso no se usó.
- **APK (`formularios.tsx`, con la lógica pura en `packages/domain/src/errores-de-formulario.ts`).**
  - Cada campo rechazado muestra, junto a él, qué pasó y qué valores admite, con la unidad de la plantilla. Ejemplo: «Es más de lo que se admite. Ingresá un número entero entre 1 y 7 días por semana.».
  - Un resumen junto al botón se anuncia al lector de pantalla («Revisá los campos marcados. Hay 2 datos que necesitan corrección.») y nombra cada campo por su rótulo.
  - Si el 422 no trae un detalle reconocible, dice «No pudimos guardar: hay un dato que no se puede aceptar…», **no** «El servicio no está disponible». La red y el servicio siguen con sus mensajes.
  - Lo escrito se conserva. La clave de idempotencia se renueva después del rechazo (es definitivo) y se conserva solo ante un resultado incierto, con el botón en «Reintentar».

**Qué quedó comprobado y cómo.**
- **Integración, contra PostgreSQL y la API real** (`test/integration/formularios-errores.int-spec.ts`):
  - rechazo al responder y al rectificar;
  - cada límite con su código y los dos campos a la vez;
  - nada escrito en el rechazo;
  - corrección y éxito, también reusando la clave del rechazo;
  - el conflicto de versión antes que los límites;
  - el respaldo sin detalle;
  - las respuestas exitosas de FRM-02, 05, 06, 07 y 08 validadas contra los esquemas estrictos de la APK.
- **Unitarias del dominio** (`errores-de-formulario.test.ts`):
  - qué límite se vulnera;
  - el cuerpo nuevo pasando por **el mismo cliente HTTP que compila la APK 0.11.3**, reconocido y nunca incierto;
  - los mensajes por campo, con el rótulo, el rango y la unidad;
  - el respaldo ante issues no reconocidos;
  - que la red, el servicio o un conflicto no se confunden con un rechazo de datos;
  - los textos sin términos prohibidos.
- **Pantalla de la APK:** revisión del código y typecheck. **No se probó en un dispositivo.** Este repositorio no corre la APK en el navegador, y en esta tanda no se construye otra APK.

**Qué falta para cerrarla.** La comprobación en una APK construida con este cambio, al responder y al rectificar «Antecedentes para entrenamiento»:
1. Con «9» en días por semana, el mensaje aparece junto a ese campo, con el rango, y el resumen se anuncia.
2. Con «9» en días y «45,5» en minutos, se marcan los dos a la vez.
3. Lo escrito sigue en pantalla; al corregir, el mensaje del campo se va y el envío se registra.
4. Sin conexión, el mensaje es «No pudimos confirmar el resultado. Reintentá.» y el botón dice «Reintentar»; no aparece el de dato no aceptado.

Hasta esa comprobación, DL-104 no se declara cerrada.

**Publicación (2026-09-28).** La opción A salió en la APK **0.12.0** (release `be-apk-0.12.0`, commit `33b533d`), junto con PF-03 (DL-105). El recorrido de validación está en `EVIDENCIA/PUBLICACION-0.12.0/LEEME.md`.

## DL-105 — Primer incremento de PF-03: «Lo planificado, visible y comparable»

**Prioridad:** alta · **Documento:** 04 RF-040, RF-042 y RF-045 · 05 UC-P17 · ficha `docs/propuestas/PF-03_profundizacion-de-entrenamiento.md` (PF03-D-1) · **Estado:** DECIDIDA 2026-09-28

**Qué pasa hoy.**
- La APK resume cada prescripción con las repeticiones de la primera serie: una pirámide 10/8/6 aparece como «3 × 10».
- No muestra el descanso ni los demás parámetros, las notas ni la referencia del %RM. Tampoco muestra las indicaciones de la sesión mientras se registra, ni lo planificado en cada serie pendiente.
- La nota por serie existe en el contrato, pero el editor no la ofrece.
- En Ejecuciones, el website reduce lo planificado a «N series».

**Decisión de Dirección (PF03-D-1, opción A).** Mostrar lo planificado de forma fiel y comparable, **con el contrato actual**:
- una presentación compartida de todas las series (iguales, distintas, rangos y repeticiones no fijadas), con las indicaciones de la sesión, la nota de la prescripción, las notas por serie, los parámetros con su unidad, el criterio y la referencia de intensidad, y la carga sugerida;
- **website:** editar y conservar las notas por serie; un atajo de descanso que precarga solo el rótulo y la unidad, **sin inventar un valor**; ayuda para escribir el tempo como texto; y la comparación legible entre lo planificado y lo registrado;
- **APK:** la presentación completa en «Hoy», en la sesión y en el historial, y lo planificado como referencia mientras se registra. **Lo planificado no se carga como realizado.**

Se conservan las instantáneas históricas, la navegación corregida (DL-096) y la separación entre planificación y ejecución.

**No se aprueban con esta decisión:** el descanso estructurado (PF03-D-2), las alternativas preaprobadas (PF03-D-4), los cuestionarios nuevos (PF03-D-6 y D-7), los objetivos nutricionales por tipo (PF-04) ni un cambio global para que el cliente ignore propiedades desconocidas (PF03-D-5 D). Siguen como propuestas.

**Entrega prevista.** Dos PR de código: dominio y website; APK. La APK sale en una única publicación junto con DL-104, que se construye después de auditar los dos PR.

**Estado de la implementación (2026-09-28).** Integrada: #106 (`05eba13`, dominio y website, desplegado en `test`) y #107 (`2cf5091`, APK). Publicada en la APK **0.12.0** (`be-apk-0.12.0`, commit `33b533d`). La decisión está tomada; **la comprobación nativa queda pendiente** hasta la validación de Dirección en el teléfono (`EVIDENCIA/PUBLICACION-0.12.0/LEEME.md`). Hallazgo no bloqueante registrado ahí: las series pendientes se calculan por cantidad y no por índice.

## DL-106 — Una serie que falta no se puede declarar como no realizada

**Prioridad:** media · **Documento:** 06 REG-06-131/132 (condición de la sesión) · 09v10 TRN-15 a 20 (registro por serie y corrección) · orden de Dirección del 2026-09-29 (comparación visual entre lo planificado y lo registrado) · **Estado:** ABIERTA

**Qué pasa hoy.**
- La única declaración de omisión que existe es la de la sesión entera: «No pude realizarla» (`NOT_COMPLETED`).
- En un registro por serie, una serie planificada que no está registrada puede significar dos cosas distintas: que la persona no la hizo, o que no la anotó. El contrato no permite decir cuál.
- La comparación visual (`EVIDENCIA/PF-03/comparacion/LEEME.md`) sigue la regla de Dirección: la muestra como «Sin dato: la serie no está en el registro». Nunca la muestra como «no realizada» ni como cero.
- Tampoco se agregó un flujo de declaración: la orden lo excluye.

**Opciones.**
- **A. Mantenerlo así.** La ausencia de una serie es siempre «sin dato», y solo la sesión entera se declara no realizada. No cambia el contrato, la API ni la APK.
- **B. Extender el registro con una declaración por serie** («no la hice», con un motivo opcional), en el borrador, la confirmación y la corrección (TRN-16 a 20). Así la comparación podría mostrar «no realizada, declarada» en esa serie. Requiere:
  - contrato, API y migración;
  - una pantalla nueva en la APK y una APK nueva;
  - resolver la compatibilidad con las APK publicadas, cuyos esquemas estrictos rechazarían una propiedad nueva en la ejecución (PF03-D-5).

**Recomendación del ejecutor.** A para la entrega. B, si Dirección la quiere, como un incremento propio de PF-03, con su diseño de compatibilidad.

## DL-107 — El profesional no tiene una vista de cartera: no sabe a quién mirar hoy

**Prioridad:** media · **Documento:** 06 REG-06-145/150 (próxima revisión y expectativa del Proceso) · B10-08 §8.4 (no listar lo oculto) · 10-B04:1171-1176 (vista parcial) · ficha `docs/propuestas/PF-07_vista-de-cartera.md` · **Estado:** **DECIDIDA** 2026-09-30

**Qué pasa hoy.**
- El espacio profesional lista los vínculos y las solicitudes; el dashboard existe por asesorado (API-DSH-03). Con veinte asesorados son veinte pantallas para saber quién tiene una revisión vencida o un plan sin activar.
- La expectativa de revisión ya vive en el servidor (`proxima_revision` por Proceso); nadie la agrega.

**Decisión (Elián, 2026-09-30, sobre la ficha PF-07).**
- **D-1 alcance:** los siete tipos de pendiente en el incremento 1: revisión vencida, próxima y sin fecha; plan en borrador; sin plan activo; formulario sin responder; evaluación antropométrica en preparación.
- **D-2 ventana:** «revisión próxima» = hasta 7 días, fijos.
- **D-3 actividad:** «sin registros en el período» es un dato de la fila, nunca un pendiente ni un juicio («inactivo»).
- **D-4 orden:** fijo por urgencia objetiva; filtros por dominio y tipo.
- **D-5 (DEC-09):** el período del historial de la APK queda aparte; acá el período acota solo la actividad.
- **Ubicación:** «Pendientes» arriba de «Tus asesorados» en el espacio profesional, sin navegación nueva.

> **Nota del 2026-10-03 (DL-116).** El ID de esta operación pasa a API-CAR-01: API-DSH-04 es, en el 09, la línea temporal.
> Lo que sigue conserva el ID con el que se decidió.

**Cómo se ejecuta.** API-DSH-04 `GET /me/portfolio` (rama `feat/cartera-profesional`): el PDP decide y registra por asesorado y alcance como en API-DSH-03; un alcance denegado no aparece y deja `partialView`. Sin tablas nuevas, sin APK.

## DL-108 — Todo plan empieza en blanco: no hay reutilización entre asesorados

**Prioridad:** media · **Documento:** DL-047 (nueva versión a partir de la efectiva) · RF-060 (procedencia del catálogo) · INV-06-109 · ficha `docs/propuestas/PLANTILLAS-DEL-PROFESIONAL_ficha.md` · **Estado:** **DECIDIDA** 2026-09-30 · ~~pendiente de implementar~~ implementada en #121 e integrada en `main` el 2026-09-30 (`d2405ce`)

**Qué pasa hoy.** `CrearPlanDeEntrenamientoRequest` y `CrearPlanRequest` solo admiten una estructura escrita o `basedOnPlanId` de la misma persona. El profesional copia a mano de una pestaña a otra.

**Decisión (Elián, 2026-09-30, sobre la ficha TPL).**
- **D-1 propiedad:** las plantillas son solo del profesional que las creó; si deja BE quedan inactivas y los planes aplicados conservan su instantánea.
- **D-2 qué se copia:** la estructura; nada cuantitativo de la persona por defecto (sin cargas sugeridas ni cantidades), con un interruptor apagado que las trae como «referencia de la plantilla» hasta que el profesional las confirme.
- **D-3 notas:** al guardar, cada nota de texto libre se muestra y se confirma o se vacía una por una.
- **D-5 objetivo:** siempre de la persona; la plantilla no lo trae.
- Sin decidir todavía: D-4 (baja del profesional, recomendada (a)), D-6 (catálogo importado, recomendada (a)), D-7 (nombre canónico del paquete).

**Cómo se ejecuta.** Según la ficha, §i: PR-1 dominio + API + Prisma (entrenamiento), PR-2 website, PR-3 nutrición; sin APK.

**Estado (2026-10-16).** Se hizo en un solo PR, #121: plantillas de plan de entrenamiento y de comidas, API y website, sin APK. Se integró en `main` el 2026-09-30 (`d2405ce`) y se desplegó en `test` con `76f2a10` (`EVIDENCIA/PUBLICACION-0.12.1/LEEME.md`). La evidencia está en `EVIDENCIA/PLANTILLAS/LEEME.md`. D-4, D-6 y D-7 siguen sin decidir.

## DL-109 — «Mis habituales»: los elementos y bloques que el profesional repite

**Prioridad:** media · **Documento:** ficha «Plantillas del profesional» (`docs/propuestas/PLANTILLAS-DEL-PROFESIONAL_ficha.md`, mejora C) · DL-108 (plantillas del profesional) · 06 REG-06-111 (identificadores de nodo por plan) · **Estado:** DECIDIDA 2026-09-30

**Qué pasa hoy.**
- Las plantillas (DL-108) resuelven el plan entero. Lo que el profesional repite de a pedazos (el mismo ejercicio en cada plan, la misma sesión de pierna, el mismo desayuno) se vuelve a buscar y a escribir cada vez.

**Decisiones de Dirección (2026-09-30).**
- **D-1 Alcance: elementos y bloques.** Ejercicios y alimentos habituales (una marca por profesional y elemento, a mano arriba de cada buscador) y sesiones y comidas habituales (un bloque con nombre que se guarda desde el editor y se inserta en cualquier borrador).
- **D-2 Reguardado con el mismo nombre: reemplaza, con aviso.** El website avisa «Ya tenés una sesión habitual «X»: se reemplaza» y pide confirmar. Sin versiones: el bloque es una herramienta de trabajo y ningún plan depende de él (lo insertado ya es del plan). La API exige que el pedido señale qué habitual reemplaza (`replaces`); sin eso, el nombre tomado es 409 `PRESET_NAME_TAKEN`.
- **Heredado de DL-108:** solo lo ve y lo usa el profesional que lo creó (lo ajeno es 404 neutral; otra área o un asesorado, 403); las cargas y las cantidades no se copian salvo pedido; las notas de texto libre se confirman una por una; nada de la persona.
- **Regla técnica:** un bloque habitual se guarda **sin identificadores de nodo** y se inserta sin ellos: el servidor los asigna al guardar el borrador (REG-06-111: por plan, estables). Así el mismo bloque se puede insertar dos veces.
- **Estados como enums** (`EstadoDeHabitual`: ACTIVO, QUITADO): quitar no borra la fila; volver a marcar, o guardar con ese nombre, la reactiva y reemplaza. La historia queda en los eventos de dominio.

**Qué queda afuera.** Habituales compartidos entre profesionales; bloques de más de un nivel (un bloque entero de entrenamiento, un día tipo); la APK (el profesional trabaja en el website).

## DL-110 — Formularios propios y protocolos propios: qué se hace y qué no

**Prioridad:** media · **Documento:** crítica de negocio del 2026-09-30 (mejoras D y E) · 06 REG-06-209 · 05 UC-P32 · WP-07 D-D y §8 · 06 T-06-33 · 05 UC-P19 · 10 DIR-10-MET-A · 06 REG-06-151/157/162/168 · **Estado:** DECIDIDA 2026-09-30

**Qué pasa hoy.**
- Las plantillas de formulario son un catálogo de BE sembrado por migración, con tres tipos de campo. El legajo excluye en P0 que el profesional arme las suyas («P0 no modela un builder libre arbitrario», REG-06-209), y WP-07 registra el editor como descartado por Dirección.
- Los protocolos de medición y los métodos de cálculo son un catálogo sintético (PROTO-LAB, PROTO-CUERPO, MET-DEMO). El legajo deja el protocolo concreto al criterio profesional (T-06-33) pero exige métodos preestablecidos por BE (DIR-10-MET-A).
- La toma acepta hoy como protocolo cualquier versión de especificación, incluso la de un método o una versión reemplazada, y no controla las mediciones ni las unidades declaradas.

**Decisiones de Dirección (2026-09-30).**
- **Mejora D (formularios propios): postergada.** La exclusión de P0 sigue vigente. Si se retoma, una pregunta propia del profesional no puede ser de salud: solo hábitos, preferencias, disponibilidad y logística, hasta que exista la matriz de pertinencia por acta (DL-083, DEC-06).
- **Mejora E: el catálogo antropométrico lo define BE.** Dirección carga el contenido real (primeros pedidos: protocolos de 9 y 7 componentes, índice cintura-altura e IMC; más adelante bioimpedancia, al menos para comparar, aunque los datos lleguen por archivo). El profesional elige entre lo cargado; no arma protocolos ni fórmulas propias. «Mi protocolo» se reevalúa cuando el catálogo real esté cargado y en uso.
- **Carga:** Dirección pasa cada protocolo y cada fórmula con su fuente y casos de prueba; el ejecutor los siembra por migración, versionados y con procedencia, y programa cada fórmula con pruebas contra la fuente. Planilla: `docs/propuestas/CATALOGO-ANTROPOMETRICO_planilla-de-carga.md`.
- **Comparabilidad:** se mantiene la regla actual (cada versión de protocolo es su propio grupo). Comparar por medición exige cambiar la respuesta de la evolución y una APK nueva.
- **Validación de la toma:** se cierra junto con la carga del catálogo (al crear, solo un protocolo vigente del catálogo; al corregir, el que ya tenía).

**Qué queda afuera.** Protocolos y fórmulas del profesional; métodos con varios componentes por ejecución y repeticiones por medición, hasta que el contenido los pida; importación de bioimpedancia por archivo.

**Pendiente de Dirección.** El contenido de cada protocolo y método, según la planilla.

## DL-111 — El catálogo antropométrico de BE: perfil completo, 40 fórmulas, lámina y evolución física en la APK

**Prioridad:** alta · **Documento:** pedido de Dirección del 2026-09-30 (noche) · DL-110 · DL-073 · 06 REG-06-156/157/162/165/166/203/204/205 · RF-048 · RF-049 · INV-06-06 · TEST-PRJ-009 · **Estado:** IMPLEMENTADA, A RATIFICAR por Dirección

**Qué pidió Dirección.** La lámina del compositor (`BE-VIS-Compositor_v13.3.html`) en el website del profesional; la figura con las medidas y la comparación también en la APK, porque hoy la persona ve casi nada; y las fórmulas antropométricas investigadas y programadas, para que el profesional elija el método viendo qué datos pide y qué resultados da, y para que esos resultados lleguen a la APK como progreso físico real. DL-110 había dejado la carga del contenido a Dirección; este pedido la reemplaza por la investigación del ejecutor, con la fuente de cada fórmula a la vista.

**Lo que se hizo y las decisiones que tomó el ejecutor (a ratificar).**
1. **Protocolo «Perfil antropométrico completo»** (migración `20261001000000`): 30 mediciones con los sitios de la lámina de Dirección: peso, talla (en cm), edad, 11 pliegues, 13 perímetros y 3 diámetros. Los protocolos sintéticos quedan como están.
2. **Ficha de investigación** (`docs/propuestas/METODOS-ANTROPOMETRICOS_ficha.md`): 58 entradas con fuente, población, sitios, fórmula y 199 casos de prueba verificados con una segunda implementación. Lo que no tiene fuente primaria verificable no se siembra (§13): US Navy, Faulkner para mujeres, masa ósea de Martin, De Rose y Guimarães para mujeres y las partes de Kerr que BE no puede medir.
3. **40 métodos** (migración `20261001010000`), cada uno con descripción, fuente, población y categoría, y una regla versionada con pruebas contra los casos de la ficha (`formulas-antropometricas.ts`):
   - índices: IMC, cintura/cadera, cintura/talla y conicidad;
   - sumas de pliegues: 6 y 8 de ISAK, 7 de Jackson y Pollock;
   - grasa corporal: Durnin y Womersley, Jackson y Pollock (7 y 3 pliegues), cada una con Siri y con Brozek; Faulkner (hombres), Yuhasz-Carter, RFM, BAI y Deurenberg;
   - masas: grasa y libre de grasa de Faulkner (hombres), ósea de Rocha, residual de Würch, muscular en cuatro componentes (hombres) y muscular esquelética de Lee (con perímetros y con peso y talla);
   - somatotipo de Heath y Carter, con sus tres componentes.
4. **Sitios** (ficha, §2): el suprailíaco de Jackson y Pollock se toma en la **cresta ilíaca**, como el consenso del GREC (D-1); el de Faulkner, en el supraespinal; el de Durnin y Womersley, en la cresta ilíaca. La lámina rotula «Supraespinal» el punto frontal que el compositor llama «Suprailíaco».
5. **Las ecuaciones que difieren por sexo son métodos distintos.** El sexo no es un dato de la toma: lo elige el profesional al elegir el método. **La edad sí es un dato de la toma** (medición «edad», en años).
6. **Un resultado por método.** Las cadenas (densidad y después Siri o Brozek) viven dentro de la regla, sin redondear en el medio. Un porcentaje de grasa o una masa de cero o menos es un error de dominio (D-6), y el somatotipo usa el mínimo de 0,1 del manual.
7. **Una métrica por familia de fórmulas** (por ejemplo «Grasa corporal (Faulkner)»), no una genérica como propone la ficha (D-12): la evolución publica una observación por día y métrica, y con una genérica dos métodos de la misma toma se pisarían.
8. **La evolución incluye los resultados.** Las corridas vigentes de soporte antropométrico entran a API-ANT-06 como puntos de clase calculada, con el momento de sus entradas y agrupados por método. Una corrida reemplazada o con una entrada anulada no aporta punto. La forma de la respuesta no cambia: la APK 0.12.1 sigue funcionando.
9. **Los nombres viajan en el dominio.** El asesorado no consulta el catálogo (API-MTH-01 es del profesional), así que los nombres de mediciones, resultados y métodos salen de un mapa generado del mismo catálogo (`nombres-de-metricas.ts`).
10. **Ficha del método en el website**: al elegir, el profesional ve qué es, qué da, qué pide (y si la toma lo tiene), la fuente y la población; cada dato se asigna solo a la medición vigente de la toma, y se puede cambiar. Las listas de métodos y de corridas se leen completas (venían de a 20).
11. **La lámina y la figura ubican, nunca califican.** No se trajeron los colores de «mejoró» y «empeoró» del modo Serie, ni los textos de «insights», ni el perfil nutricional de «Conclusiones» (es de otro dominio). Una diferencia es una resta con signo.
12. **Lee y col. (2000)** tiene un término por etnia: BE aplica el de la muestra blanca e hispana (0) y lo dice en la población del método (D-2).
13. **REG-06-157** prohibía fijar un catálogo científico desde WP-05. Queda superado por la decisión de Dirección (DL-110 y este pedido): BE ofrece varios métodos con su fuente y el profesional elige; ninguna corrida se adopta sola (REG-06-205).

**Límites declarados.** Ningún profesional de Dirección validó todavía los coeficientes, los sitios ni las poblaciones: están contrastados con las fuentes y con dos implementaciones independientes, no con un caso clínico. La APK no se probó en un teléfono. La validación de la toma (al crear, solo un protocolo vigente del catálogo) sigue abierta, como dice DL-110.

**Pendiente de Dirección.** Ratificar las decisiones 1 a 13. Decidir las abiertas de la ficha (§15.2): sitio del suprailíaco (D-1), término de etnia de Lee (D-2), sitios de muslo, pecho y cintura (D-3, D-4), densidad como resultado visible (D-7), métodos de Heymsfield, Martin y Kerr, y los índices de VanItallie y Kouri. Decidir si «Conclusiones» lleva la TMB y el perfil nutricional, y con qué método.

---

## DL-112 — Purga del catálogo antropométrico: 21 métodos vigentes; los retirados siguen en la historia

**Prioridad:** alta · **Documento:** pedido de Dirección del 2026-10-01 («28 métodos son demasiados, hagamos una purga y dejemos los más usados y los más efectivos») · DL-111 · 06 REG-06-205 · RF-048 · DL-072 · **Estado:** DECIDIDA la purga; la lista, A RATIFICAR por Dirección

**Qué pidió Dirección.** Elegir un método entre 40 (28 resultados distintos) era demasiado. Pidió dejar los más usados y los más efectivos.

**Criterio del ejecutor.** Se quedan:
- los métodos de uso corriente en la consulta;
- los que tienen validación publicada contra un método de referencia;
- los que la lámina de Dirección usa: la suma y el porcentaje de Jackson y Pollock con 7 pliegues.

Salen:
- lo redundante: la variante de Brozek cuando los autores usaron Siri, y Jackson y Pollock con 3 pliegues cuando está el de 7;
- lo de validación débil o con la fuente original no accesible.

Cada retiro lleva su motivo en la migración.

**Vigentes (21).**
- Índices: IMC, cintura/cadera y cintura/talla.
- Sumas de pliegues: 6 de ISAK y 7 de Jackson y Pollock.
- Grasa corporal (Siri):
  - Durnin y Womersley, hombres y mujeres;
  - Jackson y Pollock, 7 pliegues, hombres;
  - Jackson, Pollock y Ward, 7 pliegues, mujeres;
  - RFM, hombres y mujeres.
- Masas:
  - grasa y libre de grasa de Durnin y Womersley, hombres y mujeres;
  - ósea de Rocha;
  - muscular esquelética de Lee con perímetros, hombres y mujeres.
- Somatotipo de Heath y Carter: endomorfia, mesomorfia y ectomorfia.

**Nuevos (4).** Masa grasa y masa libre de grasa de Durnin y Womersley, para hombres y para mujeres. Son el peso por el porcentaje de grasa de la misma ecuación, sin redondear en el medio. Así la composición en kilos no depende de Faulkner, que sale. Sus pruebas usan los casos de la ficha.

**Retirados (23), con su motivo.**
- Conicidad: poco usado.
- Suma de 8 pliegues: quedan la de 6 y la de 7.
- Variantes de Brozek de Durnin y Womersley y de Jackson y Pollock (4): los autores usaron Siri.
- Jackson y Pollock con 3 pliegues, con Siri y con Brozek (4): queda el de 7, más preciso.
- Faulkner, más su masa grasa y su masa libre de grasa (3): una ecuación de nota de tabla, sin validación demostrada y solo para hombres.
- Yuhasz-Carter (2): los originales no estuvieron accesibles.
- BAI: precisión baja frente a DXA.
- Deurenberg (2): la estimación más gruesa del catálogo.
- Masa residual de Würch (2): solo tiene sentido dentro del modelo de cuatro componentes, que sale.
- Masa muscular en cuatro componentes: depende de Faulkner.
- Lee con peso y talla (2): queda el de perímetros, más preciso.

**Cómo se retira sin borrar.** Las especificaciones son de solo agregar (DL-072), así que el retiro es una tabla nueva, `retiro_de_especificacion`, también de solo agregar, con su motivo y su momento. La migración es `20261002000000_purga_del_catalogo_antropometrico`; la `20261001010000`, ya aplicada en test, no cambia.

Un método retirado:
- no se lista en API-MTH-01 ni se ofrece al calcular;
- si se pide una corrida nueva con él, la API responde 422 `METHOD_VERSION_NOT_SELECTABLE` y dice que fue retirado;
- se sigue consultando (API-MTH-02) como histórico;
- las corridas que ya se hicieron con él siguen en la evaluación, en la lámina y en la evolución.

**Pendiente de Dirección.** Ratificar la lista. Para recuperar un retirado, se publica de nuevo como especificación nueva con la misma regla: el retiro no se borra.

---

## DL-113 — UX y UI: navegación inferior en la APK, menos texto a la vista, avisos donde se mira y una guía de buenas prácticas

**Prioridad:** alta · **Documento:** pedido de Dirección del 2026-10-01 · prueba de Dirección del 2026-10-01 en test · B10-10 · RNF-ACC-001 · TEST-PRJ-009 · 06 REG-06-156/158 · DL-111 · **Estado:** IMPLEMENTADA, A RATIFICAR por Dirección; falta la prueba en el teléfono

**Qué pidió Dirección.** «Ya le vayamos poniendo UX y UI.» Pidió también:
- una navegación en la zona baja de la APK, «como en las apps», para pasar de una zona a otra;
- menos texto, porque «si no, se perderán funcionalidades por no verse»;
- dejar planteadas las buenas prácticas que se van a seguir.

En la prueba del mismo día marcó cinco cosas:
- el aviso de «Registrar evaluación» aparecía arriba de todo en el teléfono;
- los óvalos de la figura de la APK se rompían;
- el bíceps no estaba en la figura;
- «suprailíaco» y «supraespinal» confundían;
- el pie de Pliegues decía «—».

**Lo que se hizo, con las decisiones del ejecutor (a ratificar).**

*APK*
1. **Barra inferior con cinco zonas:** Nutrición, Entrenamiento, Evolución, Información y Cuenta.
   - Cada zona mide 56 dp, con texto e ícono y rol de pestaña para TalkBack.
   - La barra se oculta con el teclado.
   - Cuenta deja de ser el menú: quedan vínculos, estado, privacidad, apariencia, sesión y cierre.
   - **La APK abre en Nutrición.** Antes abría en Cuenta, que hacía de menú. Atrás, desde una zona, vuelve a Nutrición; desde Nutrición, sale.
2. **La figura en SVG** (react-native-svg). Los anillos son elipses, con la mitad trasera punteada. Antes eran aproximaciones que se rompían.
3. **Menos texto a la vista.** Quedan plegados:
   - en Mi evolución: «Cómo se lee» y «La figura, en lista», que es el camino del lector de pantalla;
   - el estado de la cuenta;
   - «Registrar otro día»;
   - el historial de A3.

   Lo que se lee antes de aceptar sigue a la vista: registro, consentimiento y A3.

*Website*

4. **Avisos.** Un éxito aparece fijo abajo, donde se está mirando, y se va solo (`AvisoFlotante`). Un error queda junto al formulario, con el foco.
5. **Registrar una evaluación** usa el diálogo modal centrado.
6. **Cálculos.**
   - A la vista quedan el resultado, el método, la fecha y las acciones.
   - Versión, regla, precisión y entradas quedan a un toque, en «Con qué se calculó».
   - **REG-06-156/158 se cumple a un toque, no a la vista**: a ratificar.
   - La ficha del método muestra el valor con el que se va a calcular. Cambiar la medición de un dato es la excepción y queda plegado.
7. **Aviso antes de calcular** cuando la toma ya tiene el mismo resultado con otro método, como las variantes por sexo.
   - Las dos corridas conviven.
   - La evolución muestra las dos, cada una con su método.
   - «Tu última toma» de la APK muestra la registrada al final.
   - Corrige el punto 7 de DL-111, que decía «una observación por día y métrica».
8. **Lámina.**
   - El bíceps y la cresta ilíaca van sobre la figura, con su guía, en las seis figuras. **Las coordenadas son del ejecutor y Dirección las tiene que validar**:
     - el bíceps, en la cara anterior del brazo y un poco más abajo que el tríceps;
     - la cresta ilíaca, en el borde del tronco y un poco más arriba que el supraespinal, para que su punto no quede en el camino de otra guía.
   - Con la cresta ilíaca dibujada al lado del supraespinal, se ve que son dos sitios distintos. Las fichas de Jackson y Pollock ya decían que su suprailíaco se toma en la cresta ilíaca.
   - El pie de Pliegues lleva las sumas de 6 y de 7 pliegues calculadas; sin corrida, dice «Sin calcular».
   - En Serie, una guía que pasaría sobre otro punto entra al sitio de costado. En el compositor ya pasaba con el tríceps y el antebrazo.
9. **El resto del website** sigue el mismo criterio: éxitos flotantes, confirmaciones modales y explicaciones largas plegadas.

*Guía*

10. **`docs/ux/GUIA-UX-UI.md`** reúne las buenas prácticas que se siguen desde ahora y la lista de control de cada pantalla. Cubre:
    - texto;
    - avisos y diálogos;
    - navegación;
    - toque y letra;
    - color;
    - figuras;
    - estados.

**Límites declarados.**
- La prueba en el teléfono la hace Dirección. Nada de esto se probó todavía en un teléfono: la APK se revisó con maquetas HTML de la misma geometría y el website con recorridos automáticos.
- TalkBack y la letra al máximo siguen sin probarse en un Android físico (RNF-ACC-001).
- react-native-svg es nativo: hace falta la APK nueva, porque la 0.12.2 no lo tiene.
- En la figura del teléfono, con muchos pliegues, los halos del tronco se tocan.

**Pendiente de Dirección.**
- Ratificar los puntos 1 a 10.
- Validar en el teléfono:
  - la barra;
  - la figura;
  - los plegados;
  - los avisos;
  - las coordenadas del bíceps y de la cresta ilíaca.
- Decidir si la APK abre en Nutrición o en otra zona.

**Pulido del 2026-10-02 (pedido de Dirección del mismo día).** Dirección pidió elevar la calidad visual y de uso con
implementación concreta, empezando por dos pantallas representativas. Evidencia: `EVIDENCIA/UX-PULIDO-DL113/LEEME.md`.
- **Website, toma antropométrica:**
  - las tomas se nombran por su fecha de ocurrencia;
  - los cálculos van antes que las mediciones, y las mediciones van en filas por familia;
  - la preparación muestra el protocolo completo y tiene las acciones fijas al pie, con el estado del guardado.
  - Con los mismos datos, la página de la toma bajó de 14.124 a 7.525 px de alto en un teléfono de 390 px.
- **Website, todas las pantallas:**
  - el encabezado ocupa tres renglones en el teléfono;
  - las pestañas van en una línea, con la elegida a la vista;
  - la carga y el vacío tienen su estado, y el vacío, su acción.
- **APK, «Mi evolución»:** cada fecha se dice una vez.
- **Piezas compartidas y reglas:** `docs/ux/GUIA-UX-UI.md` §10.

**Corrección del 2026-10-02: los puntos anatómicos no se mueven para resolver cruces (regla de Dirección).**
- El punto 8 corría el bíceps un poco más abajo que el tríceps y la cresta ilíaca un poco más arriba que el
  supraespinal, para que las guías no se cruzaran. **Eso no corresponde, y se revirtió**:
  - el bíceps va a la misma altura que el tríceps: es la cara anterior del brazo, y el tríceps la posterior;
  - la cresta ilíaca va a la misma altura que el supraespinal, sobre la línea medioaxilar.
  - De frente, cada par casi coincide. Sus guías llegan al mismo lugar y las tarjetas dicen cuál es cuál.
- **Los cruces se resuelven sin mover puntos:**
  - **Lámina, Serie:** la guía que pasaría sobre otro punto entra de costado. Ahora es la del tríceps en el hombre y la del bíceps en la mujer.
  - **APK:** las tarjetas se apilan por la altura media de sus sitios, no por su borde de arriba como en el compositor, y los puntos se dibujan encima de las guías.
  - Con todos los pliegues, en el hombre, los cruces bajaron de 4 o 5 a 0 o 1, según el ancho.
  - La lámina del website conserva el orden del compositor.
- **Que no haya cruces no prueba que un sitio esté bien ubicado.** La ubicación la valida Dirección.
- **Observación para Dirección:** el supraespinal del compositor está en el borde del tronco. Por ISAK va sobre la
  línea que une la espina ilíaca anterosuperior con el borde axilar anterior, a la altura de la cresta. De frente, ese
  punto cae algo más adentro que la cresta ilíaca. No se movió, porque es un sitio del compositor.

---

## DL-114 — Excepción declarada en la auditoría de dependencias: node-forge sin versión corregida

**Prioridad:** alta · **Documento:** WP-01 §2 (la auditoría de dependencias de producción falla con avisos altos o críticos) · CI del PR #128 · **Estado:** RATIFICADA por Dirección el 2026-10-03 (node-forge y braces) y el 2026-10-24 (el zod 3 de la CLI de Expo, con procedencia comprobada en cada auditoría). **Desde la decisión del 2026-10-24 a la noche**, braces está retirada (GitHub retiró el aviso), y zod y node-forge están renovadas hasta el **2026-11-30** (UTC; el 30/11 a las 20:59:59 en Argentina), las dos con procedencia comprobada y solo en la APK; **retiradas las dos el 2026-11-11** (UF-12). **Desde el 2026-11-18**, declarada por Dirección la de picomatch (GHSA-fc5q-39xc-vjpf) en la API y la APK, hasta el **2026-12-15**. Detalle al final de esta entrada

**Qué pasó.**
- El 2026-10-01 a las 21:09 UTC, GitHub actualizó el aviso GHSA-86w9-cpqp-85rv de node-forge: la verificación de firmas RSA PKCS#1 v1.5 acepta elementos DigestAlgorithm anidados de más.
- Ahora abarca hasta la 1.4.0, que es la última publicada, y **no hay versión corregida**.
- node-forge entra por `expo` → `@expo/cli`, directamente y a través de `@expo/code-signing-certificates`. Desde ese momento la auditoría de `@be/mobile` falla en cualquier PR, y también fallaría en `main`: el lock de `0308355` tiene los mismos avisos.

**Por qué el riesgo es bajo y acotado, pero no nulo** (revisado el 2026-10-02).
- La CLI usa node-forge en dos caminos, y BE no configura ninguno:
  - `@expo/code-signing-certificates` verifica firmas RSA al firmar los manifiestos de expo-updates;
  - `@expo/cli` lo usa en la firma de iOS (`run:ios`).
- node-forge no viaja en el bundle de la APK. Tampoco está en las dependencias de la API ni del website, que auditan limpias.
- Lo que queda es la cadena de construcción: el código vulnerable está instalado en la CI y en la máquina que construye la APK, aunque BE no ejecute esos caminos.
- **Solución vigente:** no hay. node-forge 1.4.0 es la última versión, y la última `@expo/code-signing-certificates` (0.0.7) sigue dependiendo de ella.

**Lo que se hizo (provisorio).**
- `npm audit --audit-level=high` no admite excepciones, así que la auditoría pasa a `scripts/auditoria-de-dependencias.cjs`.
- Sigue fallando con **cualquier** aviso alto o crítico, salvo los declarados en `EXCEPCIONES`.
- Cada excepción dice el aviso, el paquete, el motivo y la fecha de vencimiento.
- Una excepción vale solo para ese aviso en ese paquete. Vencida, vuelve a fallar.
- Las pruebas están en `scripts/auditoria-de-dependencias.test.cjs`.

**Defecto corregido el 2026-10-02.** Lo detectó y reprodujo una revisión externa (Codex).
- La primera versión del script recorría `reporte.vulnerabilities ?? {}`. Si `npm audit` no podía auditar (por ejemplo, `{"error":{"code":"ENOAUDIT",…}}`), tomaba el error como un informe limpio y aprobaba con código 0.
- Ahora un informe que no se puede leer no aprueba. Eso incluye un error de npm, una salida que no es JSON, un informe sin `vulnerabilities` o sin los conteos, y conteos altos sin ningún aviso.
- Los códigos de salida se distinguen:
  - 0: aprueba;
  - 1: hay vulnerabilidades bloqueantes o una excepción vencida;
  - 2: la auditoría no se pudo hacer.
- Las pruebas recorren el camino real, de la salida de npm al código, con informe limpio, vulnerabilidad bloqueante, excepción vigente, excepción vencida, `ENOAUDIT`, salida vacía o inválida e informe incompleto.

**Qué se puede afirmar de las corridas anteriores.** Esto no prueba que alguna CI haya sufrido el defecto.
- En las cuatro corridas con el script (`e4e75cf`, `0c02326`, `d7867ac` y `d1ddd69`), `@be/mobile` procesó un informe válido: el log muestra el aviso exceptuado.
- Para `@be/api` y `@be/web`, el log no distingue un informe limpio de un error, así que no se afirma ni se invalida nada.
- La auditoría local del 2026-10-02, con el script corregido, aprobó las dos con informes válidos.

**Avisos nuevos del 2026-10-06: corregidos, no exceptuados.** Ese día se publicaron dos avisos que hicieron fallar la
auditoría de producción de `main` y de toda rama que salga de ella (CI 37497698570):
- `sharp` < 0.35.5 · alto · GHSA-wq5f-xc86-pv6w, en `@be/api` y en `@be/web` (por `next`): pasa a 0.35.5;
- `shell-quote` 1.8.4 a 1.10.0 · crítico · GHSA-pqg4-j6r4-53mv, en `@be/mobile` (por `react-native`): pasa a 1.12.0.

Están en #149 (`5144841`) y, para `main`, en #148, que suma `d85caec` al arreglo de `source-map-js`. Las únicas
excepciones siguen siendo las de esta deuda.

**Pendiente de Dirección.**
- Ratificar la excepción o pedir otra salida.
- Antes del 2026-10-31, revisar si node-forge publicó la corrección (entonces se fija con `overrides` y la excepción se borra) o si Expo dejó de depender de node-forge.

**Ampliación del 2026-10-03: braces (GHSA-vfj7-8cjw-p6xm).** El mismo caso, con otro paquete.
- **Qué pasó.** El 2026-10-02 a las 22:36 UTC, GitHub actualizó el aviso de braces (CVE-2026-93687): un patrón con llaves
  muy anidadas agota la pila. Abarca hasta la 3.0.3, la última publicada, y **no hay versión corregida**. Desde ese
  momento la auditoría de `@be/mobile` falla en cualquier PR: #134 y #135 fallaron solo en ese paso. También fallaría en
  `main`, porque el lock tiene la misma versión.
- **Por dónde entra.** `expo` → `@expo/cli` → `@expo/metro-file-map` → `micromatch` → `braces`. Metro y la CLI lo
  usan al construir, para expandir los patrones de archivos de su configuración. No reciben datos de las personas.
- **Riesgo bajo y acotado, pero no nulo.** braces no viaja en el bundle de la APK. Tampoco está en la API ni en el
  website, que auditan limpias. Queda la cadena de construcción: la CI y la máquina que construye la APK.
- **Lo que se hizo.** Una excepción más en `EXCEPCIONES`, solo para este aviso en este paquete, que también vence el
  2026-10-31. El resto de la auditoría sigue igual.
- **Pendiente de Dirección.** Ratificarla junto con la de node-forge. Antes del 2026-10-31, revisar si braces publicó la
  corrección; si la publicó, se fija con `overrides` y la excepción se borra.
- **Revisado de nuevo el 2026-10-03, en las fuentes primarias** (avisos de GitHub y registro de npm). Los dos avisos
  siguen sin versión corregida: node-forge abarca hasta la 1.4.0, que es la última, y la última
  `@expo/code-signing-certificates` (0.0.7) sigue pidiendo `^1.4.0`; braces abarca hasta la 3.0.3, que es la última. Las
  excepciones siguen siendo por aviso y paquete y vencen el 2026-10-31. Un informe que no se puede leer no aprueba. **Ninguna
  está ratificada**: la CI verde de la candidata las incluye.

**Ratificación de Dirección del 2026-10-03** (aprobación de la candidata 0.13.2).
- **Qué se ratifica.** Solo las dos excepciones declaradas, hasta el 2026-10-31, con el alcance y las limitaciones de
  arriba:
  - GHSA-86w9-cpqp-85rv en node-forge;
  - GHSA-vfj7-8cjw-p6xm en braces.
- **Qué no.** Dirección no autoriza ampliarlas ni exceptuar otros avisos.
- **El control no cambia.** `scripts/auditoria-de-dependencias.cjs` sigue fallando en tres casos, y lo prueban sus 12
  pruebas:
  - si una excepción vence;
  - con cualquier otro aviso alto o crítico, incluido el mismo aviso en otro paquete;
  - si la auditoría no se puede hacer: un error de npm, una salida vacía o un informe incompleto.
- **Antes del 2026-10-31** hay que revisar las fuentes primarias. Si apareció una corrección, se fija con `overrides` y la
  excepción se borra. Si no, Dirección decide de nuevo.

**Revisión y propuesta del 2026-10-23 (sin ratificar: Dirección no autorizó ampliar las excepciones).**
- **Las dos ratificadas.** node-forge sigue sin corrección: la 1.4.0 es la última y el aviso la abarca. braces ya no
  aparece en la auditoría del 2026-10-23: su excepción no se usa y se puede borrar. Las dos vencen el 2026-10-31.
- **Un aviso nuevo, sin versión corregida en la línea que usa Expo:** GHSA-mrhx-c7xc-m3w5 en zod (alto; todo zod anterior
  a la 4.6.6), publicado después del 2026-10-20.
  - La API, el website y la APK validan con el zod de `@be/domain`, que pasa a la 4.6.6 en `seguridad/avisos-2026-10-23`.
  - Queda el zod 3.25.76 que exige la CLI de Expo (`@expo/cli` 57.0.25 pide `^3.25.76`). No hay un zod 3 corregido, y no
    viaja en el bundle de la APK, pero la auditoría de `@be/mobile` falla por él y frena la CI de todo.
- **La propuesta** (esta rama, `seguridad/excepcion-zod-expo-propuesta`): exceptuar solo GHSA-mrhx-c7xc-m3w5 en zod, solo en
  `@be/mobile` y hasta el 2026-10-31, como las otras.
  - Una excepción puede acotarse a espacios de trabajo (`espacios`): en la API o el website, el mismo aviso sigue
    bloqueando. Lo prueba `auditoria-de-dependencias.test.cjs` (13 pruebas).
  - **Alternativa:** dejar la CI en rojo hasta que Expo pase a zod 4, sin integrar nada mientras tanto. Actualizar Expo no
    lo resuelve hoy: la última `@expo/cli` (58.1.15, revisada el 2026-10-23) también pide `^3.25.76`.
  - **Recomendación:** la excepción acotada, con el mismo vencimiento, y revisar las tres juntas antes del 2026-10-31.

**Corrección de la propuesta del 2026-10-24 (sigue sin ratificar).** Revisada a pedido de Dirección.
- **Qué faltaba.** La propuesta exceptuaba el aviso por aviso, paquete y espacio, sin mirar de dónde venía cada copia
  vulnerable.
  - La copia es `node_modules/zod` (3.25.76), en la raíz del monorepo. El zod 4.6.6 vive anidado en
    `packages/domain/node_modules`. Cualquier `import 'zod'` fuera del dominio recibe el zod 3.
  - Si la APK empezaba a usarlo, declarándolo o importándolo sin declarar, la excepción lo tapaba.
  - Con npm de verdad, en una copia aislada del lockfile, la propuesta anterior aprobaba con código 0 en tres casos:
    cuando la APK declara zod 3.25.76, cuando una biblioteca de la APK pide zod ^3.25.0 y sin ninguna prueba de qué viaja
    en el bundle.
- **Lo que exige ahora, en cada corrida** (`procedencia` en `EXCEPCIONES`):
  1. npm encuentra vulnerable solo `node_modules/zod`, y `package-lock.json` dice que es la 3.25.76.
  2. En producción la usa solo `@expo/cli` 57.0.25, a la CLI la usa solo `expo` 57.0.23, y `@be/mobile` pide `expo`.
     Las rutas de desarrollo no cuentan: Puppeteer → `chromium-bidi` → zod se informa y queda fuera, como en toda la
     auditoría de producción.
  3. El bundle de Android de ese commit no tiene ningún módulo de `node_modules/zod` ni de otra copia de zod que el aviso
     abarque. Se construye como lo hace Gradle (`expo export:embed`), y `node_modules` tiene que coincidir con el lockfile.
  - Si aparece otra ruta, el aviso bloquea (1). Si algo no se puede comprobar, la auditoría no aprueba (2). Vencida,
    bloquea. En otro espacio, bloquea.
  - Si cambia la versión de la copia o de un eslabón, la excepción deja de valer hasta repetir la comprobación.
- **Por qué el bundle y no solo la dependencia.** La CLI no es solo de construcción: su sistema de módulos
  (`@expo/cli/build/metro-require/require.js`) viaja en la APK. Ese módulo no importa nada, y el zod 3 no entra. La prueba
  tiene que ser sobre la copia de zod, no sobre el paquete que la trae.
- **Dónde se ejecuta el zod 3.** Al construir: durante `export:embed`, el paso de Gradle, la CLI lo carga para validar la
  definición de los complementos de DevTools que declaran los paquetes instalados. Lo mostró un registro de carga de
  módulos. Corre en la CI y en la máquina que construye la APK, no en el teléfono, y no recibe datos de las personas.
- **Lo que se comprobó el 2026-10-24:**
  - **El lockfile de la propuesta.** `node_modules/zod` la usa en producción solo `@expo/cli`; a la CLI, solo `expo`; al
    zod 4.6.6, solo `@be/domain`.
  - **La candidata.3 publicada.** El APK construido el 2026-10-19 tiene el mismo SHA-256 que el publicado en GitHub
    (`d6b73842…`). Su mapa de fuentes tiene 1.124 módulos. El zod que lleva es solo el de `packages/domain/node_modules`:
    95 módulos, con `version = 4.6.5` en el código empaquetado. No tiene ningún módulo de `node_modules/zod`.
  - **Esta propuesta.** `npm run audit:prod` en local aprueba. El bundle de Android tiene 1.127 módulos, ninguno de
    `node_modules/zod`, y el zod que lleva es solo `packages/domain/node_modules/zod`, la 4.6.6 (95 módulos).
  - **Las pruebas.** `auditoria-de-dependencias.test.cjs` tiene 30 pruebas, 17 nuevas. Las 16 formas de desactivar un
    control hacen fallar al menos una. `auditoria-de-dependencias.escenarios.cjs` corre los cinco escenarios con npm de
    verdad, y los cinco dan lo esperado.
  - **La negativa con el bundle real.** Con la APK importando zod sin declararlo, la auditoría bloquea: «el bundle de
    Android incluye 10 módulos de node_modules/zod (3.25.76)».
  - La evidencia completa y cómo repetirla están en `EVIDENCIA/EXCEPCION-ZOD-EXPO/LEEME.md`.
- **Lo que esta excepción no cubre, y sigue abierto:**
  - **Las APK instaladas.** La candidata.3 ejecuta zod 4.6.5, y está comprobado en su bundle. La 0.13.2 también, según el
    lockfile del commit con que se construyó. Solo una APK nueva, construida después de integrar
    `seguridad/avisos-2026-10-23`, lo corrige. Para aprovecharlo hace falta una respuesta maliciosa de la API.
  - **La API de `test`.** Valida con zod 4.6.5 hasta que se integre esa rama. El límite de 16 KB por pedido acota el aviso.
  - **Un `import 'zod'` sin declarar en la API o el website** recibiría el zod 3 de la raíz, y npm no lo vería. Ninguna
    excepción lo tapa, pero la auditoría tampoco lo detecta.
- **Pendiente de Dirección.** Ratificar o no esta excepción. Es una ampliación de DL-114, y Dirección no autorizó
  ampliarla. Vence el 2026-10-31, con la de node-forge.

**Ratificación de Dirección del 2026-10-24: el zod 3 de la CLI de Expo (GHSA-mrhx-c7xc-m3w5).**
- **Quién y cuándo.** Dirección de BE, el 2026-10-24.
  - Ratifica la propuesta de #202 en su versión corregida: la cabeza `664f713`, con la CI de verificación 40094444871.
  - La versión del 2026-10-23 (`916cb05`) no se ratifica: exceptuaba por aviso, paquete y espacio, sin mirar de dónde
    venía la copia.
- **Qué se exceptúa, y nada más:**
  - el aviso GHSA-mrhx-c7xc-m3w5;
  - en la copia `node_modules/zod`, versión 3.25.76;
  - solo en la auditoría de `@be/mobile`;
  - con procedencia exclusiva `@expo/cli` 57.0.25 ← `expo` 57.0.23 ← `@be/mobile`.
- **El riesgo aceptado.**
  - Ese zod 3 sigue instalado en la CI y en la máquina que construye la APK.
  - La CLI lo ejecuta al construir (`export:embed`), para validar la definición de los complementos de DevTools de los
    paquetes instalados.
  - No viaja en la APK y no recibe datos de las personas. El riesgo es bajo y acotado a la cadena de construcción, no
    nulo.
- **Las condiciones, obligatorias en cada auditoría** (`procedencia` en `scripts/auditoria-de-dependencias.cjs`):
  1. npm encuentra vulnerable solo esa copia, en esa versión.
  2. En producción la usa solo `@expo/cli`, a la CLI la usa solo `expo`, y `@be/mobile` pide `expo`. Ninguna ruta
     adicional usa esa copia.
  3. El bundle de Android de ese commit, construido como lo hace Gradle, no tiene ningún módulo de esa copia ni de otra
     copia de zod que el aviso abarque. `node_modules` coincide con el lockfile.
  4. Fail closed:
     - una procedencia nueva o una versión distinta bloquean (1);
     - una comprobación imposible (sin lockfile, sin la lista de npm, sin bundle) no aprueba (2);
     - vencida, bloquea (1).
- **El vencimiento.** El 2026-10-31, inclusive.
  - La auditoría compara la fecha UTC del runner. Vale hasta el 2026-10-31 a las 23:59:59 UTC, que son las 20:59:59 de
    Argentina.
  - Desde el 2026-11-01 a las 00:00 UTC (el 31 a las 21:00 en Argentina), la auditoría falla en toda rama, también en
    `main`, salvo una decisión nueva de Dirección.
  - Que venza unas horas antes en la hora de Argentina va en el sentido seguro. Es el mismo criterio de las excepciones de
    node-forge y braces.
- **Lo que no autoriza:**
  - integrar ningún PR en `main` ni desplegar `test`, que necesitan una autorización aparte;
  - excepciones nuevas, ni ampliar las existentes;
  - cambiar el vencimiento de node-forge o braces.
- **Dónde quedó:**
  - este registro;
  - `EVIDENCIA/EXCEPCION-ZOD-EXPO/LEEME.md`;
  - el procedimiento de integración, sin ejecutar: `EVIDENCIA/EXCEPCION-ZOD-EXPO/INTEGRACION.md`.

**Decisión de Dirección del 2026-10-24, a la noche: braces se retira, y zod y node-forge se renuevan hasta el 2026-11-30.**
La tomó Dirección de BE, sobre la propuesta del mismo día, y no es una renovación automática.

- **Las fuentes oficiales, consultadas otra vez antes de aplicarla** (2026-10-24, 23:15 UTC: base de avisos de GitHub,
  `gh api advisories/<aviso>`, y registro de npm):
  - **GHSA-vfj7-8cjw-p6xm (braces):** GitHub lo **retiró** el 2026-10-23 a las 12:53 UTC, y npm ya no lo informa.
  - **GHSA-86w9-cpqp-85rv (node-forge, CVE-2026-85393):**
    - afecta hasta la 1.4.0, que es la última publicada, y no hay corrección;
    - lo siguen pidiendo `@expo/code-signing-certificates` 0.0.7 y las CLI de Expo 57.0.32 (el último parche de SDK 57)
      y 58.1.15.
  - **GHSA-mrhx-c7xc-m3w5 (zod, CVE-2023-54404):**
    - se corrige solo en zod 4.6.6, y la última 3.x es la 3.25.76;
    - las mismas CLI siguen pidiendo zod ^3.25.76.
  - Actualizar Expo, por lo tanto, no saca ninguna de las dos.
- **braces: retirada.**
  - Se borró de `EXCEPCIONES`. Queda este registro y un comentario en el script.
  - Si GitHub volviera a publicar el aviso, la auditoría bloquea como con cualquier otro, y hace falta una decisión
    nueva.
- **zod 3 de Expo: renovada hasta el 2026-11-30**, con exactamente las condiciones ratificadas arriba:
  - la copia, la versión y la cadena;
  - solo `@be/mobile`;
  - fuera del bundle de Android;
  - fail closed.
- **node-forge: renovada hasta el 2026-11-30, solo en la cadena de construcción de la APK.** Antes valía en todos los
  espacios y sin procedencia; ahora tiene la misma comprobación que zod, extendida a sus dos caminos:
  - **Lo que cubre:**
    - el aviso GHSA-86w9-cpqp-85rv;
    - la copia `node_modules/node-forge` 1.4.0;
    - solo en la auditoría de `@be/mobile`.
  - **Los caminos permitidos, con sus versiones:**
    - `node-forge` ← `@expo/cli` 57.0.25 ← `expo` 57.0.23 ← `@be/mobile`;
    - `node-forge` ← `@expo/code-signing-certificates` 0.0.6 ← `@expo/cli`. Al paquete de firma lo puede usar solo la CLI.
  - **El bundle de Android** no puede tener módulos de esa copia, ni de otra copia de node-forge que el aviso abarque. El
    rango es «<=1.4.0»: no hay versión corregida, y la 1.4.0 está abarcada.
  - **Una dependencia nueva que lo traiga para ejecutarse,** aunque sea de la APK, bloquea (1). También bloquean:
    - otro paquete que use el de firma, por ejemplo `expo-updates`;
    - un camino declarado que ya no exista;
    - una versión distinta.
  - **En la API y el website, el aviso bloquea.** Lo que no se puede comprobar no aprueba (2).
- **El vencimiento, en las dos: el 2026-11-30, inclusive.**
  - La auditoría compara la fecha UTC del runner. Valen hasta el 2026-11-30 a las 23:59:59 UTC, que son las 20:59:59 de
    Argentina.
  - Desde el 2026-12-01 a las 00:00 UTC, el 30/11 a las 21:00 en Argentina, la auditoría falla en toda rama, también en
    `main`.
  - **No hay renovación automática:** renovarlas de nuevo es otra decisión de Dirección y un cambio en el script.
- **El riesgo que queda, bajo y acotado a la cadena de construcción, no nulo:**
  - **El zod 3:** lo ejecuta la CLI al construir el bundle, con datos de paquetes, no de personas.
  - **node-forge:** está instalado en la CI y en la máquina que construye la APK. La CLI lo usa para firmar actualizaciones
    de expo-updates y para la firma de iOS, y BE no configura ninguna de las dos. El defecto (la verificación de firmas
    RSA acepta elementos de más) importa solo al verificar firmas.
  - **Los teléfonos,** fuera de esta excepción: siguen con el zod 4.6.5 de las APK instaladas hasta una APK nueva
    autorizada. Validan respuestas de la API de BE.
- **Cuándo se retiran:**
  - **la de zod,** cuando Expo publique una CLI que no pida zod 3, salga una 3.x corregida o se retire el aviso;
  - **la de node-forge,** cuando salga una versión fuera del rango del aviso (se aplica con `overrides`), la CLI deje de
    usarlo o se retire el aviso.

  Revisarlo antes del 2026-11-30, y en cada actualización de Expo: al cambiar las versiones de la cadena, la excepción
  deja de valer.
- **Dónde quedó:** este registro, `EXCEPCIONES` en `scripts/auditoria-de-dependencias.cjs`, sus pruebas y los escenarios
  con npm de verdad.

**Avisos nuevos del 2026-10-30: corregidos, no exceptuados (2026-11-02).** El 30/10 GitHub publicó cinco avisos altos
de node-forge (GHSA-7wch-p9px-956x, GHSA-jc66-7q78-782g, GHSA-8hrf-8g6f-7xwp, GHSA-hqq3-7jhf-c5jx y
GHSA-5x38-2vff-x55p), todos para `<= 1.4.0` y corregidos en la 1.4.1. La auditoría los marcó en `@be/mobile` y frenó la
CI de todas las ramas.
- **Lo que se hizo:** el lockfile pasa node-forge de la 1.4.0 a la 1.4.2 (publicada el 2026-10-27), que cumple el
  `^1.3.3` que piden `@expo/cli` y `@expo/code-signing-certificates`. No se tocó Expo ni ninguna otra versión.
- **Efecto en la excepción:** la 1.4.2 queda fuera del rango del aviso exceptuado (GHSA-86w9-cpqp-85rv, `<= 1.4.0`), así
  que la excepción de node-forge deja de usarse. No se borra en este cambio: se revisa con la de zod antes del
  2026-11-30, con Dirección, como dice esta entrada.
- **Decisión:** Dirección autorizó el 2026-11-02 seguir las recomendaciones salvo una decisión crítica; esto corrige y no
  amplía nada.

**Retiradas las dos el 2026-11-11 (UF-12 de WP-USO-FINAL, PR #253, sin integrar).** Dirección ratificó ese día UF-D13:
retirar la de node-forge y, para la de zod, ver si un parche del mismo SDK la resuelve antes de pensar en renovarla.
Las fuentes, revisadas el 2026-11-11 con `gh api advisories/<GHSA>` y `npm view`:
- **node-forge:** GHSA-86w9-cpqp-85rv sigue abarcando hasta la 1.4.0 y el lockfile tiene la 1.4.2 desde el 2026-11-02.
  El 2026-11-10 GitHub publicó cuatro avisos más (GHSA-6889-vf6x-f3g5, bajo; GHSA-w4xr-hqv8-ch44, GHSA-6cv4-p8m7-4r25 y
  GHSA-j8rw-jp99-435v, medios), hasta la 1.4.2 y corregidos en la 1.4.3. No frenan la auditoría, que falla con altos y
  críticos, pero el lockfile pasa a la 1.4.3, que cumple el `^1.3.3` de la CLI y de su paquete de firma.
- **zod:** la CLI de Expo 57.0.33, publicada el 2026-11-05 y del mismo SDK 57, dice en su registro de cambios «Remove the
  Zod production dependency by using schema-utils for DevTools validation». `expo` 57.0.23, el que usa la APK, pide
  `^57.0.25`: la 57.0.33 entra en ese rango sin tocar `apps/mobile/package.json`. El lockfile se regeneró solo para la
  CLI (`npm update @expo/cli --package-lock-only`, en una carpeta aislada):
  - suben, en parches del SDK 57, la CLI y los paquetes de construcción que pide (`@expo/config`, `@expo/config-plugins`,
    `@expo/metro-config`, `@expo/prebuild-config`, `expo-modules-autolinking` 57.0.17 y otros); ningún módulo nativo
    que declara la APK cambia de versión;
  - el zod 3.25.76 de la raíz queda solo para chromium-bidi, de Puppeteer, que es de desarrollo, y `npm audit
    --omit=dev` no lo cuenta;
  - el router de servidor de la CLI pide `expo-constants` ^57.0.23 como dependencia par, así que npm anida una copia
    57.0.23 bajo `expo`. Es el mismo arreglo que ya tenía `expo-notifications` con su copia 57.0.22: el módulo nativo
    que se enlaza sigue siendo el 57.0.18 que fija la APK.
- **Sin excepciones,** `EXCEPCIONES` queda vacía y la auditoría no depende de una fecha: no falla el 2026-12-01. El
  mecanismo de la procedencia queda para una excepción futura; sus pruebas lo ejercitan con las dos declaraciones
  retiradas, copiadas tal cual. Los escenarios con npm de verdad (`npm run audit:escenarios`) pasaron a ser nueve:
  sin cambios, el 2026-12-01, aprueban la APK, la API y el website; y la CLI 57.0.25 de vuelta, zod 3 en la APK, en una
  biblioteca de la APK o en la API, y node-forge 1.4.0 en la APK o en la API, bloquean. Los nueve dieron lo esperado el
  2026-11-11.
- **Lo que falta y a qué prestar atención:** la CLI nueva construye el bundle y prepara el proyecto nativo de la APK.
  Que la app no se rompió se comprueba al construir la próxima candidata (0.24.0-candidata.1) y probarla en el
  teléfono. Si esa construcción fallara por la CLI, la salida es volver este cambio del lockfile y que Dirección decida
  si renueva la de zod hasta el SDK siguiente: la excepción no vuelve sola.

**Declarada el 2026-11-18: picomatch, hasta el 2026-12-15 (decisión de Dirección).** Desde el 2026-11-15 la auditoría de
dependencias fallaba en todas las ramas de BE, también en `main`, por un aviso alto nuevo.
- **El aviso.** GHSA-fc5q-39xc-vjpf, «picomatch vulnerable to ReDoS through single-branch repeated extglobs»: un patrón
  glob armado a propósito (un extglob de una sola rama repetido) hace que la expresión regular que picomatch genera tarde
  muchísimo. GitHub lo publicó el 2026-10-19 y npm empezó a informarlo después. Revisado el 2026-11-18 con
  `gh api advisories/GHSA-fc5q-39xc-vjpf` y `npm view picomatch`: abarca `<= 4.0.7`, la 4.0.7 es la última publicada
  (2026-08-24) y **no hay versión corregida**; las líneas 2 y 3 (2.3.2 y 3.0.2) también quedan adentro.
- **Por dónde entra** (`npm audit --omit=dev --json -w <espacio>` y el lockfile, el 2026-11-18):
  - **APK:** tres copias, todas en la cadena de construcción. La 4.0.7 de la raíz la piden la CLI de Expo
    (`expo/node_modules/@expo/cli` 57.0.33), `@expo/metro-config` y tinyglobby (con fdir), que a su vez piden
    `react-native` y `@react-native/codegen` para la generación de código. La 2.3.2 anidada en micromatch viene de
    Metro (`metro-file-map`), y la 2.3.2 anidada en `jest-worker` viene de los procesos de Metro (`jest-util` 29).
  - **API:** la 4.0.7 de la raíz, por fdir. Es un artefacto de `npm audit -w`: a fdir solo lo usa `jest-haste-map`, de
    Jest, que es de desarrollo, pero como la APK usa fdir en producción el paquete no queda marcado de desarrollo. Ninguna
    dependencia de producción de la API llega a picomatch.
  - **Website:** limpio.
- **Por qué no un `overrides` ni una actualización.** No hay a qué versión llevarlo: todas las publicadas están en el
  rango. Actualizar Expo, Metro o React Native no cambia nada, porque cualquier versión de picomatch que pidan está
  abarcada.
- **Por qué el riesgo no es alcanzable con datos de afuera.** BE no recibe patrones glob de las personas. Ningún código
  de BE (`apps/api/src`, `apps/web/src`, `apps/mobile` y `packages/domain/src`) importa picomatch, micromatch,
  minimatch, anymatch, tinyglobby, fdir, fast-glob, glob ni globby, y ningún espacio los declara como dependencia. Los
  patrones que llegan a picomatch son los que escriben en su configuración Metro, la CLI de Expo, la generación de código
  de React Native y Jest, al construir la APK o al correr las pruebas. Una prueba lo vigila: si BE empieza a usar globs,
  falla y hay que revisar esta excepción.
- **Lo que se exceptúa, y nada más:** el aviso GHSA-fc5q-39xc-vjpf, en el paquete picomatch, en las auditorías de
  `@be/api` y `@be/mobile`. En el website, otro aviso de picomatch o el mismo aviso en otro paquete bloquean como
  cualquier otro.
- **Sin `procedencia`.** El mecanismo exige una sola copia y una sola cadena, y aquí son tres copias y varios caminos.
  La excepción la acotan el aviso, el paquete, los dos espacios y el vencimiento; la auditoría no construye el bundle de
  Android para ella. Que picomatch no viaja en la APK se sostiene por quién lo pide (todo es de construcción o de
  generación de código), no por una medición del bundle: a prestar atención si se renueva.
- **El vencimiento.** El **2026-12-15**, inclusive (hasta las 23:59:59 UTC; las 20:59:59 en Argentina). Desde el
  2026-12-16 la auditoría vuelve a fallar. No hay renovación automática: renovarla es otra decisión de Dirección y un
  cambio en el script.
- **Cuándo se retira:** apenas salga la versión corregida (con `overrides` si quien lo pide no la toma solo) o GitHub
  retire el aviso. Revisar las fuentes antes del 2026-12-15.
- **Dónde quedó:** este registro, `EXCEPCIONES` en `scripts/auditoria-de-dependencias.cjs` y sus pruebas en
  `scripts/auditoria-de-dependencias.test.cjs`.

---

## DL-115 — Revocado el A3, el titular sigue leyendo su evolución antropométrica y sus formularios

**Prioridad:** alta · **Documento:** 08:406 (08 §13) · DL-089 · TEST-AUTH-003 y TEST-AUTH-004 (DV-05) · **Estado:** ABIERTA. Se encontró el 2026-10-02, al armar la matriz de DV-05 (`docs/mesa/MESA_02/DV-05/MATRIZ_DE_RECONCILIACION_DV-05_2026-10.md`, H-1). Espera la decisión de Dirección

**Qué dice el legajo.**
- 08:406: revocar `DATOS_SALUD_BE` (A3) suspende de inmediato «toda operación sensible del servicio para ese titular (registro y acceso profesional incluidos)». Durante el plazo de decisión, los datos quedan bloqueados, «no operativos».
- DL-089 (opción A, cerrada el 2026-09-24) aplicó ese criterio a la historia del titular en entrenamiento. Dijo además que nutrición y antropometría ya lo hacían.

**Qué pasa hoy.** Se verificó leyendo el código el 2026-10-02.
- **Nutrición y entrenamiento lo cumplen.** La lectura propia de nutrición (`apps/api/src/nutricion/ingestas.service.ts`) y la historia de entrenamiento (`exigirA3Vigente`, en `apps/api/src/entrenamiento/ejecutor.ts`) responden 403 `ACTION_FORBIDDEN` al titular sin A3. La APK lo muestra: «Tu historial» avisa que necesita el A3.
- **Antropometría no lo cumple.** `EvolucionService.titularAutorizado` (`apps/api/src/antropometria/evolucion.service.ts`) devuelve la serie del titular (`/me/anthropometry/progress`, API-ANT-06-PROPIA) sin mirar el A3, y «Mi evolución» la sigue mostrando. **La frase de DL-089 sobre antropometría es incorrecta.**
- **Formularios tampoco.** API-FRM-05 (`consultarDetalle`, en `apps/api/src/formularios/solicitudes.service.ts`) le devuelve al asesorado su solicitud con la respuesta, que puede traer datos de salud, sin mirar el A3.
- Ninguna prueba ejercita estos dos caminos. Por eso, en la matriz de DV-05, TEST-AUTH-004 y la variante del titular de TEST-AUTH-003 quedan cubiertas en parte.
- **No expone datos a terceros:** el PDP sí corta al profesional. Lo que falla es el bloqueo de los datos propios del titular.

**Opciones.**
- **A.** Las dos lecturas exigen el A3 vigente, como nutrición y entrenamiento.
  - El titular sin A3 recibe 403 `ACTION_FORBIDDEN`, y el contrato suma ese 403 a API-ANT-06-PROPIA y a API-FRM-05.
  - En la APK, «Mi evolución» y el detalle del formulario muestran el mismo aviso que «Tu historial».
  - Lleva una prueba de integración por cada lectura (PE-01 de la matriz): sin A3, 403; con A3, 200; lo ajeno y lo inexistente, el mismo 404.
  - Tamaño S, unas tres horas con la APK. Hace falta una APK nueva para el aviso: sin ella, la 0.13.x mostraría un error genérico en lugar de la serie.
- **B.** Declarar la excepción: el titular conserva la lectura de lo propio mientras decide si reotorga el A3, exporta su historia o cierra la cuenta. Habría que justificarla frente a los datos «no operativos» del 08:406 y corregir DL-089.

**Provisorio en código.** B, de hecho y sin declarar.

**Recomendación: A**, por el 08:406 y por coherencia con los otros dos dominios. Además, un tribunal puede probarlo en vivo: revocar el A3 en la APK y abrir «Mi evolución».

**Resolución — DECIDIDA el 2026-10-02, opción A** (Dirección la autorizó el mismo día). Está implementada en la rama
`fix/a3-titular-antropometria-formularios`, ~~**sin integrar**: se integra y se publica con la candidata 0.13.2, cuando
termine la prueba manual de Dirección~~ integrada en `main` el 2026-10-03 con la candidata 0.13.2 (#133 en #140, `2f0c140`) y
publicada en la APK 0.13.2.
- **API.** El control vive en `apps/api/src/consentimiento/a3-del-titular.ts`, y lo comparten entrenamiento (DL-089),
  antropometría y formularios. El A3 es del titular: sobre un recurso con id, primero se ve si es suyo (lo ajeno y lo
  inexistente siguen dando el mismo 404, como fija TEST-CT de WP-07) y, sobre lo propio, el A3 va antes que cualquier
  otra regla de la operación (09 §36).
  - **Evolución propia** (API-ANT-06-PROPIA, y API-ANT-06 con el propio id): 403 `ACTION_FORBIDDEN` sin A3.
  - **API-FRM-05**, la proyección del asesorado («conforme a 08», 09 §22.5): 403 sin A3. Lo ajeno y lo inexistente
    siguen dando el mismo 404.
  - **API-FRM-07**, responder: 403 sin A3, antes que «ya respondida». El PDP lo vuelve a mirar con el acto bloqueado, en
    el orden único.
  - **API-FRM-08**, rectificar: 403 sin A3. Como no pasa por el PDP, toma el acto A3 en modo compartido; así, una
    revocación en curso también la corta.
  - **API-FRM-06 se conserva.** El contrato la permite y no trae respuestas; sin A3, ninguna solicitud es respondable.
- **Contrato.** `403 ACTION_FORBIDDEN` en API-ANT-06, API-ANT-06-PROPIA y API-FRM-05, 07 y 08. Se regeneró el OpenAPI.
  También lo declaran API-TRN-08, 09 y 19, que lo devolvían desde DL-089 sin que el contrato lo dijera.
- **APK.** «Mi evolución», el detalle de un formulario y la lista de «Información» muestran el aviso con «Ir a
  Privacidad y consentimientos», como «Tu historial».
  - Lo escrito en un formulario se conserva mientras no se sale de la pantalla, y se dice así. No se guarda en el
    teléfono.
  - Cada pantalla vuelve a leer al entrar. Volver a una pantalla después de revocar no muestra lo de antes.
- **Datos previamente cargados.** No se borran: la revocación es prospectiva. Con un A3 nuevo vuelven idénticos, y está
  probado.
- **Pruebas.**
  - `test/integration/a3-del-titular.int-spec.ts` tiene 3 pruebas: la PE-01 de la matriz de DV-05, que cubre
    TEST-AUTH-004 y la variante del titular de TEST-AUTH-003. Se verificaron con una mutación: sin el control, fallan.
  - El dominio suma 4 pruebas, para el reductor y el desenlace del envío.
- **Pendiente:** la APK candidata 0.13.2 y la prueba en el teléfono.

**Hallazgo del 2026-10-03: la premisa sobre nutrición era incompleta.** DL-115 decía que nutrición ya cumplía, y lo
comprobó con la lista propia (API-NUT-16-LISTA). Pero «Tu plan de hoy» (**API-NUT-14**) leía las comidas registradas
del día antes de cualquier control y las devolvía aunque el plan quedara «no disponible». Con el A3 revocado o nunca
otorgado, la APK las mostraba debajo del aviso.
- **Se aplicó la misma opción A ya autorizada.** API-NUT-14 exige el A3 vigente antes de leer y responde 403
  `ACTION_FORBIDDEN` sin él. El contrato lo declara, y la APK muestra el aviso con «Ir a Privacidad y consentimientos».
- **Lo demás no cambia.** La suspensión por el vínculo o el B2, con el A3 vigente, sigue siendo «no disponible»
  (UC-P12 E06), con los registros propios a la vista.
- **Entrenamiento ya cumplía** (API-TRN-14): no devuelve ocurrencias sin pasar por el PDP, que mira el A3.
- **Prueba:** `a3-del-titular.int-spec.ts` suma el caso. Sin A3 da 403, aunque haya una comida registrada hoy; con un
  A3 nuevo, la comida vuelve igual.
- **Si Dirección prefiere otra respuesta**, por ejemplo «no disponible» sin los registros, se cambia la respuesta y la
  prueba; el control queda. Esta implementación es la recomendada: un «sin datos» falso diría algo que no es cierto.

---

## DL-116 — El ID API-DSH-04 nombra dos operaciones distintas

**Prioridad:** media · **Documento:** 09 v0.11 §16 (`docs/legajo/09_AUX/BE_LEG_09_v0.11_CONTRATOS_P0_ANTROPOMETRIA_Y_PROYECCIONES_2026-08-31.md:964`) · DL-107 · **Estado:** ABIERTA. Se encontró el 2026-10-02, al armar las fichas de perfil y administración. Espera la decisión de Dirección

**Qué dice el legajo.** En el 09, API-DSH-04 es la «Timeline longitudinal», la línea temporal del seguimiento profesional (RF-054), que no está implementada.

**Qué pasa hoy.**
- DL-107 (decidida el 2026-09-30) le dio el ID API-DSH-04 a «Pendientes», `GET /me/portfolio`. Así figura en `packages/domain/src/openapi.ts`, en el OpenAPI generado y en las operaciones que registra el PDP.
- Un conteo por ID da por implementada la línea temporal, que no lo está.
  - `docs/QUE-FALTA.md` §2 cuenta bien las 22 operaciones que faltan, porque la cuenta a mano.
  - Pero en `openapi.ts` faltan solo 21 IDs del 09.
- No cambia ningún comportamiento ni ninguna garantía: es un problema de trazabilidad.

**Opciones.**
- **A.** Darle a «Pendientes» un ID propio de BE, marcado como extensión, como `API-ANT-06-PROPIA`.
  - Cambian `openapi.ts`, el OpenAPI generado, las referencias en el código y las pruebas, y DL-107.
  - Las auditorías ya registradas conservan el ID viejo: se aclara en la DL.
  - Tamaño S. No toca la APK.
- **B.** Mantenerlo y declarar en DL-107 que API-DSH-04 nombra en BE otra operación que en el 09.

**Provisorio en código.** B, de hecho y sin declarar.

**Recomendación: A**, porque un tribunal puede contar las operaciones del 09 por ID.

**Solución preparada — 2026-10-03** (Dirección autorizó completar DL-116 en esta tanda). Está en la rama
`trazabilidad/dl116-y-decisiones`, ~~**sin integrar**: va con la candidata 0.13.2~~ integrada en `main` el 2026-10-03 con la candidata
0.13.2 (#135 en #140, `2f0c140`).
- **Opción A.** «Pendientes» (`GET /me/portfolio`) pasa a **API-CAR-01**, una familia propia de BE como TPL, TPN, HAB y
  HAN. Cambian:
  - el contrato (`openapi.ts` y el OpenAPI generado), con el 429 de las lecturas protegidas;
  - la operación que registra el PDP (`lectura-cartera.ts`);
  - los comentarios y los títulos de las pruebas.
- **Lo histórico no se reescribe.** Las decisiones de acceso registradas antes conservan «API-DSH-04», porque la columna es
  texto libre y la historia es de solo agregar. La evidencia de CARTERA, el intake, DV-06 y DV-10 citan el ID viejo con su
  fecha; CARTERA lleva una nota.
- **Guardia nueva:** `scripts/trazabilidad-de-operaciones.test.cjs`, que corre en `npm test`. Lee el 09 en solo lectura y
  exige tres cosas:
  - que una operación con un ID del inventario P0 tenga el método y la ruta que el 09 le da;
  - que un ID fuera del inventario sea una extensión declarada de BE, con su familia o su sufijo y su fuente;
  - que ningún ID se repita.
- **Verificación.** Contra el contrato de `main` la guardia falla, y nombra el choque: «API-DSH-04: el contrato dice GET
  /me/portfolio; el 09, GET /advisees/{}/timeline». Con el cambio, pasa. Recorre las 126 operaciones: 100 coinciden con el 09,
  25 son extensiones declaradas y API-CAR-01 es la nueva.
- **El conteo de faltantes no cambia:** siguen faltando 22 de las 122 operaciones P0. La línea temporal (API-DSH-04 del 09)
  sigue sin implementar (D-3 de DV-05).

## DL-117 — Inicio personal y navegación nueva de la APK

**Prioridad:** alta · **Documento:** B10-10 §9 (volver sin depender del sistema) · 08 §33 (el ambiente siempre a la vista)
· DL-113 (la barra de cinco zonas del 2026-10-01) · DL-049 y DL-077 (BE no elige el día tipo ni la sesión) · DL-115 (A3
del titular) · **Estado:** DECIDIDA por Dirección el 2026-10-04

*(2026-11-07: con DL-166, decidida por Dirección y sin implementar, el quinto destino, «Información», pasa a ser Perfil,
y la cabecera pierde el menú y el avatar. Las cinco raíces, su orden y las reglas de Atrás no cambian.)*

**Qué decidió Dirección.**
- **Barra inferior.** Cinco destinos, en este orden: Inicio, Nutrición, Entrenamiento, Evolución, Información. Cuenta
  pasa al avatar de la cabecera. Reemplaza la barra de DL-113, que tenía Cuenta en lugar de Inicio.
- **Cabecera única.** Menú auxiliar a la izquierda en las pantallas principales, marca BE al centro y avatar a la
  derecha. En un detalle, volver tiene prioridad sobre el menú.
- **Inicio personal.** Reúne lo disponible de los módulos: qué hay para hoy, qué se registró, qué información reciente
  se puede consultar y qué pide atención.
- **Lo que no autoriza.** El dashboard interdisciplinario profesional con notas y coordinación, y una política de
  permisos nueva.

**Cómo se respeta el legajo.**
- Cada dato de Inicio se lee con la misma operación y el mismo permiso que en su módulo. Inicio no escribe nada.
- Abrir un borrador de entrenamiento es una escritura (API-TRN-15): va solo cuando la persona toca «Comenzar» o
  «Continuar».
- BE no elige por la persona la sesión ni el día tipo (DL-077, DL-049): si hay varios, Inicio pide la elección.
- Ningún número califica (TEST-PRJ-009). Las cuentas de registros no se presentan como porcentajes ni como adherencia.
- El avatar y el saludo son neutros: el perfil no tiene nombre ni foto (DL-009, «datos propios mínimos»).

**Diseño y matriz de datos.** En `docs/ux/INICIO-Y-NAVEGACION.md`.

**Dependencias que quedan abiertas.**
- D-1: el agregado de días con registros nutricionales en un período.
- D-2: el nombre o la foto del perfil.
- D-3: listar todas las tomas antropométricas, si la API tapa una evaluación del mismo día.
- D-4: un agregado de la actividad de entrenamiento por período. Hoy Inicio descarga las sesiones de 30 días para
  contarlas (TRN-19-LISTA).

**Cierre del 2026-10-04 (~~sin integrar~~ integrado en `main` el 2026-10-06, #146, `d727226`).** Lo que se resolvió dentro del alcance decidido, y lo que queda para que
Dirección lo mire en las imágenes y en el teléfono:
- **Mapa corporal e Indicadores** reemplazan a la vista «Toma» de Mi evolución: son la misma toma, partida entre lo que
  tiene sitio en la figura y lo que no. No suman un nivel de navegación. Los sitios no se movieron; Comparar y el gráfico
  detallado por medida siguen igual.
- **La barra en dos filas con letra grande** es una adaptación excepcional y una decisión visual explícita: si las cinco
  etiquetas no entran en una fila con al menos el 90 % de su tamaño, la cápsula pasa a dos filas. Las etiquetas ya no
  tienen tope de crecimiento. **A ratificar por Dirección** (capturas 01 y 10 de `EVIDENCIA/INICIO-Y-NAVEGACION`).
- **D-3, a la vista:** si otra evaluación cayó el mismo día, la toma dice en una línea que puede estar incompleta, y
  «Por qué» cuenta las medidas y los resultados que se ven. «Cómo se lee» dice qué puede no verse de una toma. Sigue
  abierta la ampliación del contrato.
- **D-4, diferida:** en una simulación local (datos sintéticos y red simulada, no una medición en el teléfono ni contra
  la API de test), la tarjeta de actividad baja 105 KB en el caso típico y 539 KB con un historial cargado de
  correcciones. En la misma simulación, comprimir las respuestas (gzip) llevaría toda la visita de 176 a 9 KB y de 1,50 a
  0,62 s en 4G lento, sin un endpoint nuevo ni un cambio de contrato. No se crea el agregado: el primer paso propuesto es
  verificar si Render ya comprime y, si no, decidir la compresión en la API
  (`EVIDENCIA/INICIO-Y-NAVEGACION/herramientas/medir-inicio/resultados.md`).

**Prueba de Dirección en el teléfono (APK 0.14.0-candidata.1, reportada el 2026-10-05).**
- La actualización sobre la 0.13.2 conservó la sesión.
- Funcionaron bien los cinco controles pedidos: reapertura, navegación inferior, retorno desde Cuenta, tarjetas de Inicio
  y retorno desde los detalles.

Se registra como reporte manual de Dirección sobre esa candidata. No es una prueba independiente del ejecutor ni la
aprobación de toda la aplicación. La APK es la prerelease `be-apk-0.14.0-candidata.1`, versionCode 23, construida desde
`0a28dd6`.

**Pulido visual del 2026-10-04 (a la tarde, sin construir entonces; ~~sin integrar~~ integrado en `main` el 2026-10-06, #146,
`d727226`).** Dirección priorizó la excelencia visual con la
letra de siempre, sin desactivar el escalado. No cambia ninguna función. **A ratificar por Dirección**, con las capturas 12
a 18 de `EVIDENCIA/INICIO-Y-NAVEGACION`, antes de construir la APK candidata:
- el cuerpo grande, arriba y recortado a la derecha, con un tamaño que no depende de cuántas medidas hay;
- la cabecera compacta: pestañas para las vistas, una fecha y un contexto, chips para las tomas y la familia dentro de
  la lámina;
- tarjetas de vidrio con filas de una sola forma y los valores en columna.
Las referencias visuales del pedido no llegaron con el mensaje: se siguió la descripción escrita.

## DL-118 — «Mi evolución» en tres vistas: Mapa corporal, Progreso e Indicadores

**Prioridad:** alta · **Documento:** DL-117 (navegación y «Mi evolución» de la APK) · DL-111 (figura de la lámina) · DL-113
(los sitios no se mueven) · REG-06-162/165/166 (comparabilidad, huecos y sin líneas) · TEST-PRJ-009 (nada califica) ·
**Estado:** DECIDIDA por Dirección el 2026-10-05

**Qué decidió Dirección**, en el documento «BE — Cierre de antropometría y siguiente tramo de producto», versión 2,
después de probar la APK 0.14.0-candidata.1:
- Simplificar la lectura del asesorado. Comparar sale como apartado.
- Tres vistas:
  - **Mapa corporal**, con los últimos datos de una toma y su fecha, sin gráficos chicos;
  - **Progreso**, por Torso y Piernas, como las láminas de tren superior e inferior del compositor;
  - **Indicadores**, con lo disponible y la edad como dato de la toma.
- El torso se divide en dos paneles si concentra demasiadas medidas.
- No hay tomas ni figuras vacías.
- Es el último cierre acotado de antropometría: después, solo defectos que comprometan uso, datos, permisos o
  legibilidad.

**Lo que no autoriza.**
- Eliminar información, métodos, contratos o herramientas profesionales.
- Nuevas fórmulas, umbrales, diagnósticos o totales.
- El tema blanco de las láminas de referencia, ni sus líneas entre puntos.
- Entrenamiento y nutrición, que esperan sus maquetas.

**Diseño, delta y reglas.** En `docs/ux/MI-EVOLUCION-TRES-VISTAS.md`. Las agrupaciones, tamaños y textos son decisiones de
diseño reversibles, tomadas con ese documento y los patrones de BE.

**Cómo se respeta el legajo.**
- Todo sale de la misma lectura de API-ANT-06-PROPIA, con el mismo permiso (A3). No hay pedidos nuevos.
- Cada gráfico tiene un solo grupo de comparabilidad, sin rellenos, y un hueco no es un cero. Desde el ajuste del
  2026-10-05, una línea une solo tomas seguidas del mismo grupo y se corta en cada hueco (abajo).
- Las diferencias son descriptivas: no tienen color de «mejor» o «peor».
- Los sitios se asignan a una zona por su clave de BE, y las figuras de cada tren son las del compositor, con sus puntos
  calibrados por Dirección, sin moverlos.

**Dónde está** (2026-10-05):
- **Implementado** en `3c6ac7c`, rama `apk/navegacion`, PR #146 ~~en borrador~~, integrado en `main` el 2026-10-06 (`d727226`).
- ~~**Sin integrar ni desplegar**, y **sin probar en el teléfono**: la APK que lo incluya se construye después de que
  Dirección revise las capturas.~~ Lo trae la prerelease `be-apk-0.14.0-candidata.2` (2026-10-05) y las candidatas
  siguientes. No hay un registro propio de la prueba de las tres vistas en el teléfono: `docs/ESTADO-Y-RUTA-DE-CIERRE.md`
  da «validado en parte (0.14 y 0.15)» para la toma antropométrica y la evolución juntas, con DL-111 a DL-113 como
  referencia, y no nombra esta decisión.
- **Evidencia:** renders de los componentes en el navegador, no capturas de Android, en
  `EVIDENCIA/MI-EVOLUCION-TRES-VISTAS`.

**Ajuste de Dirección después de revisar el cierre** (2026-10-05). Detalle en `docs/ux/MI-EVOLUCION-TRES-VISTAS.md`
§8.
- **Acepta** «La evolución, en lista», el detalle con el período completo y los controles en dos filas cuando el ancho
  o la letra lo piden.
- **Pide** dos cambios:
  - en Progreso, una figura más compacta y más cerca de las tarjetas, sin achicar letra ni zonas de toque y apilada con
    letra grande;
  - sacar de la cabecera «se compara con [fecha]», porque cada medida puede tener otra anterior comparable. Cada
    tarjeta conserva su fecha de comparación.
- **Después pide** acercar los gráficos de las tarjetas a un ejemplo suyo. Se tomaron su jerarquía, las tres líneas de
  referencia, los puntos huecos, la toma bajo cada punto y los valores en fila. No se tomaron las tomas a la misma
  distancia (DL-118 decidió fechas reales). Detalle en §9.
- **Y pide la línea entre los puntos**, como en el ejemplo. Reemplaza la exclusión de las líneas de arriba («Lo que no
  autoriza»).
  - Se usa la regla de la lámina del website (`tramosDeLaSerie`, INV-06-176/177): solo tomas seguidas del mismo grupo
    comparable.
  - Una toma sin la medida, un hueco o un cambio de protocolo, método o unidad la cortan.
  - Cumple con B10-07 («la visualización debe conservar el hueco») y con ADV-10-PRJ-05 y 08: la línea no inventa
    puntos entre sesiones ni une tramos no comparables.
  - No hay áreas ni tendencias.
- **No pide otra APK** hasta revisar este ajuste.

## DL-119 — Recetas como preparaciones propias, catálogo de referencia USDA y método de cálculo

**Prioridad:** alta · **Documento:** REG-06-135 inciso 2 (06:4823-4831) · B-07, catálogo y anclaje (06:4228-4394) ·
jerarquía y factores de conversión (06:4554-4621) · RF-027 · **Estado:** DECIDIDA por el encargo de Dirección del
2026-10-05

**Qué pide el encargo.** El profesional crea y edita recetas con ingredientes del catálogo por identidad y versión,
porciones, preparación e imagen de referencia. Las ofrece como opciones de una comida del plan, con energía y macros
calculados desde una fuente identificada.

**Cómo se respeta el legajo.**
- Una receta es una **preparación propia del profesional**: sus recursos visuales quedan en su ámbito (REG-06-135, inciso
  2). No convierte el catálogo global en un repositorio libre.
- Los ingredientes son elementos del catálogo, con su versión. Un cambio del catálogo o de la receta no reescribe lo
  emitido: la opción del plan activado guarda la versión (REG-06-101, INV-06-115).
- No se convierten estados de preparación ni unidades. Los factores son del catálogo (06:4617-4621), y estas recetas
  pesan cada ingrediente en el estado indicado.

**Decisiones del ejecutor, reversibles:**
- **Familia de operaciones REC:** API-REC-01 a 07, extensión de BE que el 09 no tiene. Se declara en
  `docs/paquetes/WP-NUTRICION-RECETAS.md` §4.
- **Método `SUM_SOURCE_PER_100G_V1`:**
  - la suma de gramos ÷ 100 × valor cada 100 g, con aritmética exacta;
  - las kcal salen de la fuente, sin 4/4/9;
  - se redondea solo al mostrar.
  - BE no tenía un método canónico de totales, así que no hay resultados anteriores que cambiar. Cada cálculo guarda su
    método.
- **Catálogo de referencia:** ocho alimentos de USDA FoodData Central · SR Legacy (CC0), con FDC, NDB, descripción
  original, fecha de publicación y de consulta. Se siembran por migración como importación controlada, con el proveedor
  `USDA_FDC_SR_LEGACY`.
- **Fibra:** es opcional en la composición, y ausente quiere decir desconocida. Un nutriente desconocido deja el total
  «incompleto» y nombra los ingredientes que lo deben.

**Implementación (2026-10-06, rama `wp-nutricion-recetas`, ~~sin integrar~~ integrada en `main` el mismo día con #146, `d727226`).** Evidencia: `EVIDENCIA/NUTRICION-RECETAS`.
- **El cálculo:** los 11 casos del paquete dan exactos en el dominio, en la API y en la pantalla del website.
- **«Global» en el catálogo** pasó a ser lo que no tiene creador (`creado_por_id IS NULL`). Antes era
  `BE_SYNTHETIC_SEED`, y los alimentos de USDA, sembrados como `CONTROLLED_IMPORT`, no se veían.
- **La función `be_importado_con_resolucion`** exime ahora solo lo importado sin creador, que es la siembra. La importación
  de un profesional sigue exigiendo su resolución. No cambia datos.
- **En el plan:** una opción de receta es `{label, items: [], recipeVersionId}`, y la API arma los ítems de una porción.
  Las plantillas y las comidas habituales no la aceptan (422).

**Condición de cierre.** Dirección aprueba el paquete, y el 09 y el 05 incorporan las operaciones de recetas.

## DL-120 — Medios privados activados; almacenamiento en PostgreSQL en lugar de S3

**Prioridad:** alta · **Documento:** 08 §21 (08:519-531), acto `EVIDENCIA_VISUAL` (08:395) y supresión individual
(08:451) · 07 §25 (07:939-965) y 07:256 · 09v12 §24 (09v12:975-1000) · 09v9 §28 (09v9:965-984) · REG-06-133 · T-06-65 ·
**Estado:** DECIDIDA la activación por el encargo de Dirección del 2026-10-05; el almacenamiento S3 queda abierto

**Qué dice el legajo.**
- **08 §21:** la foto del asesorado es un dato C4 reforzado. Exige:
  - un almacenamiento privado;
  - una URL de lectura de 15 minutos como máximo;
  - el EXIF depurado;
  - el acceso auditado;
  - la supresión individual a pedido.
  - No se activa en el MVP sintético.
- **09v12 §24:** los medios privados quedan condicionados a su activación: `POST /me/media/upload-intents` y
  `GET /media/{mediaId}/access`.
- **07 §25:** un almacenamiento de objetos compatible con S3, nunca el disco del contenedor. No está aprovisionado, y
  Render no tiene almacenamiento de objetos disponible en general (07:256).

**Qué decidió Dirección.** El encargo del 2026-10-05 activa las imágenes de receta y las fotos de una comida diferente:
- «Reutilizá almacenamiento persistente existente»;
- «No contrates servicios ni simules persistencia remota con una carpeta efímera del despliegue».

**Cómo se implementa.**
- **Familia de operaciones MED:** API-MED-01 a 05.
  - API-MED-01 y 03 son las rutas que el 09v12 §24 nombra.
  - API-MED-02 y 04 son la subida y la lectura firmadas.
  - API-MED-05 es la supresión a pedido.
- **El almacenamiento** es la interfaz `AlmacenDeMedios`, implementada en PostgreSQL (`contenido_de_medio`, en `bytea`).
  Es la única persistencia que existe: sobrevive a un reinicio y no usa el disco del contenedor. Se elige con
  `BE_MEDIOS_ALMACEN=postgres`.
- **Garantías del 08 §21:**
  - privado: no hay ninguna clave ni URL pública;
  - URL firmadas con HMAC, de 10 minutos para subir y de 15 como máximo para leer;
  - el servidor decodifica y recodifica cada imagen sin metadatos, así que el EXIF y el GPS desaparecen;
  - cada acceso pasa por el PDP y se audita, con el acto `EVIDENCIA_VISUAL` para las fotos de ingesta;
  - la supresión a pedido borra los bytes y deja el registro.
- **Ninguna inferencia.** Una foto no agrega cantidades ni macros (09v9 §28), y no se envía a ninguna IA.

**Lo que queda abierto: S3, según el 07 §25.** Hace falta un bucket privado y sus credenciales, que es un servicio a
contratar. La interfaz queda lista para esa implementación. La base de `test` es gratuita, tiene 1 GB y vence antes de la
entrega (QUE-FALTA §1).

**Implementación (2026-10-06, ~~sin integrar~~ integrada en `main` el mismo día con #146, `d727226`).**
- **El acto `EVIDENCIA_VISUAL` (08:395)** es una etiqueta de auditoría, y no una fila de `acto_registrable`:
  - cada acceso a una foto de comida queda en el registro de auditoría y en la decisión del PDP, con ese recurso;
  - un acto registrable exigiría una versión de texto en el catálogo de textos, y no hay un texto que la persona acepte.
  - **A ratificar.**
- **La lectura (API-MED-04)** responde `Cross-Origin-Resource-Policy: cross-origin` solo en esa ruta, y sin caché.
  - La ruta firmada es la autorización, y vence en 15 minutos como máximo.
  - El website la descarga con CORS y la muestra como data URL, porque la CSP admite solo `img-src 'self' data:`.
- **La persistencia:** después de reiniciar la API, las imágenes se leen con el mismo SHA-256. Está probado en la
  integración y en el recorrido local.
- **Para la prueba remota, en el ambiente `test`,** no falta ningún servicio: con `BE_MEDIOS_ALMACEN=postgres`, que es el
  valor por defecto, las imágenes van a la misma base.
- **La APK nueva suma permisos:** CAMERA y, hasta Android 12, los de almacenamiento, que vienen de `expo-image-picker`.
  RECORD_AUDIO queda bloqueado.

**Decisión operativa del 2026-10-06 (encargo de Dirección).** Para la demostración sigue PostgreSQL con
`AlmacenDeMedios`, sin contratar S3.

**El almacenamiento, tal como queda:**

| Tema | Cómo es | Lo que no cubre |
|---|---|---|
| **Límites** | Se reciben hasta 10 MB y de 64 a 8000 px por lado, con un máximo de 40 megapíxeles. Se guarda un JPEG de calidad 82 y 1600 px como máximo, de unos 150 a 400 KB por imagen. Una comida diferente lleva hasta 3 fotos. La base de `test` es del plan gratuito, con 1 GB para todo | No hay cuota por persona |
| **Respaldo** | El que tenga la base. BE no hace copias aparte de los medios | No está verificado que el plan gratuito de `test` tenga respaldo. El régimen del 08 §18 no está cubierto en la demo |
| **Retención** | Los medios duran lo que dure su base. Una intención que nunca se subió queda `PENDIENTE`, sin bytes | No hay una tarea que limpie los pendientes viejos |
| **Borrado autorizado** | API-MED-05: el titular suprime una foto propia de comida. Se borran los bytes, queda el registro con su momento y motivo, y la supresión se anota en el registro de supresiones | Retirar la imagen de una receta no borra el medio: queda la historia |
| **Cambiar de proveedor** | Se implementa `AlmacenDeMedios` (guardar, leer, suprimir) para S3, se agrega el valor a `BE_MEDIOS_ALMACEN` y se copian los bytes de `contenido_de_medio` con su `mediaId`. Las rutas firmadas, el PDP y la auditoría no cambian | Hace falta un bucket privado y sus credenciales: un servicio a contratar |

**Lo que el reinicio local no prueba:** disponibilidad, respaldo ni persistencia en el despliegue remoto. Nada de esto se
desplegó.

**Bloqueo remoto, independiente del código.** `be-db-test` vence cerca del 2026-10-18 (`docs/DESPLIEGUE.md`), y la
entrega es el 2026-10-20. Seguir con esa base después de esa fecha exige una decisión de servicio de Dirección: pasarla a
un plan pago o recrearla. No se recreó nada ni se pagó nada.

**Pendiente normativo aislado: el acto `EVIDENCIA_VISUAL`.**
- Lo que pide el 08 (§12.4, tabla de actos):
  - es un acto de información destacada por categoría, dentro del alcance B2 (B2 reforzado);
  - es obligatorio para subir y ver fotos (§21), es revocable y exige la evidencia de §12.2;
  - no es un consentimiento por foto (§21.3).
- Lo que hay hoy:
  - BE no tiene un texto versionado de esa información, y no se inventa un acto ni una aceptación;
  - la APK muestra la información en el momento de la subida: «La foto es privada: la ven vos y el profesional que te
    acompaña en Nutrición.»;
  - cada acceso a una foto de comida queda auditado como `EVIDENCIA_VISUAL`, con el PDP de vínculo, B2 y A3.
- Para activar la función con personas reales faltan:
  - el texto aprobado por Dirección, con validación jurídica;
  - su registro como acto, con la evidencia de §12.2;
  - que MED-01 y MED-03 lo exijan.
- Esto no frena el resto del trabajo: la demo es sintética, como todo el MVP.

**Precierre del 2026-10-06 (§6).** El pendiente normativo tiene una propuesta, sin activar: el texto versionado, el acto
con la evidencia del 08 §12.2 y su mapeo a MED-01 y MED-03 están en DL-125. Mientras la exigencia siga apagada, todo queda
como se describe arriba.

**Respaldo y restauración, probados en local** (precierre, §6; `docs/propuestas/CONTINUIDAD-BASE-DE-TEST_2026-10-06.md`).
- Un respaldo de una base con el esquema de hoy no se restauraba de una vez: `pg_restore` carga los datos con la ruta de
  búsqueda vacía, y el CHECK de finalidad llama a `be_finalidad_de_alcance`, que nombraba el tipo sin esquema. La
  migración `20261006150000_funcion_de_finalidad_restaurable` lo corrige; para un respaldo anterior, se restaura por
  secciones.
- Las imágenes vuelven con la misma huella, y una base restaurada como la de `test` se migra hasta el head y la API
  queda lista contra ella (`EVIDENCIA/ENTRENAMIENTO-SERIES/resultados/09` y `11`).

**Condición de cierre.** Dirección decide entre seguir en PostgreSQL y contratar un almacenamiento S3, y aprueba el texto
del acto `EVIDENCIA_VISUAL` (DL-125). El 08 registra la activación.

## DL-121 — Registro v2 de comidas: estado de las cantidades, anulación y rectificación del titular

**Prioridad:** alta · **Documento:** DL-049 (clave de unicidad) · DL-050 (corrección prescripta) · 06:1422-1462
(corrección, vista efectiva y anulación propia del área, inciso 4) · CONS:564-630 · 09v7 T19 y T20 · **Estado:** DECIDIDA
por el encargo de Dirección del 2026-10-05

**Qué pide el encargo.**
- «Comí esta opción» con las cantidades consumidas opcionales y explícitas, y «Comí las porciones del plan» como una
  confirmación que empieza desmarcada.
- Vacío no es cero.
- Idempotencia ante un doble toque.
- «Completar o corregir».
- «Deshacer registro» con un efecto real y auditable, sin un borrado silencioso.

**Cómo se implementa.**
- **Familia de operaciones ING:** API-ING-01 a 06, en endpoints nuevos. Las APK instaladas validan con esquemas
  estrictos, así que API-NUT-14, 15, 16 y 16-LISTA no cambian de forma (09v7 T19 declara compatible un endpoint nuevo).
- **El estado de las cantidades** es uno de tres: `SIN_CONFIRMAR`, `PORCIONES_DEL_PLAN` o `INFORMADAS`, con «no lo comí»
  por ingrediente. Lo previsto nunca se convierte en consumido.
- **La anulación** (`anulacion_de_ingesta`) y **la rectificación de cantidades** (`rectificacion_de_cantidades`) son de
  solo agregar: la ingesta original no se modifica. La vista efectiva sale de la cadena (06:1422-1462).
- **La clave natural de DL-049** suma una secuencia: (versión, fecha, comida, secuencia). Sigue habiendo una sola ingesta
  efectiva por comida y día, y después de deshacer se puede volver a registrar.
- **Lo anulado deja de contar** en «Hoy», el contraste, la revisión, la cartera y el tablero, y no se devuelve por las
  rutas que lee la APK instalada.

**Implementación (2026-10-06, ~~sin integrar~~ integrada en `main` el mismo día con #146, `d727226`).**
- **Una comida diferente registrada en una comida del plan ocupa esa comida:** hay un registro efectivo por comida y día,
  de cualquier clase. Agregar algo más exige deshacer y volver a registrar.
  - En el contraste y en la revisión, esa comida diferente sigue **fuera de la prescripción**: no marca la comida
    prescripta como realizada (CONS:599-612).
  - El website lo explica en el detalle del registro.
  - **A ratificar por Dirección.**
- **Lo anulado deja de contar** también en dos lugares que no estaban en la lista: API-NUT-21 responde 404, y la revisión
  (API-NUT-18) no lo acepta como evidencia.
- **La forma v1** (lo que lee la APK instalada) usa la vista efectiva:
  - las porciones del plan confirmadas, o lo informado;
  - «no lo comí» y lo desconocido no aparecen, porque esa forma exige una cantidad positiva;
  - una comida diferente con solo foto se proyecta con `description: null`.
- **La APK nueva** manda una foto por comida diferente, aunque el contrato admite tres.
- **Decisión del 2026-10-06, ya implementada en el contraste:** haber registrado otra comida no es haber seguido la opción
  prescrita.
  - API-NUT-17 suma, por comida, `differentMealExecutionIds`: las comidas diferentes registradas en su contexto. La
    comida sigue `NO_DATA`, sin opción, y las comidas diferentes siguen en `outsidePrescription`.
  - El website dice los dos hechos, «Sin opción del plan registrada» y «Comida diferente registrada», y en «Fuera del
    plan» nombra la comida («Registrada en “Cena”»).
  - No se tocó ningún consumo ni registro histórico.

**Condición de cierre.** Dirección aprueba el paquete, y el 05 y el 09 incorporan estas operaciones.

## DL-122 — Objetivos efectivos por serie

**Prioridad:** alta · **Documento:** REG-06-111 (unidad y significado identificables) · REG-06-112 (instantánea) ·
REG-06-128 (dos criterios que se excluyen) · 09v10 §5-§6 · PF03-D-2 (descanso con semántica) · DL-105 (incremento 1) ·
**Estado:** DECIDIDA por el encargo de Dirección del 2026-10-06

**Qué pasa hoy.**
- Las repeticiones son por serie, pero el RIR objetivo y la carga sugerida son de la prescripción completa.
- El descanso solo existe como parámetro libre.
- No hay una forma de que una serie herede, sobrescriba o quite un objetivo.

**Qué pide el encargo.**
- Objetivos distintos por serie (repeticiones exactas o en rango, RIR, carga con unidad y descanso).
- La herencia, la sobrescritura y la quita explícita, definidas en el contrato y probadas.
- Que la vista previa web y el teléfono resuelvan el mismo objetivo efectivo, sin reinterpretar en silencio a los
  clientes viejos.

**Cómo se implementa** (`docs/paquetes/WP-ENTRENAMIENTO-SERIES.md` §3).
- **Campos nuevos.**
  - En la serie, `rir`, `suggestedLoad` y `restSeconds`, con tres estados: ausente hereda, `null` quita y un
    valor sobrescribe.
  - En la prescripción, `restSeconds`, `loadBasis` y `repetitionBasis`.
- **Una sola resolución,** `objetivosEfectivos`, para la API, la web y la APK.
- **El RIR por serie** existe solo con criterio RIR, de 0 a 10. El %RM rige para todas las series.
- **Lecturas nuevas:** API-SER-01 (profesional) y API-SER-02 (titular). API-TRN-09, 14 y siguientes no cambian de
  forma: están congeladas por prueba.

**Para decidir.** La APK 0.13.2 lee la prescripción con su forma vieja: si el profesional sobrescribe por serie, esa APK
muestra el valor general de la prescripción. El editor lo avisa.
- **A.** Exigir la APK nueva (versión mínima comunicada) antes de usar objetivos por serie con personas.
- **B.** Negociar por capacidad: la APK declara su versión y la web solo habilita la edición por serie para
  asesorados con la APK nueva. Es una decisión transversal (PF03-D-5 C).

**Recomendación del ejecutor:** A para la entrega, porque hoy no hay asesorados reales. B si el producto crece.

**Lo que decidió el precierre del 2026-10-06 (§2).** «Un aviso solo al entrenador no alcanza»: un cliente que no puede
interpretar el plan nunca muestra los valores generales como objetivos efectivos. Las APK instaladas no muestran textos del
servidor, así que no se les puede pedir «Actualizá BE»: se impide activar y entregar el plan incompatible, y se le explica
al profesional. Sin inventar un versionCode futuro ni usar una versión mínima como única anotación.
- **La capacidad la declara el cliente:** `X-BE-Capabilities: training-set-targets-1`. La APK nueva la manda en cada
  pedido; la 0.13.2 y las dos candidatas no mandan nada, y se las trata igual. Cuando el titular lee API-TRN-14 o API-SER-02
  con la capacidad, queda registrada (`capacidad_de_cliente_declarada`, de mejor esfuerzo y a lo sumo una vez por hora).
- **Activar (API-TRN-12):** un plan con objetivos distintos por serie (RIR o carga distintos de los generales), sin ese
  registro del titular, es 409 `CLIENT_CAPABILITY_REQUIRED`. API-SER-01 informa `setTargetsDelivery`, y el editor del
  website dice antes por qué no se puede y qué hacer; el botón queda deshabilitado con el motivo asociado.
- **Entregar:** sin la capacidad en el pedido, API-TRN-14 y su período responden `NOT_AVAILABLE` sin plan ni ocurrencias,
  una forma que esas APK ya validan; API-TRN-09 y TRN-15 dan el 404 de lo inexistente. El motivo queda en la auditoría.
  Lo que ve la 0.13.2 (y las candidatas): «Tu plan de entrenamiento no está disponible en este momento.», con «Ir a
  Vínculos» (`be-apk-0.13.2:apps/mobile/src/pantallas/entrenamiento.tsx:132`).
- **No cambian** los planes compatibles, la vista del profesional ni lo registrado.
- **Probado:** integración (`compatibilidad-de-clientes`, `entrenamiento-por-serie`, `contrato`) y el recorrido local
  (`EVIDENCIA/ENTRENAMIENTO-SERIES/resultados/01` y `02`).
- **Límites:** el registro no vence (quien usó una vez la APK nueva queda habilitado; si vuelve a una vieja, la entrega
  retenida lo cubre). El «Ir a Vínculos» de la APK vieja no es la causa real; es lo único que esa versión sabe mostrar.

**Condición de cierre.** Dirección aprueba el paquete y la negociación por capacidad; el 05 y el 09 incorporan las
operaciones SER, la cabecera y el 409.

## DL-123 — Imagen del ejercicio con licencia, procedencia y revisión técnica

**Prioridad:** alta · **Documento:** REG-06-134 (recurso versionado, con autoría y licencia obligatoria), 135 (uno
curado vigente en el catálogo global; los propios, en su ámbito) y 136 · 09v10 §9 (`provenance`; sin licencia se
rechaza) · DL-120 (medios privados) · **Estado:** DECIDIDA por el encargo de Dirección del 2026-10-06

**Qué pasa hoy.** El contrato del recurso didáctico existe, pero:
- la API devuelve siempre una lista vacía;
- crear un ejercicio con recursos da 422;
- no hay tabla ni finalidad de medio para ejercicios.

**Cómo se implementa** (`WP-ENTRENAMIENTO-SERIES.md` §4).
- **Medio.** Finalidad `EXERCISE_REFERENCE`, que sube un profesional de Entrenamiento. Se reusa la infraestructura de
  DL-120.
- **Asociación.** Es de solo agregar, al ejercicio propio y a su versión, por identidad y nunca por nombre.
  - Reemplazar es asociar de nuevo y retirar es un registro más. El medio no se borra.
  - Familia EJE: API-EJE-01 a 03.
- **Licencia.** Es obligatoria y nunca tiene un valor por defecto: sin licencia externa, con sus términos de uso, o una
  externa identificada.
  - Las imágenes de IA de la demostración van sin licencia externa, con el uso de `CATALOGO.json`. No se declaran CC0.
- **Revisión técnica.** Hay un estado: pendiente o revisada por el profesional. La UI dice que la imagen ilustra y no
  certifica la técnica.
- **Quién la ve:** el profesional dueño y el asesorado con un plan activado de ese profesional que la incluye, con
  acceso de Entrenamiento vigente.
- **Historia.** Una sesión registrada muestra la imagen vigente al registrar. Si el medio falta, se muestra un ícono de
  respaldo y se conserva su identidad.

**Para decidir o anotar.**
- API-TRN-13 sigue devolviendo `didacticResources` vacío. Poblarlo exige decidir qué identifica `resourceId` frente
  a la asociación; no hace falta para el encargo.
- Las imágenes del catálogo global sembrado (REG-06-135) quedan fuera: aquí solo hay imágenes de ejercicios propios.
- La imagen se resuelve por la identidad del ejercicio y lleva la versión a la que se asoció. Hoy coincide con la
  prescripta, porque no hay una API para versionar ejercicios; si la hubiera, habría que decidir si se filtra por versión.
- Asociar o retirar una imagen no suma un tipo de evento de entrenamiento: el registro es la propia tabla, de solo
  agregar, con autor, momento y procedencia. Si Dirección lo quiere también como evento (como las recetas), es otra
  migración de enum.

**Condición de cierre.** Dirección aprueba el paquete; el 05 y el 09 incorporan la familia EJE y la finalidad nueva.

## DL-124 — Tiempos de la sesión como eventos con calidad

**Prioridad:** alta · **Documento:** REG-06-130, 131 (registro y condición de la sesión) · paquete de Dirección del
2026-10-06 (`DECISIONES_Y_TIEMPOS.md`, `casos_tiempos.json`) · **Estado:** DECIDIDA por el encargo de Dirección del
2026-10-06

**Qué pasa hoy.** No hay campos, tablas ni endpoints para medir la sesión, las pausas, los descansos ni las series. La
APK no tiene cronómetro ni guarda nada localmente.

**Cómo se implementa** (`WP-ENTRENAMIENTO-SERIES.md` §5).
- **Eventos idempotentes** colgados del borrador de ejecución, con:
  - identificador de cliente;
  - corrida;
  - secuencia causal;
  - reloj civil y monotónico con su ancla;
  - origen del instante.
- **Reglas, iguales en la API y en la APK** (`aplicarEventos`).
  - Una sola sesión en curso.
  - A lo sumo una medición abierta.
  - Nada se mide en pausa.
  - Un duplicado no suma, y el mismo identificador con otro contenido es un conflicto.
- **Cálculo** (`calcularTiempos`).
  - Transcurrido, pausas, sin pausas, por ejercicio y sin ejercicio, sobre una sola línea de tiempo.
  - Descansos con su recomendado histórico y la diferencia sin juicio, y series cronometradas.
  - Cada tiempo es medido, estimado, incompleto o sin dato.
  - Nunca se cierra nada a la hora de reabrir.
- **Familia TIE:** API-TIE-01 a 04.

**Límite técnico declarado.** El reloj monotónico que lee la app en Android no avanza mientras el teléfono duerme.
- Si el reloj civil se adelanta más de 2 s, la duración se informa con el civil y como estimada.
- Si el civil retrocede, el monotónico sigue valiendo.
- La verificación con la pantalla bloqueada, la muerte del proceso y el cambio de hora queda pendiente del teléfono.

**Para decidir o anotar.**
- **Datos de la sesión en el teléfono.** Están en AsyncStorage, como pide el encargo, sin cifrar, y podrían entrar en el
  respaldo automático de Android. Dirección decide si se cifran o si se excluyen del respaldo.
- **Una corrida huérfana siempre se puede cerrar.** Es una sesión empezada cuyo profesional perdió el acceso antes de
  que terminara, y bloquearía para siempre cualquier sesión nueva del titular. Por eso:
  - API-TIE-04 la muestra al titular como su propia historia, con su A3;
  - API-TIE-01 acepta sin el acceso del profesional un pedido que solo la deja incompleta.

  No se afirma cuándo terminó.
- Corregir un evento de tiempo no está en el alcance: los tiempos son lo que se marcó, con su calidad.
- Una serie declarada «no realizada» sigue en DL-106.

**Precierre del 2026-10-06 (§1, §3 y §4).**
- **El guardado en el teléfono es honesto** (§1). Cinco estados: en memoria, escritura pendiente, guardado en el teléfono,
  enviado y falla recuperable. «Guardada en el teléfono» se dice recién cuando la escritura terminó bien. Un error de lectura
  o un JSON inválido no es «no hay nada»: lo leído no se pisa, se aparta para recuperarlo y se ofrece reintentar. La falla
  anterior está reproducida contra `58567ec` (`EVIDENCIA/ENTRENAMIENTO-SERIES/resultados/07`).
- **Cifrado y fuera del respaldo** (§4). Lo guardado va cifrado con AES-256-GCM (`expo-crypto`), con una clave por cuenta en
  el almacén seguro; lo anterior en claro se migra sin pérdida, y sin la clave el dato queda apartado, no borrado. Los
  borradores y eventos no entran en el respaldo automático ni en la transferencia entre teléfonos
  (`fullBackupContent` hasta Android 11 y `dataExtractionRules` desde el 12), igual que las credenciales. **Corrección:**
  el texto anterior decía «en AsyncStorage, como pide el encargo»; el encargo no pedía guardarlo sin cifrar.
- **El reloj desde el arranque** (§3). Cada instante dice su base: `ELAPSED_SINCE_BOOT` (el módulo nativo
  `reloj-del-sistema`, con `SystemClock.elapsedRealtime()`, que sigue contando mientras el teléfono duerme, y el número de
  arranque como ancla) o `PROCESS_MONOTONIC` (el navegador o una app sin el módulo). Las bases no se mezclan, y la
  tolerancia de 2 s se aplica solo a la del proceso. Cambiar la hora civil no cambia una duración medida. La recuperación
  sigue siendo explícita: un reloj desde el arranque no dice cuándo terminó una serie abandonada.
- **Probado en local:** el recorrido con las dos bases y anclas del propio recorrido (proceso: 203 408 ms estimados; arranque:
  216 293 ms medidos; los dos a 0 ms de lo esperado), sin eventos repetidos ni duraciones absurdas
  (`EVIDENCIA/ENTRENAMIENTO-SERIES/resultados/03`). El Kotlin del módulo compila contra android-36 y expo-modules-core
  57.0.18 sin Gradle (`resultados/08`).
- **Pendiente en Android, sin darlo por aprobado:** pantalla bloqueada, descarte de la actividad, cierre desde recientes,
  muerte del proceso, reinicio del teléfono, cambio de hora, respaldo excluido (`EVIDENCIA/ENTRENAMIENTO-SERIES/LEEME.md`).

**Condición de cierre.** Dirección aprueba el paquete; el 05 y el 09 incorporan la familia TIE y la base del reloj; la
prueba en el teléfono cubre los casos de Android.

## DL-125 — EVIDENCIA_VISUAL: el texto propuesto, el acto y lo que exigen MED-01 y MED-03

**Prioridad:** alta · **Documento:** 08 §12.2 (evidencia de cada acto) · 08 §12.4 (08:386, 08:395: `EVIDENCIA_VISUAL`,
«información destacada por categoría, dentro del alcance», B2 reforzado, obligatorio para subir y ver fotos, revocable) ·
08 §13 (revocación) · 08 §21 (fotos) · 08:451 (supresión individual) · DL-120 · DL-116 (identificadores del 09) ·
**Estado:** PROPUESTA del precierre del 2026-10-06, sin activar

**Qué pasaba.** El acto era solo una etiqueta de auditoría (DL-120): no había un texto versionado que la persona leyera,
ni un registro con la evidencia del 08 §12.2, y MED-01 y MED-03 no lo exigían.

**Qué pidió el encargo.** «Preparar el texto versionado propuesto, el flujo de aceptación/revocación y su mapeo a
MED-01/MED-03 según el canon. Dejar visible el punto de aprobación pendiente; no insertar aceptaciones de personas reales
ni declarar validación jurídica. En pruebas, usar cuentas y actos sintéticos explícitos.»

**Cómo se implementa.**
- **El texto** (`evidencia-visual-2026-10-propuesta`, tipo de texto nuevo, en el catálogo y en la base): dice que es una
  propuesta pendiente de aprobación de Dirección y de validación jurídica, y cada afirmación es lo que hace la
  implementación (08 §21: opcional, privada, quién la ve, acceso de 15 minutos con su registro, metadatos quitados, sin IA,
  borrado de cada foto y revocación). La API lo informa con `textApproval: 'PENDING_APPROVAL'` y la APK lo muestra.
- **El acto** es un `acto_registrable` por alcance de Nutrición del titular, con versión y hash, finalidad del alcance,
  superficie, actor, autoría y procedencia. La base exige que el alcance sea de Nutrición y del titular, la versión de su
  tipo, uno vigente por alcance, la evidencia inmutable y solo VIGENTE → REVOCADO.
- **Operaciones, en una familia propia de BE (EVI):** el 09 no las define, y tomar números de la familia CON repetiría el
  problema de DL-116. Tienen la forma de CON-01, 02, 07 y 08: requisito (API-EVI-01), registrar con la versión mostrada
  (API-EVI-02), los propios (API-EVI-03) y revocar (API-EVI-04). Registrar pide el vínculo aceptado y su B2 vigente.
- **El mapeo, solo con `BE_EVIDENCIA_VISUAL_EXIGIDA=true`** (por defecto `false`, también en `render.yaml`):
  - **MED-01** (foto de una comida): sin plan de Nutrición vigente, 422 `ACTIVE_PLAN_REQUIRED`; sin el acto del vínculo
    del plan, 403 `VISUAL_EVIDENCE_ACT_REQUIRED` con el vínculo y la versión a mostrar;
  - **MED-03:** el profesional ve una foto solo con el acto vigente; si no, el mismo 404, con la decisión denegada en la
    dimensión del consentimiento. El titular ve las suyas siempre.
  - La imagen de una receta y la de un ejercicio no cambian.
- **La APK:** el texto entero en el momento de la subida, con «Ahora no» igual de visible (la foto y lo escrito siguen, y
  se puede guardar sin la foto); «Fotos de tus comidas» en Privacidad, con la revocación; y «Borrar esta foto» en el
  registro de una comida (API-MED-05 existía sin pantalla, y el texto lo promete).
- **Revocar** corta en la operación siguiente las fotos nuevas para ese profesional y su acceso a las fotos. No borra
  fotos ni registros.

**Probado.** Dominio (el texto contra el 08 §21, contratos, operaciones y cliente HTTP), integración con cuentas y actos
sintéticos (`evidencia-visual` 10/10 y el bloque de `contrato`, con una app con la exigencia) y renders de la APK
(`EVIDENCIA/ENTRENAMIENTO-SERIES/capturas-apk-navegador/22` a `25`). No hay ninguna aceptación de una persona real.

**Límites.**
- Con la exigencia activa, el profesional sin el acto ve en el registro que hay fotos, pero no puede abrirlas (el 404 no
  dice por qué).
- Una versión nueva del texto no invalida los actos de la anterior: siguen vigentes hasta que se revoquen, como B2.
- Cerrar la cuenta no revoca el acto (tampoco el A3): la cuenta cerrada no opera.

**Punto de aprobación pendiente.**
1. Dirección aprueba el texto, con la validación jurídica; la versión aprobada entra como sucesora, con otro id.
2. Dirección decide activar `BE_EVIDENCIA_VISUAL_EXIGIDA` (en `test`, aun con cuentas sintéticas, es una decisión suya).
3. El 08 registra la activación, y el 05 y el 09 incorporan la familia EVI.

**Condición de cierre.** Los tres pasos anteriores.

## DL-126 — «Analizar» con hasta tres métricas sobre API-PRJ-01: tres de las ocho proyecciones tienen derivación

**Prioridad:** alta · **Documento:** 09 v0.11 §18-§23 (`ProjectionKey`, API-PRJ-01, estados longitudinales y vista
parcial) · B10-09 §15-§28 · 11A TEST-PRJ-001 a 010 · encargo del 2026-10-08, §8 a §13 · **Estado:** PROPUESTA, ~~sin
integrar~~ integrada en `main` el 2026-10-16 (`wp-dashboard-profesional`, #153, `97b9da7`)

**Qué dice el legajo.**
- El 09 cierra la taxonomía en ocho proyecciones y pide que `result` sea una unión discriminada por clave.
- Cada proyección se produce solo «si existe especificación de derivación trazable» (09 v0.11 §20.1). El 09 no fija qué
  es una marca personal ni el volumen efectivo, y deja la ponderación por zonas a una especificación futura.
- 11A TEST-PRJ-001 pide «catálogo = 8/8, 0 extra».

**Qué pide el encargo.**
- Una pantalla «Analizar» con hasta tres métricas, tres modos de lectura, presets por pregunta profesional, comparación de
  períodos y vistas guardadas.
- Un diccionario versionado de métricas que clasifique cada una como disponible, derivable, incompleta o futura.
- No inventar valores ni pantallas aparentemente operativas.

**Por qué no tal cual.** Cinco claves dependen de especificaciones que BE no tiene:
- el volumen de carga externa con todas las bases de carga;
- el mapeo de zonas musculares;
- el umbral del profesional;
- la definición de una marca.
Producirlas sería inventar.

**Opciones.**
- **A.** API-PRJ-01 con las 8 claves en el contrato (8/8, ninguna extra).
  - Se derivan las tres que tienen un cálculo canónico en el dominio:
    - `NUTRITION_PRESCRIBED_VS_RECORDED`, con `calcularNutrientes`, sumando lo conocido y declarando lo que falta;
    - `TRAINING_PROGRESSION_BY_EXERCISE`, con `comparacion-de-entrenamiento`;
    - `ANTHROPOMETRY_LONGITUDINAL`, con `construirSerie` de ANT-06.
  - Las otras cinco responden `INSUFFICIENT_INFORMATION` con `SPECIFICATION_PENDING`.
  - Las métricas de «Analizar» son vistas de esas tres claves, descritas en un diccionario versionado.
- **B.** Una operación nueva de BE, «serie de una métrica», paralela a PRJ-01. Duplica el contrato del 09 e introduce un
  modelo canónico paralelo, que el encargo pide evitar.

**Provisorio en código.** A.

**Decisiones reversibles que toma esta propuesta:**
- La semana va de lunes a domingo en la zona civil del asesorado, y una semana parcial se marca.
- El período admite hasta 366 días.
- La media semanal de nutrición es sobre los días con cantidades, con el denominador visible. No hay día «completo»: BE
  no tiene ese mecanismo.
- El RIR es ordinal y se resume con la mediana.
- Carga, repeticiones y RIR se comparan **serie del mismo número contra serie del mismo número**, sesión por sesión, sin
  mezclar kg con lb ni ejercicios distintos. No existe «la serie más pesada»: el 09 prohíbe máximos, sumas y promedios
  entre series (09v10:1285-1295). Ninguna carga se llama 1RM ni marca.
- Si el profesional ve al asesorado por otro alcance pero no por el de la clave pedida, la respuesta es 200 con
  `NOT_AVAILABLE_TO_VIEW`, sin datos ni conteos (09 v0.11 §22: el dominio es legítimo de nombrar). Sin ningún alcance
  permitido, 404 idéntico a un asesorado inexistente.
- Cada clave acepta solo sus filtros; los demás son 400 `NOT_APPLICABLE_QUERY_PARAMETER`. La validación corre en el
  guard, antes del PDP, y por eso recibe también la clave de la ruta (`pdp.guard.ts`).
- El 09 declara `SESSION_MFA`; se implementa como `SESSION`, igual que en el resto de la demo sintética (DL-088 #17).
- **Antropometría: todas las tomas.** La proyección conserva cada toma, también dos el mismo día (encargo §12), con
  `construirSerieDeTomas`. API-ANT-06 no cambia: sigue con un punto por día, la primera toma vigente de su checkpoint
  (REG-06-165). Es una diferencia declarada entre las dos lecturas, no una corrección de ANT-06.
- **Escalones del requerimiento:** una versión del objetivo rige hasta su `vigenteHasta` o hasta que empieza su
  sucesora, lo primero. Las versiones son de solo agregar y una reemplazada conserva `vigenteHasta` vacío: sin este corte,
  dos escalones se superpondrían.

**Correcciones de la revisión independiente del head fbeb256 de #153** (decisiones técnicas ya resueltas):
- **Resúmenes sobre observaciones, en el rango exacto (hallazgo 2).** El resumen de un período, la comparación de dos
  períodos y la referencia del cambio relativo se calculan sobre las observaciones de la métrica (el día en nutrición,
  la sesión en entrenamiento, la toma en antropometría; `granoDeObservacion`), nunca sobre puntos agrupados por semana.
  La semana es un grano de dibujo. Con el gráfico por semana, el website pide además la serie de observaciones: una
  segunda lectura de API-PRJ-01, con el mismo PDP. Recibir una serie agrupada en esas funciones es un error de
  programación y falla en voz alta (`exigirObservaciones`).
  - Reproducción de la revisión: del 7 al 20 de septiembre de 2026, con un día de 1.000 kcal la primera semana y siete
    de 2.000 la segunda. Ahora da 1.875 kcal (n = 8); con puntos semanales daba 1.500. Del 16 al 20 da 2.000 (n = 5);
    antes, «sin valor».
  - Ponderar semanas no alcanza: un rango que corta una semana no se puede recortar.
- **Referencia explícita, separada del zoom (hallazgo 3).** La referencia es `{kind: 'FIRST_DAYS', days}` (los
  primeros N días del período leído) o `{kind: 'RANGE', start, end}` (`ReferenciaDelCambioSchema`).
  - Se calcula con `referenciaElegida`, que no recibe el intervalo visible: acercar, alejar o restablecer el gráfico no
    la puede mover.
  - Cambia solo con «Aplicar», en un editor que también deja copiar el intervalo visible como rango (y aun así hay que
    aplicarlo).
  - Queda en la URL (`ref=N` o `ref=AAAA-MM-DD_AAAA-MM-DD`), en pantalla (texto y banda «Referencia») y en las vistas
    guardadas. `reference` reemplaza a `referenceDays` en la configuración de DL-128; la rama nunca se publicó, así que
    no hay vistas viejas que migrar.
  - Un rango que no cae entero en el período leído no se calcula (`FUERA_DEL_PERIODO`).
- **Clase del dato antropométrico (hallazgo 5).** Cada punto lleva `dataClass`: `MEASURED`, `REPORTED` o `DERIVED`
  (`null` fuera de antropometría).
  - El gráfico dibuja con contorno cortado lo reportado por la persona y con un punto adentro lo calculado por un
    método.
  - La lectura, la tabla, el resumen en texto y el CSV (columna «Clase de dato») lo dicen en palabras, con las de la
    pestaña de Antropometría: «Medido», «Reportado por la persona, no medido» y «Calculado por un método
    (estimación)».
- **La exportación pregunta con el acceso de ahora.** Antes de armar el CSV se vuelve a leer cada serie. Lo que ya no
  está disponible no entra, se dice por qué y la pantalla se vuelve a pedir. Lo mismo pasa al abrir el origen de un
  punto: si el PDP ya no lo deja leer, el panel no repite el valor y los gráficos se vuelven a pedir.

**Condición de cierre.**
1. Dirección aprueba el diccionario.
2. El 09 incorpora la forma de los tres resultados.
3. Las especificaciones de las otras cinco claves se definen, o se declaran fuera del alcance de la entrega.

## DL-127 — API-DSH-04 en BE: fuentes, forma de la entrada y filtros que el 09 no fija

**Prioridad:** alta · **Documento:** 09 v0.11 §16 (09v11:964-1010) · B10-08 §11-§12 · 06 T-06-24 · DL-054 · DL-116 ·
**Estado:** PROPUESTA, ~~sin integrar~~ integrada en `main` el 2026-10-16 (`wp-dashboard-profesional`, #153, `97b9da7`)

**Qué dice el legajo.**
- La entrada tiene `timelineEntryId`, `domain`, `eventType`, `source`, `occurredAt`, `recordedAt`, `author`,
  `provenance` y `relations`.
- `occurredAt` y `recordedAt` son independientes; si uno falta, no se copia el otro.
- Solo hay relaciones reconstruibles (plan → ejecución, original → corrección, revisión → acción).
- Los filtros son `domain`, `type`, `periodStart` y `periodEnd`.

**Qué falta en el 09.**
- De qué fuentes sale cada tipo de evento.
- Cómo se representa un hecho que solo tiene fecha.
- Cómo se ordenan los empates y cómo se pagina de forma estable.
- Si hay búsqueda.
- Los filtros que pide el encargo: estado, calidad, versión de plan, ejercicio y texto.

**Opciones.**
- **A.**
  - **Fuentes:** las tablas fuente de cada dominio, acotadas al profesional y a los alcances que el PDP permitió, y los
    eventos de proceso persistidos (cumple la condición de cierre de DL-054 en esta parte).
  - **Unidad de la entrada:** una por registro, sesión, toma, activación, revisión o hecho de proceso; nunca una por
    ítem ni por evento técnico del cronómetro.
  - **Fecha sin hora:** `occurredDate` acompaña a `occurredAt`, que es `null` cuando el hecho no tiene hora.
  - **Orden y paginación:** fecha del hecho descendente, después `recordedAt` y el identificador, con un cursor opaco.
  - **Extensiones de BE**, declaradas: `state`, `quality`, `planVersionId`, `exerciseId` y la búsqueda de texto, que
    recorre el período completo del conjunto autorizado y viaja en el cuerpo de API-DSH-04-BUSQUEDA (ver abajo).
  - **Rectificaciones y anulaciones:** son relaciones de la entrada original, no entradas de consumo nuevas.
- **B.** Implementar solo los filtros del 09 y dejar la búsqueda y los filtros avanzados para después.

**Provisorio en código.** A.

**Decisiones de la implementación** (reversibles):
- **Actos que BE registra en el momento** (activar un plan, registrar una revisión, abrir o cerrar un seguimiento): la
  fuente guarda la ocurrencia y el registro, y son el mismo instante. No es copiar uno en el otro. Si una fila vieja no
  tiene ocurrencia, va `null` y la fecha civil del registro se usa solo para ordenar.
- **Relaciones:** sucesión de versiones, ejecución de una versión del plan, rectificación, anulación, corrección,
  medición corregida o anulada y `REVIEW_APPLIED` (la versión del plan que nació de una revisión: «revisión → acción»
  del 09).
- **Bandas de vigencia:** `to` es el día del corte (activación de la sucesora o cierre del seguimiento), que ya es de la
  siguiente. Una activación no es ejecución y la fecha de creación no es vigencia.
- **Límite de página:** 20 por defecto y 50 como máximo, como el resto de las listas.
- **`periodCounts`:** la respuesta suma los conteos del período (por tipo de evento, por rasgo de calidad y cargas
  tardías) del conjunto autorizado, antes de los filtros. Sale de la misma lectura, así que no revela nada que la
  lectura no muestre; evita que el Resumen pida una página por cada conteo (presupuesto de rendimiento, PRO-24).
- **La búsqueda va en el cuerpo de un POST, nunca en una URL** (revisión independiente del head fbeb256 de #153,
  hallazgo 4; reemplaza la decisión anterior, que dejaba `q` en la query de la API y declaraba el riesgo residual).
  - **Por qué.** Que el texto no esté en la URL de la página no alcanza: viajaba en la URL de la API, que queda en el
    historial de pedidos del navegador, en proxies y en las bitácoras de la plataforma de hosting, fuera del control de
    BE. El texto lo escribe el profesional y puede nombrar algo de salud.
  - **Cómo.** `POST /advisees/{adviseeId}/timeline/search`, con ID `API-DSH-04-BUSQUEDA` (variante de BE de API-DSH-04,
    sufijo `BUSQUEDA` en la guardia de trazabilidad). El cuerpo (`BusquedaEnLineaDeTiempoRequestSchema`, estricto) lleva
    `q` (1 a 100 caracteres) y los mismos filtros con sus tipos: período, área, tipo, estado, calidad, carga tardía
    (booleano), versión de plan, ejercicio, `limit` y `cursor`. La URL lleva solo el asesorado.
  - **Igual que API-DSH-04:** el mismo PDP por alcance, la misma lectura, la búsqueda en todo el período, el mismo orden
    y el mismo cursor. Es una lectura: responde 200, no crea nada y no exige Idempotency-Key.
  - **Antes del PDP:** el cuerpo se valida en el guard (`validarConsulta` recibe también el cuerpo). Un campo de más es
    400 `UNKNOWN_FIELD`; un texto vacío o largo, 400 `INVALID_REQUEST`; un cursor alterado, 400 `INVALID_CURSOR`. El
    400 no depende del titular.
  - **API-DSH-04 ya no acepta `q`:** en la URL es un parámetro desconocido (400 `UNKNOWN_QUERY_PARAMETER`, sin eco del
    valor). El cliente (`lineaDeTiempo`) arma la query solo con las claves declaradas, así que un objeto con un texto de
    más tampoco lo lleva a la URL.
  - **Registros:** el registro de requests guarda la ruta parametrizada (`/api/v1/advisees/:adviseeId/timeline/search`)
    y nunca el cuerpo; el log técnico de errores guarda tipo y requestId. Lo prueban la integración (salida estándar y de
    errores durante una búsqueda y un 400) y el recorrido (todas las URL pedidas por el navegador y el registro de la API
    de la corrida).
  - **Se aparta del 09** en el método: el 09 no tiene búsqueda en la línea de tiempo, así que la extensión ya era de BE;
    ahora además usa POST para una lectura, como hacen las APIs que reciben criterios sensibles.
- **`partialView`:** en la línea de tiempo, como en API-DSH-03, es verdadero si algún alcance quedó denegado (también
  cuando el profesional simplemente no trabaja ese alcance con el asesorado). En una proyección habla solo de su propia
  área: es verdadero si en el período hay datos de ese dominio que el profesional no ve (los de otro profesional), como
  API-ANT-06 (09v11:786-796).

**Condición de cierre.** Dirección aprueba la forma de la entrada, las extensiones y la búsqueda por POST, y el 09 las
incorpora.

## DL-128 — Vistas de análisis guardadas e indicadores fijados del Resumen

**Prioridad:** media · **Documento:** encargo del 2026-10-08, §6.2 («indicadores fijados por el profesional»), §8
(«guardar una vista personal y volver a abrirla»), §14 y §16 · 09 sin operación · 08 (los datos de salud no se copian
en preferencias) · **Estado:** PROPUESTA, ~~sin integrar~~ integrada en `main` el 2026-10-16 (`wp-dashboard-profesional`, #153, `97b9da7`)

**Qué pasa.**
- El encargo pide guardar vistas de análisis y fijar indicadores en el Resumen, «por cuenta y con el mecanismo
  adecuado», guardando la configuración y nunca los datos de salud.
- El 09 no tiene ninguna operación de preferencias del profesional, salvo el umbral de PRJ-02 y 03, que tiene otra
  semántica.
- El modelo no tiene preferencias por cuenta.

**Opciones.**
- **A.** Una familia propia de BE, **VAN** (como TPL, HAB, CAR o EVI):
  - API-VAN-01 lista, API-VAN-02 crea, API-VAN-03 reemplaza con versión esperada y API-VAN-04 borra;
  - tabla aditiva `vista_de_analisis`, mutable y del profesional (como «Mis habituales»), con escrituras auditadas;
  - la configuración se valida con un esquema del dominio y no admite datos de salud: solo identificadores de métricas,
    período, modo, grano y capas;
  - abrir una vista vuelve a pasar por el PDP en cada lectura de datos, así que una vista guardada no concede acceso;
  - a lo sumo una configuración de indicadores del Resumen por profesional.
- **B.** Guardar las vistas en el `localStorage` del navegador. No sobrevive a otro dispositivo ni a una sesión nueva en
  otro navegador, y el encargo pide persistencia por cuenta.

**Provisorio en código.** A.

**Condición de cierre.** Dirección aprueba la familia y el 09 la incorpora o la declara extensión de BE.

## DL-129 — Comprender, investigar y actuar: corte por revisión, etapas y preguntas

**Prioridad:** alta · **Documento:** 09 v0.11 §15 (API-DSH-03), §16 (API-DSH-04), §19-§20 (API-PRJ-01) · B10-08 §8, §10-§12 ·
DL-126, DL-127, DL-128 · encargo del 2026-10-09, §3 a §9 · **Estado:** PROPUESTA, ~~sin integrar~~ integrada en `main` el 2026-10-16 (`wp-dashboard-comprension`, #154, `f481dd3`)

**Qué pide el encargo.**
- Un Resumen que prepare la consulta: «Para tu próxima revisión», con observaciones factuales, su origen, su alcance y su
  corte, y «desde la última revisión» por área.
- Entrar por preguntas profesionales con parámetros tipados.
- Comparar por etapas reales de planificación, con reglas temporales explícitas.
- Distinguir la función del dato (planificado o registrado), su clase (medido, reportado o calculado) y su calidad.

**Qué falta en el 09.**
- No hay corte por revisión: el dashboard dice la última revisión, pero no si se aplicó ni qué es nuevo desde entonces.
- No hay etapas: las vigencias de los planes existen como bandas, sin instante de corte ni regla de atribución.
- No hay preguntas ni naturaleza del método en las proyecciones: «calculado» se leía siempre como «estimación».

**Opciones.**
- **A.** Extensiones **aditivas** de lectura y reglas del dominio, sin operaciones nuevas:
  - **API-DSH-03:** `lastReview.application` (si se aplicó, cuándo y qué creó), `draftPlan` (el borrador del plan, que no
    rige) y `objective.effectiveFrom`. Solo lo lee la web.
  - **API-DSH-04:** `since` (un instante, en la consulta y en el cuerpo de la búsqueda) filtra a lo nuevo desde ese corte, y
    `sinceCounts` lo cuenta por clase (ocurrió después, se incorporó después o se corrigió después), dominio y tipo, con
    los instantes de registro y de cada relación, nunca con un `updatedAt`. Desde la pasada del 2026-10-09, el rasgo de
    calidad `QUANTITIES_DIFFER_FROM_PLAN` (una diferencia comprobada, ingrediente por ingrediente, entre las cantidades
    informadas y la opción indicada) y el detalle «Frente a lo indicado»: el modo de registro no es una diferencia.
  - **API-PRJ-01:** en cada punto, el método con su naturaleza (índice, suma de pliegues, estimación, componente del
    somatotipo o sin especificar, desde la categoría de su ficha, DL-111) y las versiones del plan que ejecutan sus
    registros; en cada vigencia, el instante y el motivo del corte; en las métricas antropométricas disponibles, cuántos
    grupos de comparabilidad tienen. API-ANT-06 no cambia: la APK la valida con un esquema estricto.
  - **Dominio:** la síntesis del Resumen (reglas determinísticas y plantillas fijas, sin calificar), las etapas (el día
    del corte es de la etapa siguiente; dos activaciones el mismo día se separan por instantes; entrenamiento se resume
    por la versión ejecutada, nutrición y antropometría por fechas, diciendo lo asociado a otra versión) y las seis
    preguntas (nada se elige por la persona; lo de otro asesorado se vuelve a pedir).
  - **Vistas guardadas:** la configuración puede llevar la pregunta y sus parámetros (identificadores).
- **B.** Operaciones nuevas de «síntesis» en el servidor. Duplicaría el motor analítico y la historia de revisiones, que
  el encargo prohíbe.

**Provisorio en código.** A.

**Condición de cierre.** Dirección aprueba las extensiones, las reglas temporales de las etapas y las plantillas de la
síntesis, y el 09 las incorpora o las declara extensiones de BE.

## DL-130 — Búsqueda en los catálogos con el texto en el cuerpo

**Prioridad:** media · **Documento:** 09v9:648-654 (API-NUT-13) · 09v10:838-854 (API-TRN-13) · DL-127 · encargo del
2026-10-09, §3.C · **Estado:** PROPUESTA, ~~sin integrar~~ integrada en `main` el 2026-10-16 (`wp-dashboard-comprension`, #154, `f481dd3`)

**Qué pasa.** Los buscadores de alimentos y de ejercicios de la web mandaban el texto en la URL (`?q=`), que queda en
historiales, proxies y bitácoras de la plataforma, fuera del control de BE. Es el mismo riesgo que DL-127 corrigió en la
línea de tiempo.

**Opciones.**
- **A.** Variantes de BE con sufijo `BUSQUEDA`: `POST /nutrition/catalog-items/search` (API-NUT-13-BUSQUEDA) y
  `POST /training/exercises/search` (API-TRN-13-BUSQUEDA), con el texto, el límite y el cursor en un cuerpo estricto, la
  misma lectura y la misma respuesta que el GET. Es una lectura: 200, sin Idempotency-Key. El registro de requests guarda
  la ruta y nunca el cuerpo. La web usa las variantes; el GET con `q` se conserva con su contrato para los clientes
  instalados (las APK no buscan en estos catálogos y no cambian).
- **B.** Quitar `q` del GET. Rompería el contrato legado.

**Provisorio en código.** A.

**Condición de cierre.** Dirección aprueba las variantes y el 09 las incorpora.

---

## DL-131 — «Pedir información»: las preguntas vienen todas marcadas

**Prioridad:** baja · **Documento:** 09v16.1:1518-1528 (API-FRM-03, precondiciones) · 05 §13.6.7 (05:15096-15105) y
§13.6.8 (pasos 6 a 8) · DL-100 · criterio del escritorio, C-73 · **Estado:** DECIDIDA por Dirección el 2026-10-12;
implementada en `wp-escritorio-areas` (parte 4), ~~sin integrar~~ integrada en `main` el 2026-10-16 (#156, `2d762a6`)

**Qué pasa.** Al elegir un formulario, la pantalla del profesional no traía ninguna pregunta marcada: había que
marcarlas de a una. El comentario del código lo fundaba en el legajo: «una plantilla con campos más amplios no amplía
B2» (09:1528) y «la minimización es del profesional, no del catálogo». El legajo no pide ese paso. Sus precondiciones
de FRM-03 son del servidor —«pertinencia» y «cada categoría/campo solicitado autorizado para ese contexto»
(09:1518-1526)—, y su flujo dice que BE «presenta campos/secciones permitidos y su carácter requerido/opcional», que el
profesional «confirma la solicitud» y que después BE «reevalúa autorización y pertinencia» (05 §13.6.8, pasos 6 a 8).
La única precarga era la del formulario de Entrenamiento cuando se llega desde Entrenamiento (DL-100). El diseño
validado del escritorio dibuja todas las preguntas elegidas (maqueta 27; C-73).

**Opciones.**
- **A. Todas marcadas** al elegir un formulario; el profesional desmarca las que no necesita. Ninguna viene como
  requerida («Un campo requerido debe ser legítimo y visible como tal», 05 §13.6.7). La cuenta de las elegidas queda a
  la vista y sigue a las casillas. La API no cambia: evalúa la pertinencia de cada pregunta al crear la solicitud y
  rechaza la que no corresponde al área.
- **B. Ninguna marcada,** como hasta ahora, con un «Elegir todas» a un clic.

**Decisión de Dirección (2026-10-12).** A: «si vienen marcadas las opciones la respuesta es sí; si el profesional no
quiere alguna, la destilda».

**Lo que no cambia.** Solicitar no es consentir ni obtener acceso: el aviso sigue a la vista en el pedido. La
existencia de un formulario no concede autorización: la evalúa el servidor en cada solicitud. Lo requerido sigue siendo
un subconjunto de lo pedido, y no viene marcado por omisión; la excepción es la precarga ratificada del formulario de
Entrenamiento al llegar desde Entrenamiento (DL-100), que ya existía.

**El costo, dicho.** Con todo marcado, pedir de más cuesta menos que antes: la minimización depende de que el
profesional desmarque. La pantalla lo acompaña con la cuenta («3 de 3 elegidas») y con la nota «Vienen todas elegidas:
desmarcá las que no necesites».

**Condición de cierre.** Ninguna pendiente del legajo. Queda para el uso real ver si la nota alcanza.

---

## DL-132 — «Guardar como plantilla» con opciones de receta: dos respuestas distintas para la misma acción

**Prioridad:** baja · **Documento:** DL-119, lo implementado («Las plantillas y las comidas habituales no la aceptan
(422)») · DL-108 (plantillas del profesional) · **Estado:** ABIERTA; encontrada el 2026-10-12, al
recomponer «Plan» (WP-ESCRITORIO-AREAS, parte 5). No se cambió nada: es el comportamiento de `main`

**Qué pasa.** «Guardar como plantilla» está en dos lugares de Nutrición y responde distinto cuando el plan tiene una
opción que nació de una receta:

- **En la versión en preparación** (el editor) no guarda: dice «Las opciones que vienen de una receta no se guardan en
  plantillas ni en comidas habituales. Quitalas antes, o guardá la plantilla desde un plan sin recetas.»
- **En el plan activo** guarda. La opción de receta entra a la plantilla como una opción común, con los ingredientes de
  una porción, y pierde el vínculo con la receta. La pantalla no lo avisa.

La API rechaza una plantilla que cite una receta (422). En el plan activo no hay rechazo porque la pantalla arma la
plantilla desde la instantánea, donde la opción ya es una lista de ingredientes. Se vio en el recorrido de la parte 5,
que guarda una plantilla desde un plan con una opción de receta: la API la acepta y la plantilla queda con siete
comidas.

**Por qué importa.** El mismo botón, con el mismo plan, dice que no en un lugar y que sí en el otro. Y en el que dice
que sí, lo que queda guardado no es lo que el profesional ve: ve «Receta «Guiso de lentejas», versión 1» y guarda tres
ingredientes sueltos.

**Opciones.**
- **A. Que el plan activo responda como el editor:** con una opción de receta, no abre el diálogo y dice lo mismo. Es
  lo que BE ya declara, y es un cambio de pocas líneas en `nutrition/plan.tsx`.
- **B. Que los dos guarden, y lo digan:** la plantilla lleva la opción como una opción común, con sus ingredientes, y
  el diálogo avisa que no conserva el vínculo con la receta. Es más útil —hoy un plan con recetas no se puede volver
  plantilla sin desarmarlo— y pide cambiar el editor, el texto y una decisión sobre qué pasa con la estimación.
- **C. Dejarlo como está.**

**Recomendación.** A, ahora: es coherente con lo que BE dice y no agrega nada. B queda como mejora, con su decisión.

**Provisorio en código.** Ninguno: la parte 5 movió el botón de lugar y no cambió lo que hace. El recorrido `planes`
guarda una plantilla desde un plan con una opción de receta: si se decide A, ese paso tiene que hacerse sobre un plan
sin recetas.

**Condición de cierre.** Dirección elige A, B o C.

## DL-133 — Novedades y avisos: la familia NOV, el modo de envío y los recordatorios diarios de registro

**Prioridad:** media.

**Documentos:**
- **04:** RF-061 (P1) y RF-062 (P2).
- **05:** UC-P30 y UC-E08.
- **06:** §5.11.
- **07:** §23 y §24.
- **08:** Expo Push como encargado, AR→US; el push token es C3.
- **09v12:** §20-21.
- **B10-04:** §42.

**Estado:** DECIDIDA por Dirección el 2026-10-16 («ya puedes empezar con Expo Push»; los recordatorios de comidas y de entrenamiento). Las decisiones D-1 a D-10 las tomó el ejecutor con el mandato de ese día («si no es mucho el riesgo, directamente tómala») y **esperan ratificación**. IMPLEMENTADA en WP-NOVEDADES-Y-AVISOS (#163).

**Qué dice el legajo y qué faltaba.**
- **El 09v12 solo bosqueja el contrato:** `GET /me/news`, `GET /me/news/{newsId}` y `PUT|DELETE /me/push-subscriptions/{deviceId}`, sin IDs del inventario P0 ni formas de respuesta.
- **El 07 §24 fija el modo:** sin infraestructura asíncrona; el primer escalón es «un cron administrado de la plataforma llamando un endpoint interno idempotente». Expo Push se envía «post-commit, best-effort, fuera de transacción, con la novedad interna como fuente de verdad».
- **Los recordatorios de registro no están en el legajo.** Los pidió Dirección.

**Decisiones (a ratificar).**
- **D-1 · La familia NOV:** API-NOV-01 a 06 (el bosquejo del 09v12 y las preferencias). La ruta de la tarea, `POST /internal/reminder-runs`, va fuera de `/api/v1` y del OpenAPI, como `/health`, protegida con `BE_SECRETO_DE_TAREAS`.
- **D-2 · El texto lo arma BE al leer.** La novedad guarda el tipo, el área, quién y la referencia; el texto sale del copy del dominio. Así nunca lleva datos de salud (INV-06-32). `kind` y `open.view` son texto, no enumeraciones estrictas, para que un tipo nuevo no deje sin leer a una APK instalada.
- **D-3 · Qué deja novedad:**
  - plan activado y revisión registrada (Nutrición y Entrenamiento), por pedido de Dirección;
  - solicitud recibida, aceptada y rechazada; pausa, reanudación y fin del vínculo; revocación del B2 (B10-04 §42).
  - Quedan fuera: «revisión aplicada» (la activación del plan nuevo ya avisa), «consentimiento pendiente» y la Antropometría (sin plan ni revisión).
- **D-4 · El aviso.** Uno por teléfono por pasada, con texto genérico («Tenés una novedad.», «Tenés un recordatorio para hoy.»). Solo de las novedades de las últimas 24 horas, posteriores a la suscripción y no leídas. Hasta tres intentos. `DeviceNotRegistered` da de baja la suscripción.
- **D-5 · Los recordatorios:**
  - comidas a las 15:00 y a las 22:00; entrenamiento a las 22:00 (el mismo aviso que el de comidas, si son los dos);
  - solo con la preferencia activa, un plan vigente, ningún registro ese día y el PDP a favor (`evaluarSinRegistrar`);
  - zona `America/Argentina/Buenos_Aires`;
  - **el entrenamiento se recuerda todos los días:** el plan no tiene días de la semana, así que también llega en un día de descanso. El texto lo contempla y se apaga con su casilla.
- **D-6 · Preferencias apagadas por defecto.** Al activar los avisos por primera vez en la APK se encienden las dos, porque se activan para eso, y se apagan con su casilla.
- **D-7 · Un teléfono es de una cuenta por vez.** Si otra cuenta lo registra, la anterior queda dada de baja (`OTRA_CUENTA`). Antes de cerrar la sesión o la cuenta, la APK retira el teléfono; si la sesión vence, no: al volver a entrar se renueva el token.
- **D-8 · La tarea programada:** el cron `be-recordatorios` de Render (Starter; se cobra por minuto, con un mínimo de un dólar por mes). Corre a las 18:00 y a las 01:00 UTC; llama a la API, que decide la franja por su hora.
- **D-9 · El canal en test:** `BE_AVISOS_PUSH=expo`. `EXPO_ACCESS_TOKEN` es opcional (la seguridad reforzada de Expo) y se carga a mano.
- **D-10 · Firebase:** la APK toma el `google-services.json` de una ruta fuera del repo (`GOOGLE_SERVICES_JSON`). Sin él se construye igual y dice que los avisos no están disponibles.

**Opciones para lo que más pesa:**
- **D-5:**
  - **A.** Como está: todos los días.
  - **B.** Entrenamiento solo si en los últimos N días hubo al menos una sesión, para no insistir en una pausa larga.
  - **C.** Días de la semana en el plan; es otro paquete.
- **D-6:**
  - **A.** Encendidos al activar los avisos.
  - **B.** Apagados hasta que la persona los encienda.
- **D-8:**
  - **A.** El cron de Render.
  - **B.** Un temporizador dentro de la API, sin costo, pero fuera del 07 §24.
  - **C.** Una tarea programada de GitHub Actions, sin costo, pero sin hora exacta y fuera de la plataforma.

**Recomendación.** Ratificar como está: A, A y A.

**Lo que queda abierto:**
- **La persona no lee sus revisiones:** ve que hay una revisión pero no la lee (REV-A, propuesta sin decidir).
- **Sin recibos de Expo:** BE no lee si FCM entregó el aviso.
- **Una sesión vencida sigue suscripta.** Una cuenta cuya sesión venció sigue suscripta en ese teléfono hasta que otra cuenta lo registre o la persona vuelva a entrar. El aviso no muestra nada sin sesión (UC-E08 E03).
- ~~**Cerrar las sesiones desde otro lado no retira el teléfono.**~~ Resuelto el mismo día: revocar todas las sesiones, suspender o cerrar la cuenta retira también los teléfonos de la cuenta (`revocarSesiones`). La APK que tenía los avisos activos los vuelve a registrar cuando la persona entra de nuevo.
- **Antes de datos reales (08 §42):** el DPA de Expo, el texto de privacidad que nombre el canal y la retención de las novedades y los avisos.

**Provisorio en código:** todo lo de D-1 a D-10.

**Condición de cierre:** Dirección ratifica D-1 a D-10, o cambia las que quiera, y un teléfono real recibe un aviso con Firebase configurado.

**Avance del 2026-10-16 (DL-137).** Dirección eligió la opción C para D-5: el entrenamiento se recuerda solo los días planificados, según la agenda del plan (a las 10:00 y a las 22:00). Un plan sin agenda no avisa. La nutrición sigue igual.

## DL-134 — REV-A: la persona lee las revisiones que sus profesionales registraron sobre ella

**Prioridad:** media.

**Documentos:**
- **08:** §6.2 (matriz: «Revisiones/decisiones profesionales · C4 · ✔ (sin notas secretas)»), 08:495 («ve toda su historia»), 08 §14.3 y 08:406.
- **09v12:** :844.
- **04:** RF-035 y RF-046.
- **La propuesta:** `docs/propuestas/REV-A_revisiones-del-asesorado.md`.

**Estado:** IMPLEMENTADA el 2026-10-16 con las opciones A, tomadas por el ejecutor con el mandato de Dirección de ese día («si no es mucho el riesgo, directamente tómala»). **Espera ratificación.**

**Por qué ahora.** WP-NOVEDADES-Y-AVISOS (DL-133) le avisa a la persona que su profesional registró una revisión. Sin REV-A, el aviso llevaba a una pantalla donde la revisión no se veía.

**Lo decidido:**
- **REV-A-D1 · A, completa:** período, evidencia, interpretación, resultado, fundamento, próxima acción, autor, fecha y aplicación. Es la misma forma que lee el profesional (`RevisionSchema`, `RevisionDeEntrenamientoSchema`): no se esconde ni se agrega nada.
- **REV-A-D2 · A, desde que se registra,** con su aplicación a la vista («Todavía no se aplicó» o «Se aplicó el…»).
- **REV-A-D3 · A, sigue con el vínculo en pausa o terminado, o el B2 revocado:** son derechos del titular (08 §14.3).
- **REV-A-D3-bis · A, con el A3 revocado se suspende:** 403 ACTION_FORBIDDEN, como «Tu historial» (DL-089) y DL-115. Lo ajeno y lo inexistente dan el mismo 404, antes que el A3.
- **REV-A-D4,** la exportación, queda con la exportación del titular, que todavía no existe.

**Contrato.** Las variantes del titular de API-NUT-19 y API-TRN-23:
- `GET /me/nutrition/reviews` (API-NUT-19-LISTA) y `GET /me/nutrition/reviews/{reviewId}` (API-NUT-19-PROPIA);
- `GET /me/training/reviews` (API-TRN-23-LISTA) y `GET /me/training/reviews/{reviewId}` (API-TRN-23-PROPIA).

Son lecturas protegidas, con el límite por actor. No cambia ninguna respuesta que ya lea la APK publicada.

**APK.**
- **Las entradas:** «Ver las revisiones de tu profesional» en «Plan actual» de Nutrición y en «Plan» e «Historial» de Entrenamiento.
- **La lista y el detalle:** el resultado va con su nombre y con lo que significa para el plan, dicho para la persona (sin juicios ni puntajes).
- **La novedad** de una revisión abre esa revisión.

**Una medida compatible que queda para el website (propuesta §3, D1):** avisarle al profesional, al registrar, que la persona lee la interpretación y el fundamento. No es una restricción. Se recomienda sumarla.

**Condición de cierre:** Dirección ratifica las opciones A (o cambia las que quiera), y la persona lee una revisión real en el teléfono.

## DL-135 — TVCC-30: la métrica de validación de la tesis, calculada y conservada

**Prioridad:** media (P1; no bloquea P0).

**Documentos:**
- **02:** §16, la North Star.
- **04:** RF-058.
- **05:** UC-S01 (§14.10).
- **06:** B-12, REG-06-186 a 201. Consume REG-06-75, 145, 146, 149 y 150.
- **07:** §24 y §42.1: cálculo a pedido desde el dominio, módulo `analitica`, no es telemetría.
- **09:** ANA-P1 «internal/reproducible; HTTP only when 12 closes spec», y TRACE-DEBT-12-001.
- **11A:** §21, TEST-TVCC-001 a 012.
- **12:** §12 a §27, SPEC-TVCC30-v1 (candidata).
- **El paquete:** `docs/paquetes/WP-TVCC-30.md`.

**Estado:** IMPLEMENTADA el 2026-10-16. La tomó el ejecutor con el mandato de Dirección de ese día: «que vayas haciendo los casos de uso y los requisitos funcionales que faltan» y «si no es mucho el riesgo, directamente tómala». ~~**Espera ratificación.**~~ **Ratificada por Dirección el 2026-11-06** (al final).

**Qué dice el legajo.**
- **El 12** fija la especificación candidata: la ventana de 30 fechas en Buenos Aires, el universo, los cinco criterios de elegibilidad, N, D y la fórmula. Además:
  - con D = 0 no se publica 0 %;
  - con un candidato no resoluble no se produce valor;
  - mismas fuentes, misma versión y mismo corte dan el mismo resultado;
  - otra especificación es otro resultado;
  - las reglas contra la manipulación.
- **El 06 (B-12)** consume los hechos y no los recrea. Conserva el resultado histórico con su universo y sus motivos.
- **El 09** la declara interna, sin HTTP hasta que el 12 cierre la especificación.

**Lo que el legajo deja a la implementación, y cómo se decidió:**
- **D-1 · Qué es un ciclo.** Un tramo de la cadena de expectativas de revisión de un Proceso operativo (`proxima_revision`, REG-06-145/146). Termina en la expectativa que satisface una revisión aplicada (REG-06-150.4).
  - *Alternativas descartadas:*
    - un ciclo por versión de plan: no toda versión fija una revisión;
    - el período de cada revisión: un ciclo sin revisar no tiene período.
- **D-2 · El ancla, el fin canónico del ciclo.** Es la fecha de la primera expectativa del tramo que venció estando vigente.
  - Reprogramar después del vencimiento no la corre (06 §12.8.3; 12 §24).
  - Si una revisión cerró el ciclo antes de que venciera, el ancla es la fecha que tenía en ese momento.
  - Una expectativa sin fecha vence al registrarse (REG-06-150.3).
  - *Alternativas descartadas:*
    - la última fecha del tramo: una reprogramación tardía escondería un ciclo vencido;
    - la fecha de la revisión para los ciclos cerrados antes: dos revisiones seguidas pondrían dos ciclos en la misma ventana.
- **D-3 · Qué cierra un ciclo.** La primera revisión cuya aplicación (`ContinuidadOCierreAplicado`, REG-06-75) se registró con esa expectativa vigente.
  - Lo que la revisión fija al aplicarse ya es el ciclo siguiente.
  - Una segunda revisión sobre la misma expectativa no suma.
  - Una revisión sin aplicar no cierra nada (REG-06-149).
  - *A tener en cuenta:* una segunda revisión aplicada poco después de la primera cierra antes de tiempo el ciclo siguiente. Es una revisión real y trazable, así que cuenta. Si Dirección prefiere otra cosa, es una versión nueva del mapeo.
- **D-4 · Las cuentas demo.** BE no las marca en su modelo: los profesionales demo y los de la cohorte se habilitan por el mismo servicio interno (DL-036). Por eso cada corrida declara sus cuentas demo, y el resultado dice cuántas.
  - En test, las cinco DEMO. Sus identificadores están fuera del repo, en `BE-datos-locales/cohorte-test/cuentas-demo-tvcc30.txt`.
- **D-5 · El vínculo elegible.** El vínculo por alcance ACEPTADO y el B2 VIGENTE en el momento en que el ciclo venció. Si una revisión lo cerró antes, en el momento en que se aplicó.
  - Pausado, terminado o con el B2 revocado: excluido, con su motivo.
  - Sin historia del vínculo: no resoluble.
- **D-6 · El seguimiento cerrado sin revisión.** Pasa cuando el vínculo termina o la cuenta se cierra.
  - Si el ciclo todavía no había vencido, queda excluido (`SEGUIMIENTO_CERRADO_ANTES_DEL_ANCLA`).
  - Si ya había vencido, queda en D y no en N.
- **D-7 · Antes del corte.** Registrado (`momento_de_registro`) antes de las 00:00 del día siguiente al corte, en Buenos Aires. No se usa el momento de ocurrencia, que se puede declarar hacia atrás (12 §24).
- **D-8 · Sin HTTP.** Lo corre el responsable de validación, el actor de UC-S01, con un comando: `node apps/api/dist/analitica/calcular-tvcc30.js`.
  - En test, desde la consola de Render.
  - El 09 no cambia y no hay operación nueva: TRACE-DEBT-12-001 se respeta.
- **D-9 · La conservación.** Cada corrida es una fila de `resultado_tvcc30`, que solo admite agregar.
  - Es sucesora de la última del mismo corte y zona, y lleva la huella SHA-256 de su forma canónica.
  - La base controla que N y D vayan juntos, que N ≤ D, y que solo haya tasa con D > 0 y nada no resoluble.

**Pruebas:**
- las doce TEST-TVCC del 11A, contra la regla: `packages/domain/src/tvcc30.test.ts`;
- TEST-RF-058 contra PostgreSQL, con recorridos reales por la API: `test/integration/tvcc30.int-spec.ts`.

**Primer resultado.** Es una demostración con datos sintéticos, no una medición. En la cohorte local, con corte el 2026-10-16:
- **U = 7, D = 7, N = 5: 71,4 %.**
- **Los dos ciclos sin cerrar** son los pendientes que muestra el escritorio:
  - la revisión de Nutrición de Norma, vencida el 12/10;
  - la de Entrenamiento de Federico, preparada pero sin aplicar, vencida el 15/10.
- **En test:** falta correrlo desde la consola de Render.

**Condición de cierre:**
- Dirección ratifica D-1 a D-9, o las cambia (eso es otra versión del mapeo);
- el 12 pasa la especificación de candidata a vigente.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, D-1 a D-9, como están escritas: qué es un ciclo, el ancla, qué lo cierra, las cuentas demo que declara cada corrida, el vínculo elegible, el seguimiento cerrado sin revisión, lo registrado antes del corte, el cálculo sin HTTP y la conservación. De la condición de cierre queda que el 12 pase la especificación de candidata a vigente. La huella de la conservación (D-9) no se puede recalcular desde la fila guardada cuando el resultado trae ciertos cocientes: su corrección es DL-159, decidida el mismo día.

## DL-136 — Invitación de vínculo por enlace, QR o código: la familia INV

**Prioridad:** media.

**Documentos:**
- **06:** §7.3 (la solicitud conserva «asesorado o referencia de invitación pendiente»; REG-06-44 y 45) y §7.4 (invitación previa a Identidad BE; REG-06-46; INV-06-55 e INV-06-56).
- **05:** UC-P04 V04 («El mecanismo de identificación, entrega y vinculación posterior pertenece a `DERIVAR 06/08/09/10`») y UC-P05 V01 («BE vincula la decisión con la invitación correcta sin crear una segunda relación»).
- **08:** §24.3 («Alta del asesorado por invitación con token de un solo uso, con expiración, persistido **solo como hash**») y §24.5 (sin revelar existencia de cuentas «en ningún flujo (login, recuperación, invitaciones)»).
- **09v8:** REL-01 (09v8:1108-1192), «Crear solicitud/invitación». El 09 no contrata ninguna operación de invitación.
- **DL-023** (alta por invitación y declaración de mayoría de edad) y **DL-035** (cómo identifica el profesional al asesorado, opción A provisoria).
- **El paquete:** WP-INVITACION.

**Estado:** IMPLEMENTADA ~~(API)~~ el 2026-10-16. ~~Falta la web y la APK.~~ La API (#171), el website (#172) y la APK (#173), integrados en `main` ese día; validada por una persona el 2026-10-17 con la APK 0.17.0-candidata.2 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`).

**Qué pasaba.** El profesional se vinculaba con la persona solo si ella copiaba su identificador BE (un UUID) y se lo pasaba por fuera de BE (DL-035, opción A). Funciona, pero es incómodo y no es lo que describe el legajo: el 08 habla de una invitación con token de un solo uso, y el 05 deja el mecanismo a 06/08/09/10.

**Qué aprobó Dirección el 2026-10-16.** «Sí, en cuanto a tus recomendaciones, están todas aprobadas»:
- el profesional crea una invitación y la comparte como enlace (por ejemplo, con un botón «Compartir por WhatsApp»), como QR (el mismo enlace) o como código corto;
- es de un solo uso, vence a los 7 días, el profesional la puede anular y no revela datos personales;
- la persona la abre, entra o se registra, y ve «<nombre visible del profesional> te invita a acompañarte en <área>. ¿Aceptás?»;
- **siguen los actos explícitos de siempre:** aceptar la solicitud de vínculo (REL-03) y otorgar B2 (CON-01/02). No se saltea nada: solo desaparece copiar el identificador.

**La familia INV** (IDs propios de BE, como NOV en DL-133). Todas con sesión; el token y el código van siempre en el cuerpo, nunca en la URL.

| ID | Operación | Respuesta | Errores propios |
|---|---|---|---|
| API-INV-01 | `POST /api/v1/relationship-invitations` `{ scope: { code }, purpose }`, con Idempotency-Key | 201 `{ invitationId, token, code, scope, purpose, state, createdAt, expiresAt, … }`: la única vez que se ven el token y el código | 422 SCOPE_NOT_AVAILABLE, PURPOSE_REQUIRED, VALIDATION_FAILED, INVALID_STATE_TRANSITION (las de REL-01 para el profesional) |
| API-INV-02 | `GET /api/v1/relationship-invitations?limit&cursor&state` | Las propias, con el estado derivado (PENDING, USED, EXPIRED, REVOKED), `usedAt`, `revokedAt` y la solicitud que nació. Nunca el token ni el código | 400 INVALID_CURSOR |
| API-INV-03 | `POST /api/v1/relationship-invitations/{invitationId}/revoke` `{}`, con Idempotency-Key | 200 con la invitación anulada | 404 idéntico para una ajena o inexistente; 422 INVITATION_EXPIRED, INVITATION_USED, INVITATION_REVOKED |
| API-INV-04 | `POST /api/v1/relationship-invitations/preview` `{ token }` o `{ code }` | 200 `{ professional: { displayName }, scope, purpose, expiresAt, state }` | 404 idéntico; 429 RATE_LIMITED |
| API-INV-05 | `POST /api/v1/relationship-invitations/claim` `{ token }` o `{ code }`, con Idempotency-Key | Como REL-01: 201 con la solicitud creada, o 200 `{ relationshipRequestId, deduplicated: true }` | 404 idéntico; 409 RESOURCE_CONFLICT (vínculo vigente, como REL-01); 422 COUNTERPART_NOT_ELIGIBLE (el profesional usa la suya), INVITATION_EXPIRED, INVITATION_USED, INVITATION_REVOKED; 429 RATE_LIMITED |

**Lo decidido** (con el mandato del día; todo espera ratificación):
- **D-1 · La invitación es un objeto propio, no una solicitud con el asesorado pendiente.** Usarla crea la solicitud. La solicitud de BE exige un asesorado: la columna, el índice de equivalencia de REG-06-44 y el trigger de la máquina. Una invitación no tiene destinatario hasta que alguien la usa. REG-06-46 se cumple igual: la solicitud nace PENDIENTE, sin vínculo, B2 ni acceso (INV-06-55, INV-06-56), y su resolución dice de qué invitación nació.
  - *Alternativas descartadas:*
    - una solicitud con el asesorado vacío y una referencia de invitación, como permite el 06 §7.3: cambia una tabla existente (no aditiva), y una solicitud sin destinatario no se deduplica ni se le muestra a nadie;
    - el campo `origin` de REL-01 (09v8:1144-1153): queda para cuando el 09 contrate la invitación.
- **D-2 · Usarla es exactamente REL-01:** el mismo código (`SolicitudesService.crearEnTransaccion`), sin reglas propias de solicitud.
  - Iniciada por el profesional (06:3012, «actor iniciador») y dirigida a quien la usa.
  - Las mismas reglas: cuentas operativas, profesional verificado y habilitado, vínculo vigente (el mismo 409), equivalente pendiente (el mismo 200 deduplicado) y la caducidad de la solicitud (DL-037).
  - El hecho `SolicitudDeVinculoCreada` lleva como actor al profesional, porque la propuesta es suya y la transición `CrearSolicitud` se evalúa con ese actor; la procedencia dice API-INV-05 y el request de quien la usó. Quien la usó es el actor de la resolución `USADA` y de la auditoría.
  - *Alternativa descartada:* el actor del hecho es quien la usa. El historial de REL-06 diría «la creó la persona» junto a `initiatedBy: PROFESSIONAL`.
- **D-3 · Sin novedad «solicitud recibida» al usarla:** quien la usa la acaba de pedir, y nadie recibe una novedad de algo que hizo él mismo (la regla del publicador, DL-133). El profesional ve la invitación usada en INV-02, la solicitud en REL-02, y la novedad de siempre cuando la persona acepta.
  - *Alternativa:* una novedad nueva, «usaron tu invitación», para el profesional. Es un tipo nuevo del centro de novedades; queda abierta.
- **D-4 · El token y el código.**
  - **El token:** 32 bytes en base64url (43 caracteres). El enlace lo lleva en el fragmento (`<origen web>/invitacion#t=<token>`), que el navegador no manda al servidor: no queda en ningún registro de acceso. El dominio arma y lee el enlace (`enlaceDeInvitacion`, `tokenDelFragmento`).
  - **El código:** 8 símbolos de un alfabeto de 32 sin los que se confunden (sin 0, 1, I ni O), que se muestra `XXXX-XXXX` y se normaliza antes de buscarlo (mayúsculas, sin espacios ni guiones, también los del teclado del teléfono).
  - **Se guarda solo una huella con clave de cada uno** (08 §24.3): HMAC-SHA256 con una clave derivada del secreto de firma, no un SHA-256 simple. El código tiene 40 bits y con su SHA-256 una copia de la base alcanzaría para probarlos todos fuera de línea; con la huella con clave, sin el secreto del servidor no se puede (lo señaló la revisión del 2026-10-16 y se corrigió antes de integrar). El código es único entre todas las invitaciones: más estricto que «entre las vigentes», y un código viejo nunca apunta a otra invitación.
  - *Alternativas descartadas:* el token en la query (queda en los registros del servidor y del proxy); un código de 6 símbolos (30 bits, poco); la unicidad solo entre las vigentes (el estado depende de la hora, y un índice parcial no la puede expresar).
- **D-5 · Idempotente sin guardar los secretos.** El token y el código se calculan con HMAC-SHA256 desde el id de la invitación y una clave derivada del secreto de firma del servidor, con una etiqueta propia. El registro de idempotencia guarda la respuesta sin ellos; un reintento con la misma clave los vuelve a calcular y los compara con las huellas guardadas.
  - *Alternativas descartadas:*
    - guardar la respuesta completa: el token quedaría en claro en `registro_de_idempotencia`, que solo se agrega (viola 08 §24.3);
    - INV-01 sin Idempotency-Key: un reintento crea otra invitación;
    - responder el reintento sin los secretos: el profesional se queda con una invitación que no puede compartir.
  - *A tener en cuenta:* si se rota `JWT_SECRET`, el reintento de una creación anterior responde 409 (se anula y se crea otra). Los enlaces y códigos ya entregados siguen sirviendo: se validan por su hash.
- **D-6 · Un solo uso, también bajo concurrencia.** La invitación y su resolución solo se agregan, y el estado se deriva. Hay una resolución por invitación (clave primaria).
  - Usar y anular bloquean la invitación (`FOR NO KEY UPDATE`) después de las cuentas, en el orden único de `prisma/concurrencia.ts` (identidad → invitación → solicitud), y leen la resolución en otra sentencia.
  - Dos usos simultáneos, o un uso y una anulación, dejan una sola resolución; el que pierde recibe 422 INVITATION_USED o INVITATION_REVOKED, nunca un 500.
  - *Alternativa descartada:* un estado mutable con versión y los hechos en `evento_de_vinculo`, el patrón de la solicitud. `evento_de_vinculo` exige el asesorado, que la invitación no tiene hasta que se usa.
- **D-7 · Los errores.**
  - **El mismo 404 RESOURCE_NOT_FOUND** para la que no existe, el token o el código mal escritos, la ajena (al anular) y la de un profesional que ya no está disponible (suspendido, cerrado o sin el alcance verificado y habilitado), como el 404 que REL-01 le da al asesorado (09v8:1188). El motivo real queda solo en la auditoría.
  - **422 INVITATION_EXPIRED, INVITATION_USED e INVITATION_REVOKED:** códigos nuevos. Quien los recibe tiene el token o el código, así que decir por qué ya no sirve no revela nada.
  - **422 COUNTERPART_NOT_ELIGIBLE** si el profesional usa la suya: lo mismo que REL-01 con su propio identificador.
  - *Alternativas descartadas:* 410 (no está en los estados del 09); un solo código con el motivo en `details`.
- **D-8 · Límite de intentos:** ver y usar, 10 cada 15 minutos por cuenta y desde cualquier red (`RATE_LIMIT_INVITACION_*`). Cada intento cuenta antes de buscar: el 429 llega igual exista o no la invitación (08 §24.5). Con 2^40 códigos, adivinar uno no es viable.
  - *Alternativa:* por red y por cuenta, como el login. Más configuración para el mismo efecto: las dos operaciones exigen sesión.
- **D-9 · Ver exige sesión**, como se aprobó: la persona entra o se registra antes de ver quién la invita. Ver no crea nada y queda auditado.
  - *Alternativa descartada:* ver sin sesión. Le mostraría el nombre del profesional a cualquiera que tenga el enlace.
- **D-10 · La finalidad:** INV-01 pide el alcance y la finalidad, con las reglas de REL-01: el profesional confirma la finalidad al invitar (05 UC-P04, paso 7). El cliente manda la del alcance (DL-039).
- **D-11 · Lo que la base garantiza aunque el código se equivoque:**
  - solo SHA-256 en hexadecimal, y distintos entre sí;
  - una vigencia de 7 días como máximo;
  - la finalidad del alcance;
  - quien invita tiene perfil profesional;
  - nada se resuelve fuera de la vigencia;
  - la anula su profesional;
  - la usa otra persona, y la solicitud es la de ese profesional para esa persona, en ese alcance;
  - las dos tablas solo se agregan, también frente a TRUNCATE.
- **D-12 · El cierre de la cuenta del profesional** no anula sus invitaciones pendientes con un hecho: quedan inutilizables (ver y usar exigen su cuenta operativa) y nadie más las ve.
  - *Alternativa:* anularlas al cerrar. Toca el servicio de cierre; queda para cuando se decida su retención.

**Base de datos.** Migración aditiva `20261016180000_invitaciones_de_vinculo`: `invitacion_de_vinculo`, `resolucion_de_invitacion` y la enumeración `TipoDeResolucionDeInvitacion` (`USADA`, `REVOCADA`). Sin booleanos.

**Pruebas:**
- el código, el token, el enlace, el estado derivado y el contrato de la familia: `packages/domain/src/invitaciones.test.ts`;
- contra PostgreSQL, con recorridos reales por la API: `test/integration/invitaciones.int-spec.ts`. Cubre el uso único, el vencimiento, la anulación, el mismo 404, el límite de intentos, el profesional que usa la suya, el vínculo vigente, la equivalente pendiente, los usos simultáneos (uno gana; los demás, 422) y la cadena completa: usar → aceptar → B2 → el profesional ve el vínculo;
- `test/integration/contrato.int-spec.ts` observa las cinco operaciones; `schema.int-spec.ts`, que las dos tablas rechazan TRUNCATE.

**Lo que queda abierto:**
- ~~**El código, frente a una copia de la base.**~~ **Resuelto antes de integrar (2026-10-16):** se guarda la huella con clave (D-4), así que una copia de la base sola no alcanza para probar los códigos. Lo que queda: rotar el secreto de firma invalida las huellas guardadas, y las invitaciones pendientes dejan de encontrarse (vencen a los 7 días de todos modos).
- **La retención** de las invitaciones y sus resoluciones (08 §17).
- **La declaración de mayoría de edad del alta (DL-023)** no es parte de esta API: va con el registro.
- ~~**La web y la APK:** «Invitar» en el espacio profesional (enlace, «Compartir por WhatsApp», QR y código) y la pantalla de la persona.~~ **Hechas e integradas el 2026-10-16:** el website (#172) y la APK (#173).

**Provisorio en código:** D-1 a D-12.

**Condición de cierre:**
- la web y la APK ofrecen la invitación, y una persona real la usa desde el teléfono;
- Dirección ratifica D-1 a D-12, o cambia las que quiera;
- con eso, DL-035 se cierra (el identificador deja de copiarse a mano), y DL-023 queda solo con la declaración de edad.

## DL-137 — La agenda del plan de entrenamiento: fechas exactas, lo pendiente y los avisos por día planificado

**Prioridad:** media.

**Documentos:**
- **06 B-08:** REG-06-111 (la jerarquía del plan, sin tiempo), REG-06-114 (la ejecución conserva su ocurrencia de referencia), REG-06-115 (como mucho una ejecución por ocurrencia identificable), REG-06-126 (el microciclo es la unidad de repetición semanal, sin duración fija) y REG-06-131 (no realizada no es lo mismo que sin registro).
- **DL-077:** la opción B («cada sesión lleva su ocurrencia prevista») se había dejado de lado porque el 06 no fija fechas (B10-06:364-375).
- **WP-06 §9.2:** «No realizada» sale solo de un acto explícito. **DL-088:** BE no inventa la hora de una sesión pasada. **DL-106.**
- **DL-133 D-5:** el recordatorio de entrenamiento llegaba todos los días; su opción C era «días de la semana en el plan; es otro paquete».
- **El paquete:** WP-AGENDA-DE-ENTRENAMIENTO (`docs/paquetes/WP-AGENDA-DE-ENTRENAMIENTO.md`).

**Estado:** IMPLEMENTADA el 2026-10-16: la API integrada (#174) y, en el PR siguiente (#175, integrado el mismo día), el editor del website y la pantalla de la APK. Falta ~~la APK construida y~~ probarla en un teléfono: la traen la APK 0.17.0-candidata.1 y las siguientes.

**Qué pasaba.** El plan de entrenamiento no tenía días. «Hoy» listaba todas las sesiones y la persona elegía cuál hacía (DL-077), y el recordatorio de las 22:00 llegaba todos los días, también en los de descanso. BE no podía decir qué sesión tocaba ni cuál quedó pendiente.

**Qué pidió y decidió Dirección el 2026-10-16:**
- «El plan de entrenamiento, solo los días que tendría que haber entrenado o que lo tenía planificado». La nutrición sigue con el recordatorio de todos los días.
- La persona puede pasar la sesión a otro día o saltearla: «el miércoles me tocaba pierna […] lo voy a pasar para mañana», o «fue directamente al tercer día planificado». «Todavía no metería más algoritmos en eso».
- «Avisa a las 10 am sobre el entrenamiento si es nuevo o atrasado, y a la noche en el caso de no haberlo cargado, 10 pm». La pendiente insiste dos días como mucho.
- «Ya podría arrancar con fechas exactas».

**El contrato:**

| Operación | Qué cambia |
|---|---|
| API-TRN-10 `PATCH /training/plans/{planId}` | Acepta `agenda`: `startDate`, `sessions` (cada sesión con sus `weekdays`) y `moves` (una fecha suelta movida: `sessionId`, `from`, `to`). Sin el campo, la que había se conserva, sin las sesiones que ya no están; `null` la quita. Una agenda que no se puede guardar es 422 `TRAINING_PLAN_STRUCTURE_INVALID` con los códigos `AGENDA_*` y la ruta de cada campo |
| API-SER-01 `GET /training/plans/{planId}/detail` | Trae `agenda`, o `null`. Es la lectura del profesional |
| **API-AGE-01** `GET /me/training/agenda` (nueva, familia AGE) | La agenda del día del titular: `today`, `pending` y `upcoming`, cada fecha prevista con su ocurrencia y lo que la resolvió. Sin agenda, las listas vacías |
| API-TRN-18 (confirmar) | Una «no realizada» de un día pasado ya no pide hora: rige el último instante de ese día local (D-5) |
| La corrida de recordatorios | La franja `MORNING` (10:00) y dos tipos de novedad: `TRAINING_SESSION_TODAY_REMINDER` y `TRAINING_SESSION_PENDING_REMINDER` |

**Lo decidido** (con el mandato del día; ~~todo espera ratificación~~ ratificado por Dirección el 2026-11-06, tal cual):
- **D-1 · Días de la semana, una fecha de inicio y fechas movidas a mano.** BE arma con eso las fechas exactas.
  - *Alternativas descartadas:* cargar cada fecha a mano (treinta fechas por plan); una fecha por microciclo (el 06 no fija su duración, REG-06-126).
- **D-2 · La agenda va en el contenido de la versión.** Se versiona con el plan, queda en la instantánea al activar y la hereda la sucesora, que el profesional puede cambiar.
  - *Alternativa descartada:* una tabla aparte, que se podría editar sin versión (contra B-06).
- **D-3 · La ocurrencia planificada se deriva y no se guarda:** (sesión, fecha prevista), desde que la versión rige.
  - *Alternativa descartada:* materializar las fechas al activar, que duplica el plan y obliga a migrarlo cuando cambia.
- **D-4 · Hacerla otro día la resuelve.** Una fecha prevista P de la sesión S queda resuelta por la primera ejecución de S desde P y antes de la próxima fecha de S, en cualquier condición; si no hay, por una anterior a P y posterior a la prevista anterior (la adelantó). Cada ejecución resuelve una sola fecha, y una de antes de que la versión rigiera no resuelve nada.
  - *Alternativa descartada:* una ocurrencia nueva por cada cambio de día de la persona. Es más fina, pero agrega un acto que Dirección no pidió.
- **D-5 · Saltear es registrarla «no realizada» en su fecha prevista**, con la ocurrencia de esa fecha (WP-06 §9.2, DL-106). Como no pasó nada que tenga hora, la API no la pide: rige el último instante de ese día local, o el último de la versión si otra la reemplazó ese día. Es un instante convencional, no la hora de una sesión: las pantallas no lo muestran como hora.
  - *Alternativas descartadas:* un estado «salteada» nuevo, sin respaldo en el 06; que cada cliente mande una hora inventada.
- **D-6 · Los avisos de entrenamiento:**
  - **a las 10:00:** si hoy toca una sesión que todavía no se hizo, «Entrenamiento de hoy»; y por cada sesión de los dos días anteriores que siguió sin registrar ni saltear, «Te quedó pendiente una sesión del miércoles»;
  - **a las 22:00:** si la de hoy sigue sin registrar ni saltear;
  - **un plan sin agenda no avisa;**
  - en la agenda del día, una pendiente se ve una semana, o hasta la próxima fecha de la misma sesión.
  - *Alternativa descartada:* seguir avisando todos los días (DL-133 D-5, opción A).
- **D-7 · Operaciones nuevas, no campos nuevos.** «Hoy» (API-TRN-14) y el plan (API-TRN-09) no cambian de forma, porque las APK instaladas los validan con esquemas estrictos (la prueba C01). La agenda del día va en API-AGE-01 y la del plan, en el detalle del profesional (API-SER-01).
  - *Alternativa descartada:* un campo opcional que solo viaja a quien declara una capacidad (`X-BE-Capabilities`, como DL-122). Funciona, pero contradice la regla de WP-ENTRENAMIENTO-SERIES: «Lo nuevo va en operaciones nuevas».
- **D-8 · Qué no se guarda:** una sesión que no está en el plan o que aparece dos veces, un día repetido, y un movimiento que no parte de una fecha prevista, se repite, cae antes del inicio o choca con otra fecha de la misma sesión. Al activar se vuelve a validar.
- **D-9 · Los textos no nombran la sesión.** La novedad guarda el tipo, el área y la fecha; el texto se arma al leer (DL-133 D-2) y dice el día de la semana de la fecha prevista. La pantalla de Entrenamiento muestra cuál es.
  - *Alternativa descartada:* guardar el nombre de la sesión en la novedad: sería contenido del plan en el centro de novedades, que DL-133 deja afuera.

**Cambia otras decisiones:**
- **DL-133 D-5** pasa de la opción A a la C.
- **DL-077:** la opción B entra como una capa de planificación encima de la clave de la opción A, que no cambia.

**Base de datos.** Migración aditiva `20261016210000_agenda_de_entrenamiento`: los dos valores nuevos de `TipoDeNovedad` y la restricción `novedad_recordatorio_coherente` con ellos. La agenda va en el JSON del contenido de la versión: no hay tablas ni columnas nuevas. La tarea programada corre también a las 13:00 UTC (`0 1,13,18 * * *`).

**Pruebas:**
- **dominio** (`agenda-de-entrenamiento.test.ts`, `novedades.test.ts`): el calendario, los movimientos, la validación, la resolución (a tiempo, tarde, adelantada, «no realizada», sin registro), lo pendiente, lo que viene y los textos;
- **integración** (`agenda-de-entrenamiento.int-spec.ts`): guardar, podar, quitar, la instantánea y la sucesora; la agenda del día; saltear sin hora; los avisos de las 10 y de las 22, una sola vez, y nada sin agenda; `contrato.int-spec.ts` observa API-AGE-01.

**Lo que queda abierto:**
- **La APK construida y en un teléfono:** la pantalla ya está (lo de hoy, lo pendiente con «Hacerla hoy» y «Saltearla», lo que viene, y la pregunta por la pendiente al empezar otra sesión).
- **Un plan con microciclos:** cada sesión de cada microciclo tiene sus propios días; la agenda no recorre los microciclos semana a semana (D-1). Si Dirección lo pide, es otra decisión.
- Varias pendientes dan un aviso cada una, dos mañanas como mucho.

**Provisorio en código:** D-1 a D-9.

**Condición de cierre:**
- el editor y la APK lo ofrecen, y una persona real recibe los avisos en el teléfono;
- Dirección ratifica D-1 a D-9, o cambia las que quiera.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, D-1 a D-9, tal cual: los días de la semana con la fecha de inicio y las fechas movidas a mano, la agenda en el contenido de la versión, la ocurrencia que se deriva y no se guarda, hacerla otro día, saltear como «no realizada», los avisos de las 10 y de las 22, las operaciones nuevas en lugar de campos nuevos, lo que no se guarda y los textos que no nombran la sesión. Queda la otra condición de cierre: una persona real recibe los avisos en el teléfono.

## DL-138 — Entrar con Google verificado por la API, y la declaración de mayoría de edad en toda alta: la familia GOO

**Prioridad:** alta (va antes de la entrega).

**Documentos:**
- **04:** RF-003 (P1, «Acceder mediante Google sin duplicar identidad»: «Google no concede roles ni verificaciones; la indisponibilidad del proveedor no impide el acceso local») y RF-001 («un correo ya asociado no produce una segunda cuenta»).
- **05:** UC-E05, con sus excepciones E01 (proveedor indisponible: «se informa la contingencia y se ofrece acceso local»), E02 (identidad ambigua: «no se vincula ni crea sesión hasta resolver la asociación») y E03 (resultado no verificable: «no se crea sesión»). UC-E06 (administrar métodos, P2) queda fuera.
- **06:** B-01 §5.6, «Método de acceso»: local o federado, nunca una identidad paralela (REG-06-21; INV-06-21 e INV-06-24).
- **08:** §24.1 (BE es la fuente de identidad; Google es un método de acceso), §24.5 (sin revelar la existencia de cuentas), §24.6 (el cambio de método de acceso es auditable), §24.7 a («el alta requiere declaración de fecha de nacimiento/mayoría de edad») y §42, ítem 22.
- **09:** §12 («Google Identity · RF-003 P1 · outlined») y 09v12 §11, que bosqueja `POST /auth/federated/google/authorize` y `/complete` y aclara: «Los paths finales pueden ajustarse al mecanismo OAuth sin cambiar la semántica». No contrata ninguna operación.
- **DL-012** (sesiones), **DL-023** (la declaración de mayoría de edad) y **DL-133/DL-136** (cómo se declaran las familias propias de BE).
- **El paquete:** WP-ACCESO-GOOGLE.

**Estado:** IMPLEMENTADA el 2026-10-16: la API y, en la misma rama (`wp-acceso-google`, ~~sin integrar~~ integrada en `main` ese día, #176, `4a546cb`), la web y la APK (ver el avance). ~~Falta que Dirección cree los client IDs de Google y que una persona real entre con Google desde el teléfono.~~ Validada por una persona el 2026-10-17 con la APK 0.17.0-candidata.2 (`docs/ESTADO-Y-RUTA-DE-CIERRE.md`).

**Qué pasaba.** Solo se entraba con correo y contraseña: RF-003 quedó fuera de alcance desde WP-02 (el enum de métodos tenía solo `LOCAL`). Y el alta no pedía la declaración de mayoría de edad (DL-023, opción A provisoria).

**Qué aprobó Dirección el 2026-10-16.** «Sí, en cuanto a tus recomendaciones, están todas aprobadas»:
1. **Entrar con Google, verificado por la propia API de BE.** El cliente obtiene un ID token de Google; la API lo verifica y abre o crea la cuenta BE. No Firebase Authentication. Las sesiones, la revocación y los permisos de BE siguen como están.
2. **Si ya hay una cuenta BE con ese mismo correo** (método local), Google se le vincula **solo después de que la persona confirma la contraseña de esa cuenta**. Nunca se vincula sola.
3. **El correo y la contraseña siguen** como método de acceso.
4. **Antes de la entrega.**

A eso se suma lo que pide el legajo: **toda alta, local y con Google, exige que la persona declare que es adulta** (08 §24.7 a; el MVP atiende solo a personas adultas).

**El desvío del bosquejo del 09.** El 09 bosqueja un flujo «authorize/complete» (la API como cliente OAuth, con redirección, `state` y PKCE). BE verifica en cambio el **ID token** que el cliente obtiene con las bibliotecas de Google (Google Identity Services en el website, el Google Sign-In de Play Services en la APK; ver el avance). Es el camino estándar para aplicaciones nativas y no deja ningún secreto de cliente en los dispositivos. La semántica del bosquejo se conserva: Google identifica un método de acceso, BE conserva la identidad, no se crea una segunda, el acceso local no se degrada y una falla de Google no lo bloquea. El `state` contra CSRF del bosquejo protege la redirección al servidor, que acá no existe: la sesión de BE es un Bearer en memoria (DL-012), sin cookie que un tercero pueda forzar.

**La familia GOO** (IDs propios de BE, como NOV e INV). Las tres son públicas: autentican con el ID token, que viaja solo en el cuerpo. Responden la sesión **exactamente como API-ACC-02** (la misma fila de sesión, el mismo Bearer de 12 h, la misma superficie y la misma revocación).

| ID | Operación | Respuesta | Errores propios |
|---|---|---|---|
| API-GOO-01 | `POST /api/v1/auth/federated/google/sessions` `{ idToken }` | 201 la sesión, si esa cuenta de Google ya es un método de una identidad | 401 GOOGLE_TOKEN_INVALID; 401 INVALID_CREDENTIALS (cuenta suspendida o cerrada, como el login); 404 GOOGLE_ACCOUNT_NOT_FOUND y 409 GOOGLE_LINK_REQUIRED, los dos con `details.email`; 422 GOOGLE_EMAIL_NOT_VERIFIED; 429; 503 DEPENDENCY_UNAVAILABLE |
| API-GOO-02 | `POST /api/v1/auth/federated/google/links` `{ idToken, credential }` | 201 la sesión de la cuenta local, con el método GOOGLE agregado | 401 GOOGLE_TOKEN_INVALID; 401 INVALID_CREDENTIALS (el mismo del login: contraseña incorrecta, correo sin cuenta con contraseña, cuenta no operativa); 409 GOOGLE_ACCOUNT_ALREADY_LINKED; 422 GOOGLE_EMAIL_NOT_VERIFIED; 429; 503 |
| API-GOO-03 | `POST /api/v1/auth/federated/google/registrations` `{ idToken, registrationIntent, termsAcceptance, privacyAcknowledgement, adultDeclaration }` | 201 la sesión de la identidad nueva; 200 si esa cuenta de Google ya tenía identidad | 401 GOOGLE_TOKEN_INVALID, INVALID_CREDENTIALS; 409 GOOGLE_LINK_REQUIRED (con `details.email`), REGISTRATION_NOT_AVAILABLE; 422 VALIDATION_FAILED (la declaración), TERMS_VERSION_NOT_ACCEPTABLE, PRIVACY_VERSION_NOT_ACCEPTABLE, GOOGLE_EMAIL_NOT_VERIFIED; 429; 503 |

Y **API-ACC-01** suma `adultDeclaration: { versionId, declared }`: sin ella, 422 TERMS_VERSION_NOT_ACCEPTABLE con el issue `ADULT_DECLARATION_REQUIRED` (D-10); sin marcar, 422 VALIDATION_FAILED con `ADULT_DECLARATION_REQUIRED`; con otra versión, 422 VALIDATION_FAILED con `ADULT_DECLARATION_VERSION_NOT_ACCEPTABLE`.

**Lo decidido** (con el mandato del día; todo espera ratificación):
- **D-1 · La API verifica el ID token, sin dependencias nuevas.** Lee las claves públicas de Google (el JWKS de `https://www.googleapis.com/oauth2/v3/certs`) y verifica la firma RS256 con `node:crypto`. Exige el emisor (`accounts.google.com` o `https://accounts.google.com`), la audiencia (uno de los client IDs de BE; con varias, la parte autorizada `azp` también), el vencimiento y la emisión con una tolerancia de 60 s, una vigencia de un día como máximo, un `sub` válido y `email_verified === true`. El algoritmo es fijo: nunca el que declare el token (sin `none`, sin HS256).
  - *Alternativas descartadas:* `google-auth-library` (una dependencia nueva para lo mismo, con su propia superficie de auditoría; ver DL-114); el endpoint `tokeninfo` de Google (una llamada a Google en cada acceso, y Google no lo recomienda para producción); Firebase Authentication (descartada por Dirección).
- **D-2 · La configuración.** `GOOGLE_CLIENT_IDS`: los client IDs del website y de la APK, separados por coma. Son públicos, no secretos; un valor que no tiene la forma de un client ID de Google no arranca (un secreto pegado por error, por ejemplo), y el mensaje nunca repite el valor. **Sin la variable, la familia GOO responde 503 DEPENDENCY_UNAVAILABLE con `details.fallback.localAccess: true`** (UC-E05 E01), y el acceso local sigue igual. `GOOGLE_JWKS_URL` se puede cambiar para que las pruebas firmen con claves propias sin red, como WP-08 D-H; en producción, solo https.
- **D-3 · Qué toma BE de Google: el `sub` y el correo verificado. Nada más.** El `sub` es el identificador estable de la cuenta, que Google nunca reasigna; el correo, normalizado como el identificador local. Ni el nombre ni la foto (minimización): el nombre visible sigue siendo el que la persona declara (DL-009).
- **D-4 · El método GOOGLE.** Un `metodo_de_acceso` con `tipo = GOOGLE`, `referencia` = el `sub` y una columna nueva, `correo`, con el correo verificado al asociarlo (solo GOOGLE la lleva: CHECK). Un `sub` es de una sola identidad (el índice único de siempre) y una identidad tiene como máximo una cuenta de Google (índice parcial).
- **D-5 · Un correo es de una sola identidad, también entre métodos** (RF-001; INV-06-21). Sin esto, quien creara la cuenta con Google podría después registrarse con el mismo correo y contraseña, y tener dos identidades. Ningún índice único lo puede decir (la misma identidad sí tiene los dos métodos con el mismo correo: es la vinculación), así que toda alta y toda vinculación toman un **cerrojo transaccional por correo** antes de mirar si está libre, y un **disparador** de la base repite la verificación con el mismo cerrojo. Consecuencias:
  - el alta local con el correo de una cuenta creada con Google responde el mismo 409 neutral de siempre (DL-010);
  - el alta con Google con el correo de una cuenta local responde GOOGLE_LINK_REQUIRED: nunca una identidad paralela.
  - *Alternativas descartadas:* no guardar el correo de Google (deja la doble identidad); una tabla de correos aparte (más cambios y un traspaso de los datos existentes, para la misma garantía).
- **D-6 · Vincular exige la contraseña, con las reglas del login.** API-GOO-02 verifica la contraseña de la cuenta local del mismo correo con el mismo trabajo en todas las ramas (bcrypt contra el señuelo si no hay credencial), responde **el mismo 401 neutral que API-ACC-02** y consume **los mismos cupos de intentos que el login para ese correo**: vincular no es otra vía para probar contraseñas. Solo se vincula un Google con el mismo correo que la cuenta; vincular uno con otro correo es UC-E06 (P2), fuera de alcance. Repetir la vinculación con la misma cuenta abre otra sesión sin duplicar nada.
- **D-7 · Entrar con Google nunca vincula ni crea.** Si ninguna identidad tiene esa cuenta de Google, API-GOO-01 dice qué falta: 409 GOOGLE_LINK_REQUIRED (hay una cuenta con contraseña y ese correo) o 404 GOOGLE_ACCOUNT_NOT_FOUND (el cliente ofrece el alta), con el correo en `details` para que la pantalla no tenga que leer el token. **No es enumeración** (08 §24.5): la respuesta solo la recibe quien tiene un ID token válido de Google para ese correo, es decir, su dueño. Una cuenta suspendida o cerrada recibe el 401 neutral del login (UC-P26 E02).
- **D-8 · El alta con Google, sin Idempotency-Key e idempotente por la cuenta de Google.** Si el `sub` ya tiene identidad, abre la sesión y responde 200: un reintento después de perder la respuesta no crea otra, y altas simultáneas con la misma cuenta terminan en una sola identidad. No hay activación: Google verificó el correo.
  - *Alternativa descartada:* una Idempotency-Key con la respuesta guardada, como API-ACC-01. Guardaría el Bearer en claro en `registro_de_idempotencia`, que solo se agrega (el mismo motivo que DL-136 D-5).
- **D-9 · La declaración de mayoría de edad.** Un acto registrable `MAYORIA_DE_EDAD` con la evidencia del 08 §12.2: la versión del texto que la persona vio (`mayoria-de-edad-2026-10`, «Declaro que tengo 18 años o más. BE es solo para personas adultas.»), su hash, la finalidad (`ELEGIBILIDAD_POR_MAYORIA_DE_EDAD`, la «finalidad exclusiva de elegibilidad» del 08:572), la superficie y la evidencia técnica. Una por identidad, no se revoca (el cierre la conserva como evidencia del alta) y la declara su titular: la base lo exige. **Sin fecha de nacimiento:** el 08:572 admite «fecha de nacimiento/mayoría de edad», y la fecha sería un dato C3 más sin otra finalidad. El texto no lleva el aviso de demostración: es la declaración de la persona, con las palabras aprobadas, no un texto legal de BE.
  - *Alternativa:* pedir la fecha de nacimiento y calcular la edad. Más datos para la misma decisión.
- **D-10 · Las APK instaladas.** Desde este cambio, una APK instalada no puede crear cuentas: no muestra la casilla. El alta local sin la declaración responde 422 **TERMS_VERSION_NOT_ACCEPTABLE** con el issue `ADULT_DECLARATION_REQUIRED`, porque es el único código que esas APK traducen a «Los textos cambiaron. Actualizá la app para continuar.» (y el website instalado, a «Los textos cambiaron… Recargá la página»). Es cierto en lo que importa: cambió el conjunto de textos del alta. Con la declaración sin marcar o con otra versión, el 422 VALIDATION_FAILED con el issue preciso.
  - *Alternativa:* VALIDATION_FAILED también para la falta. Más puro, pero la APK instalada diría «El servicio no está disponible en este momento».
- **D-11 · Los cupos de intentos.** API-GOO-01: el global por red antes de verificar el token, y los del login por cuenta, con la cuenta de Google como identificador (no comparte el cupo de la contraseña, porque no prueba ningún secreto de BE). API-GOO-02: los del login con el correo como identificador, compartidos con API-ACC-02 (D-6). API-GOO-03: el del registro por red, como API-ACC-01.
- **D-12 · Las claves de Google.** Se guardan según su `Cache-Control` (entre un minuto y un día). Un `kid` desconocido relee las claves, porque Google las rota, pero como mucho una vez por minuto: un token inventado no hace que BE consulte a Google en cada pedido. Sin respuesta de Google se siguen usando las ya leídas (Google las publica con días de margen); sin ninguna, 503.
- **D-13 · Auditoría y rastro.** Cada rechazo queda en la auditoría con su motivo real (`TOKEN_FIRMA`, `TOKEN_AUDIENCIA`, `TOKEN_VENCIDO`, `CORREO_NO_VERIFICADO`, `GOOGLE_NO_CONFIGURADO`, `CLAVES_NO_DISPONIBLES`, `VINCULACION_REQUERIDA`, `CUENTA_DE_GOOGLE_INEXISTENTE`, `CUENTA_SUSPENDIDA`…). La vinculación deja el hecho `MetodoDeAccesoAsociado` (REG-06-21) y una fila de auditoría del cambio de método (08 §24.6). **El ID token no queda en ningún registro**: ni en la auditoría, ni en los hechos, ni en la procedencia, ni en los logs (lo verifica una prueba).

**Base de datos.** Dos migraciones aditivas, sin tablas nuevas ni booleanos:
- `20261016220000_tipos_de_acceso_google`: `TipoDeMetodoDeAcceso.GOOGLE`, `TipoDeTexto.MAYORIA_DE_EDAD` y `TipoDeActoRegistrable.MAYORIA_DE_EDAD` (aparte: PostgreSQL no deja usar un valor de enum en la transacción que lo agrega).
- `20261016220100_acceso_google`: la versión del texto; la columna `metodo_de_acceso.correo` con su índice y dos CHECK (solo GOOGLE la lleva; la forma del `sub` y del correo); `metodo_de_acceso_un_google_por_identidad` (índice parcial); el disparador `metodo_de_acceso_sin_identidad_paralela` (D-5); `acto_registrable_una_mayoria_de_edad` (índice parcial); y el disparador de los actos con un agregado: un `MAYORIA_DE_EDAD` declara una versión de su tipo y lo declara su titular.

**Pruebas:**
- **contra PostgreSQL, con un Google falso local** (claves RSA propias; ninguna prueba llama a Google): `test/integration/acceso-google.int-spec.ts`. Cubre el alta con Google con sus tres actos, la falta de la declaración, el reintento y seis altas simultáneas con la misma cuenta (una identidad); entrar con una cuenta existente, la inexistente y la suspendida o cerrada; la cuenta local con el mismo correo (vinculación requerida, la contraseña incorrecta con la respuesta del login, la correcta, y después entrar sin contraseña); el cupo compartido con el login; el alta local con el correo de una cuenta de Google; lo que la base rechaza por sí sola; los tokens con otra firma, otra audiencia, vencidos, de otro emisor, con `alg: none` o sin el correo verificado; que el token no quede en ningún registro; y Google sin configurar o caído;
- **el verificador, sin red:** `apps/api/src/acceso-google/verificador-de-google.spec.ts`;
- **la declaración en el alta local:** `test/integration/registro.int-spec.ts`; **el contrato:** `contrato.int-spec.ts` observa las tres operaciones (y el 503 en una segunda app sin client IDs); **la base:** `schema.int-spec.ts` fija que el disparador toma el cerrojo con la misma clave que el código;
- **el dominio:** `packages/domain/src/acceso-google.test.ts` (la regla de la declaración, los schemas, el OpenAPI, el cliente y el copy).

**Lo que tiene que hacer Dirección** (sin esto, la API ya responde un 503 limpio y el acceso local sigue igual):
1. En Google Cloud Console, en un proyecto de BE: configurar la **pantalla de consentimiento de OAuth** (externa; nombre BE, correo de soporte y el dominio del website), en modo de prueba con los usuarios de prueba, o publicada.
2. Crear un **client ID de tipo «Aplicación web»**, con el origen autorizado del website (la URL de Render del website de test). Lo usa el website, y la APK también, como `webClientId`.
3. Crear un **client ID de tipo «Android»**, con el paquete `com.elianbufi.be` y la huella SHA-1 del certificado con que se firma la APK. Sale de `keytool -list -v` sobre el keystore, o de la página de firma de la app en Play si la firma Google; la sesión principal la provee.
4. Cargar los dos en be-api como `GOOGLE_CLIENT_IDS`, separados por coma. No son secretos y no hace falta el secreto de cliente.
5. Cargar el client ID «Aplicación web» en el build del website (`BE_GOOGLE_WEB_CLIENT_ID`, en be-web) y en el de la APK (`GOOGLE_WEB_CLIENT_ID`). Sin eso no aparece el botón (docs/DESPLIEGUE.md, «Entrar con Google»).

**Avance del 2026-10-16: el website y la APK** (rama `wp-acceso-google`, ~~sin integrar; sin probar con Google real ni en el teléfono~~ integrada en `main` ese día, #176; validada por una persona el 2026-10-17 con la 0.17.0-candidata.2).
- **La casilla de mayoría de edad** en el alta con correo de las dos apps, con el texto de la versión vigente como etiqueta; sin marcarla no se envía el alta. Con esto el alta del website vuelve a funcionar al integrar (D-10); las APK ya instaladas siguen diciendo «Actualizá la app».
- **«Continuar con Google»** en Iniciar sesión y en Crear cuenta, solo si el build tiene el client ID «Aplicación web» (`BE_GOOGLE_WEB_CLIENT_ID` en el website, `GOOGLE_WEB_CLIENT_ID` en la APK); sin él, nada cambia. Una regla del dominio para las dos apps (`pasoDeAccesoConGoogle`): la sesión se guarda como la del login; GOOGLE_LINK_REQUIRED lleva a confirmar la contraseña (API-GOO-02); GOOGLE_ACCOUNT_NOT_FOUND, al alta con las tres casillas (API-GOO-03, como asesorado: igual que el alta con correo, DL-024); el 503, a «Ahora no podemos usar Google» con el correo y la contraseña a mano.
- **El website** usa Google Identity Services. En be-web, la CSP admite solo `https://accounts.google.com/gsi/`, y el Referrer-Policy pasa de `no-referrer` a `strict-origin-when-cross-origin`: Google valida el client ID con el origen que lee del Referer, y sin él rechaza todo. Hacia otros sitios viaja solo el origen.
- **La APK** usa `@react-native-google-signin/google-signin` 16.1.5, gratuita y fijada. En Android es el Google Sign-In de Play Services, que Google marcó como heredado: la versión con Credential Manager es paga. Se carga recién al tocar el botón, y sin su plugin de configuración, que en Android no hace falta (solo configura iOS o Firebase).
- **Pruebas:** `pasos-de-acceso-google.test.ts` y `scripts/acceso-con-google.test.mjs`.

**Lo que queda abierto:**
- ~~**La web y la APK:** hechas en `wp-acceso-google` (ver el avance), sin integrar. Hasta que se integren, el alta local de la web no funciona en un ambiente con esta API (D-10): conviene integrar la API y la web juntas.~~ **Resuelto el 2026-10-16:** la API, la web y la APK se integraron juntas (#176, `4a546cb`). Las APK instaladas no pueden crear cuentas hasta actualizarse.
- **El texto de privacidad (A2) no nombra a Google.** Antes de datos reales tiene que decir que, si la persona entra con Google, BE recibe de Google su identificador de cuenta y su correo verificado (08 §34, inventario de terceros). Es un texto legal: no se tocó.
- **Un correo que Google reasigna** (una cuenta de Google borrada y otra nueva con el mismo correo): el `sub` nuevo no encuentra identidad, y su alta responde el 409 neutral, porque el correo es de otra identidad. Se resolvería con UC-E06.
- **El correo guardado es el del momento de asociar.** Si cambia en Google, BE sigue entrando por el `sub` y conserva el anterior; actualizarlo sería un hecho nuevo (el método solo se agrega).
- **Retirar o cambiar la cuenta de Google vinculada, o agregarle una contraseña a una cuenta creada con Google:** UC-E06 (P2), fuera de alcance.
- **Sin un nonce del servidor:** un ID token robado se podría usar hasta que vence (una hora). Viaja solo por HTTPS y en el cuerpo, y nunca se registra. *Alternativa:* una operación que emita un nonce firmado y verificar el `nonce` del token (una llamada más por acceso).
- **El procedimiento ante un menor que declaró falsamente** (08 §24.7 c) y su ensayo (gate §42, ítem 22) no son parte de este paquete.

**Provisorio en código:** D-1 a D-13.

**Condición de cierre:**
- Dirección crea los client IDs y los carga en be-api;
- la web y la APK ofrecen «Continuar con Google» y la casilla de mayoría de edad, y una persona real entra con Google desde el teléfono;
- Dirección ratifica D-1 a D-13, o cambia las que quiera;
- con eso, DL-023 queda cerrada en lo que toca al alta (la invitación y la declaración), y lo que resta del 08 §24.7 es el procedimiento ante un menor descubierto.

## DL-139 — El buscador de los catálogos: el orden de las palabras, los plurales y los errores de tipeo

**Prioridad:** media.

**Documentos:**
- **09v9:648-654** (API-NUT-13) y **09v10:838-854** (API-TRN-13): `q` es el texto a buscar en el nombre. El 09 no dice cómo se compara ni en qué orden vuelven los resultados.
- **B10-05 §18** (`CAND-10-NUT-05`) y **B10-06** (`CAND-10-TRN-05`): «Agregar ítem → buscar catálogo BE», sin más detalle.
- **07 §53** (07:2542, «PostgreSQL estándar (sin extensiones propietarias; Prisma)») y §53-bis.3 (07:2641: lo que no se usa son las «Extensiones de PostgreSQL exclusivas del proveedor», porque rompen el `pg_dump` portable).
- **DL-130** (las variantes `BUSQUEDA`, con el texto en el cuerpo) y **DL-098** (la búsqueda en los proveedores, abierta).
- **El paquete:** WP-BUSQUEDA.

**Estado:** IMPLEMENTADA el 2026-10-16 en `wp-busqueda`, ~~sin integrar~~ integrada en `main` ese día (#177, `284affa`).

**Qué pasaba.** El buscador encontraba un nombre solo si contenía lo escrito tal cual y de corrido (desde la mañana del 16, sin tildes ni mayúsculas). «pollo pechuga» no encontraba «Pechuga de pollo», «huevos» no encontraba «Huevo» y «manzna» no encontraba nada.

**Qué pidió Dirección el 2026-10-16** (tanda 3, aprobada entera): «la búsqueda: el orden de las palabras, los plurales y los errores de tipeo».

**Qué cambia para quien busca:**
- «pollo pechuga» encuentra «Pechuga de pollo»; «banca press», «Press de banca»; «curl biceps», «Curl de bíceps».
- «huevos» encuentra «Huevo»; «limones», «Limón»; «nueces», «Nuez»; «nuez», «Nueces»; «sentadillas», «Sentadilla».
- «manzna» encuentra «Manzana»; «sentadila», «Sentadilla»; «merlusa», «Merluza»; «zanahria», «Zanahoria».
- Primero va el nombre igual a lo escrito: «huevos» trae primero «Huevo», y «brocoli» trae «Brócoli» antes que «Brócoli hervido y escurrido, sin sal».
- Es igual en los buscadores de la web (el editor de planes, las recetas y los registros) y en la API para el asesorado que busca qué ejercicio hizo. Las respuestas no cambian de forma.

**Lo decidido** (con el mandato del día; todo espera ratificación):
- **D-1 · Cada palabra, en cualquier orden.** Lo escrito se parte en palabras por los espacios, y cada una tiene que estar dentro del nombre. Los signos pegados a una palabra no cuentan («pollo,»); los del medio sí («1,5%»). Los conectores cortos (a, al, con, de, del, e, el, en, la, las, lo, los, o, u, y) no se exigen si hay otras palabras. «sin» sí se exige, porque dice algo («café sin azúcar»).
  - *Alternativa descartada:* la búsqueda de texto completo de PostgreSQL (`to_tsvector('spanish', …)`). Recorta las palabras con reglas propias poco previsibles, no encuentra una palabra a medio escribir («pech») sin otra sintaxis, necesita otra extensión para las tildes y no tolera errores de tipeo.
- **D-2 · El plural, con cuatro reglas y sin diccionario** (`formasDeLaPalabra`): sin la «s» final, sin la «es» final (no después de «c»), «ces» → «z» y «z» → «ces». Ninguna forma queda con menos de tres letras: «res» no se recorta. Basta con que una forma esté dentro del nombre, así que una forma de más solo agrega resultados.
  - *Alternativa descartada:* un lematizador (Snowball u otro). Es más completo, pero recorta de más y es difícil de predecir. Dirección pidió el plural, no la raíz de cada palabra.
- **D-3 · Los errores de tipeo, con `pg_trgm` y palabra por palabra.** Una palabra que no está en el nombre igual lo encuentra si ella, o una de sus formas, se parece a una de sus palabras: `strict_word_similarity(forma, nombre) ≥ 0,45` («manznas» se mide también como «manzna»). Vale para formas de al menos cuatro letras o números, sin signos: así «%» y «_» se siguen buscando tal cual. Cada palabra escrita tiene que estar o parecerse: «manzna helicoptero» no trae «Manzana».
  - **El umbral, medido en PostgreSQL 16 con `pg_trgm` 1.6** (similitud de trigramas, de 0 a 1): entran «sentadila» (0,75 con «sentadilla»), «cebola» (0,67), «zanahria» (0,58), «espinca» (0,55), «garbansos» (0,54), «manzna» (0,5), «pechga» (0,5) y «merlusa», «naranaj» y «triseps» (0,455). Quedan afuera «leche» con «lechuga» (0,4), «escalador» con «escalera» (0,36), «zapato» con «zapallo» (0,36), «pera» con «perejil» (0,3) y «helicoptero» con todo. Con 0,5 se perdían «merlusa» y los demás cambios de una letra en palabras de siete; con 0,4 entraba «lechuga» al buscar «leche».
  - *Alternativas descartadas:*
    - `similarity` contra el nombre entero: castiga los nombres largos («sentadila» contra «Sentadilla búlgara sintética» apenas pasa de 0,3);
    - `word_similarity`, que no respeta dónde empiezan las palabras: premia el comienzo y no separa un error de una palabra ajena. «zapato» y «zapallo» dan 0,57, lo mismo que «manzna» y «manzana», y «leche» con «lechuga», 0,67;
    - la distancia de Levenshtein (`fuzzystrmatch`): precisa para errores de una letra, pero es otra extensión, y hay que partir el nombre en palabras dentro de la consulta;
    - en memoria, sobre los candidatos: hoy alcanzaría, porque los catálogos son chicos, pero lee el catálogo visible entero en cada búsqueda, duplica la normalización y saca de la base el orden y la paginación.
  - **Por qué no choca con el 07 §53:** `pg_trgm` es parte de PostgreSQL (contrib), no de un proveedor. Viene con la imagen `postgres:16-alpine` de la CI, con el PostgreSQL embebido de las pruebas locales, con Render y con cualquier PostgreSQL administrado, y `pg_dump` la lleva. Desde PostgreSQL 13 es de confianza: la crea el dueño de la base, sin superusuario.
- **D-4 · «Casi nada» es menos de 3.** Si las palabras traen menos de 3 nombres, la primera página se completa con los parecidos, detrás de los exactos y del más parecido al menos parecido. Los parecidos van solo en la primera página y no tienen página siguiente. Una búsqueda con resultados suficientes no trae parecidos, y una página pedida con cursor tampoco.
  - *Alternativas descartadas:* parecidos siempre, mezclados (ruido cuando lo escrito existe); solo cuando no hay ninguno (no es el «casi nada» del pedido); paginar los parecidos (el cursor tendría que llevar el puntaje, y la web nunca pide una segunda página: muestra las primeras 20).
- **D-5 · El orden:** primero el nombre igual a lo escrito (también en singular o en plural), después los que empiezan con la primera palabra, después los que tienen todas y al final los parecidos. Dentro de cada grupo, el orden de siempre: lo más nuevo primero y, a igualdad, por identificador.
  - *Alternativas descartadas:* el orden de siempre para todo (el nombre exacto quedaba en la segunda página si había más de 20 coincidencias más nuevas, y con el catálogo base aprobado «pollo» o «arroz» van a traer muchas); alfabético dentro de cada grupo (cambia el orden que ya conocen la web y las pruebas).
- **D-6 · El cursor lleva el grupo.** Sigue opaco: base64url de [momento, id, grupo], así que cada página sigue el mismo orden. Uno de antes de este cambio ([momento, id]) se lee como del último grupo: la lista sin texto sigue exactamente donde estaba.
  - *Alternativa descartada:* recalcular el grupo del último servido leyendo su versión. Es otra lectura por página, y depende de que esa fila se siga viendo.
- **D-7 · Las cuatro operaciones buscan igual,** para el profesional y para el asesorado: API-NUT-13 y API-NUT-13-BUSQUEDA, API-TRN-13 y API-TRN-13-BUSQUEDA. Las respuestas no cambian de forma: la prueba de esta DL valida API-TRN-13, que lee la APK instalada, contra su esquema congelado. Cambia qué filas vienen y en qué orden. El contrato (`openapi.ts`) lo dice en las cuatro.
- **D-8 · Qué búsquedas quedan como están:**
  - **la de la línea de tiempo** (API-DSH-04-BUSQUEDA, DL-127): ya exige todas las palabras en cualquier orden y sin tildes, pero busca en el texto de los hechos de una persona, no en un nombre de catálogo, y cuenta las coincidencias (`totalMatching`). Un parecido sumaría hechos que solo se parecen a lo buscado en el registro de salud de alguien;
  - **la del directorio de asesorados** del website: filtra en la pantalla nombres y referencias de personas. El plural no aplica a un nombre, y un parecido mostraría a otra persona;
  - **«Mis habituales», «Mis recetas» y «Mis ejercicios»:** son listas, sin búsqueda por texto. Si alguna la suma, que use este mismo módulo (`apps/api/src/http/busqueda.ts`);
  - **la de los proveedores externos** (Open Food Facts y wger): sigue en DL-098.

**Base de datos.** Migración aditiva `20261016230000_busqueda_con_errores_de_tipeo`: `CREATE EXTENSION IF NOT EXISTS pg_trgm`. Sin índices: cada búsqueda recorre el catálogo visible, que hoy son 48 alimentos y 12 ejercicios sembrados más los propios de cada profesional (el catálogo base aprobado lo lleva a unos cientos). Si llega a miles, el paso siguiente es un índice GIN de trigramas sobre el nombre comparable.

**Pruebas:**
- **unitarias** (`apps/api/src/http/busqueda.spec.ts`): las formas de cada palabra, cómo se parte lo escrito, qué palabra admite parecido, el cursor (también uno anterior) y las dos consultas sin base, con un cliente que guarda lo que se le pide: los comodines escapados en cada forma, cuándo se buscan parecidos y cuándo no, y el cursor con el grupo;
- **integración** (`test/integration/busqueda-tolerante.int-spec.ts`), con las filas sembradas y con las propias: el orden de las palabras, los plurales, los errores de tipeo, sin falsos parecidos («leche», «zapato», una palabra ajena), los comodines, el orden del resultado, la paginación por grupos, los parecidos solo en la primera página, que un parecido no muestra lo que no se ve, y API-TRN-13 contra el esquema congelado de la APK. `busqueda-sin-tildes.int-spec.ts` sigue igual y en verde.

**Lo que queda abierto:**
- **Los nombres alternativos** (palta y aguacate, frutilla y fresa, «squat»): Dirección aprobó una tabla de nombres alternativos para alimentos y ejercicios (tanda 3 del 2026-10-16). Es otro paquete; este buscador los buscaría como más nombres de cada ítem. *Hecho en DL-141 (tramo 1, D-2).*
- **Algunos errores en palabras cortas:** «biseps» por «bíceps» (0,4), «frutiya» por «frutillas» (0,38) y «tomte» por «tomate» (0,44) quedan afuera con 0,45. Bajar el umbral trae falsos parecidos. Una normalización fonética (z, s y c; v y b; ll e y) sería otra decisión.
- **La web no distingue los parecidos:** se muestran como un resultado más. Marcarlos («¿Quisiste decir…?») necesita un dato nuevo en la respuesta, en una operación nueva para no tocar lo que leen las APK instaladas.
- La línea de tiempo y el directorio (D-8), y **DL-098** (los proveedores).
- **Un índice**, si el catálogo crece a miles.

**Provisorio en código:** D-1 a D-8.

**Condición de cierre:**
- Dirección prueba el buscador en el website, con sus palabras;
- ratifica D-1 a D-8, o cambia las que quiera (el umbral, el «casi nada», los conectores).

---

## DL-140 — La nota de coordinación entre los profesionales de una persona: API-CRD-01, su lectura en la línea de tiempo y la de la persona

**Prioridad:** alta (RF-057 es P0, del núcleo que no se recorta).

**Documentos:**
- **04:** RF-057 (P0): «documentar contexto de coordinación sin transferir responsabilidad ni facultades entre especialidades». La nota conserva autor, destinatarios o alcance y dominio; no modifica planes ajenos; solo la consultan actores autorizados.
- **05:** UC-E07 (§11.8), extensión de UC-P24, con UC-I02 y UC-I03: los límites a la vista (paso 6), el autor y la visibilidad autorizados en dos tiempos (pasos 3 y 5), «no existe chat general», «una referencia protegida no se vuelve visible por incluirla en la nota».
- **06:** T-06-43 (M-11): autor, destinatario, alcance y pertinencia, sin transferencia de responsabilidad.
- **08:** §9.15 y 08:495 (la persona ve toda su historia: sin notas secretas); §11-bis.3 (el texto libre queda fuera de la vista pertinente por defecto y no se resume automáticamente); Q-005 y §14 (con el vínculo en pausa o terminado no hay lectura profesional); §52, VJR-5 (la circulación intra-equipo, sin validar).
- **09:** §11.6, API-CRD-01 `POST /api/v1/advisees/{adviseeId}/coordination-notes`. «No se crea un GET P0 específico»: la lectura autorizada es la de la línea de tiempo y el tablero.
- **11A:** TEST-RF-057 y TEST-UC-E07.
- **La propuesta:** `docs/propuestas/NOTAS-DE-COORDINACION_ficha.md`. **El paquete:** `docs/paquetes/WP-NOTAS-DE-COORDINACION.md`.

**Estado:** IMPLEMENTADA el 2026-10-17 en `wp-notas-de-coordinacion`, ~~sin integrar~~ integrada en `main` ese día (#178, `de3a306`): la API, el website y la APK. Falta ~~construir la APK y~~ probarla en el teléfono: la traen la APK 0.17.0-candidata.2 y las siguientes.

**Qué decidió Dirección el 2026-10-16.** Hacerla «con todas las opciones recomendadas» de la propuesta: CRD-D1 a CRD-D8, la opción A o la recomendada en cada una.

**Lo decidido** (aprobado):
- **D-1 (CRD-D1) · Quién la recibe.** El autor elige entre «todos los profesionales que acompañan a la persona» y uno en particular. En los dos casos, solo los que ese día tienen con ella un vínculo aceptado y el B2 vigente, en cualquier alcance. Los destinatarios concretos se guardan al escribirla (`destinatario_de_nota`): la visibilidad no cambia sola si después se suma otro profesional.
  - *Alternativas descartadas:* B, siempre todos; C, por alcance («quien lleve Nutrición»), que se rompe cuando una misma persona lleva dos áreas.
- **D-2 (CRD-D2) · La lee la persona,** en la APK («Notas entre tus profesionales») y en su historia. Al escribirla, el profesional ve «La persona también la lee, en su app».
  - *Alternativa descartada:* B, solo por la exportación de sus datos (se aparta del autoservicio del 08:495).
- **D-3 (CRD-D3) · Texto libre acotado:** hasta 600 caracteres, con el aviso «Escribí solo lo que el otro profesional necesita para su trabajo», sin adjuntos y sin resúmenes automáticos.
  - *Alternativa descartada:* B, solo plantillas cerradas con campos estructurados: más seguro, pero limita lo que se puede decir.
- **D-4 (CRD-D4) · La finalidad, de una lista cerrada:** «Contexto para tu área», «Cambio en mi área que conviene que sepas» y «Pedido de coordinación». El área de origen es la del autor con esa persona; si tiene dos, elige.
- **D-5 (CRD-D5) · Lo citado,** solo del área de origen del autor y suyo con esa persona (una versión activada de su plan, una revisión suya o una toma registrada), por identificador. Quien la recibe ve que existe («Plan de Nutrición, versión 3, activada el 10/10/2026»), pero lo abre solo con el permiso que ya tenía.
- **D-6 (CRD-D6) · Una novedad de la familia NOV para cada destinatario:** «Lic. Sofía Paz dejó una nota de coordinación sobre Diego Sosa», sin el texto. El aviso push sigue genérico («Tenés una novedad.»).
- **D-7 (CRD-D7) · Solo se agrega.** No se edita ni se borra. Para corregirla, otra nota que la cita («Corrige la nota del 12/10/2026»).
- **D-8 (CRD-D8) · Dónde aparece:** en la Línea de tiempo de la ficha, como el hito «Nota de coordinación» (autor, finalidad y fecha; el texto, al abrirla); en el Resumen, «Notas recientes del equipo» (las tres últimas); y en la APK, «Notas entre tus profesionales».

**El contrato.** API-CRD-01 es exactamente la del 09 (la guardia de trazabilidad lo controla). Las dos lecturas nuevas son variantes con sufijo (DL-116):

| ID | Operación | Respuesta | Errores propios |
|---|---|---|---|
| API-CRD-01 | `POST /api/v1/advisees/{adviseeId}/coordination-notes` `{ originScope, purpose, recipients: { mode: "ALL" } \| { mode: "ONE", identityId }, text, references?, correctsNoteId? }`, con Idempotency-Key | 201 `{ data: nota }`: autor, área de origen, finalidad, destinatarios (el modo y las personas), texto, referencias con su rótulo, la nota que corrige y las que la corrigen, fecha | 404 RESOURCE_NOT_FOUND (el mismo para una persona inexistente, sin vínculo con el autor o fuera de su área); 409 IDEMPOTENCY_KEY_REUSED; 422 COORDINATION_RECIPIENT_NOT_AVAILABLE, COORDINATION_REFERENCE_INVALID |
| API-CRD-01-LISTA | `GET /api/v1/advisees/{adviseeId}/coordination-notes/recipients` | 200 `{ data: { origins, recipients } }`: las áreas del autor con la persona y los otros profesionales que hoy la acompañan, con sus áreas | 404 (sin ningún alcance permitido); 429 |
| API-CRD-01-PROPIA | `GET /api/v1/me/coordination-notes?limit&cursor` | 200 `{ data: [nota], page }`: todas las notas sobre la persona, de la más nueva a la más vieja | 403 ACTION_FORBIDDEN (sin el A3 vigente); 400 INVALID_CURSOR; 429 |

Y dos lecturas existentes suman algo, sin cambiar de forma para nadie que no sea el website: API-DSH-04 (y DSH-04-BUSQUEDA) trae las notas como entradas `COORDINATION_NOTE_RECORDED`, con el origen `COORDINATION_NOTE` y las relaciones `REFERS_TO`, `CORRECTS_NOTE` y `CORRECTED_BY_NOTE`; API-NOV-01 y 02, la novedad `COORDINATION_NOTE_RECEIVED`, que abre la ficha (`ADVISEE`, con la persona). Ninguna respuesta que lee la APK instalada cambia (la prueba C01): las novedades ya tenían `kind` y `open.view` como texto (DL-133 D-2).

**Lo que tuvo que decidir el ejecutor además de las ocho** (a ratificar):
- **E-1 · El profesional lee las notas en la línea de tiempo, sin un GET propio,** como fijan el 09 §11.6 y la propuesta (§3). El Resumen lee las tres últimas con API-DSH-04 filtrada por el tipo, en el último año. Las dos operaciones nuevas no leen notas del profesional: -LISTA dice a quién escribirle (CRD-D1 lo necesita para elegir) y -PROPIA es la lectura de la persona (CRD-D2).
  - *Alternativa descartada:* `GET /advisees/{adviseeId}/coordination-notes` para el profesional, el bosquejo del 09v12 §19 que el 09 v0.13 retiró a propósito para no duplicar la superficie de la línea de tiempo.
- **E-2 · En la línea de tiempo, la nota lleva como `domain` el área desde la que se escribió,** aunque quien la recibe no tenga ese alcance con la persona. TEST-DSH-002 («un alcance denegado no aporta ni un dato») sigue valiendo para los datos de un área: la nota no es un dato de esa área sino una comunicación dirigida a ese profesional. Se ve mientras el lector tenga algún alcance permitido con la persona; sin ninguno, la línea de tiempo entera responde 404. No es un hito de planificación: «Analizar» no la dibuja como línea.
- **E-3 · «Hoy la acompaña» lo decide el PDP:** al menos un alcance permitido para el par (destinatario, persona). Eso es el vínculo aceptado y el B2 vigente de CRD-D1, y además la cuenta operativa de los dos, la verificación y la habilitación del profesional y el A3 de la persona: más estricto que la letra, del lado que no amplía nada. Cada decisión queda registrada, con el autor como actor y el destinatario como recurso.
- **E-4 · Los candidatos de «todos»** son los profesionales con algún vínculo con la persona, en cualquier estado; el PDP decide cuáles la reciben. Con «todos» y nadie habilitado, o con «uno» que no está habilitado (también el autor o la persona), 422 COORDINATION_RECIPIENT_NOT_AVAILABLE. El autor ya pasó el PDP y tiene la lista de a quién escribirle, así que el 422 no revela nada que no tenga.
  - *Alternativa descartada:* 404 también para el destinatario: el autor no sabría por qué no se envió.
- **E-5 · Los bloqueos:** las identidades del autor, de la persona y de los candidatos se bloquean juntas, en modo compartido y en orden, antes de decidir; después cada par toma sus filas como cualquier decisión del PDP. Así decidir por varios pares no invierte el orden único con un corte.
- **E-6 · La persona no recibe una novedad por una nota sobre ella:** CRD-D6 habla de los destinatarios. La lee en «Notas entre tus profesionales», que se abre desde Cuenta y desde Vínculos.
- **E-7 · La corrección** cita una nota propia sobre la misma persona y puede ir a otros destinatarios. Quien lee la corrección y no puede leer la original ve «Corrige una nota anterior», sin la fecha ni el enlace.
- **E-8 · En el website la finalidad no viene elegida:** se elige a propósito, como el destinatario de «uno en particular».
- **E-9 · Ni el website ni la APK abren lo citado desde la nota:** lo nombran. El autor lo tiene en su área; quien la recibe no podría abrirlo (las lecturas son de cada profesional con la persona).
- **E-10 · La nota es el hecho:** solo se agrega, con su procedencia, y la auditoría registra el acto en la misma transacción. No hay otra tabla de eventos.
- **E-11 · La sesión:** SESSION, como FRM-03. El 09 pide SESSION_MFA con datos reales sensibles (08 §25), que BE todavía no tiene (DL-088 #17).

**Base de datos.** Dos migraciones aditivas:
- `20261017000000_tipo_de_novedad_de_nota_de_coordinacion`: `TipoDeNovedad.NOTA_DE_COORDINACION_RECIBIDA`, sola (PostgreSQL no deja usar un valor de enum en la transacción que lo agrega). No cambia `novedad_recordatorio_coherente`: no es un recordatorio, así que exige quien la originó y ningún día.
- `20261017000100_notas_de_coordinacion`: tres enumeraciones (`FinalidadDeNotaDeCoordinacion`, `ModoDeDestinatariosDeNota`, `TipoDeReferenciaDeNota`) y tres tablas (`nota_de_coordinacion`, `destinatario_de_nota`, `referencia_de_nota`), sin booleanos. La base garantiza, aunque el código se equivoque: las tres solo se agregan, también frente a TRUNCATE; el texto va de 1 a 600 caracteres, sin espacios en los bordes; escribe un profesional sobre otra persona; la reciben otros profesionales, nunca el autor ni la persona; «uno en particular» tiene un solo destinatario; toda nota tiene destinatarios (constraint diferido); una corrección cita una nota del mismo autor sobre la misma persona; lo citado es del autor con esa persona, de su área de origen y está registrado (una versión activada, una revisión, una toma registrada); y la novedad de una nota nombra la nota (CHECK con el tipo comparado como texto).

**Pruebas:**
- **dominio** (`packages/domain/src/notas-de-coordinacion.test.ts`, 11 pruebas): el contrato, el copy contra las listas de términos prohibidos de los tres dominios, de la cartera y de Información, los cuatro límites y los dos avisos, los rótulos de lo citado, la novedad sin el texto y el aviso genérico, el hito y el OpenAPI;
- **integración contra PostgreSQL** (`test/integration/notas-de-coordinacion.int-spec.ts`, 10 pruebas): TEST-RF-057 y TEST-UC-E07, con un Expo Push falso local. Para todos y para uno; el autor sin vínculo o fuera de su área, el mismo 404 que una persona inexistente; quien pierde el vínculo (pausa, B2 revocado, fin) deja de leerla y una nota nueva no le llega; la persona las lee siempre, y sin A3, 403; lo citado ajeno, de otra área o en borrador, 422, y nombrarlo no lo abre; el texto no va ni en la novedad ni en el aviso; la base rechaza UPDATE y DELETE y sostiene sus garantías; la corrección; la idempotencia;
- `test/integration/contrato.int-spec.ts` observa las tres operaciones y `schema.int-spec.ts`, que las tres tablas rechazan TRUNCATE;
- **website y APK:** `scripts/hecho-en-un-renglon.test.mjs` (el renglón de la nota), `scripts/historial-navegacion.test.mjs` (la pantalla de la APK, desde Cuenta y desde Vínculos) y `scripts/copy-pantallas.test.cjs` (las pantallas nuevas contra las listas).

**Lo que queda abierto:**
- **La APK construida y en el teléfono,** y las capturas del website.
- **VJR-5 (08 §52):** que los profesionales de una persona se pasen información sobre ella (¿cesión del art. 11, encargo o mismo responsable?) no está validado jurídicamente. Antes de datos reales, el texto de B2 o el de privacidad tiene que decir que los profesionales que la acompañan pueden dejarse notas sobre ella y que ella las lee.
- **UC-E07 E02 a E04** (un intento de prescribir, de modificar un plan o de registrar una revisión escrito en el texto): BE no analiza el texto (CRD-D3: sin resúmenes ni interpretaciones automáticas). Lo sostienen los límites a la vista, la finalidad cerrada y que la nota no tiene ningún campo que cambie otra cosa.
- **UC-E07 V05** (un borrador visible solo para el autor): no entra. Sería una nota privada (propuesta §4; 08 §9.15).
- **La retención** de las notas (08 §17), como el resto de la historia.
- **La novedad para la persona** (E-6): si Dirección la quiere, es un tipo más.

**Provisorio en código:** E-1 a E-11.

**Condición de cierre:**
- Dirección ratifica E-1 a E-11, o cambia las que quiera;
- una persona real lee en el teléfono una nota que escribió su profesional;
- antes de datos reales, VJR-5 y el texto que la acompaña.

---

## DL-141 — El catálogo de todos: lo importado sirve a todos los profesionales, y los nombres alternativos

**Prioridad:** media.

**Documentos:**
- **04 RF-060:** la importación controlada, con la revisión del profesional; identificar el proveedor, la fecha y la referencia de un dato externo donde se usa.
- **05 UC-I07:** la corrección no oculta la fuente.
- **06 REG-06-99 a 101 y REG-06-112:** el elemento de catálogo con identificador estable, sus versiones solo agregadas, y la instantánea que no se reescribe. **INV-06-143:** el catálogo no es una recomendación ni una prescripción.
- **08:** las licencias de los proveedores (Open Food Facts publica con ODbL; wger, con la licencia de cada entrada).
- **DL-097, DL-098 y DL-099:** la importación de WP-08. **DL-139:** el buscador.
- **El paquete:** WP-CATALOGO-BASE (`docs/paquetes/WP-CATALOGO-BASE.md`).

**Estado:**
- tramo 1 (D-1 y D-2) INTEGRADO el 2026-10-17 (#180), con la CI en verde;
- tramos 2 (el catálogo base de entrenamiento, de wger: 186 ejercicios) y 3 (el de alimentos, de USDA: 385) INTEGRADOS el 2026-10-19 (#184), con la CI en verde: los datos curados, el generador, las dos migraciones, las pruebas y `docs/catalogo/FUENTES.md`;
- D-6 en el website: la página pública «Fuentes del catálogo» (`/legal/fuentes`, enlazada desde el pie) HECHA e INTEGRADA el 2026-10-19 (#185);
- el origen en cada fila del buscador (lo que faltaba de D-6), la correspondencia de los cortes con su fuente (D-7) y la búsqueda que tolera crecer (D-8): HECHOS el 2026-10-19 en la rama `wp-catalogo-confiable` (#189, ~~en borrador, sin integrar~~ integrada en `main` el 2026-10-20, `20f1bb7`, con la CI en verde), por el encargo de consolidación de Dirección (bloque 4). Las fuentes para los alimentos argentinos que faltan (D-9), propuestas.

**Qué pasaba.**
- Un ejercicio de wger o un alimento de Open Food Facts importado (WP-08) lo veía solo quien lo importó. Otro profesional que quería el mismo lo importaba de nuevo, repetía la revisión y quedaban dos elementos.
- No había nombres alternativos: «bench press» no encontraba «Press de banca», ni «aguacate», «Palta».

**Qué aprobó Dirección el 2026-10-16** (tanda 3, entera):
- «lo importado de OFF y de wger queda para todos los profesionales, con su fuente»;
- «una tabla de nombres alternativos para ejercicios y alimentos: castellano, el de otros países y el inglés»;
- un catálogo base de 300 a 500 alimentos y 150 a 250 ejercicios de fuentes libres citadas, empezando por wger (tramos 2 y 3);
- el orden: primero el buscador (DL-139), después este paquete.

**Qué cambia para el profesional:**
- Ve lo que importó cualquier profesional, con su fuente («Importado de wger · 24 sept 2026»), y lo usa como lo sembrado: lo elige, lo prescribe, lo pone en una receta o lo marca como habitual.
- Si consulta en wger o en Open Food Facts algo que ya está, el website se lo dice antes de revisarlo: «Ya está en el catálogo BE», con el nombre y la composición que tiene, y el botón «Usar el del catálogo BE». Lo agrega sin repetir la revisión y sin crear otro.
- Busca con el nombre que conoce: «bench press» trae «Press de banca (bench press)»; «estocadas», «Zancadas (estocadas)»; «aguacate», «Palta (aguacate)». También en plural («aguacates») y con un error de tipeo («aguacte», «dedlift»).
- **Para la persona no cambia nada a la vista:** su plan cita el mismo ítem, con su nombre. Al buscar qué ejercicio hizo, también encuentra lo importado.

**El contrato:**

| Operación | Qué cambia |
|---|---|
| API-NUT-13-BUSQUEDA y API-TRN-13-BUSQUEDA (las del website) | Cada fila suma `matchedAlternativeName`: el nombre alternativo que coincidió, tal como está guardado, o `null` si coincidió el principal (o no hay texto). Las filas y su orden son los de la lectura legada. Esquemas nuevos: `BusquedaEnCatalogoResponseSchema` y `BusquedaDeEjerciciosResponseSchema` |
| API-NUT-13 y API-TRN-13 (las legadas; la APK instalada lee API-TRN-13) | La misma forma de siempre, sin el campo nuevo. Buscan también en los nombres alternativos y traen lo importado de todos. La prueba valida API-TRN-13 contra el esquema congelado de la APK |
| API-INT-NUT-02 y API-INT-TRN-02 (consultar el proveedor) | El candidato suma `existingCatalogItem` (alimento) o `existingExercise` (ejercicio): el ítem que ya está en el catálogo por ese mismo ítem externo, entero, o `null` |
| API-INT-NUT-03 y API-INT-TRN-03 (resolver) | Con IMPORT, `catalogItem` o `exercise` es el elemento al que apunta la resolución: el que creó o el que ya estaba. Si ya estaba, `existingCatalogItem` o `existingExercise` lo trae entero; si no, y con REJECT, `null`. Sin estados ni códigos nuevos |

Los campos nuevos van en seis operaciones del website: la APK instalada no las usa (no están en `packages/domain/fixtures/respuestas-que-lee-la-apk-instalada.json`, y la APK no las llama). El website valida cada respuesta con un esquema estricto: durante el despliegue, una pestaña abierta antes que busque o importe puede ver «respuesta no reconocida» hasta recargar, como con los campos de DL-119. El website y la API salen del mismo commit.

**Lo decidido** (D-1 a D-6 del paquete, y lo que hubo que decidir para implementarlas; todo espera ratificación, salvo D-1, ratificada por Dirección el 2026-11-06):
- **D-1 · Lo importado es de todos los profesionales.**
  - Un ítem importado se ve para todos, con su proveedor, su fecha y su licencia, igual que hoy.
  - Hay uno solo por ítem externo (proveedor más identificador). Si un profesional importa uno que ya está, la resolución de su candidato apunta al existente: no se crea otro.
  - *Alternativas descartadas:* seguir por profesional (duplica la revisión y los ítems); que pase a todos recién después de una revisión de BE (no hay nadie que la haga).
- **D-1.a · Cuál es el elemento de cada ítem externo:** una tabla aparte, `item_externo_de_catalogo`, con clave primaria (proveedor, identificador) y el elemento. Solo se agrega. La escribe la resolución que crea el elemento, y «lo de todos» es lo que está en esa tabla.
  - *Alternativas descartadas:* columnas nuevas en el elemento (las tablas del catálogo solo se agregan: completar las filas que ya hay obligaría a reescribirlas); buscarlo en la procedencia JSON de la versión (sin una clave única, dos importaciones simultáneas crean dos).
- **D-1.b · Dos importaciones a la vez:** un cerrojo de transacción por proveedor e identificador (`pg_advisory_xact_lock`), tomado después del candidato (`prisma/concurrencia.ts`). La segunda espera a que la primera confirme y encuentra el elemento que creó. La clave primaria lo sostiene igual si el código se equivocara.
  - *Alternativa descartada:* dejar que choque con la clave y reintentar: la segunda respondería un error en vez del elemento.
- **D-1.c · La revisión de quien llega después queda registrada, pero no cambia el ítem.** Se valida igual que siempre: el 422 `REVIEWED_CONTENT_INVALID` no depende de lo que hizo otro profesional. Queda en su resolución, con los campos que difieren de lo que trajo el proveedor, y el elemento sigue como lo dejó quien lo importó primero.
  - *Alternativas descartadas:* aplicar la revisión como una versión nueva del ítem de todos (cualquiera cambiaría lo que usan los demás; quién puede corregir lo compartido es otra decisión); no validar la revisión cuando el ítem ya está (el 422 dependería del estado de la base).
- **D-1.d · Cómo lo dice la respuesta:** un campo con el ítem entero, en el candidato y en la resolución, en vez de otro estado. El website lo ofrece antes de la revisión y, si otro profesional lo importó mientras tanto, agrega el que ya estaba, con su nombre y su composición.
  - *Alternativas descartadas:* un 409 (el profesional consiguió lo que quería: el ítem está); un valor nuevo de `decision` (la decisión fue importar; lo que cambia es el efecto); que el website relea el catálogo (otra lectura, y mientras tanto mostraría su propia revisión en lugar del ítem que quedó).
- **D-1.e · La persona también lo ve.** El asesorado consulta el catálogo de ejercicios para declarar lo que realmente hizo (B10-06:762-768). Lo importado pasa a ser del catálogo de todos, como lo sembrado: tiene una fuente pública, no es de nadie en particular y la respuesta no dice quién lo importó. Así, lo que la persona encuentra lo puede citar al registrar, y el profesional del plan también lo ve. Lo cargado a mano sigue siendo solo de su profesional. Nutrición no cambia: la persona no consulta el catálogo nutricional.
  - *Alternativas descartadas:* que vea solo lo importado por sus profesionales (con un elemento por ítem externo, «importado por» deja de tener sentido: el segundo profesional no lo creó); solo lo citado en sus planes (no alcanza para declarar otro ejercicio).
- **D-1.f · Lo importado antes de DL-141:** la migración registra el más antiguo de cada ítem externo, que pasa a ser de todos. Si un mismo ítem se había importado más de una vez, los demás siguen siendo de quien los importó: nada se reescribe ni se fusiona, y los planes que los citan siguen igual.
  - *Alternativa descartada:* mostrarlos todos a todos (el buscador mostraría repetidos).
- **D-1.g · Quién lo revisó no se muestra todavía.** El paquete dice «con su proveedor, su licencia y quién lo revisó». Queda registrado (el autor de la resolución que lo creó), pero ninguna respuesta lo dice: mostrar el nombre de un profesional a todos los demás es una divulgación nueva, y API-TRN-13 no puede sumar campos. Va con la página de fuentes (D-6), con decisión de Dirección.
- **D-2 · Los nombres alternativos van en su propia tabla.**
  - Una por catálogo: `nombre_alternativo_de_ejercicio` y `nombre_alternativo_de_alimento`. El nombre es del ítem, no de una versión. Lleva su idioma (`ES`, `EN`), su región si corresponde (ISO 3166-1 alfa-2: `AR`, `ES`, `MX`…) y su origen: `SIEMBRA_DE_BE` (lo curó BE y lo siembra una migración revisada en el PR), `PROVEEDOR` (con cuál: wger para ejercicios, Open Food Facts para alimentos) o `PROFESIONAL` (con quién).
  - Solo se agregan. Retirar un nombre es un hecho nuevo, en su tabla de retiros (uno por nombre, con el motivo): el buscador deja de usarlo y el nombre queda en la historia.
  - El buscador (DL-139) busca también en ellos, con sus reglas. Todas las palabras tienen que estar en un mismo nombre: «bench sentadilla» no mezcla dos. El ítem va en el grupo de su nombre que mejor coincide; a igual grupo, gana el principal.
  - Las búsquedas del website dicen cuál coincidió, y el website lo muestra entre paréntesis y en minúscula: «Press de banca (bench press)». Las lecturas legadas no lo dicen.
  - *Alternativas descartadas:* una lista dentro de la versión del ítem (versionar un nombre alternativo obligaría a versionar el ítem); un campo «nombre en inglés» (se queda corto con los otros países); una sola tabla para los dos catálogos (las claves foráneas serían opcionales, y cada catálogo ya tiene las suyas); un índice único por nombre (un nombre retirado no podría volver a agregarse igual).
- **D-2.a · La siembra de este tramo, chica y a propósito** (`20261017010200_…`): el inglés de los doce ejercicios de demostración («Squat», «Bench press», «Deadlift»…, con «Military press» y «Overhead press» para el press militar), «Estocadas» (AR) y «Desplantes» (MX) para las zancadas, «Empuje de cadera» para el hip thrust, y diecisiete de alimentos: «Aguacate» y «Avocado» (palta), «Fresas» y «Strawberries» (frutillas), «Plátano» (banana, solo ES: en otros países es otra fruta), «Boniato» (ES) y «Camote» (MX) para la batata, «Patata» (ES), «Calabaza» (zapallo), «Pasta de maní» (AR), «Crema de cacahuete» (ES) y «Peanut butter», «Zumo de naranja natural» (ES), «Leche desnatada» (ES), «Chicken breast», «Egg» y «Chickpeas». Origen `SIEMBRA_DE_BE`, la siembra en la procedencia, UUID v5 deterministas y `ON CONFLICT DO NOTHING`: correrla dos veces no agrega nada.
- **D-2.b · Agregar o retirar nombres desde el website no entra en este tramo.** Las tablas ya lo admiten (origen `PROFESIONAL`, retiro con su autor); falta la operación, y decidir quién puede tocar lo que es de todos.
- **D-3 · El catálogo base de entrenamiento sale de wger** (tramo 2): 186 ejercicios frecuentes de gimnasio, peso corporal, máquinas, mancuernas, poleas, movilidad y cardio básico, cada uno con la licencia que wger declara para sus textos (CC BY-SA 3.0, CC BY-SA 4.0 o CC0 1.0) y su autoría. Sin imágenes ni descripciones. Van como `CONTROLLED_IMPORT` de WGER, sin profesional que los cargue, y quedan en `item_externo_de_catalogo`.
- **D-3.a · El número de wger es el del ejercicio** (el `id` de `exerciseinfo`), el mismo que consulta la importación de WP-08: importar después ese número apunta al sembrado (D-1).
  - *Alternativas descartadas:* el UUID de wger o el número de la traducción (la importación no los usa: el mismo ejercicio quedaría dos veces).
- **D-3.b · El nombre en castellano, y de qué texto sale su licencia.** Es la traducción de wger, revisada (a lo sumo cambian las mayúsculas), cuando sirve: 90. Si no, es una traducción propia de BE del nombre en inglés: 96. Pasa cuando wger no lo tiene en castellano, cuando el suyo es de España («tumbado», «polichilenas»), cuando dice otra cosa («Curl cuadriceps» para la extensión de cuádriceps, «Zancadas con peso» para las de peso corporal) o cuando repite un nombre de demostración («Press de banca», «Dominadas»).
  - La procedencia dice cuál de las dos es y de qué traducción de wger sale. La licencia de la fuente externa es la de ese texto: la traducción al castellano o, si el nombre es propio, la inglesa, porque es una obra derivada que se comparte con su misma licencia. La importación de WP-08 también usa la licencia de la traducción, no la del ejercicio.
  - *Alternativas descartadas:* la traducción de wger siempre (no es rioplatense y a veces está mal); la licencia del ejercicio para todo (no es la del texto que se incorpora).
- **D-3.c · Los nombres alternativos.** El inglés y, cuando BE no la usa como nombre, la traducción al castellano de wger van con origen `PROVEEDOR`, tal cual los publica wger y con su licencia en la procedencia. No van si son iguales al nombre («Burpees», «Superman»). Los de otros países los curó BE (`SIEMBRA_DE_BE`): «Estocadas» (AR), «Desplantes» (MX), «Serrucho» y «Polea al pecho» (AR), «Vuelos laterales» (AR), «Pájaros» (ES)…
  - *Alternativa descartada:* corregir el inglés de wger («Benchpress Dumbbells»): ya no sería lo que declara el proveedor. Un inglés mejor va aparte, curado por BE («Back squat», «Dead bug»).
- **D-3.d · La categoría, los músculos y el material de wger van en la procedencia de la versión,** rotulados como lo que declara wger: no son zonas musculares de BE (09v12:397-401) y el ejercicio sigue sin zonas (REG-06-139).
  - *Alternativas descartadas:* convertirlos en zonas BE (no se aceptan como canónicos); dejarlos afuera (D-3 los pide). La importación de WP-08 los deja solo en el candidato, porque ahí los revisa el profesional.
- **D-3.e · Un ejercicio que un profesional ya importó no se vuelve a crear.** La migración saltea los números de wger que ya tienen ítem externo (la base de test puede tenerlos) y les suma los nombres alternativos al ejercicio que ya estaba.
  - *Alternativa descartada:* crear igual el del catálogo base: habría dos por ítem externo, contra D-1.
- **D-3.f · A lo sumo 18 ejercicios con la palabra «sentadilla».** La búsqueda con errores de tipeo de API-TRN-13, la que lee la APK instalada, completa una página de 20 con los parecidos, del más nuevo al más viejo: con más, la «Sentadilla» de demostración saldría de la primera página. Lo exige la prueba de contenido. Entran 13.
- **D-4 · El catálogo base de alimentos usa USDA FoodData Central** (tramo 3): 385 alimentos frecuentes en Argentina, crudos o en preparaciones simples, de 17 grupos (cereales y panificados, legumbres, verduras, frutas, carnes vacunas, otras carnes, cerdo y fiambres, aves, pescados y mariscos, huevos, leches y postres, quesos, aceites y grasas, frutos secos y semillas, azúcares y dulces, bebidas, condimentos). Lo que no tiene un equivalente razonable no entra, y ningún valor se estima: la yerba mate, el queso cremoso, el dulce de membrillo, el matambre, el asado de tira y el pejerrey quedan afuera.
- **D-4.a · Solo SR Legacy.** El proveedor del dominio para USDA es `USDA_FDC_SR_LEGACY` (DL-119), y la procedencia sigue la de DL-119 al pie de la letra: FDC, licencia CC0-1.0, «USDA Agricultural Research Service» y `usdaReference` (conjunto, NDB, descripción original, publicación y la preparación en castellano). Los ocho de DL-119 no se repiten: solo suman su inglés como nombre alternativo.
  - *Alternativa descartada:* Foundation Foods (menos alimentos y casi ninguno preparado, y sería otro conjunto con otra referencia).
- **D-4.b · La composición, tal cual SR Legacy y completa:** energía, proteínas, carbohidratos «by difference», grasas y fibra, cada 100 g. Un alimento al que SR Legacy no le informa la fibra no entra (el aceto balsámico, por ejemplo). El alcohol de la cerveza y del vino no entra en la composición, que no lo tiene; queda en los datos para la prueba de coherencia de la energía.
  - *Alternativas descartadas:* completar una fibra que falta con cero (sería inventarla); sumar el alcohol a la composición (cambia el contrato que lee el website).
- **D-4.c · Los alimentos de USDA no van a `item_externo_de_catalogo`:** USDA no es un proveedor de importación, y los ven todos porque no son de nadie, como los de DL-119.
  - *Alternativa descartada:* sumar USDA a `ProveedorExterno` (es la enumeración de la importación de WP-08: candidatos, ítems externos y la forma que lee la APK).
- **D-4.d · Los nombres alternativos de los alimentos son todos `SIEMBRA_DE_BE`,** también el inglés, que es la descripción original de USDA (sin la nota «Includes foods for USDA's Food Distribution Program»), porque el origen `PROVEEDOR` de la tabla de alimentos admite solo Open Food Facts. La procedencia dice que el inglés es de USDA.
  - *Alternativa descartada:* ampliar ese CHECK (un cambio de esquema para un tramo de datos).
- **D-4.e · Los nombres:** castellano rioplatense, con la preparación cuando importa («Zapallo anco al horno, sin sal», «Carne picada vacuna 90 % magra, cruda»), y nunca el nombre exacto de uno de WP-04 o de DL-119 (D-5). Los cortes vacunos llevan el nombre argentino de su equivalente de USDA: lomo (tenderloin), bife de chorizo (top loin), ojo de bife (rib eye), cuadril (top sirloin), peceto (eye of round), nalga (top round), bola de lomo (tip round), vacío (flank), entraña (outside skirt), osobuco (shank). El inglés de USDA, como nombre alternativo, deja ver el corte de origen. *Corregido el 2026-10-19 (D-7):* cuadril, vacío y entraña llevan el nombre de la pieza de USDA («Cuadril sin colita (top sirloin)», «Bife de vacío», «Entraña fina»). La merluza es la «whiting» de USDA (merluza plateada, del mismo género que la argentina) y lo dice el nombre: «Merluza (whiting), cruda».
  - *Alternativa descartada:* el corte argentino sin el de USDA a la vista (no se podría revisar la equivalencia).
- **D-3 y D-4 · Cómo se siembran.** Los datos curados viven en `prisma/datos/catalogo-base/` (`ejercicios.json`, `alimentos.json` y su LEEME): lo que decide BE (qué entra, el nombre, la preparación, los nombres alternativos) y lo que dice la fuente, que completa y verifica `scripts/catalogo-base/completar-con-las-fuentes.mjs` contra lo bajado el 2026-10-19 (el CSV de SR Legacy, con su SHA-256, y la API de wger). `scripts/catalogo-base/generar-migracion.mjs` escribe las dos migraciones y `docs/catalogo/FUENTES.md`: UUID v5 en el espacio «be.dl-141.catalogo-base», la marca de la siembra en la procedencia (`WP-CATALOGO-BASE · DL-141 · tramo 2` y `· tramo 3`) y el momento 2026-10-19; dos corridas dan los mismos archivos. Una migración aplicada no se regenera: un cambio posterior al catálogo base es una migración nueva.
  - *Alternativas descartadas:* pedir los datos a wger y a USDA al arrancar (D-3); escribir el SQL a mano (no se podría verificar contra la fuente).
- **D-5 · Lo sintético de demostración se queda,** porque lo citan los planes de la cohorte y de las pruebas. Este tramo no lo toca.
  - *Alternativa descartada:* retirarlo. Las instantáneas no se reescriben (REG-06-112), así que no cambia nada de lo ya citado, pero confunde a la cohorte.
- **D-6 · Las fuentes, a la vista:** lo importado ya dice su proveedor y su fecha donde se elige, y su licencia al consultarlo. `docs/catalogo/FUENTES.md` reúne las atribuciones que piden las licencias: la cita de USDA y, ejercicio por ejercicio, cada texto de wger con su licencia y su autoría (o que wger no la declara). Se genera desde los datos, así que no se desincroniza. Falta el website: la página «Fuentes del catálogo», que sale de ese documento, y la licencia en cada fila del buscador («wger · CC BY-SA 4.0», «USDA FoodData Central · dominio público»).

**La correspondencia con la fuente, el origen en la fila y la búsqueda que crece** (encargo de consolidación de Dirección del 2026-10-19, bloque 4; #189, rama `wp-catalogo-confiable`, ~~en borrador~~ integrada en `main` el 2026-10-20, `20f1bb7`). Todo espera ratificación:
- **D-7 · Un corte se llama como la pieza que describe su composición.** Se revisaron cuadril, entraña, vacío y bola de lomo, crudos y cocidos, contra el glosario de cortes de exportación de la SAGPyA que publica el IPCVA y las especificaciones IMPS 100 de USDA (la tabla, con la pieza, la preparación, la grasa y el fundamento de cada uno, está en `docs/catalogo/FUENTES.md`):
  - «Cuadril, magro, crudo/asado» pasa a «Cuadril sin colita (top sirloin), magro, crudo/asado», con la correspondencia **aproximada** (el top sirloin de USDA es el cuadril sin la colita, con la tapa o sin ella: SR Legacy no lo aclara);
  - «Vacío, magro y grasa, crudo/asado» pasa a «Bife de vacío, …» (el flank steak de USDA es el M. rectus abdominis, el bife de vacío del glosario; el vacío entero suma el transverso, los oblicuos y más grasa, y SR Legacy no lo publica);
  - «Entraña, magra, asada» pasa a «Entraña fina, …» (el outside skirt de USDA es el diafragma; la entraña gruesa es otra pieza);
  - «Bola de lomo, magra, cruda» ya era fiel: queda revisada, sin otra versión.
  - *Alternativas descartadas:* dejar el nombre y marcar solo la aproximación (el nombre seguiría diciendo «vacío»); retirar los ítems (la composición es válida para su pieza y hay planes que la citan); crear ítems nuevos (el registro de USDA es el mismo: duplicaría el catálogo).
- **D-7.a · Cómo se corrige un ítem ya publicado:** una migración nueva, `20261019210000_catalogo_base_correspondencia_de_cortes`, generada desde `prisma/datos/catalogo-base/correcciones.json`. Cada corte que cambia de nombre es una **versión nueva**, sucesora de la del tramo 3, con la composición, la disponibilidad y la fuente externa copiadas tal cual de la anterior; la procedencia suma `correspondencia` (`DIRECTA` o `APROXIMADA`, con la nota, la pieza, la preparación, la grasa, el fundamento y las dos fuentes con su SHA-256) y `correccion` (el nombre anterior). La versión anterior queda, y las instantáneas que la citan conservan su nombre. Las migraciones de los tramos 2 y 3 no se regeneraron.
  - *Alternativas descartadas:* regenerar la migración del tramo 3 (Prisma la rechazaría en test: ya está aplicada); un campo nuevo en la composición (cambiaría la forma de todas las lecturas del catálogo).
- **D-7.b · Un nombre alternativo ayuda a encontrar; no convierte dos alimentos en el mismo.** Se retiraron once, con su motivo, porque nombraban otro ingrediente u otra preparación: «Copos de avena» (ES) y «Avena en hojuelas» (MX) de la avena cocida, «Surimi» del kanikama, «Tomate triturado» (ES) del puré de tomate, «Queso rallado» (AR) del parmesano, «Queso por salut» (AR) del port-salut de USDA, «Cajeta» (MX) del dulce de leche, «Lechuga criolla» (AR) de la lechuga de hoja verde, «Compota de manzana» del puré sin azúcar y «Entrecot» (ES) de los dos ojos de bife; y se sumó «Lomo alto sin tapa» (ES) a los ojos de bife, que es el nombre del glosario. Retirar es un hecho aparte (`retiro_de_nombre_alternativo_de_alimento`): el nombre queda en la historia.
  - Se quedan «Cadera» (ES), que es el nombre del cuadril («Cuadril (o cadera)» en el glosario), y «Arrachera» (MX), que nombra la entraña fina; ninguna de las dos fuentes de cortes cubre México: **a revisar** con una fuente mexicana.
  - *Alternativa descartada:* dejar todos los nombres porque el principal ya dice qué es (el nombre alternativo aparece junto al principal, «Ojo de bife (entrecot)», y afirma que son lo mismo).
- **D-6 en la fila del buscador (completa la D-6).** Cada fila de los cuatro buscadores del website dice de dónde sale el ítem, breve y a la vista («USDA», «wger · CC BY-SA 4.0», «Open Food Facts · ODbL 1.0», «Demostración», «Cargado por vos»), con la equivalencia aproximada también a la vista («USDA · equivalencia aproximada»). El origen es un enlace a «Fuentes del catálogo», en su sección y en otra pestaña (el plan o la receta quedan como estaban), con una pista (DL-146) que da el detalle: el registro de USDA y su descripción original, la licencia y la autoría de wger, la fecha de lo importado, en qué es aproximada. Lo cargado a mano va como texto, sin enlace. Los textos están en el dominio (`copy-origen-en-el-catalogo.ts`).
  - **El contrato:** API-NUT-13-BUSQUEDA y API-TRN-13-BUSQUEDA suman `origin` a cada fila: `loadedBy` (`YOU` o `ANOTHER_PROFESSIONAL` en una carga a mano; `null` en lo sembrado y lo importado, que no dice quién lo importó, D-1.g) y `approximateCorrespondence` (la nota de una correspondencia `APROXIMADA`, tal como está en la procedencia; si no, `null`). La procedencia y la fuente externa ya venían en la fila. Las lecturas legadas no cambian: la APK instalada lee API-TRN-13 con su esquema congelado, que rechazaría el campo. Como con `matchedAlternativeName`, una pestaña abierta antes del despliegue puede ver «respuesta no reconocida» en el buscador hasta recargar.
  - *Alternativas descartadas:* armar los textos en la API (el copy vive en el dominio); un botón por fila que despliegue el detalle (satura la lista y suma una parada de teclado más que el enlace); el detalle solo al pasar el mouse sobre un texto (no se llega con el teclado).
- **D-8 · La búsqueda tolera que el catálogo crezca.** Se quitó la regla del LEEME que limitaba a 18 las sentadillas (la puso una prueba, no la curaduría). Con un error de tipeo, la primera página se completa con los parecidos; a igual parecido palabra por palabra, ahora va primero el nombre entero más cercano a lo escrito (`similarity` de `pg_trgm`) y recién después lo más nuevo: «sentadila» trae primero «Sentadilla» aunque haya más sentadillas que una página, también en API-TRN-13. Solo cambia el orden de los parecidos, que no tienen página siguiente: el cursor y la forma de las respuestas son los de siempre. Las pruebas de búsqueda recorren todas las páginas.
  - *Alternativas descartadas:* subir el tope (seguiría decidiendo el catálogo por una prueba); ordenar por cercanía también dentro de los grupos exactos (cambiaría el cursor, y el nombre igual a lo escrito ya va primero).
- **D-9 · Los alimentos argentinos que faltan:** las fuentes posibles, sus condiciones, la procedencia por nutriente y la diferencia entre carbohidratos totales y disponibles están en `docs/catalogo/FUENTES-ARGENTINAS.md`, con los borradores de los pedidos de permiso, **sin enviar**. La recomendada es ARGENFOODS (UNLu): datos analíticos argentinos de cortes y quesos, con los carbohidratos totales por diferencia que ya usa el catálogo; sus condiciones piden permiso escrito para incorporarlos a un sistema con fines comerciales. SARA 2 es una compilación: cada valor arrastra las condiciones de su fuente, que la tabla marca con colores.

**Base de datos.** Tres migraciones, sin booleanos:
- `20261017010000_lo_importado_es_de_todos`:
  - la tabla `item_externo_de_catalogo`, solo agregada. Un ítem externo apunta solo a un importado (`CONTROLLED_IMPORT`) que vino de ese mismo proveedor e identificador (`be_item_externo_de_catalogo_guardar`), y Open Food Facts es nutrición y wger, entrenamiento;
  - los importados que ya había: el más antiguo de cada ítem externo;
  - la resolución de un candidato puede apuntar a un elemento sin crear versión. El CHECK `resolucion_de_candidato_efecto_coherente` deja de exigir `version_creada_id` al importar; los índices únicos pasan a ser «una sola resolución crea el elemento» (`resolucion_de_candidato_crea_un_elemento_nutricional`, `…_crea_un_ejercicio`); y `be_resolucion_de_candidato_insertar` exige, además de lo de WP-08, que el elemento sea el del ítem externo del candidato.
- `20261017010100_nombres_alternativos`: las enumeraciones `IdiomaDeNombre` y `OrigenDeNombreAlternativo`, y las cuatro tablas de nombres y retiros, solo agregadas, con sus CHECK: el nombre sin espacios en los bordes y de hasta 120 caracteres, la región como código de país, el origen coherente y el retiro con su motivo.
- `20261017010200_nombres_alternativos_del_catalogo_de_demostracion`: la siembra (D-2.a).

Y dos de datos de los tramos 2 y 3, generadas (D-3 y D-4), que solo agregan filas:
- `20261019120000_catalogo_base_de_ejercicios`: los 186 ejercicios, su primera versión, su ítem externo y 266 nombres alternativos. Un número de wger que ya tiene ítem externo no se crea de nuevo, y sus nombres van al ejercicio que ya estaba (D-3.e).
- `20261019120100_catalogo_base_de_alimentos`: los 385 alimentos, su primera versión y 660 nombres alternativos (también el inglés de los ocho de DL-119). Un FDC que ya está en el catálogo no se crea de nuevo.
- Cada inserción saltea lo que ya está (`ON CONFLICT DO NOTHING`, `WHERE NOT EXISTS`): correrlas otra vez no agrega nada.

Y una de datos de la correspondencia (D-7.a), generada, que solo agrega filas: `20261019210000_catalogo_base_correspondencia_de_cortes`, con cinco versiones nuevas (los cortes que cambian de nombre, cada una solo si la del tramo 3 sigue siendo la vigente), once retiros de nombres alternativos y dos nombres nuevos.

El buscador sigue sin índices (DL-139): cada fila se mide contra su nombre principal y sus nombres alternativos vigentes.

**El website:** los cuatro buscadores (agregar un alimento o un ejercicio en el editor del plan, los ingredientes de una receta y el alimento de una estimación en los registros) muestran «(bench press)» junto al nombre cuando coincidió un nombre alternativo. «Importar desde Open Food Facts» e «Importar desde wger» muestran «Ya está en el catálogo BE» cuando corresponde, con «Usar el del catálogo BE», y agregan el ítem tal como está en el catálogo.

**Pruebas:**
- **dominio** (`packages/domain/src/catalogo-base.test.ts`): cómo se muestra el nombre alternativo; el campo nuevo, presente y estricto en las dos búsquedas; que el esquema congelado de API-TRN-13 lo rechazaría (por eso no va ahí); el candidato y la resolución con el ítem que ya estaba. `contratos-wp08.test.ts` suma el campo al candidato.
- **unitarias** (`apps/api/src/http/busqueda.spec.ts`): las dos consultas del buscador con nombres alternativos y sin ellos.
- **integración** (`test/integration/catalogo-compartido.int-spec.ts`):
  - lo que importa un profesional lo encuentra, lo marca y lo usa en una receta otro; importarlo de nuevo apunta al mismo elemento, no crea otro ni lo cambia, y su revisión queda registrada;
  - tres importaciones simultáneas del mismo producto dejan un solo elemento;
  - el ejercicio de wger que importó uno lo prescribe otro, y la persona lo ve en su plan (API-TRN-09) y en el catálogo (API-TRN-13), los dos validados contra los esquemas congelados de la APK;
  - la base sostiene uno por ítem externo: la clave, lo sembrado, otro producto, el dominio del proveedor y una resolución que apunte a otro importado;
  - los nombres alternativos de ejercicios y de alimentos, en plural y con errores de tipeo, el principal primero, todas las palabras en un mismo nombre, y el campo solo en las búsquedas del website;
  - un nombre de un profesional y su retiro, y los CHECK del origen, la región y el nombre;
  - las cinco tablas rechazan UPDATE y DELETE; la siembra es idempotente y cada nombre es de un ítem sembrado.
  - `integraciones.int-spec.ts` usa productos que nadie importó donde cuenta lo que se crea (lo importado ya es de todos); `comprension.int-spec.ts` compara las filas de la búsqueda con las de la lectura legada; `schema.int-spec.ts` suma las cinco tablas a las que rechazan TRUNCATE.
- **contenido de los tramos 2 y 3** (`scripts/catalogo-base.test.mjs`, en `npm test`):
  - cada ítem con su fuente, su licencia y su nombre en castellano; la procedencia, validada con los esquemas estrictos del dominio;
  - en los alimentos, la composición completa, sin negativos y con la energía coherente con sus macronutrientes (los factores generales de Atwater, con margen para los específicos de USDA);
  - los nombres alternativos, con su idioma, su región y su origen, y lo atribuido a wger es un texto de wger;
  - sin nombres repetidos ni iguales a los de demostración o de DL-119; ningún FDC de DL-119; ningún número del proveedor falso de las pruebas;
  - las licencias de wger, las mismas que usa la importación de WP-08;
  - las tres migraciones y FUENTES.md son exactamente lo que produce el generador, y solo agregan;
  - la correspondencia (D-7): los cuatro cortes del encargo, crudos y cocidos, revisados una vez cada uno; cada corrección con su pieza, su preparación, su grasa y su fundamento, y la nota si es aproximada; el nombre nuevo conserva la preparación y la grasa; la versión nueva solo cambia la marca de la siembra y suma la correspondencia, sin tocar la fuente externa; cada nombre retirado existía, con su motivo y el identificador de la fila que sembró el tramo 3.
  - Se quitó la prueba de las «pocas sentadillas» (D-8).
- **integración de los tramos 2 y 3** (`test/integration/catalogo-base.int-spec.ts`):
  - cada fila de las migraciones está en la base, correrlas de nuevo no agrega nada, y cada ítem sembrado tiene una sola versión y no es de ningún profesional;
  - cada ejercicio es el de su ítem externo, con su licencia; cada alimento, con la procedencia de DL-119 y su composición;
  - el buscador del website encuentra lo sembrado por el castellano, el inglés y el de otro país, con `matchedAlternativeName`; las lecturas legadas, igual;
  - importar desde wger un ejercicio del catálogo base devuelve `existingExercise`, la resolución apunta al sembrado y no se crea otro ejercicio ni otra versión (el proveedor falso suma el número 73);
  - la persona ve un ejercicio del catálogo base en su plan (API-TRN-09) y en el catálogo (API-TRN-13), validados contra los esquemas congelados de la APK.
  - la correspondencia (D-7): cada corte corregido es una versión nueva con el nombre fiel, la misma composición y la misma fuente, y la anterior queda con su nombre; el buscador del website trae la vigente con `origin.approximateCorrespondence` cuando es aproximada; un nombre retirado ya no encuentra su alimento y queda en la historia; «Lomo alto sin tapa» encuentra el ojo de bife; el origen de lo de wger, lo de demostración y lo cargado a mano; API-TRN-13, sin el campo.
  - Dos pruebas que suponían que lo único sembrado era lo de demostración: `entrenamiento.int-spec.ts` recorre todas las páginas del catálogo, y `catalogo-compartido.int-spec.ts` busca el ítem de demostración dentro del grupo del nombre igual, porque «bench press» y «aguacate» también son nombres del catálogo base.

**Lo que queda:**
- **D-6:** la página «Fuentes del catálogo» (`/legal/fuentes`) y el origen en cada fila del buscador están hechos; falta, si Dirección lo decide, decir quién revisó cada importado (D-1.g).
- **Integrar** #189 (D-6 en la fila, D-7 y D-8) y aplicar su migración en test: el encargo no autoriza publicar.
- «Arrachera» (MX), sin una fuente de cortes mexicana que la confirme (D-7.b).
- En la base de test, un ejercicio de wger que algún profesional ya haya importado no se duplica: queda el suyo, con los nombres del catálogo base (D-3.e).
- Agregar y retirar nombres alternativos desde el website (D-2.b), y decidir quién puede corregir un ítem que es de todos (D-1.c): hoy un ítem del catálogo base no se corrige desde la aplicación.
- Lo que el catálogo base no trae porque SR Legacy no lo tiene (la yerba mate, el vacío entero, la entraña gruesa, quesos argentinos): otra fuente con licencia (D-9). Dirección decide si se pide el permiso a la UNLu (ARGENFOODS), quién lo firma y si el uso de BE es comercial; los borradores están en `docs/catalogo/FUENTES-ARGENTINAS.md`.
- Si wger trae un ejercicio solo en inglés y el profesional lo traduce, ese inglés podría quedar como nombre alternativo de origen `PROVEEDOR`. Hoy el candidato guarda un solo nombre.

**Provisorio en código:** D-1 (con D-1.a a D-1.g), D-2 (con D-2.a y D-2.b), D-3 (con D-3.a a D-3.f), D-4 (con D-4.a a D-4.e) y, en la rama `wp-catalogo-confiable`, D-6 en la fila, D-7 (con D-7.a y D-7.b) y D-8.

**Condición de cierre:**
- Dirección ratifica D-1 a D-8, o cambia las que quiera, y decide D-9;
- los tramos 2 y 3 integrados, con la página de fuentes;
- la correspondencia y el origen en la fila integrados.

**Ratificación de Dirección del 2026-11-06** (junto con DL-162 D-1 a D-5). Por pregunta, D-1: lo importado es de todos los profesionales, uno por ítem externo, como está implementada desde el tramo 1 (#180). D-1.a a D-1.g dicen cómo se implementó; lo que D-1.g deja para decidir, decir quién revisó cada importado, sigue abierto. D-2 a D-8 siguen a ratificar, y D-9, a decidir.

---

## DL-143 — Aceptar un vínculo es un solo recorrido: el último paso es el tratamiento de datos de salud

**Prioridad:** alta (la persona cree que su profesional la acompaña y no es así).

**Documentos:**
- **04 RF-021 y RF-023:** el acceso exige el vínculo aceptado, el consentimiento al profesional y el tratamiento de datos de salud (A3) vigente.
- **08 §24 y 10-B02 §7:** A3 es un acto aparte, explícito, con «Ahora no» igual de visible; crear la cuenta no lo otorga.
- **10-B04 §10-§14 y CAND-10-CON-02:** el consentimiento al profesional y su pantalla de éxito («nunca "Ahora [Profesional] puede ver todos tus datos"»).
- **10-B04 §41 y UC-I02 E05:** el profesional ve «Acceso no disponible» sin la causa.
- **DL-136:** la invitación.

**Qué pasó (2026-10-17).** Dirección creó una cuenta nueva con Google, aceptó la invitación de un profesional y lo autorizó.
- La APK dijo «Acceso autorizado · Estado: Activo», y el vínculo, «Consentimiento: no efectivo», sin decir por qué.
- El profesional vio «Vínculo activo · Acceso no disponible», y al abrir la ficha, «No encontramos un recurso disponible para esta acción».
- Faltaba A3, en Privacidad. Dirección: «yo puedo creer que estoy vinculado como usuario hacia mi profesional y en realidad no»; «si está siendo un punto de fricción para mí, también lo va a ser para el usuario».

**Qué pidió Dirección:**
- que el mismo flujo de aceptar diga que hace falta el consentimiento y lleve a darlo, «así lo hace todo de una»;
- que, si no lo da, quede un aviso que lleve a los permisos;
- que el profesional sepa que es porque la persona no aceptó los permisos.

**Qué se implementó** (PR #181):
- **APK, el último paso:**
  - después de autorizar al profesional, si A3 no está vigente (CON-05), debajo aparece «Último paso: tus datos de salud» con el mismo bloque de Privacidad: el texto de la versión aplicable, «Autorizar» y «Ahora no»;
  - sigue siendo un acto aparte: nada queda otorgado por haber autorizado al profesional;
  - «Ahora no» lo pliega a un aviso con «Ir a Privacidad».
- **APK, el vínculo:** si el consentimiento está activo pero el acceso no es efectivo y falta A3, el mismo paso.
- **APK, Inicio:** arriba de todo, solo si hace falta, «Tu profesional todavía no puede ver tus datos», con lo que le falta a cada vínculo (su autorización, o A3) y «Completar», que lleva al vínculo. Si el acceso no es efectivo por otra razón, de la que la persona no puede ocuparse, no aparece.
- **APK y website, al aceptar:** el texto dice que también hace falta el tratamiento de datos de salud, si todavía no se dio.
- **Website, la ficha:** con un vínculo vigente que hoy no deja leer, «Por ahora no tenés acceso a la información de esta persona. Si se vinculó hace poco, puede que todavía no haya completado sus autorizaciones en la app.» Sin un vínculo vigente, el texto neutral de siempre.

**Lo que queda a decidir: qué sabe el profesional.**
- **Implementado, A · una pista general.** No dice la causa: la A3, una revocación, una suspensión o una habilitación retirada se ven igual (UC-I02 E05). Nombra el caso más común sin afirmarlo.
- **B · la causa exacta cuando A3 nunca se otorgó.** El profesional vería «Acceso pendiente de autorización del asesorado», el mismo texto que ya ve cuando falta el consentimiento a él. Si A3 se revocó, seguiría «Acceso no disponible».
  - Costo: una operación nueva de la API (la lista de vínculos la lee la APK instalada) y una excepción a 10-B04 §41.
  - Riesgo: el profesional distingue «nunca lo dio» de «lo retiró», y eso deja ver una decisión de privacidad de la persona.
- **Recomendación: A.** Con el último paso en el recorrido de aceptar, el caso se vuelve raro, y la persona no queda expuesta.

**Decisión de Dirección (2026-10-18): A**, «la opción recomendada».

**Condición de cierre:**
- una persona nueva acepta una invitación en el teléfono y termina con el acceso efectivo en un solo recorrido (llega con la próxima APK).

---

## DL-144 — Formularios de inicio: que la persona los complete sin que el profesional los mande

**Prioridad:** media (es lo que hace falta para que el primer plan salga de lo que la persona contó).

**Documentos:**
- **04 RF-071:** solicitar y completar información profesional pertinente; hoy, siempre a pedido del profesional.
- **08:** la minimización (juntar solo lo necesario) y la finalidad de cada dato.
- **DL-100:** los formularios sembrados son un catálogo sintético de demostración, con preguntas de producto, no un instrumento clínico.
- **DL-102:** la evaluación cita las respuestas por referencia.
- **DL-143:** el recorrido de aceptar un vínculo, donde entraría el pedido.

**Qué pidió Dirección (2026-10-18).** «Un formulario base, con las preguntas que son genéricas y que cualquier profesional haría, que quede por default, que tiene para completar ese formulario, sin que se lo envíe el profesional; como mucho, que el profesional se lo pueda reenviar si quiere actualizar esa información.»

**Lo que ya hay.**
- Tres formularios base sembrados: «Salud» (FRM-SALUD), «Hábitos y contexto» (FRM-HABITOS) y «Antecedentes para entrenamiento» (FRM-ENTRENAMIENTO).
- El profesional los manda a mano, uno por uno, desde Información.
- La persona los responde en la APK y la evaluación los cita.

**Lo que hace el mercado.** Everfit tiene un «Onboarding Flow» que manda formularios de alta automáticos según el tipo de cliente, según su propio blog. En Trainerize, lo que se encontró pasa por integraciones con Zapier.

**Opciones.**
- **A · BE los pide solo, al aceptar el vínculo (recomendada).**
  - Aparecen en el mismo recorrido del teléfono, después del permiso de datos de salud (DL-143): «Para empezar, tu profesional necesita esto».
  - El profesional elige cuáles pide por defecto, y puede pedir que la persona los actualice.
  - Usa lo que ya existe: la solicitud, la respuesta, el consentimiento y las citas. Cada respuesta va al profesional que la pidió, para un fin concreto.
- **B · Un perfil de salud propio de la persona, sin que nadie lo pida,** que se comparte con cada profesional.
  - Descartada por ahora: junta datos de salud sin un fin concreto, cuando el legajo pide juntar solo lo necesario, y es un concepto nuevo del legajo.
- **C · Un botón «Enviar los formularios de inicio» en la ficha.**
  - Es el mínimo. Sirve para las personas que ya están vinculadas, y convive con A.

**Ojo.** Si algún día se usa el PAR-Q+, el cuestionario de aptitud para la actividad física más usado, va completo y sin cambios (lo exige su colaboración).

**Provisorio en código:** nada todavía. Toca la API, la APK y el website.

**Condición de cierre:**
- Dirección elige A, B o C (o A con C);
- queda implementado después de la entrega, con su prueba en el teléfono.

---

## DL-145 — El espacio profesional sin vueltas: «Empezar el plan», los verbos de los pendientes, la guía y menos texto

**Prioridad:** alta (el profesional no encontraba cómo planificar).

**Documentos:**
- **B10-06:** el plan nace de un objetivo vigente, y el objetivo de una evaluación (09v10:613). B10-06:253-259: «Nueva versión de objetivo», nunca «Editar objetivo actual».
- **10-B04 §41 y UC-I02 E05:** lo que el profesional no ve no se explica.
- **DL-025:** el inicio de cada cuenta (el profesional entra a su espacio).
- **DL-047:** «Crear nueva versión a partir de esta».
- **DL-113:** la guía de UX; lo que el legajo exige decir queda dicho, aunque se pliegue.
- **DL-137:** los días de entrenamiento.
- **DL-140:** las notas de coordinación (CRD-D8).
- **El análisis:** `docs/ux/ANALISIS-ESPACIO-PROFESIONAL-2026-10-18.md`, con las capturas del website de test.

**Qué pasó (2026-10-18).**
- Dirección quiso armar el plan de entrenamiento de una persona nueva y no encontró dónde.
- El Plan vacío decía «primero definí el objetivo» y mandaba a Resumen. Ahí el botón del objetivo estaba apagado hasta registrar una evaluación, que estaba más abajo.
- Dirección pidió revisar los flujos del profesional, sacar el ruido y las explicaciones de las pantallas («debería ser intuitivo»), con las heurísticas y lo último del área, como un product manager.

**Qué se implementó** (todo en el website; la API no cambia):
- **E-1 · «Empezar el plan».** El Plan de Nutrición y el de Entrenamiento, sin plan activo ni en preparación, muestran tres pasos en orden en la misma pantalla:
  - evaluación inicial, objetivo y plan, con los mismos formularios de Resumen;
  - el paso que toca está abierto; los que ya están dicen «Listo»; los que vienen dicen después de cuál;
  - desde la evaluación se puede pedir información a la persona: en Entrenamiento, con «Antecedentes para entrenamiento» precargado, y al enviar se vuelve al Plan (`volver=entrenamiento-plan`).
  La regla de B10-06 queda igual: lo que cambia es que el profesional ya no tiene que descubrir el orden.
- **E-2 · Las entradas.** «Empezar el plan» también en la tarjeta del área de la ficha (cuando el área no tiene nada registrado) y en el Resumen de cada área.
- **E-3 · El verbo de cada pendiente.** El botón ya no dice «Abrir» en todas las filas: «Empezar el plan», «Seguir el borrador», «Revisar», «Ver la solicitud», «Seguir la toma». Lleva a la misma vista de antes.
- **E-4 · La Guía del espacio profesional** (`/pro/guia`, desde el menú de la cuenta).
  - Las once ayudas «Cómo se lee esta vista» salen de las pantallas y se leen juntas en la guía, como texto corrido. **Corregido el 2026-10-19 (DL-146, G-1):** vuelven a la pantalla, cortas; la Guía las sigue teniendo enteras.
  - Nada se borra: lo que esas ayudas decían, y lo que el legajo exige poder leer (DL-113), queda en la guía.
  - También «Lo que todavía no se ofrece, y por qué», que estaba plegado en Analizar.
- **E-5 · Menos texto en las pantallas:**
  - sale el subtítulo de Pendientes («Lo que BE puede saber con lo registrado. No es una evaluación de nadie»);
  - el vacío de Pendientes se acorta («Nada pendiente con lo registrado»);
  - Registros: la etiqueta «Sin registrar» ya dice que no hay dato, así que sale la aclaración;
  - Información: «No responder también es una opción» se le dice a la persona, no al profesional;
  - Tomas: «Una toma registrada no se edita» sale del subtítulo, y queda en la guía y al corregir;
  - Analizar: sale «Dos caminos para lo mismo…»;
  - las vistas guardadas se acortan («Guardan qué mirar, no los datos»);
  - «Quién ve tus plantillas» y «Quién ve tus habituales» pasan de plegables a una línea a la vista;
  - la tarjeta de Entrenamiento ya no dice «Sin calendario prescripto, no hay "sesiones esperadas"», que dejó de ser cierto con los días de entrenamiento (DL-137).
- **E-6 · El vocabulario:**
  - «Pedir información» en todos lados (antes también «Solicitar contexto»);
  - «Área» al solicitar un vínculo (antes «Alcance»), y la finalidad aparece cuando hay un área elegida;
  - lo que decide el asesorado, a la vista en una línea en lugar de un plegable;
  - «Definir el objetivo» para el primero, como en Nutrición; después sigue «Nueva versión de objetivo» (B10-06).
- **E-7 · La ficha según el momento de la persona:**
  - sin nada registrado en ningún área, la ficha no muestra indicadores ni «Empezar por una pregunta»: la tarjeta del área ofrece empezar el plan;
  - «Notas recientes del equipo» aparece cuando hay alguna nota (escribir una sigue en el encabezado; una falla de lectura se dice igual). Ajusta CRD-D8 (DL-140);
  - «Vista parcial según tu acceso actual» aparece cuando falta un área del profesional (pausada o sin acceso), no por las áreas en las que no trabaja con esa persona.

**Lo que no se hizo, y por qué:**
- **El área ya elegida al invitar o al solicitar un vínculo:** hecho el 2026-10-19 con DL-146 (G-3), desde los vínculos del profesional, sin un dato nuevo de la API.
- **El encabezado de la ficha** (once elementos): toca las maquetas que Dirección validó el 2026-10-10. Sigue pendiente; DL-146 le suma las pistas.
- **«Mis ejercicios» como grilla:** hecho el 2026-10-19 con DL-146 (G-4).
- **«Activo · acceso contextual» (10-B04) y «Crear nueva versión a partir de esta» (DL-047):** decididos el 2026-10-19 por delegación de Dirección, con DL-146 (G-5).

**Provisorio en código:** E-1 a E-7.

**Condición de cierre:**
- Dirección ratifica E-1 a E-7, o cambia las que quiera;
- un profesional arma el primer plan de una persona nueva sin ayuda, en la prueba con profesionales del análisis.

---

## DL-146 — Las ayudas, cortas y en su lugar; las pistas al pasar el mouse; y lo que quedaba del análisis

**Prioridad:** alta (pedido de Dirección antes de la entrega).

**Documentos:**
- **DL-145:** el análisis del espacio profesional y la Guía (E-4), que sacó las ayudas de las pantallas.
- **DL-113 y GUIA-UX-UI I.2:** lo que el legajo exige decir queda dicho; el contexto que hace falta para decidir no se pliega.
- **WP-ESCRITORIO-AMABLE C-04:** una sola ayuda por vista, siempre en el mismo lugar del marco.
- **10-B04 §28 y H10-04-04:** el encabezado dice el estado del vínculo y el estado mínimo de autorización, con palabras de BE y nunca `B2=true`. Da «Activo · acceso contextual» como ejemplo de ese formato.
- **10-B04 §41 y UC-I02 E05:** el profesional no ve la causa de «Acceso no disponible».
- **B10-05 CAND-NUT-D y DL-047:** «Crear nueva versión a partir de esta» (UC-P10 V07).
- **WCAG 2.2, 1.4.13** (contenido que aparece al pasar el puntero o al enfocar).

**Qué pidió Dirección (2026-10-19):**
- «Lo único que no sacaría del todo […] es cómo se lee el resumen de la ficha de ayuda. Ataquemos el problema y hagamos la corrección que decís de aclarar ahí mismo y hacerlo intuitivo, pero no sacaría la ficha de ayuda.»
- «Si es muy larga y hay cosas que son explícitas u obvias, podemos achicarla y dejar conceptos complejos únicamente.»
- «O mismo también podría haber ese pequeño texto que sale sobre la pantalla cuando el mouse pasa por arriba de algún título o acción.»
- «Sé que podrás aplicar todas las correcciones de la mejor manera y con criterio profesional»: por eso entran acá lo que el análisis había dejado para después y los dos textos que esperaban su decisión.

**Qué se implementó** (website y textos del dominio; la API no cambia):
- **G-1 · La ayuda vuelve a cada pantalla, corta.** «Cómo se lee esta vista» vuelve al marco de la ficha y de cada área, en el mismo lugar de antes (C-04).
  - El diálogo trae solo lo que no se deduce mirando: las marcas de los gráficos, «registrar no es aplicar», «sin dato no es cero», lo indicado frente a lo registrado. Son los renglones marcados `esencial`: de 2 a 7 por pantalla, contra 4 a 15 antes.
  - Abajo, «Todo el detalle, en la Guía» lleva a la sección de esa pantalla en la Guía (`/pro/guia#ayuda-…`), que sigue entera, con los detalles plegados («De dónde sale cada hecho», «Qué trae cada vista»).
  - *Alternativas descartadas:* dejar la ayuda solo en la Guía (Dirección quiere tenerla en la pantalla); volver a la ayuda larga (era el ruido del análisis); una versión corta escrita aparte (dos textos que se separan con el tiempo: acá es el mismo texto, en dos medidas).
- **G-2 · Las pistas.** Un texto de una frase al pasar el mouse por una acción o un título, o al llegarle con el teclado (`components/pista.tsx`; los textos, en `COPY_PISTAS`).
  - Están en: «Pedir información», «Nota de coordinación» y «Actualizar»; el estado del acceso de cada área; las vistas de la ficha y las secciones de cada área; «Nueva versión del plan»; «Preparar la revisión»; «Registrar» la revisión; y «Elegir indicadores».
  - Cumplen WCAG 2.2 1.4.13: se puede pasar el mouse por encima, Escape las cierra y se quedan mientras el mouse o el foco sigan ahí. El lector de pantalla las lee como descripción del control.
  - No llevan nada imprescindible para decidir: eso sigue en la vista (GUIA-UX-UI I.2).
  - El estado del acceso dice qué quiere decir, sin la causa cuando BE no la muestra («Por ahora no podés ver los datos de esta área»).
  - *Alternativas descartadas:* el atributo `title` del navegador (no aparece con el teclado, tarda, no se puede leer con el mouse encima y el lector de pantalla no lo lee siempre); una pista en cada etiqueta (sería ruido: van donde una acción tiene efectos o un término no es del oficio).
- **G-3 · El área ya elegida al invitar o al solicitar un vínculo,** si todos los vínculos del profesional son de una misma área. No hace falta un dato nuevo de la API: alcanza con sus vínculos. Con dos o más áreas, o sin vínculos todavía, no se elige ninguna.
  - *Alternativa descartada:* esperar que la API diga en qué áreas trabaja cada profesional (es una operación nueva, y los vínculos ya lo dicen).
- **G-4 · «Mis ejercicios» en grilla.** Cada ejercicio es una tarjeta con su imagen, su nombre y su fecha, y «Agregar una imagen» o «Cambiar la imagen». El formulario de la imagen se abre solo en el que se edita: antes, cuatro ejercicios ocupaban 3.124 px. «Qué son tus ejercicios» pasa de plegable a una línea a la vista.
- **G-5 · Los dos textos que esperaban la decisión de Dirección:**
  - «Activo · acceso contextual» pasa a **«Activo · con acceso»**. Conserva el formato de 10-B04 §28 («estado del vínculo · estado mínimo de autorización»), que da el texto como ejemplo; la pista dice el alcance: «Ves lo que la persona registra en esta área mientras el vínculo y su autorización sigan vigentes».
  - «Crear nueva versión a partir de esta» pasa a **«Nueva versión del plan»**, como «Nueva versión de objetivo» (B10-06). La pista dice por qué no es una edición: «La versión activa no se edita: la nueva parte de ella y rige recién cuando la actives».
  - *Alternativa descartada:* dejarlos como estaban (son los dos que el análisis marcó como palabras del sistema).

- **G-6 · El formulario de evaluación, más corto** (Entrenamiento y Nutrición). Lo había anticipado el análisis: arrancaba con «Concepto» y «Valor» en blanco.
  - **Conceptos frecuentes para tocar** («Días disponibles por semana», «Lesiones o molestias», «Peso», «Alergias o intolerancias»…): llenan el primer dato vacío con su unidad y llevan al valor. Son atajos para escribir, no un instrumento: el concepto sigue siendo texto libre y la fuente la declara el profesional (DL-048, opción A; DL-100). Los que ya están no se ofrecen de nuevo.
  - **El contexto declarado por la persona,** sin respuestas que citar, es una línea.
  - **El contexto y las notas,** opcionales, van plegados después de los datos; se abren solos si tienen texto.
  - **Dentro de «Empezar el plan»** sale el título «Nueva evaluación»: el paso ya se llama «Evaluación inicial».
  - *Alternativa descartada:* un formulario fijo por área (sería un instrumento clínico que el legajo no aprobó, REG-06-110).

**Lo que no cambia:** la API; la cadena evaluación, objetivo y plan; los textos de consentimiento; la Guía, que sigue entera.

**Lo que queda:** el encabezado de la ficha como lo propone el análisis (toca las maquetas validadas el 2026-10-10); los formularios de inicio (DL-144); la prueba con cinco profesionales.

**Provisorio en código:** G-1 a G-6.

**Condición de cierre:** Dirección ratifica G-1 a G-6, o cambia las que quiera.

---

## DL-147 — La sesión del website sobrevive a una recarga: reanudación con cookie HttpOnly y rotativa

**Prioridad:** alta (primera prioridad del encargo de consolidación).

**Documentos:**
- **07:789 y §43-bis:** «JWT en memoria […] hasta la introducción del refresh rotativo, que moverá el refresh a almacenamiento seguro (cookie httpOnly para web; SecureStore para APK)».
- **08 §26:** sesiones revocables del lado del servidor.
- **DL-012:** la sesión del website en memoria (opción A) y la de la APK en SecureStore.
- **DL-030:** el website llama a la API directo, con CORS, para que la API vea la IP real.
- **DL-138:** el acceso con Google abre la misma sesión.
- **OWASP, Session Management Cheat Sheet.**

**Qué pedía el encargo (2026-10-19, bloque 3).**
- Actualizar la página conserva una sesión todavía válida, y entrar por un enlace autorizado recupera el contexto después de identificarse.
- Las credenciales de renovación quedan fuera del JavaScript del navegador: nada de contraseñas, Bearer ni refresh tokens en localStorage o sessionStorage.
- El servidor sigue decidiendo: restaurar no restaura un permiso revocado.

**Lo que condiciona el diseño: website y API son sitios distintos.**
- `onrender.com` está en la lista de sufijos públicos (Public Suffix List, sección de Render). Por eso be-web-…onrender.com y be-api-…onrender.com son dos sitios.
- Una cookie de la API es, para el website, una cookie de terceros. `SameSite=Lax` o `Strict` no viajaría.

**Lo decidido** (todo provisorio en código, ~~a ratificar~~ ratificado por Dirección el 2026-11-06, tal cual):
- **D-1 · Una cookie de reanudación, no un refresh general.**
  - Al abrir una sesión desde el website (API-ACC-02 y API-GOO-01 a 03), la API manda `__Secure-be-reanudacion`: `HttpOnly; Secure; SameSite=None; Partitioned`, con `Path=/api/v1/auth/sessions` y `Max-Age` igual a lo que le queda a la sesión.
  - `Partitioned` (CHIPS) guarda la cookie en la partición del website: la mandan solo los pedidos que salen de él, aunque el navegador bloquee las cookies de terceros sin partición.
  - El secreto es de 256 bits; la base guarda su huella SHA-256, nunca el secreto.
  - La APK no la recibe.
- **D-2 · API-ACC-02-REANUDACION** (`POST /api/v1/auth/sessions/resume`): con la cookie, devuelve un token nuevo de la MISMA sesión, con el mismo id y el mismo vencimiento (12 h desde el inicio, sin extender: DL-012). Una sesión finalizada, revocada, vencida, de otra superficie, con otra versión de control o de una cuenta que no opera no se reanuda. Vencida responde `SESSION_EXPIRED`, para que el website lo explique; lo demás, `SESSION_INVALID`; sin cookie, `AUTHENTICATION_REQUIRED`. Un rechazo borra la cookie.
- **D-3 · Rotativa, con margen para dos pestañas.**
  - Cada reanudación cambia el secreto. Cada fila de `reanudacion_de_sesion` reemplaza a la anterior (cadena por `predecesora_id`, única), y la vigente es la que no tiene sucesora.
  - Dos pestañas que recargan a la vez presentan el mismo secreto: la segunda llega con uno recién reemplazado y vale dentro de 2 minutos, sin rotar otra vez. Las reanudaciones de una sesión se serializan con un bloqueo de su fila.
  - Fuera del margen, un secreto reemplazado es una copia: la sesión se revoca (`REANUDACION_REUTILIZADA`), y con ella el token de las pestañas abiertas.
- **D-4 · Sin superficie de CSRF en los datos.**
  - Ninguna operación de datos se autentica con la cookie: siguen con el Bearer en memoria.
  - La reanudación exige `X-BE-Surface: WEB`, una cabecera propia que obliga a la verificación previa de CORS, y, con orígenes configurados, un `Origin` de la lista. El cupo es de 300 reanudaciones cada 15 minutos por red (`RATE_LIMIT_REANUDACION_*`): un consultorio entero puede salir por la misma IP.
  - CORS pasa a `credentials: true` para el origen del website. La cookie solo viaja a `/api/v1/auth/sessions`.
- **D-5 · Nada en el almacenamiento del navegador.** El token sigue en memoria de la pestaña; la cookie es HttpOnly, y el JavaScript del website no la ve.
- **D-6 · El website:**
  - al cargar dice «Recuperando tu sesión…», sin mandar a Iniciar sesión ni mostrar datos de nadie;
  - una falla de red o del servidor se reintenta dos veces;
  - entre pestañas (`BroadcastChannel`, sin tokens en los mensajes), cerrar la sesión en una la cierra en las demás, y entrar con otra cuenta recarga las que mostraban otra;
  - si la sesión venció, la entrada lo dice («Tu sesión venció…») y después vuelve al mismo lugar: la ruta, la vista y el período, si tienen una forma conocida (`destinoSeguro` y `retornoDeLaPagina`). Lo escrito sin guardar no se confirma solo: la página se vuelve a montar.
- **D-6 bis · Una falla de conexión se dice como tal** (agregado el 2026-10-19, antes de integrar):
  - al entrar, un pedido que no llega dice «No pudimos conectarnos con BE: no es un problema de tu correo ni de tu contraseña»;
  - al recargar, si después de los dos reintentos no hubo conexión, la entrada lo dice (`aviso=sin-conexion`): no es que la sesión haya vencido. Cuando la conexión vuelve, la reanudación se intenta sola.
- **D-7 · La APK no cambia:** sigue con su token en SecureStore (DL-012, 2026-10-03) y nunca manda credenciales (`credentials: 'omit'`).

**Alternativas descartadas:**
- **Guardar el token en sessionStorage o localStorage:** el encargo lo prohíbe, y un XSS se lo lleva.
- **Servir la API bajo el dominio del website** (un proxy en el mismo sitio): DL-030 descartó el rewrite de Render porque ocultaba la IP del cliente, y los límites de intentos van por IP. Un proxy propio que la reenvíe es un servicio más.
- **Un dominio propio para website y API** (`app.…` y `api.…`, el mismo sitio): la cookie sería de primera parte. Es la solución de fondo, pero pide comprar el dominio y configurarlo en Render. Queda como propuesta para Dirección.
- **Rotar sin margen:** dos pestañas que recargan a la vez revocarían la sesión.
- **No rotar:** el 07 pide refresh rotativo, y la rotación detecta una copia de la cookie.

**Contrato:**
- operación nueva API-ACC-02-REANUDACION, sufijo de BE sobre API-ACC-02 (la guardia de trazabilidad suma `REANUDACION`);
- API-ACC-02 y API-GOO-01 a 03 mandan la cookie en el website;
- API-ACC-03 y 04 la borran.

Las respuestas no cambian de forma, y la APK instalada no se entera.

**Base de datos:**
- `20261019200000_motivo_reanudacion_reutilizada`: el motivo nuevo de revocación, en su propia migración como pide PostgreSQL.
- `20261019200100_reanudacion_de_sesion_web`: la tabla `reanudacion_de_sesion`.
  - Solo se agrega y no admite TRUNCATE.
  - Su trigger exige una sesión activa del website, una sola fila inicial por sesión y una predecesora de la misma sesión.
  - La huella tiene la forma de un SHA-256.

**Pruebas:**
- **Integración** (`test/integration/reanudacion-de-sesion.int-spec.ts`):
  - los atributos de la cookie, y que la APK no la reciba;
  - que reanudar devuelva la misma sesión y el mismo vencimiento, con un token que autentica;
  - la rotación y la cadena;
  - sin cookie, con otra forma o desconocida;
  - otra superficie;
  - dos pestañas dentro del margen;
  - cuatro pedidos simultáneos, que rotan una vez;
  - el reuso fuera del margen, que revoca;
  - cerrar la sesión, cerrar todas y la cuenta suspendida;
  - la sesión vencida;
  - el origen ajeno, la verificación previa y CORS con credenciales;
  - la historia solo agregada y el trigger.
- **Dominio:** las credenciales solo en las operaciones de sesión del website, nunca en la APK.
- **Scripts:** `scripts/retorno-seguro.test.mjs` (la vista y el período en el retorno).

**Lo que falta, y cómo se verifica:**
- **En el despliegue real:** las cookies entre los dos dominios de Render no se pueden probar en local con los mismos sitios. Hay que entrar, recargar, abrir otra pestaña, cerrar la sesión y esperar el vencimiento en Chrome, Edge y Firefox.
- **Safari** (corregido el 2026-10-19 a pedido de Dirección):
  - Desde la 26.2, del 12 de diciembre de 2025, vuelve a aceptar cookies particionadas (CHIPS), que se piden con el atributo `Partitioned`, como la nuestra. Las había incorporado en la 18.4 y las quitó en la 18.5. Fuente: [WebKit Features for Safari 26.2](https://webkit.org/blog/17640/webkit-features-for-safari-26-2/).
  - WebKit documenta el caso de un iframe, no el de la respuesta a un pedido entre sitios como el nuestro: queda por verificar en un Safari real.
  - En una versión sin CHIPS, el comportamiento es el de antes (volver a entrar), y la reanudación lo dice como sesión inexistente.
- **El recorrido de navegador en la CI** (bloque 6 del encargo): entrar y recargar.

**Condición de cierre:**
- Dirección ratifica D-1 a D-7;
- la verificación en el despliegue real pasa en los tres navegadores;
- se decide si se pide un dominio propio.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, D-1 a D-7, tal cual, con la D-6 bis: la cookie de reanudación HttpOnly, particionada y rotativa, solo para la sesión del website; el token sigue en la memoria de la pestaña y la APK no cambia. Siguen las otras dos condiciones de cierre: la verificación en el despliegue real, en los tres navegadores, y la decisión sobre un dominio propio.

---

## DL-148 — Los borradores: estado de escritura inequívoco, autoguardado de los planes y conflicto explícito

**Prioridad:** alta (bloque 3 del encargo de consolidación, con DL-147).

**Documentos:**
- **B10-06:1145-1148:** una escritura denegada retira el contenido.
- **DL-047:** la versión en preparación.
- **El control de versión del 09:** `expectedVersion`; la respuesta a una versión distinta es 409.
- **DL-147:** la sesión que sobrevive a una recarga.
- **El inventario:** `docs/ux/BORRADORES.md`.

**Qué pedía el encargo:**
- inventariar qué persiste cada editor;
- estados de escritura inequívocos («Guardando», «Guardado», «Pendiente de guardar», «No se pudo guardar»);
- un autoguardado que guarde la preparación y nunca confirme un acto;
- dos pestañas sin sobrescrituras silenciosas;
- reintentos sin duplicados;
- y no prometer recuperar lo que nunca se guardó.

**Lo decidido** (provisorio en código, a ratificar):
- **D-1 · Cuatro estados, una regla.** `estadoDeGuardado`, en el dominio, y `EstadoDeGuardado`, en el website. «Guardado» solo con la respuesta del servidor. Van en los dos editores de plan y en la toma en preparación, que ya tenían una línea de estado.
- **D-2 · El autoguardado de los planes en preparación** (Nutrición y Entrenamiento).
  - Corre en la primera pausa de 4 s, solo si no falta completar nada, sin un guardado en curso, sin un conflicto pendiente y sin un acto abierto (activar, guardar como plantilla).
  - Al volver la conexión, reintenta.
  - Sin cambios en la API: usa el PATCH del borrador con `expectedVersion`.
  - La toma, con mediciones que se cargan de a una, sigue guardándose con «Guardar», con los cuatro estados.
  - *Alternativa descartada:* autoguardar la toma (cada campo sería una escritura, y una medición a medio escribir no se guarda: hay que confirmar).
- **D-3 · El conflicto se dice.** Un 409 por versión no pisa nada. El editor dice que el borrador cambió en otra pestaña o en otro equipo, deja lo escrito a la vista para copiarlo y ofrece «Cargar la versión guardada». Si el intento anterior se perdió en la red, el editor relee antes: si lo guardado es lo suyo, no hay conflicto.
  - *Alternativa descartada:* reintentar con la versión nueva (pisaría lo de la otra pestaña sin decirlo).
- **D-4 · Lo escrito mientras viaja un guardado no se pisa.** Un contador de ediciones decide si la respuesta reemplaza la pantalla. Si hubo cambios, sigue pendiente y viaja en el siguiente guardado, con la versión nueva.
- **D-5 · Salir con algo sin guardar pide confirmar** (`beforeunload`, el aviso del navegador), además de «Actualizar», que ya preguntaba.
  - Nada se guarda en el navegador: un borrador es información de salud.
  - *Alternativa descartada:* guardarlo en localStorage o en IndexedDB para recuperarlo después de cerrar la página (información de salud en el navegador por tiempo indefinido; el encargo lo pide evitar).
- **D-6 · Lo que no tiene borrador, no se simula.**
  - La revisión, la evaluación, el objetivo, el pedido de información y la nota se envían de una vez.
  - Un borrador de revisión pide una operación nueva de la API: queda como propuesta (bloque 7 del encargo).

**Pruebas:**
- **Dominio:** `estado-de-guardado.test.ts`, la regla de los cuatro estados.
- **Navegador en la CI** (bloque 6): retomar un borrador después de recargar y resolver un conflicto entre dos pestañas.

**Condición de cierre:** Dirección ratifica D-1 a D-6, y el recorrido de navegador de la CI pasa.

---

## DL-149 — El flujo profesional, pulido: la acción del momento, «Más», los habituales donde se agrega, las pistas, el área sugerida y los vacíos

**Prioridad:** alta (bloque 5 del encargo de consolidación; con dos puntos del bloque 3).

**Documentos:**
- **La maqueta 01 aprobada:** el encabezado de la ficha.
- **B10-01:** el marco de la ficha.
- **DL-145:** «Empezar el plan».
- **DL-146:** ayuda breve en la vista, detalle en la Guía y pistas.
- **DL-109:** «Mis habituales».
- **DL-140:** la nota de coordinación.
- **WCAG 2.2:** 1.4.13 (contenido al pasar el mouse) y 2.4.11 (foco no tapado).
- **Los recorridos de navegador:** DL-150.

**Qué pedía el encargo:**
- **Encabezado:** una acción principal según el contexto, las secundarias en un menú comprensible, y el período solo donde cambia la lectura.
- **Caminos:** distintos y previsibles para una ficha nueva, una con borrador y una con plan vigente.
- **Pistas:** verificadas con mouse, teclado, Escape, zoom y tacto.
- **Área sugerida:** visible y editable, validada en el servidor.
- **Estados:** vacíos distintos de sin resultados, errores parciales que no borran el resto, y un solo «Reintentar» por operación.
- **Editores:** plantillas y habituales donde se busca y se agrega.
- **Estética:** escritorio y tablet.
- **Del bloque 3:** al cambiar de asesorado, limpiar lo del anterior; un corte de red no pierde lo escrito.

**Lo decidido** (provisorio en código, a ratificar):
- **D-1 · Una acción del momento, o ninguna** (`accionDeLaFicha`).
  - Gana la revisión acordada vencida o de los próximos 7 días: «Preparar la revisión de …».
  - Después, el borrador: «Seguir el borrador».
  - Después, un área sin plan: «Empezar el plan». También un área legible sin ningún dato, que el tablero manda con el resumen en `null`.
  - Con dos áreas legibles, el texto dice de cuál es. Con todo al día no hay acción: la ficha no inventa una urgencia, y la fecha de la revisión la fijó el profesional.
  - *Alternativa descartada:* una acción fija o varias a la vista (era la densidad pendiente).
- **D-2 · «Más» agrupa lo de vez en cuando:** «Pedir información» y «Nota de coordinación».
  - Cada una con una línea que dice qué hace: en una lista no hay un «pasar el mouse» que sirva. El nombre accesible es el de la acción y la línea es su descripción.
  - «Actualizar» y la hora siguen a la vista (B10-01).
- **D-3 · El marco a 1.400 px o más tiene cinco columnas también en la ficha.** Antes, la quinta pieza caía en una columna implícita a la derecha de «Actualizar».
- **D-4 · El período ya estaba donde cambia la lectura.** Está en las tres vistas de la ficha, que lo usan, y en Registros, Sesiones, Evolución y la revisión de cada área. No se agregó ni se quitó.
- **D-5 · La pista responde al mouse y al lápiz, no al dedo.**
  - Un toque emulaba «pasar el mouse» y la pista quedaba abierta encima del contenido.
  - Lo que explica está en la vista o en la Guía, y el lector de pantalla la sigue leyendo.
  - *Alternativa descartada:* mantenerla abierta con un toque largo. No es un gesto estándar y choca con seleccionar texto.
- **D-6 · El área sugerida es solo una sugerencia.**
  - Viene elegida si el profesional tiene vínculos en una sola área, y lo dice: «Sugerida por tus vínculos: podés elegir otra.», también en la descripción accesible del campo.
  - La lista de áreas sigue completa y el servidor valida la habilitación. El rechazo (422) se dice junto al campo, que recibe el foco.
  - Nunca otorga un consentimiento.
- **D-7 · Habituales donde se agrega.**
  - «Agregar comida ▾» ofrece «Una comida vacía» o «Una comida habitual», como «Agregar ▾» de Entrenamiento. Sin habituales, la opción está apagada y dice cómo se guardan. Si no se pudieron leer, lo dice y ofrece volver a leerlas.
  - El buscador de «Agregar ítem» y «Agregar ejercicio» filtra los habituales mientras se escribe (`habitualesQueCoinciden`). El catálogo se sigue buscando al enviar.
  - Foco y Escape: el selector aparece con el foco, y Escape o «Cancelar» devuelven el foco a «Agregar».
  - Las plantillas siguen donde nace un plan («Empezar desde una plantilla») y donde se guarda una («Guardar como plantilla»).
  - *Alternativa descartada:* aplicar una plantilla sobre un borrador existente. Sería una operación masiva para una fricción chica, y el encargo pide evitarlas.
- **D-8 · El objetivo propone la evaluación más reciente** (`evaluacionMasReciente`). En el primer plan, el formulario se abría antes de que llegara la evaluación recién registrada y quedaba sin elegir.
- **D-9 · Vacíos, fallas parciales y un solo «Reintentar»** (relevamiento de todo el espacio profesional).
  - **Vacío y sin resultados son distintos.**
    - Un filtro de plantillas sin coincidencias dice «Ninguna plantilla activa/archivada» y ofrece «Ver todas», en lugar de «Todavía no guardaste ninguna».
    - Los buscadores del catálogo y el de recetas dicen el término y ofrecen «Limpiar búsqueda».
  - **Un solo «Reintentar» por lectura, que dice qué reintenta.**
    - En la ficha: el encabezado ya no tiene uno propio («Actualizar» vuelve a pedir el acceso); el Resumen tiene «Reintentar lo que faltó» arriba de las tarjetas; los indicadores, uno solo.
    - En Analizar: «Reintentar las métricas que fallaron». En Comparar etapas, uno debajo de la tabla. Cada uno vuelve a pedir solo lo que falló.
    - En Sesiones, el detalle remite al de la lista.
    - En `/pro`, cada lista el suyo.
  - **Una falla no se dice como ausencia.** Esto vale para:
    - la información para revisar;
    - los datos para responder una pregunta;
    - las etapas;
    - los habituales;
    - lo citable de una nota;
    - la toma en preparación.

    En cada caso dice que no se pudo leer, con su reintento, nunca «no hay».
  - **Lo leído no se borra.** Un «Actualizar» que falla deja la lista leída, con la hora, si es la misma consulta. Si cambió el período, es una falla: no se muestra una lista vieja como nueva.
  - **Resumen y Plan de Nutrición y de Entrenamiento ya no son «todo o nada»** (`lecturas-parciales.tsx`).
    - En el Resumen, cada lectura tiene su estado: si falla una, lo demás sigue a la vista, cada dato que dependía de ella dice «No se pudo leer» y un solo «Reintentar lo que faltó» vuelve a pedir solo eso.
    - En el Plan, si falla el objetivo vigente o la versión activa, el plan sigue a la vista con el aviso de lo que falta. Crear una versión espera a leerlo, porque nace de los dos, y nunca aparece «Primero definí el objetivo» por una falla.
    - Sin las versiones del plan no hay nada que mostrar: esa falla sigue siendo la de la vista entera. Un 404 sigue siendo «no disponible».
- **D-10 · Del bloque 3.**
  - **Al cambiar de asesorado, la ficha y las áreas se vuelven a montar** (`PorAsesorado`). Nada de la persona anterior queda a la vista mientras llega lo nuevo. Lo escrito sin guardar de la anterior también se descarta: los planes se guardan solos en la primera pausa y nada se guarda en el navegador.
  - **Lo que vive en la dirección de una página se cambia con la historia del navegador** (`cambiarLaDireccion`). Pasa con la vista, el período, el día tipo, las comidas abiertas y la receta abierta.
    - Antes lo hacía el enrutador de Next, que en el export estático le pide la página al servidor en cada cambio. Sin conexión, la pestaña terminaba en la página de error del navegador, con lo escrito sin guardar adentro. Lo encontró el recorrido `borrador`.
    - De paso, cada cambio de vista ya no hace un pedido de red.
- **D-11 · Tablet y escritorio angosto.** Entre 1.024 y 1.199 px, la campana de novedades cede su palabra (queda su número y su nombre accesible) para que la barra entre en un renglón. Antes, a 1.024 px, «Cuenta» bajaba a otro.

**Pruebas:**
- **Navegador, la falla parcial:** el recorrido `faltaUnaParte` simula en el navegador que falla solo el objetivo, mira el plan con el aviso y sin «crear versión», y reintenta.
- **Unidad:**
  - la acción de la ficha (con el resumen en `null`) y su dirección;
  - la evaluación más reciente;
  - el área única;
  - el filtro de habituales y su texto.
- **Pruebas de los scripts y del dominio:** completas, con los textos nuevos.
- **Navegador en la CI (DL-150):**
  - `pistas`: mouse, teclado, Escape, bordes, tablet con «Más» por teclado, 200 %, tacto y árbol de accesibilidad;
  - `borrador`, `conflicto`, `primerPlan` y `retorno`: las tres acciones del momento y el corte de conexión;
  - `primeraInvitacion` y `areaSugerida`.
- **Pendiente:** cuatro comprobaciones de la herramienta de evidencia de WP-DASHBOARD (`recorrido.mjs` E-45, C-43 y F-86; `recorrido-comprension.mjs` CP-06) esperan los «Reintentar» y los textos anteriores. No corren en la CI. Se actualizan en su próxima corrida, con la pantalla a la vista.

**Condición de cierre:** Dirección ratifica D-1 a D-11 y los recorridos pasan en la CI de main.

---

## DL-150 — Recorridos de navegador en la CI y la prueba con profesionales

**Prioridad:** alta (bloque 6 del encargo de consolidación: «verificación que proteja el trabajo diario»).

**Documentos:**
- **El encargo, bloque 6:** pide recorridos de navegador en la CI y una prueba breve con profesionales.
- **07 §35:** la CI verifica cada empuje y cada PR.
- **DL-036:** la habilitación de profesionales de demostración, declarada al arrancar la API.
- **DL-146, DL-147 y DL-148:** lo que los recorridos protegen.
- **Los recorridos:** `test/navegador/LEEME.md`.
- **El protocolo:** `docs/ux/PRUEBA-CON-PROFESIONALES.md`.

**Qué pedía el encargo:**
- Recorrer en el navegador:
  - entrar y recargar;
  - retomar un borrador;
  - avanzar por evaluación, objetivo y plan;
  - resolver un conflicto;
  - volver desde una revisión conservando el contexto.
- Cuentas y datos propios de cada recorrido, sin dependencias entre pruebas y sin reinicios para esconder fallas.
- En los gráficos, valores y estados, no solo títulos.
- Una prueba breve con profesionales que mida finalización, dudas, errores y ayuda.
- Las pruebas del teléfono de la candidata.3, pendientes y a la vista.

**Lo decidido** (provisorio en código, a ratificar):
- **D-1 · El arnés es nuevo y chico, en `test/navegador/`.**
  - Toma del arnés de `EVIDENCIA/DASHBOARD-PROFESIONAL/herramientas` la idea y las ayudas: cuentas por la API, `puppeteer-core` y la CSP de `render.yaml`.
  - No toma sus 14.000 líneas ni su escenario compartido.
  - *Alternativa descartada:* correr ese arnés en la CI. Sus partes dependen del escenario A/B/C, que es compartido.
- **D-2 · Cada recorrido tiene un profesional y una persona propios**, con correos nuevos en cada corrida, y sus datos cargados por la API.
  - Ninguno usa lo que deja otro, y se puede correr solo (`--solo`).
- **D-3 · La API arranca dos veces, antes de cualquier recorrido.** La habilitación de profesionales de prueba se declara al arrancar (DL-036).
  - El límite de altas se configura en 200 para ese ambiente. Cada corrida registra dos cuentas por recorrido desde una sola dirección. El limitador se prueba en integración.
  - No hay otros reinicios ni otros límites cambiados.
- **D-4 · La base se declara siempre.** `BE_RECORRIDOS_DATABASE_URL` tiene que ser local y llamarse `be_recorridos…`; si no, el script se detiene antes de tocar nada.
- **D-5 · Las comprobaciones miran resultados**, no títulos:
  - la dirección, el texto y lo que guardó el servidor;
  - la cookie de reanudación, con sus atributos;
  - el almacenamiento del navegador, sin tokens;
  - el árbol de accesibilidad.
  - En el gráfico, la altura de cada punto leída con las marcas del eje, el tiempo a escala y la tabla.
- **D-6 · Evidencia visual del código probado.** Cada corrida guarda capturas de los momentos clave en escritorio y tablet, y de cada falla. Se suben como artefacto de la CI.
- **D-7 · La prueba con profesionales es un protocolo, no un resultado.** Cinco tareas, con su consigna, su criterio de éxito y qué se mide. Nadie que no participe figura como validación humana.

**Pruebas:** los doce recorridos del trabajo `recorridos` de la CI:
- `sesion`, con el enlace directo sin sesión
- `pistas`, con la tablet
- `borrador`, con el corte de conexión
- `conflicto`
- `primerPlan`
- `retorno`
- `grafico`
- `primeraInvitacion`
- `areaSugerida`
- `sesionRevocada`
- `accesoRevocado`
- `faltaUnaParte`, con una lectura que falla, simulada en el navegador

Las dos primeras corridas encontraron dos fallas del website que se corrigieron en DL-149:
- la ficha nueva sin acción, porque un área sin datos llega con el resumen en `null`;
- la pestaña que caía en la página de error al cambiar la dirección sin conexión.

También encontraron la barra que no entraba a 1.024 px. Las demás fallas eran del propio recorrido: la pestaña de fondo, la comida plegada y las marcas del eje.

**Lo que no cubren:**
- el teléfono;
- un lector de pantalla real;
- la prueba con personas.

**Condición de cierre:** Dirección ratifica D-1 a D-7, los recorridos pasan en la CI de main, y la prueba con profesionales se hace y se informa.

---

## DL-151 — La sustitución de ejercicios vuelve a la sesión enfocada de la APK

**Prioridad:** alta (pedido de Dirección del 2026-10-19: la APK estable la tiene y las candidatas no).

**Documentos:**
- **09v10:1116-1121 y REG-06-130:** sustituir es legítimo y no es un error; quedan lo prescripto y lo realizado.
- **B10-06:762-778:** buscar el ejercicio que se hizo y mostrar las dos puntas (en BE, «Planificado» y «Ejecutado», DL-085).
- **DL-122 a DL-124:** la sesión enfocada por serie y los tiempos con certeza.
- **DL-130 y DL-141:** la búsqueda con el texto en el cuerpo y los nombres alternativos.

**Qué pasó.**
- La 0.13.2 (`be-apk-0.13.2`, 4b49d43) ofrecía «Sustituir ejercicio» en la tarjeta de cada ejercicio: buscar en el catálogo, «Confirmar sustitución: …» y seguir registrando con el realizado.
- Al rehacer la sesión enfocada (e6bd769, 2026-10-06) la acción se quitó sin una decisión registrada. Los textos quedaron en `copy-entrenamiento.ts`, y la API y las pantallas de lectura siguieron mostrando «Sustituido». Las candidatas 0.15 a 0.17 no la ofrecen.

**Lo que se recupera** (en `wp-apk-sustitucion`, sin APK nueva):
- «Sustituir ejercicio» sobre el ejercicio activo, en un diálogo: se busca con API-TRN-13-BUSQUEDA (la 0.13.2 usaba API-TRN-13, con el texto en la URL), se elige con «Confirmar sustitución: …» y se siguen registrando las series sobre el ejecutado. La búsqueda no ofrece el planificado en ninguna versión: sería sustituirlo por sí mismo.
- La tarjeta del ejercicio, «Ver rutina» y el resumen antes de finalizar dicen «Ejecutado: …» con la insignia «Sustituido», debajo del planificado.
- «Volver al planificado», que la 0.13.2 no tenía: sin él, una sustitución elegida por error, sin series, dejaba la sesión sin poder confirmarse.

**Las reglas, que son las de la 0.13.2, dichas** (ratificadas por Dirección el 2026-10-25):
- **R-1 · Lo planificado no se pisa.** Solo viaja `performedExerciseVersionId`. La API calcula `substituted`, y el plan no cambia.
- **R-2 · Un ejercicio, un realizado.** El contrato no admite uno por serie. Como en la 0.13.2, las series ya registradas se conservan (mismo número, mismos datos) y pasan a contar como el ejecutado. Lo nuevo es que antes se pregunta, diciendo cuántas: no se reasignan en silencio. Cuentan también las del teléfono que todavía no se enviaron, que viajan después al ejercicio con su ejecutado.
- **R-3 · Antes de la primera serie** se guarda el ejercicio sin series, como en la 0.13.2. API-TRN-18 no confirma un ejercicio sin series (`SET_REQUIRED`): la APK lo dice antes de finalizar, con los dos nombres y la salida (registrar una serie, o volver al planificado, que lo saca del borrador).
- **R-4 · Los tiempos no se tocan.** Los eventos citan la prescripción. La sustitución no arma eventos y no cambia el ejercicio activo ni la fila enfocada: el temporizador, el descanso o la serie cronometrada en curso siguen igual.
- **R-5 · Necesita conexión.** Buscar y guardar son pedidos a la API: la sustitución no queda en el teléfono para después. Se guarda después de mandar lo pendiente, con la versión vigente; un conflicto o un resultado incierto se relee y se dice en el diálogo.
- **R-6 · Registrada por ejercicio o sesión** (la forma anterior) no se ofrece: la pantalla ya propone pasar a registrar por serie.

**Lo que no se hace:** las alternativas aprobadas por el profesional (PF-03), las equivalencias de carga (el plan de cada serie sigue siendo el del planificado) y cambios en la API o el website.

**Pruebas:**
- `scripts/sustitucion-de-ejercicio.test.mjs` (14): lo que se manda, cada regla, lo que se ofrece en la búsqueda, el almacén con una corrida en curso y el resumen.
- `test/integration/sustitucion-en-la-sesion.int-spec.ts` (3, en la CI): lo que manda la APK, contra la API real.
  - La búsqueda del asesorado, también por un nombre alternativo.
  - Antes y después de la primera serie, y volver al planificado.
  - El plan y los tiempos intactos.
  - `SET_REQUIRED`, `EXERCISE_REFERENCE_INVALID` y las dos puntas en lo confirmado, para el titular y el profesional.
- La guardia T13 de la sesión enfocada suma el módulo nuevo.

**Lo que falta:** probarlo en el teléfono con la próxima candidata. Este PR no trae APK: el diálogo con el teclado, TalkBack, sin conexión y una sustitución con un descanso en curso.

**Compatibilidad, revisada el 2026-10-23 sobre main `0fb1bff`:**
- Después de esta rama, #189 sumó `origin` a cada fila de API-TRN-13-BUSQUEDA (DL-141 D-6). La APK busca con el cliente compartido, así que una APK construida desde esta rama al día con main lo lee; una construida desde la base anterior (`ad12d54`) lo rechazaría (`RESPUESTA_NO_RECONOCIDA`). La APK de la sustitución se construye desde la rama al día.
- Hasta hoy API-TRN-13-BUSQUEDA era solo del website. Cuando se publique una APK con esta lectura, su forma queda congelada como las demás (DL-152, #198): un campo nuevo va en otra operación.
- **El alcance de R-2, dicho antes de elegir.** La ayuda del diálogo dice que la sustitución vale para todas las series del ejercicio en esa sesión, las registradas y las que faltan, y que no se puede cambiar una serie sola; con series registradas, la confirmación suma «y las que registres después también». No hay sustitución por serie: el contrato admite un realizado por ejercicio, y la prueba lo fija.

**Revisión del 2026-10-25 (encargo de Dirección, etapa B), sobre main `3724d3d`:**
- **Al día con main** (merge, sin reescribir historia). Un solo conflicto, en este registro: quedan DL-151 a DL-154.
- **Contra lo que pide la etapa B:** lo planificado y lo ejecutado separados (R-1); la sustitución vale para todas las series del ejercicio en la sesión, las registradas y las pendientes del teléfono (R-2); el alcance y cuántas series pasan se dicen antes de confirmar, nunca como «solo las próximas» (R-2); los datos de cada serie no cambian y no hay equivalencias de carga; los tiempos, el descanso y la fila enfocada no se tocan (R-4); se puede volver al planificado; el aviso de un sustituido sin series sigue (R-3); sin sustitución por serie ni alternativas aprobadas. Todo estaba; faltaba decir bien la falta de conexión.
- **R-5, dicho con sus palabras:** buscar sin conexión dice que sustituir la necesita y que lo registrado sigue en el teléfono; guardar sin respuesta dice que no se sabe si llegó, relee el borrador y conserva lo escrito.
- **Compatibilidad:** API-TRN-13-BUSQUEDA no la leen la 0.13.2 ni la 0.17.0-candidata.3, así que las lecturas congeladas (DL-152) no cambian. Cuando se publique una candidata con la sustitución, su lectura se congela como las demás.
- **Comprobado en local:** las pruebas de la APK (sustitución 16, sesión enfocada, tiempos, compatibilidad, sesión en curso, reloj y copy: 71 de 71), el tipado de la APK, y la integración de la sustitución y de las lecturas de las APK contra PostgreSQL (22 de 22). El guion del teléfono está en `EVIDENCIA/SUSTITUCION-DE-EJERCICIOS/GUION-DEL-TELEFONO.md`, con el cambio después de registrar series primero.

**Integración del 2026-10-25:**
- **Ratificación.** Al autorizar la integración de la tanda, Dirección ratificó: «La sustitución mantiene las reglas de DL-151: alcanza a todas las series de ese ejercicio en la sesión y no modifica el plan.»
- **En main** con #195 (`0be86b3`), con el cruce con Administración como prueba permanente: con Entrenamiento suspendido, guardar una sustitución da el 404 que la APK trata como acceso retirado, y al rehabilitar se guarda.
- **Lo que falta.** La API y el website se redesplegaron, aunque solo cambian comentarios. ~~La APK con la sustitución todavía no existe, así que falta la prueba en el teléfono con una candidata que autorice Dirección.~~ La traen las candidatas 0.18.0-candidata.1 (2026-10-26, `EVIDENCIA/PUBLICACION-0.18.0-candidata.1`) y 0.19.0-candidata.1 (2026-11-03); falta la prueba en el teléfono.

**Condición de cierre:** Dirección ratifica R-1 a R-6 (sobre todo R-2: todas las series del ejercicio pasan al ejecutado), y la prueba en el teléfono pasa. La ratificación está (2026-10-25); falta el teléfono.

---

## DL-152 — Lo que leen las APK instaladas: congelado por versión y leído contra la API de hoy

**Prioridad:** alta (antes de pasar una candidata a estable).

**Documentos:**
- **09v7 T19:** un endpoint nuevo es compatible; cambiar la forma de uno que lee un cliente instalado, no.
- **C01** (WP-ENTRENAMIENTO-SERIES) y **D10** (WP-NUTRICION-RECETAS): «lo nuevo va en operaciones nuevas».
- **DL-122:** las capacidades que declara la APK (`X-BE-Capabilities`).
- **DL-138 D-10:** una APK sin la casilla de mayoría de edad ya no crea cuentas.
- **DL-151** (PR #195): la sustitución de ejercicios que perdieron las candidatas 0.15 a 0.17.

**Qué pidió Dirección (2026-10-20):** «Ampliá las pruebas de compatibilidad para cubrir las respuestas que realmente leen la estable y la 0.17.0-candidata.3, incluyendo las lecturas actualmente fuera de las verificaciones existentes. No promociones una candidata a estable mientras siga la regresión o falten las pruebas del teléfono.»

**Estado:** IMPLEMENTADA el 2026-10-20 en la rama `wp-compatibilidad-apk` (PR #198), ~~en borrador, sin integrar~~ integrada en `main` el 2026-10-24 (`2811991`) y desplegada en test. CI en verde: la integración, 837 de 837, con los 19 casos de esta prueba (8 de la 0.13.2 y 11 de la candidata.3); el dominio, 833 de 833.

**Qué pasaba:**
- Lo congelado (`packages/domain/fixtures/respuestas-que-lee-la-apk-instalada.json`) eran 16 lecturas de la 0.13.2: NUT-14 a 16 y 16-LISTA; TRN-08, 09, 13 a 20, 14-PERIODO y 19-LISTA.
- Las APK validan **toda** respuesta con el cliente compartido (`crearClienteBe`): cada 2xx con el esquema de su método, y cada rechazo con el sobre de error (si no lo reconocen, dicen «respuesta no reconocida»).
- Relevado en el código de cada tag, la 0.13.2 (`4b49d43`) llama 44 operaciones y la 0.17.0-candidata.3 (`cf55288`), 80. Fuera de lo congelado quedaban, en las dos, ACC, CON, REL, FRM y ANT-06-PROPIA; y en la candidata, además, ING, MED, EVI, INV, GOO, NOV, CRD-01-PROPIA, SER-02, TIE, AGE-01 y REV-A (NUT-19 y TRN-23).

**Lo decidido** (a ratificar):
- **D-1 · Qué se congela.** Un archivo por APK, `packages/domain/fixtures/lecturas-de-la-apk/<versión>.json`, con:
  - la versión, el versionCode, el tag y el commit;
  - cómo pide: las cabeceras (`X-BE-Surface` y las capacidades), las versiones de los textos que manda como aceptadas y, por operación, si lleva la sesión y la Idempotency-Key;
  - por operación: el verbo, la ruta, los métodos del cliente que la llaman, el esquema de la respuesta y el del pedido, en JSON Schema del lado de la entrada (lo que acepta `safeParse`);
  - el sobre de error y los detalles que la candidata lee con su esquema (GOOGLE_LINK_REQUIRED, GOOGLE_ACCOUNT_NOT_FOUND, VISUAL_EVIDENCE_ACT_REQUIRED).
  - *Por qué JSON Schema:* es lo que ya usaba C01, se lee con `z.fromJSONSchema` del mismo zod de las APK (4.6.5), se revisa en un diff y no trae código viejo al repo. La prueba del dominio verifica que la ida y vuelta por zod da el mismo esquema: la prueba de integración lee exactamente lo congelado.
  - *Lo que JSON Schema no dice:* cuatro `refine` (el rango de repeticiones, la unidad de un parámetro numérico, la vigencia del objetivo de una revisión y el instante monotónico de un evento). El script los anota y la prueba de integración los revisa aparte; uno nuevo hace fallar la prueba del dominio hasta que se escriba su verificación. Tampoco dice el recorte de espacios (`trim`): un texto hecho solo de espacios pasaría la prueba y la APK lo rechazaría. La API recorta al guardar.
  - *Alternativas descartadas:* copiar el dominio compilado de cada APK (fiel también en los `refine`, pero cientos de KB de código ilegible por versión); leer los tags con git durante la CI (necesita el historial completo y los tags en cada corrida).
- **D-2 · Cómo se genera.** `node scripts/congelar-lo-que-lee-la-apk.mjs be-apk-<versión>`:
  - lee del tag las fuentes del dominio y de la APK, transpila ese dominio y lo carga con el zod del repo (se niega si la APK usaba otra versión);
  - del cliente de ese commit saca el verbo, la ruta y el esquema de cada método; de la APK, qué métodos usa; del contrato de ese commit, la operación de cada ruta.
  - No se edita a mano, y da siempre el mismo archivo.
- **D-3 · La prueba.** `test/integration/lecturas-de-las-apk.int-spec.ts`, en la CI de integración (PostgreSQL real):
  - por cada APK congelada pide cada operación que esa APK llama, **como la pide**: su ruta, sus cabeceras, la sesión y la Idempotency-Key solo donde las manda, los textos de su commit y un cuerpo que se valida antes contra su pedido congelado;
  - lee la respuesta real con el esquema congelado de esa APK, y cada rechazo con su sobre y sus detalles;
  - usa datos que recorren las ramas más cargadas: una opción de receta con imagen, «Piernas A» con la imagen del ejercicio, eventos de tiempo, revisiones con un objetivo nuevo y un formulario rectificado;
  - al final exige haber leído todas: una APK congelada nueva no pasa hasta que cada lectura suya tenga escenario.
- **D-4 · El contrato de hoy.** La prueba del dominio (`lecturas-de-la-apk.test.ts`, en `npm test`) exige que cada operación que llama una APK vigente siga en `OPERACIONES` con su verbo y su ruta, y que no pida sesión ni Idempotency-Key donde la APK no las manda.
- **D-5 · Lo que ya se sabe que no tiene éxito.** El alta de la 0.13.2 (API-ACC-01) responde 422 TERMS_VERSION_NOT_ACCEPTABLE por DL-138 D-10. La prueba lee ese rechazo con el sobre de la 0.13.2, que lo traduce a «Los textos cambiaron. Actualizá la app para continuar.».

**Cómo se actualiza al publicar una APK:**
1. Taggearla `be-apk-<versión>`, como cada publicación.
2. Correr el script con ese tag y sumar la versión a `VIGENTES` en `lecturas-de-la-apk.test.ts`.
3. La prueba de integración corre sola con el archivo nuevo. Si la APK lee algo que ningún escenario pide, falla hasta que se agregue.
4. Cuando ya no haya teléfonos con una versión, se borra su archivo y se saca de `VIGENTES`.

**2026-10-26 · la 0.18.0-candidata.1** (`b64d0c4`, la sustitución de DL-151), congelada con estos pasos e integrada el
mismo día (#216), por autorización de Dirección.
- Lee 81 operaciones: las 80 de la candidata.3, todas con la misma forma, más API-TRN-13-BUSQUEDA, la búsqueda de la
  sustitución, que ahora tiene su escenario en la prueba de integración.
- Las cabeceras y las versiones de los textos son las mismas.
- Las lecturas de la 0.13.2 y de la candidata.3 no cambiaron, y la candidata.3 sigue en `VIGENTES` hasta que no haya
  teléfonos con ella.

**2026-11-05 · la 0.20.0-candidata.1** (`40b12e9`, los formularios de inicio de DL-164), congelada con estos pasos en
~~un PR en borrador~~ #235, integrado en `main` el 2026-11-05 (`bbfe316`).
- Lee 82 operaciones. Deja FRM-02 y FRM-05 a 08 y lee en su lugar la familia FRI: 01 a 05 y 08, las de la persona. FRI-06
  y 07 son del profesional y las llama el website.
- API-TRN-15, 16, 17, 19, 19-LISTA y 20 tienen otra forma que en la 0.18.0-candidata.1: es la del registro por niveles de
  DL-161, que llegó con la 0.19.0-candidata.1.
- Las cabeceras, las versiones de los textos y los detalles de rechazo que lee son los mismos. No suma reglas que JSON Schema
  no represente.
- La prueba de integración tiene su escenario: la bandeja, la estructura y el detalle de una solicitud de P0 y de una con
  tipos nuevos, responder sola, confirmar lo cargado corrigiendo un dato, «No es correcto», rectificar y el 422 de
  responder lo ya respondido. El de FRM queda solo para las APK que lo leen.
- La 0.19.0-candidata.1 (`42dd257`) no se congeló. Según Dirección, el único teléfono que la tiene es el suyo, y lo pasa a
  esta. Sacar de `VIGENTES` la candidata.3 y la 0.18.0-candidata.1 lo decide Dirección.

**2026-11-05 · salen la 0.17.0-candidata.3 y la 0.18.0-candidata.1** (Dirección, en el encargo de WP-FORMULARIOS-RONDA-2,
DL-165). Ya no hay teléfonos con ellas: quedan vigentes la estable 0.13.2 y la 0.20.0-candidata.1.
- Se borran sus dos congelados de `packages/domain/fixtures/lecturas-de-la-apk/`. Quedan en la historia de git y se
  vuelven a generar desde sus tags con `node scripts/congelar-lo-que-lee-la-apk.mjs`.
- Las dos pruebas que las usaban por nombre pasan a una vigente que dice lo mismo: el aviso de una decisión
  administrativa lo lee la 0.20.0-candidata.1 (`administracion.int-spec.ts`), y lo registrado por niveles sin los campos
  nuevos, y el rechazo cuando los trae, la 0.13.2, que tampoco los conoce (`registro-por-niveles.int-spec.ts`).
- La regla de la sustitución de ejercicios (DL-151) queda como estaba para la próxima promoción: la 0.20.0-candidata.1
  vuelve a sustituir con API-TRN-13-BUSQUEDA.

**2026-11-05 · la 0.21.0-candidata.1** (`b5bc929`, la ronda 2 de los formularios de DL-165), congelada con estos pasos en
~~un PR en borrador~~ #238, integrado en `main` el 2026-11-05 (`b91dc3f`). Se sumó a `VIGENTES` sin sacar la 0.20.0-candidata.1, que Dirección tiene instalada hasta que
actualice.
- Lee 86 operaciones: las 82 de la 0.20 y API-HBT-01 a 04, las de la persona («Mis hábitos», compartirlos y dejar de
  compartirlos). API-HBT-05 es del profesional y la llama el website.
- Declara `forms-format-3` además de `training-set-targets-1` (`X-BE-Capabilities: training-set-targets-1,forms-format-3`):
  con eso, la API le entrega las versiones de formato 3.
- Cambian de forma cuatro lecturas de FRI, todas por el formato 3:
  - FRI-01 lee el formato 2 o el 3, «pedida por defecto» en cada pregunta (`requestedByDefault`), el tope de un número en
    una tabla (`maxFromMatrix`) y el subcampo de varias opciones en un renglón;
  - FRI-03 lee ese renglón en la respuesta, en las rectificaciones y en lo cargado;
  - FRI-04 y 05 lo mandan en el pedido.
- Suma un texto, `HABITOS_COMPARTIDOS` (`habitos-compartidos-2026-11-propuesta`, el del acto de compartir). El sobre de
  error y los detalles de rechazo que lee son los mismos, y no suma reglas que JSON Schema no represente.
- **El script tenía una falla, corregida en este PR.**
  - Leía las capacidades solo escritas en el lugar (`capacidades: [A]`), y la 0.21 las declara en una constante
    (`capacidades: CAPACIDADES`).
  - Con eso congelaba las cabeceras sin `X-BE-Capabilities`, y sin avisar: la prueba habría pedido como una APK que no
    declara el formato 3.
  - Ahora lee las dos formas. Se niega si no sabe leer una declaración, si los clientes de la APK declaran cosas distintas
    o si alguno no declara nada cuando otro sí.
  - La 0.20 sale idéntica byte a byte. La 0.13.2 no declara capacidades, así que el cambio no la toca; tampoco se puede
    regenerar con el zod de hoy (4.6.6 contra 4.6.5), porque el script se niega a propósito.
- La prueba de integración suma dos escenarios:
  - **el formato 3:** la bandeja, las dos versiones del catálogo, el tope de días (el 422 al responder y al rectificar), el
    renglón con varias opciones, lo cargado confirmado con otros días, «No es correcto», rectificar y la parte «Tus
    hábitos», que agrega una versión de los hábitos;
  - **«Mis hábitos»:**
    - leerlos vacíos;
    - contarlos y cambiarlos, con el 409 de una versión vieja y el 422 de lo que no tiene la forma de la parte;
    - compartirlos con una profesional y decirle que no a otro, con el 409 de una versión vieja;
    - una profesional que llega después (`NOT_ASKED`), otro con el vínculo en pausa, sumarla y dejar de compartir.

  El bloque que prueba que una solicitud de formato 3 no existe queda para las APK que no declaran la capacidad.
- La prueba del dominio que decía «ninguna APK congelada lee API-HBT» ahora dice lo que pasa: hasta la 0.20 no lee
  ninguna, y desde la 0.21 lee solo 01 a 04.
- Tres comentarios del dominio decían que ninguna APK lee API-HBT: los del contrato, del cliente y de `openapi.ts`. Ahora
  dicen que su forma quedó congelada y que lo que la cambie va en una operación nueva.

**2026-11-06 · la 0.22.0-candidata.1** (`1254269`, la ronda 2.1 de los formularios de DL-165), congelada con estos pasos en
~~un PR en borrador~~ #242, integrado en `main` el 2026-11-06 (`47522b8`). Se sumó a `VIGENTES` sin sacar la 0.20.0-candidata.1 ni la 0.21.0-candidata.1, porque Dirección
todavía no actualizó.
- Lee 88 operaciones: las 86 de la 0.21, todas con la misma forma, y API-HBT-08 y 09, las de la persona que responden un
  pedido de acceso a sus hábitos (la lista de los que esperan, y «Sí, que los vea» o «No, por ahora»). API-HBT-06 y 07 son
  del profesional y las llama el website.
- Las cabeceras (`X-BE-Capabilities: training-set-targets-1,forms-format-3`), las versiones de los textos, el sobre de
  error y los detalles de rechazo que lee son los de la 0.21. No suma reglas que JSON Schema no represente.
- La novedad del pedido no cambia ninguna lectura. En NOV-01 y 02, `kind` y `open.view` ya eran texto: la 0.22 la destaca
  por su tipo y la abre en «Mis hábitos» con el pedido (`open.referenceId`).
- El script la congeló sin cambios. Su aviso sobre `reanudarSesion` es el de las versiones anteriores: la APK nombra así el
  rótulo de un botón (`e.reanudarSesion`), no el método del cliente.
- La prueba de integración suma un escenario, el de los pedidos de acceso:
  - la novedad, que la 0.22 abre en «Mis hábitos» con ese pedido;
  - la lista, vacía y con un pedido;
  - «No, por ahora», que no toca la autorización, y el 409 de responderlo otra vez;
  - «Sí, que los vea» sin compartir todavía, que la activa solo para quien pidió;
  - el pedido nuevo a los 7 días y el «Sí» con la autorización activa, con el 409 de la versión que se vio antes;
  - el 404 de un pedido que no existe y el 422 de uno cuyo vínculo terminó, que ya no se lista.
- Los comentarios del escenario de «Mis hábitos» y del de las novedades dicen ahora qué cambia con la 0.22. El de «Mis
  hábitos» corre igual en la 0.21 y en la 0.22.
- La prueba del dominio fija lo que lee cada una: la 0.21, HBT-01 a 04; la 0.22, además 08 y 09; ninguna, 05 a 07. Los
  comentarios del contrato, del cliente y de `openapi.ts` dicen que la forma de 08 y 09 también quedó congelada.

**2026-11-08 · la 0.23.0-candidata.1** (`6eac0a7`, las etapas solo de app de la vuelta de rosca, DL-166), congelada con
estos pasos en su cierre (#249). Se sumó a `VIGENTES` sin sacar ninguna, porque Dirección todavía no
actualizó.
- Lee las mismas 88 operaciones que la 0.22, todas con la misma forma. Perfil, «Quién ve qué», Inicio y el descanso
  automático usan lecturas que la APK ya hacía, y el descanso que arranca al tildar manda por API-TIE-01 los eventos de
  siempre.
- Las cabeceras (`X-BE-Capabilities: training-set-targets-1,forms-format-3`), el sobre de error y los detalles de rechazo
  son los de la 0.22. No suma reglas que JSON Schema no represente.
- Los textos suman dos versiones, `RESUMENES_COMPARTIDOS` y `RESUMENES_Y_PLAN_COMPARTIDOS`, del tablero del profesional
  (DL-163): el script congela todas las de `VERSION_VIGENTE` del commit, y la APK no manda ninguna de las dos.
- No hizo falta un escenario nuevo en la prueba de integración: la 0.23 corre los de la 0.22. La prueba del dominio de los
  hábitos ya la cubre (lee solo las HBT de la persona).

**2026-11-11 · la 0.23.0-candidata.2** (`c9ec44f`: `main` con el arreglo del cierre al empezar un entrenamiento, #250,
más la versión), publicada ese día. Es la «latest» que ofrece el website. Lee las mismas operaciones que la .1, porque el
arreglo es solo de la app:
- entre los dos tags cambian cuatro archivos, todos de `apps/mobile`: la versión y el versionCode (37) en
  `app.config.ts`, y el almacén de la fila fija de la sesión (`almacen-de-la-fila.ts`, su prueba y `fila-fija.tsx`).
  `packages/domain` no cambia, y la versión no viaja a la API: la app solo la muestra en la bienvenida;
- el script, corrido sobre `be-apk-0.23.0-candidata.2`, da lo mismo que lo congelado de la .1 salvo el bloque `apk`: las
  mismas 88 lecturas, las mismas cabeceras, los mismos textos y el mismo sobre de error.

Por eso no se congeló un archivo aparte ni cambió `VIGENTES`: el de la .1 cubre lo que lee la .2. La enmienda de esta
regla sobre `VIGENTES` va aparte (WP-USO-FINAL, UF-00).

Si un cambio de la API rompe una lectura de una APK vigente, no se arregla tocando lo congelado (la APK ya está instalada): va en una operación nueva (C01) o lo decide Dirección.

**La regla para promover.** Una candidata no pasa a estable mientras:
- siga la regresión de la sustitución de ejercicios (DL-151, PR #195): la candidata.3 ya no llama API-TRN-13, con la que la 0.13.2 busca el ejercicio que sustituye;
- falten las pruebas en el teléfono;
- o esta prueba falle para la candidata o para la estable.

**Lo que mostró el relevamiento:**
- Para las 124 lecturas (44 de la estable y 80 de la candidata), el contrato de hoy declara la misma forma que congeló cada APK. La única diferencia es API-INV-05, donde el cliente lee con la unión de las dos respuestas del contrato (201 y 200).
- En los pedidos, la única diferencia es el alta de la 0.13.2 (D-5).
- La API no valida sus respuestas contra el contrato. Por eso la prueba lee respuestas reales: una respuesta puede traer algo que el contrato no declara.

**Pruebas:**
- **Dominio** (`lecturas-de-la-apk.test.ts`): están las dos APK vigentes con su tag y su commit; la ida y vuelta por zod; el contrato de hoy; lo que JSON Schema no representa.
- **Integración** (`lecturas-de-las-apk.int-spec.ts`): las 44 y las 80 lecturas con datos reales, más el cierre que exige haberlas leído todas.

**Lo que queda abierto:**
- Las pruebas en el teléfono.
- C01 y D10 siguen como estaban: comparan el contrato de hoy con la forma congelada de 16 lecturas. Esta DL las incluye; retirarlas lo decide Dirección.

**Provisorio en código:** D-1 a D-5.

**Condición de cierre:** la prueba en verde en la CI de main, y la regla aplicada en la próxima promoción a estable.

**Enmienda del 2026-11-11 (DL-169; UF-00 de WP-USO-FINAL, PR #253, sin integrar).** Dirección decidió ese día que no hay
que sostener las APK anteriores («hasta que te diga, solo mi celular tiene las apps, o 2 o 3 personas de mi familia») y
que la descarga del website sirve siempre la última. Ratificó UF-D11 el mismo día. Lo que cambia:
- **`VIGENTES` tiene solo la última versión distribuida,** hoy `['0.23.0-candidata.2']`, congelada desde su tag
  (`c9ec44f`) con el script. Lee las mismas 88 operaciones que la .1, que se congeló en el cierre de la 0.23 (#249).
- **Salen los congelados** de la 0.13.2, la 0.20, la 0.21, la 0.22 y la 0.23.0-candidata.1. Quedan en la historia de git
  y se regeneran desde sus tags. Al publicar una APK nueva, su congelado reemplaza al anterior.
- **Salen las pruebas que nombraban una versión que ya no está:** la de la 0.20 y el formato 3 en
  `formularios-ronda-2.test.ts` (la regla de la API sigue probada en `formularios-ronda-2.int-spec.ts`) y la de la 0.13.2
  en `registro-por-niveles.int-spec.ts`. La de los avisos de Administración (`administracion.int-spec.ts`) lee con la
  última APK, por su nombre en el soporte (`LA_ULTIMA_APK`), para no cambiar con cada candidata.
- **C01 y D10 se retiran (UF-D11):** la comparación con las 16 lecturas de la 0.13.2 en `entrenamiento-por-serie.test.ts`
  y en `recetas-y-registro.test.ts`, y la parte de C01 en `entrenamiento-por-serie.int-spec.ts` que leía con sus
  esquemas. De C01 queda lo que no dependía de ninguna APK: los datos de un plan sin objetivos por serie no se
  reinterpretan. El «D10» de `nutricion.int-spec.ts` es otro (un reintento no duplica, REG-06-107) y no se toca.
  `fixtures/respuestas-que-lee-la-apk-instalada.json` queda, porque lo usan las pruebas del catálogo y de la
  compatibilidad de clientes.
- **`SOLO_EL_RECHAZO` pierde la 0.13.2.** Con UF-01 entran ahí el alta con correo y la de Google de la 0.23, que la API
  rechaza por no traer el nombre (como D-5).
- **Quedan las herramientas:** el script, `LaApk`, las dos pruebas y las capacidades (`X-BE-Capabilities`). La CI no
  cambia.
- **Cuando Dirección «establezca una estable»,** `VIGENTES` vuelve a tener la estable y la última candidata, y la regla
  para promover de esta entrada vuelve a aplicarse.

---

## DL-153 — Nutrición: el número dice qué representa y qué falta registrar del plan

**Prioridad:** alta (encargo de consolidación de Dirección del 2026-10-23, punto 3; hallazgo UX-01 de la auditoría del 2026-10-21).

**Documentos:**
- **09 v0.11 §11 y §22, B10-08 §3:** lo desconocido no es cero, y una falta de dato no es un incumplimiento.
- **REG-06-125 e INV-06-135:** una comida sin registro es «sin dato», nunca «0 %» ni «no cumplido».
- **DL-121 y DL-126:** el registro v2 de comidas y las proyecciones; el día es la suma exacta de lo conocido.
- **GUIA-UX-UI II.4:** la cobertura que hace falta para leer un número va junto al número.

**Qué pasaba.** Reproducido el 2026-10-23 contra main `0fb1bff`, con un plan de cuatro comidas (desayuno, almuerzo, merienda y cena) y un día con las tres primeras registradas con cantidades:
- **Antes:** el día salía `COMPLETE`; Analizar y la lectura decían «sin faltantes»; la exportación, «sin faltantes»; el Resumen decía «7 días: 2 con valor · 4 sin registros», sin subtotales. Nada decía que faltaba la cena.
- **Después:** el día es un subtotal y lo dice: «Subtotal de lo registrado · Comidas del plan: 3 de 4 registradas · 1 sin registro · Sin registro: Cena · Falta: 1 comida(s) del plan sin registro». La exportación dice «subtotal» y tiene la columna «Comidas del plan». El Resumen suma «1 subtotal · 1 comida del plan sin registro».
- **La media no cambió:** 1.975 kcal por día, de 2 días con valor, antes y después.

**Las cuatro dimensiones, separadas:**
1. **Cantidades conocidas en los registros que hay.** Es la calidad de siempre: un registro sin cantidades, o sin el dato del nutriente, hace un subtotal.
2. **Comidas del plan, cuando el plan deja conocerlas.** Es nuevo y sale del mismo contraste que la pestaña Registros (`construirContraste`, API-NUT-17): el plan que regía, con el día tipo que usó la persona al registrar o el único del plan. Cada comida está en un solo estado: con la opción registrada, con una comida diferente registrada en ella, o sin registro.
   - Si no había un plan vigente, o el plan tiene varios días tipo y ese día no hay registros del plan que digan cuál, **no se inventan comidas**. El día dice «sin determinar» con su motivo.
   - Solo una comida sin ningún registro hace del día un subtotal.
3. **Cobertura temporal del período:** días con valor, sin registros y hoy en curso. No cambia.
4. **Lo indicado frente a lo registrado:** sigue sin adherencia ni porcentaje. Analizar muestra el objetivo al lado de lo registrado, sin restar.

**Qué cambió:**
- **Cálculo** (`nutricion-del-analisis.ts`). Antes, un día era `COMPLETE` con todos sus registros con cantidades; ahora, además, sin comidas del plan sin registro conocidas. El motivo nuevo es `COMIDA_DEL_PLAN_SIN_REGISTRO`, con cuántas.
  - **No cambian:** el valor del día, la media de los días con valor, su denominador, el día en curso (fuera de la media), la zona ni los subtotales dentro de la media.
  - Una comida sin registro es otra dimensión: no cambia si un día sin valor se cuenta «sin cantidades» o «sin el dato del nutriente».
- **Contrato** (API-PRJ-01, solo lo lee el website). Se suma `planMeals` a la cobertura de cada punto y del período; el del período no cuenta hoy. Es una extensión de BE.
  - Ninguna APK publicada lee API-PRJ-01: comprobado con lo que congeló DL-152 (#198) de la 0.13.2 y de la 0.17.0-candidata.3.
  - La API lee las instantáneas de los planes en una sola consulta más.
- **Presentación:**
  - Analizar (tabla, lectura y origen del dato) y la exportación dicen la calidad con `calidadEnPalabras`. En nutrición, «completo» nunca se dice «sin faltantes»: «cada comida del plan registrada, con cantidades» o «registros con cantidades, sin saber qué comidas indicaba el plan».
  - Los indicadores del Resumen, la tabla de etapas y «Comparar dos períodos» suman «N comidas del plan sin registro» y «N días sin saber qué comidas indicaba el plan» (`partesDeLaCobertura`, `coberturaBreve`).
  - El Resumen del área y «La información disponible» dicen las comidas del plan sin registro del período, sin contar hoy.
- **Lo que no se hace:** no se rellena una comida con cero ni con lo previsto, no se califica, y el conteo de registros no se vuelve un subtotal (es exacto; lo dice el detalle).

**Decisiones, provisorio en código (a ratificar):**
- **D-1 · ¿La media del Resumen incluye los subtotales?** Provisorio: **A**, sí, como antes, diciendo cuántos son y qué falta.
  - **B:** la media principal solo con los días sin faltantes conocidos, y la de todos al lado.
  - **C:** las dos medias, una al lado de la otra.
  - **Recomendación:** A ahora. B o C se decide con la prueba con profesionales (tarea T4 de `docs/ux/PRUEBA-CON-PROFESIONALES.md`): con pocos días completos, B da un número con menos días detrás, y los días que la persona registra completos pueden no ser los típicos.
- **D-2 · Una comida diferente registrada en una comida del plan.** Provisorio: tiene registro, así que no es «sin registro»; sigue sin ser la opción registrada, como en Registros. Si no tiene cantidades, el día ya es un subtotal por eso.
  - **Alternativa:** contarla como sin registro. El mismo hecho contaría dos veces como falta.
- **D-3 · El día tipo de un día solo con comidas diferentes.** Provisorio: como Registros, no se elige ninguno y el día queda sin determinar (09v9:680).
  - **Alternativa:** usar el día tipo de contexto que guarda la comida diferente desde DL-121. Conocería más días, pero cambia el contraste en las dos pantallas: va como mejora aparte, si Dirección la quiere.
- **D-4 · Hoy, en curso.** Provisorio: el punto de hoy es un subtotal si le falta una comida, pero sus comidas no cuentan en el período, porque todavía se pueden registrar.
  - **Alternativa:** no marcar hoy hasta que termine.

**Decisión de Dirección del 2026-10-24: D-1 a D-4, ratificadas con estos criterios.**
- **D-1.** La media sigue incluyendo los subtotales: es el promedio de la energía registrada en los días con valor.
  - **Lo que tiene que verse:** los días usados, cuántos son subtotales y la cobertura del período. El indicador lo muestra: «N días: X con valor · Y sin registros», y debajo los subtotales, las comidas del plan sin registro y «hoy, en curso: fuera de la media».
  - **Cómo no tiene que leerse:** ni como ingesta real ni como cumplimiento del objetivo.
    - Lo dice el límite de las métricas registradas, que se ve en Analizar: «No es la ingesta real ni una comparación con el objetivo».
    - También «Cómo se lee» del Resumen: «En Nutrición, el número es lo registrado: no es la ingesta real», seguido de «No hay verde ni rojo, ni distancia a un objetivo».
    - Los textos evitan la palabra «cumplimiento», también en negación: B05 la prohíbe en todo texto de Nutrición, y lo comprueba T13 (`scripts/copy-pantallas.test.cjs`).
- **D-2.** Una comida diferente registrada en una comida del plan cuenta como registrada, sin ser automáticamente cumplimiento del plan, y las cantidades o los nutrientes desconocidos siguen siendo desconocidos.
  - **La presentación se corrigió.** El numerador era solo de las opciones del plan («3 de 4 registradas · 1 con una comida diferente»). Ahora es la cobertura del registro, opciones más comidas diferentes, sin contar dos veces una comida, y el desglose va cuando hay comidas diferentes:
    - «4 de 4 con registro · 3 con opción del plan · 1 con comida diferente»;
    - «3 de 4 con registro · 1 sin registro · 2 con opción del plan · 1 con comida diferente»;
    - una comida diferente registrada fuera de las comidas del plan no cubre ninguna: «3 de 4 con registro · 1 sin registro».
  - **El mismo conteo en todas las superficies:** Analizar (detalle, lectura y origen del dato), la exportación, «La información disponible» y el renglón del día de Registros («3 de 4 comidas con registro», con «2 con opción del plan» en sus notas). La ayuda de Registros lo explica.
  - **También cambian dos textos:** la calidad completa pasa a decir «cada comida del plan con registro, con cantidades», y un día con registros pero ninguno en una comida del plan dice «ninguna de 4 con registro», nunca «0 de 4».
  - **No cambian** cantidades, macros ni criterios de comparación.
- **D-3.** Si el día tipo no se puede determinar con la regla vigente, sigue «sin determinar», con su motivo. No se elige uno por suposición.
- **D-4.** Hoy se muestra como día en curso, con sus datos parciales («día en curso: el valor todavía puede cambiar»), y queda fuera de las medias y de los faltantes del período cerrado.
- **Un día sin registros sigue siendo falta de datos, nunca cero.**
- **Queda pendiente:** la prueba con profesionales y la del lector de pantalla. Las pruebas automáticas no las reemplazan.

**Pruebas:**
- **`completitud-nutricional.test.ts`** (15 casos, dominio): completo según el plan, una comida sin registrar (el defecto), cantidades desconocidas, día sin registros, día en curso, comida diferente en una comida y fuera de toda comida, rectificación y anulación, sin plan, dos días tipo, la semana, el conteo, el mismo criterio que Registros y el Resumen del área. Los resultados están escritos a mano.
- **Las existentes**, ajustadas a la forma nueva sin cambiar lo que comprueban: `analisis-longitudinal`, `comprension-del-dashboard` y `exportacion-del-analisis`. La exportación ahora usa coberturas reales y fija que nada diga «sin faltantes».
- **`analisis.int-spec.ts`** (integración, en la CI). El escenario de siempre dice que deshacer el almuerzo de hoy lo deja sin registro. Hay un caso nuevo contra la API real: anteayer una comida de dos, ayer una comida diferente en la cena, con la pestaña Registros (API-NUT-17) diciendo lo mismo.
- **El recorrido `completitud`** (navegador, en la CI): el indicador del Resumen y la lectura de Analizar de ayer y de anteayer.
- **Con los criterios del 2026-10-24:**
  - en el dominio, los dos ejemplos de D-2, la comida diferente fuera del plan, la comida con su opción y además una diferente (cuenta una vez) y el día sin ninguna comida del plan con registro, en Analizar y en Registros;
  - en la integración, la lectura de la API real del día con una comida diferente en la cena;
  - en el recorrido, un tercer día con una comida diferente en el almuerzo, el indicador («2 subtotales · 1 comida del plan sin registro»), su lectura y la pestaña Registros.

**Lo que falta:**
- La prueba con profesionales: si se entiende qué representa el número y si D-1 se queda en A. También, la prueba con lector de pantalla.
- La APK no cambia: «Tu historial» de Nutrición de la persona no usa este cálculo.

**Condición de cierre:** Dirección ratifica D-1 a D-4, la CI de la integración pasa, y la prueba con profesionales dice si el número se entiende.

---

## DL-154 — Una revisión registrada dice en qué evidencia se apoyó: API-NUT-19-EVIDENCIA y API-TRN-23-EVIDENCIA

**Prioridad:** alta (encargo de consolidación de Dirección del 2026-10-23, punto 4; hallazgo UX-02 de la auditoría del 2026-10-21).

**Documentos:**
- **UC-P13 y UC-P18:** sin evidencia identificable no hay revisión válida.
- **REG-06-141:** la revisión es un acto con todos sus componentes, de solo agregar.
- **09v9:904-910 y 09v10:1375-1381:** API-NUT-19 y API-TRN-23, la revisión y su aplicación.
- **DL-134 (REV-A):** la persona lee la misma forma de la revisión, en la APK.

**Qué pasaba.** Comprobado el 2026-10-23 contra main `0fb1bff`. El recorrido completo:
- **Selección:** `SeleccionDeEvidencia` marca comidas o sesiones, versiones del plan y el objetivo.
- **Pedido:** API-NUT-18 o API-TRN-22 con `evidenceReferences`, validadas en el servidor (`exigirEvidenciaReconstruible`).
- **Persistencia:** la columna `evidencias` (JSON) de `revision_nutricional` y `revision_de_entrenamiento`, de solo agregar.
- **Lectura:** API-NUT-17/19 y API-TRN-21/23 devuelven `evidenceReferences`, `period` y `author`.
- **El defecto:** la lista de revisiones del website (`ItemDeRevision`, en las dos áreas) no dibujaba ni el período, ni el autor, ni la evidencia. **Se guardaba todo y no se podía consultar.**

**Lo que se resolvió:**
- **A la vista, sin otra lectura:** cada revisión dice «Nutrición · período revisado: … · registró: …» y «Evidencia seleccionada: 12 comidas · 1 versión del plan · el objetivo», contado desde las referencias guardadas. Una revisión que no guardó evidencia lo dice.
- **«Ver la evidencia»** pide la lectura nueva de su área, que resuelve en el servidor cada referencia **guardada**, en su orden y nada más. De cada una dice qué es (la comida del plan y si fue la opción o algo diferente, la sesión, «Plan v2», el objetivo), cuándo ocurrió y **lo que cambió después de la revisión**, con su instante:
  - la persona rectificó las cantidades;
  - una corrección;
  - la persona deshizo el registro;
  - se activó otra versión del plan o se registró otro objetivo.
- **«Abrir»** muestra en el panel modal de siempre, leído por su propia operación, en Nutrición la comida o la versión del plan, y en Entrenamiento la sesión. Retiene el foco, Escape lo cierra, el foco vuelve a «Abrir» y la lista sigue abierta. Si el registro cambió después, el panel avisa que lo que se ve es el estado de hoy; si solo se activó otra versión del plan, que es la misma que se revisó y ya no es la vigente.
- **El permiso de hoy:** la lectura nueva decide como API-NUT-19 y API-TRN-23 (el PDP y el profesional del seguimiento). Con el consentimiento revocado, otro profesional o una revisión inexistente, el mismo 404, sin ningún detalle. «Abrir» vuelve a pedir permiso.

**Por qué una lectura nueva y no reusar las que hay:**
- La línea de tiempo del período no alcanza: una versión del plan activada antes del período, que es lo más común, no aparece en ella. Tampoco aparece una referencia fuera del período.
- Pedir cada registro por separado serían hasta 200 pedidos.
- **No cambia la forma de la revisión.** La lee la APK candidata (REV-A, API-NUT-19-LISTA y PROPIA), y un campo nuevo la rompería (DL-152). Las dos operaciones son nuevas y solo las lee el website.
- **No agrega tablas ni copias:** lee lo que la revisión ya guardó.

**Lo que no se hace:**
- No se reconstruye la selección con el período ni con un filtro.
- No se completa una revisión que no guardó evidencia.
- No se muestran las cantidades ni las cargas de cuando se revisó: se dice que cambió y desde cuándo.
- La APK de la persona no cambia.

**Decisiones, provisorio en código (a ratificar):**
- **D-1 · Una referencia que hoy no está en el seguimiento** (no debería pasar; se valida al registrar): se lista como «Ya no está en este seguimiento», sin decir qué era.
  - **Alternativa:** ocultarla, pero la cuenta de la revisión dejaría de coincidir.
- **D-2 · Lo que se ve al abrir es el estado de hoy, avisado.** Reconstruir el registro como estaba al revisar (la cadena de rectificaciones se conserva) es una lectura más.
  - **Recomendación:** hacerla solo si la prueba con profesionales la pide.
- **D-3 · El objetivo y la evaluación no se abren en el panel**: no hay una lectura de solo lectura para ellos en esa pantalla. Se ven con su fecha y lo que cambió después.

**Decisión de Dirección del 2026-10-24: D-1 a D-3, ratificadas con estos criterios.**
- **D-1.** Una referencia que ya no está disponible se muestra sin revelar detalles no autorizados: «Ya no está en este seguimiento», sin decir qué era. Las comprobaciones de permisos no cambian: el mismo 404 para lo ajeno, lo revocado y lo inexistente, y «Abrir» vuelve a pedir permiso.
- **D-2.** Se acepta abrir el estado actual del registro, avisando claramente cuando cambió después de la revisión.
  - **El aviso** pasa de la nota tenue a un aviso (`.aviso`, `role="note"`), antes del contenido del panel: «Lo que ves es como está hoy, no como estaba cuando se revisó: cambió después de la revisión», y debajo, qué cambió y cuándo («Se deshizo después de esta revisión, el …»).
  - **Antes decía** «Al abrirlo ves cómo está hoy: la revisión se registró antes de ese cambio».
  - **Sin cambios posteriores, no hay aviso:** lo que se ve es lo mismo que estaba al revisar.
  - **Una versión reemplazada no cambió** (corregido el 2026-10-24 a la noche, al comprobar test con la cohorte).
    - Una versión del plan se abre desde su instantánea, tal como se revisó (REG-06-112). Si lo único posterior es que se activó otra (`SUCCEEDED`), decir «Lo que ves es como está hoy, no como estaba» sería falso.
    - En ese caso el aviso dice «Es la misma versión que se revisó; ya no es la vigente», y debajo, cuándo se activó la otra.
    - «Como está hoy» queda para la rectificación, la corrección y la anulación. Lo decide `avisoAlAbrir`, en el dominio.
  - **La fecha, el autor, la conclusión y la selección de evidencia** de la revisión no cambian: la revisión es de solo agregar (REG-06-141).
  - **Los valores actuales nunca se presentan** como los que el profesional vio entonces.
- **D-3.** El objetivo y la evaluación siguen sin «Abrir» en el panel. Muestran lo que el diseño ya contempla: qué son, su fecha y lo que cambió después. Sin controles que aparenten una acción que no existe; lo comprueba el código, que dibuja «Abrir» solo para lo que se puede abrir (`abrible`). En Entrenamiento, la versión del plan tampoco se abre en el panel (se abren las sesiones): se ve igual, con su fecha y lo que cambió después.
- **Mejora futura de trazabilidad, no implementada en este paquete:** consultar un registro de la evidencia como estaba al revisar. La cadena de rectificaciones se conserva, así que es una lectura más (por ejemplo, el estado vigente en el instante de la revisión). Se decide con la prueba con profesionales. Registrada también en `docs/QUE-FALTA.md`.
- **Queda pendiente:** la prueba con profesionales y la del lector de pantalla. Las pruebas automáticas no las reemplazan.

**Pruebas:**
- **`evidencia-registrada.test.ts`** (dominio, 6): el resumen desde lo guardado, los nombres sin valores de salud, los cambios posteriores en palabras, el aviso al abrir según lo que cambió, los grupos sin agregar nada, y un contrato sin campos de cantidades.
- **`evidencia-de-revision.int-spec.ts`** (integración, Nutrición, 4):
  - lo seleccionado en su orden: la comida diferente del período sin marcar no aparece;
  - persiste en otra sesión;
  - después de la revisión, la rectificación, la anulación y la versión sucesora;
  - una revisión sembrada sin evidencia y una referencia ajena (NOT_FOUND);
  - el mismo 404 con el consentimiento revocado, otro profesional o una revisión inexistente, como API-NUT-19, y 400 con un parámetro de más.
- **`entrenamiento.int-spec.ts`** (Entrenamiento, 1): la sesión, el plan y el objetivo, la corrección posterior y otro profesional.
- **El recorrido `evidencia`** (navegador): la lista, la comida deshecha después, «Abrir» con Escape y el foco, y la recarga. Con los criterios del 2026-10-24, además:
  - el desayuno, que no cambió, abre sin aviso;
  - el almuerzo deshecho abre con el aviso de D-2 y con qué cambió, con su captura;
  - la versión del plan, reemplazada después de la revisión, abre con «Es la misma versión que se revisó; ya no es la vigente» y sin «como está hoy», con su captura.
- **La guardia de trazabilidad** acepta el sufijo `EVIDENCIA` y el OpenAPI está al día.

**Lo que falta:**
- La prueba con profesionales: si se reconstruye en qué se apoyó una revisión.
- Un lector de pantalla real.

**Condición de cierre:** Dirección ratifica D-1 a D-3, la CI de la integración pasa y la prueba con profesionales lo confirma.

## DL-155 — Administración de profesionales por área: la familia ADM

**Prioridad:** alta · **Documento:** 09v8 PRO-09 a 13 · B10-03 §14, §15, §21 y ADV-10-PRO-11 · 08 §25, §28 y §29 · DL-036 · DL-020 · **Estado:** INTEGRADO (2026-10-25, #210, `ea70404`) y desplegado en test

**Qué dice el legajo.**
- PRO-09 a 13 son las operaciones del administrador, con `SESSION_MFA`: listar y ver «presentaciones», resolverlas, suspender y rehabilitar un «scope» (09v8:930-1104).
- Las presentaciones nacen de PRO-01 a 08, el alta del profesional, que en BE no existe: los profesionales los crea el servicio interno de DL-036.
- B10-03 §21: «No se inventa listado administrativo global de profesionales si el contrato no lo expone» (ADV-10-PRO-11).
- 08 §25: MFA obligatorio para el administrador; 08 §28: sin datos de salud.

**Qué decidió Dirección el 2026-10-25.** D-1 A: gestionar profesionales ya registrados, «con las lecturas, búsqueda, filtros e historial necesarios para operar». D-2 TOTP, D-3 comando interno, D-4 sin suspensión de cuenta, D-5 información mínima, D-6 Novedades, D-7 la siembra no pisa una decisión humana. Identidad administrativa separada.

**Opciones.**
- **A.** Familia propia de BE, ADM, que adapta PRO-09 a 13 a lo que existe: la lista de profesionales y su ficha (PRO-09 y 10), y una sola operación de decisión por área (PRO-11, 12 y 13, más conceder y retirar la habilitación, que el 09 no tiene).
- **B.** Implementar antes PRO-01 a 08 para que existan presentaciones, y usar PRO-09 a 13 tal cual. Es D-1 B, que Dirección descartó.

**Ratificado.** A, por Dirección el 2026-10-25, al autorizar la integración:
- el alcance: «Administración gestiona perfiles profesionales existentes. El alta completa de nuevos profesionales sigue pendiente.»;
- el segundo factor: «Se mantienen las reglas documentadas del segundo factor, incluida la recuperación del autenticador bloqueado.»

La definición está en `docs/paquetes/WP-ADMINISTRACION.md`.

**Condición de cierre.** El 09 incorpora la familia, o Dirección aprueba la integración del paquete y la prueba con personas lo confirma. Dirección aprobó la integración el 2026-10-25; falta la prueba con personas, que empieza con el primer administrador.

## DL-156 — La «versión revisada» sin presentaciones

**Prioridad:** media · **Documento:** 05 UC-P02 §4.6.10 («no puede resolver sin identificar la versión revisada») · REG-06-38 · INV-06-43 · **Estado:** RATIFICADO (2026-10-25)

**Qué dice el legajo.** Toda resolución identifica una única versión efectivamente revisada y un único alcance. La versión es la de la presentación del profesional (06 §6.7).

**Por qué no se puede tal cual.** En esta versión no hay presentaciones ni evidencia (D-1): el área tiene una trayectoria (`VerificacionProfesional`) con su versión, que avanza en cada transición.

**Opciones.**
- **A.** La versión revisada es la de la trayectoria al decidir: el hecho guarda `version_previa`, y la decisión se confirma contra la versión que vio el administrador (`expectedVersion`).
- **B.** No resolver verificaciones hasta que existan presentaciones (PRO-01 a 08).

**Ratificado.** A, por Dirección el 2026-10-25: «Se conserva la versión revisada de la trayectoria del área y el control de conflictos previsto.» Integrado con #210.

**Condición de cierre.** Existen las presentaciones versionadas.

## DL-157 — Suspender un área no revoca las sesiones del profesional

**Prioridad:** media · **Documento:** 08 §26.3 («eventos que revocan sesiones: … suspensión de cuenta o de verificación profesional») · 09v8 PRO-12 («sesiones vigentes del profesional se revocan conforme a 08») · 08 §26.4 · **Estado:** RATIFICADO (2026-10-25)

**Qué dice el legajo.** Suspender una verificación revoca las sesiones vigentes del profesional. A la vez, el corte de un acceso no depende de la sesión: «la sesión autentica, no autoriza» (08 §26.4), y el PDP decide en cada operación.

**El choque.** Las sesiones son de la cuenta, no de un área. Revocarlas cortaría también las áreas que siguen habilitadas, y Dirección pidió el 2026-10-25 que la suspensión «no afecte otras áreas» y que las nuevas peticiones queden bloqueadas «aunque su sesión estuviera abierta».

**Opciones.**
- **A.** No revocar: el PDP y las comprobaciones del área deniegan desde el pedido siguiente, con la sesión abierta. Las otras áreas siguen.
- **B.** Revocar todas las sesiones del profesional al suspender: corta también las otras áreas hasta que vuelva a entrar.

**Ratificado.** A, por Dirección el 2026-10-25: «La suspensión opera por área y no cierra las sesiones globales del profesional; el servidor debe seguir rechazando las operaciones del área suspendida.» Integrado con #210, con pruebas de que la sesión abierta no opera el área suspendida y sí las otras.

**Condición de cierre.** El 08 aclara si la revocación es por área o por cuenta.

## DL-158 — Nutrición: objetivo del profesional, indicado en el plan y registrado, en el mismo gráfico

**Prioridad:** media (ampliación del encargo de Dirección del 2026-10-25, etapa C; propuesta C de
`docs/propuestas/AMPLIACIONES_2026-10-19.md`, #193). Definición: `docs/paquetes/WP-NUTRICION-COMPARACION.md`.

**Documentos:**
- **REG-06-105:** lo indicado sale de la instantánea de la versión; si el plan cambia, lo de ayer no cambia.
- **REG-06-125 e INV-06-135:** se describe, no se califica: sin puntaje, porcentaje ni adherencia.
- **NOTA_DE_LO_PREVISTO:** las alternativas de una comida no se suman como un objetivo del día.
- **DL-126 y DL-153:** la proyección de API-PRJ-01 y las comidas del plan de cada día, con sus reglas.

**Qué pasaba.** En «Analizar», la proyección `NUTRITION_PRESCRIBED_VS_RECORDED` traía lo registrado y, solo para las
calorías, el requerimiento energético del objetivo. Los macros del objetivo no viajaban, y lo que indicaba el plan
(las porciones de cada opción) no se veía junto a lo registrado.

**Decisiones de Dirección (2026-10-25):**
- **C-D1 · opción A:** lo indicado por comida registrada y, por día, solo cuando la regla lo determina.
- **C-D2:** «Indicado en el plan» se llama distinto de «Objetivo del profesional».

**Lo que se hizo:**
- **Dominio** (`indicado-del-plan.ts`): lo indicado de cada opción con `calcularNutrientes` sobre la instantánea; el día,
  la suma exacta de sus opciones solo si rige una versión, se sabe el día tipo y cada comida tiene una sola opción. Si no,
  el motivo (sin plan, cambio de versión, día tipo sin determinar, varias opciones con cuál y cuántas, porciones de
  intercambio, falta el dato del nutriente). Por comida, lo de la opción registrada con la versión que cita; la comida
  diferente no tiene. Los escalones del objetivo: calorías y macros en gramos; una proporción de las calorías se dice y
  no se convierte.
- **Contrato** (API-PRJ-01, aditivo): `prescribed.objectiveSteps` y `prescribed.planned.days` / `meals`. Ninguna APK
  lee PRJ-01 (DL-152 no cambia). `energyRequirement` sigue igual.
- **API** (`lectura-proyecciones.ts`, `fuentes.ts`): los macros del objetivo se leen de la versión; lo indicado por día
  llega hasta hoy (el día en curso incluido; un día futuro no tiene versión decidida).
- **Website** («Analizar», Nutrición): rombos huecos por día para lo indicado, la línea discontinua para el objetivo (ahora
  también en gramos) y la leyenda de cada panel con las tres capas. La lectura dice el objetivo con desde cuándo rige y
  lo indicado con la versión y el día tipo, o por qué no hay; la tabla y la descarga, las mismas dos columnas, con una
  fila para cada día sin registros que tiene rombo; «Ver origen», lo indicado de cada comida y del día; «Cómo se lee» y
  «Cómo se calcula», las tres capas y la regla. Por semana no se dibuja lo indicado, y se dice.

**Decisiones de implementación** (ratificadas con las reglas de DL-158 el 2026-10-25):
- **I-1 · Redondeo:** lo indicado se muestra con el redondeo de lo registrado (kcal enteras, gramos con un decimal,
  HALF_UP); el objetivo, como lo escribió el profesional (como la tira del objetivo).
- **I-2 · El día del cierre del seguimiento** (sin sucesora) toma la regla del contraste: sin registros, «no regía ningún
  plan» al terminar el día. Con registros, el de la versión que citan.
- **I-3 · Un plan con alternativas en casi todas las comidas** casi nunca tiene un indicado del día: es la regla de C-D1.
  Debajo del gráfico se dice por qué no hay rombos y que lo de cada comida está en «Ver origen».

**Pruebas:**
- **Dominio:** `indicado-del-plan.test.ts` (13) con los casos de la definición y valores calculados a mano;
  `exportacion-del-analisis.test.ts` (1 nueva): las dos columnas y la fila del día sin registros.
- **Integración:** `comparacion-nutricional.int-spec.ts` (3): el día y cada comida contra la instantánea calculada a
  mano, varias opciones sin sumar, la proporción sin convertir, y lo de ayer igual después de activar otra versión, con
  el día del cambio sin indicado del día. Las suites de análisis, comprensión y contrato (TEST-CT) pasan.
- **Navegador:** `comparacion` y `comparacionConOpciones`, con capturas en Claro y Azul noche.

**Integración del 2026-10-25:**
- **Ratificación.** Dirección ratificó: «La comparación distingue objetivo, indicado y registrado, con las reglas de DL-158. No inventa un total diario cuando hay alternativas ni presenta la comparación como adherencia.»
- **En main** con #211 (`7079677`) y desplegada en test.
- **Comprobada en test** con los datos de la cohorte, sin escribir. Todos sus planes tienen alternativas o varios días tipo, así que se vio el caso sin indicado del día: la nota debajo del gráfico, la lectura con el motivo y «Ver origen» con lo indicado de cada comida. Los rombos los prueba la CI (`comparacion`).

**Lo que falta:** la prueba con profesionales (si se entiende la diferencia entre objetivo e indicado) y un lector de
pantalla real.

**Condición de cierre:** Dirección revisa el resultado, la CI pasa y la prueba con profesionales lo confirma. La revisión y
la CI están (2026-10-25); falta la prueba con profesionales.

---

## DL-159 — La huella de la TVCC-30 no se puede recalcular desde el resultado conservado

**Prioridad:** media · **Documento:** 12 §22 (el resultado conservado se verifica con su huella) · REG-06-196
(conservación del resultado) · REG-06-198 (cadena de corridas) · DL-135 D-9 · **Estado:** DECIDIDA por Dirección el
2026-11-06: opción A, después del tablero · **RATIFICADA** por Dirección el 2026-11-11 con la integración de #222 · la
opción A, a programar. El diagnóstico completo, la reproducción y las opciones están en `main` desde esa integración:
`EVIDENCIA/RENDIMIENTO-CARTERA/LECTURA-POR-CONJUNTOS.md` §8 y `test/integration/tvcc30.int-spec.ts`.

**El defecto, en corto** (diagnóstico confirmado el 2026-10-28 en #222). Cada corrida de la TVCC-30 se conserva con la
huella SHA-256 de su forma canónica (DL-135 D-9). Esa forma (`canonicoTvcc30`) incluye los cocientes derivados (`tasa` y
`porcentaje`) como doubles. Un cociente de 17 dígitos significativos (2/11, 1/6) se guarda con 16 al escribir a través de
Prisma, y la huella recalculada desde la fila recuperada no coincide con la guardada. La huella guardada sigue sirviendo
para encadenar corridas y comparar dos cálculos (REG-06-198); no sirve para verificar la fila conservada (12 §22).
Reproducido en la CI de #222 (corrida 40712848030): huella guardada `9d6bb495…`, recalculada desde la fila `a4574858…`;
la tasa calculada 0,16666666666666666 quedó guardada como 0,1666666666666667. PostgreSQL conserva el texto del `jsonb` y
la lectura es exacta: el dígito se pierde al escribir. Es un problema previo a la cartera por conjuntos, que no toca la
TVCC-30; lo destapó su suite, que deja más Procesos en la ventana.

**Opciones** (las de #222):
- **A.** Que la forma canónica no incluya los cocientes derivados: `n` y `d`, enteros, los determinan.
- **B.** Redondear los cocientes a una precisión declarada antes de calcular la huella y de guardar.
- **C.** Conservar también el texto canónico junto con la fila, y verificar sobre ese texto.

**Mientras tanto** no se cambia la canonicalización ni se recalcula ninguna huella: las corridas conservadas valen con la
huella que tienen. Desde la integración de #222, `tvcc30.int-spec.ts` compara el resultado conservado con 15 dígitos
significativos (`876bff1`) y deja en su salida la reproducción: la huella guardada contra la recalculada desde la fila.
Esa comparación deja pasar a propósito el dígito perdido. El defecto queda registrado acá y en la salida de la prueba, y
la condición de cierre pide la prueba exacta de la huella.

**Condición de cierre:** se implementa A con una prueba que recalcula la huella desde la fila recuperada y la compara con
la guardada, y se declara qué pasa con las huellas anteriores.

**Decisión de Dirección del 2026-11-06.** Por pregunta, eligió «Sí, después del tablero», con la opción A: la forma
canónica deja afuera los cocientes derivados. Se programa después de WP-TABLERO-ALTA-GAMA, aunque #222 no esté integrado.

**Ratificación de Dirección del 2026-11-11.** Con la autorización de integrar #222 («ok para integrar las dos cosas que
esperan»), DL-159 queda ratificada tal como estaba decidida: la opción A, a programar. #222 se integró ese día, después
de la etapa A del tablero, como había decidido Dirección.

---

## DL-160 — «Hoy se entrena con los cronómetros» no es una regla del legajo

**Prioridad:** alta (registro rápido de la semana del 2026-11-02; demostración del 2026-11-06).

**Documentos:**
- **B10-06 §57** (`docs/legajo/10_UX/BE_LEG_10_v0.6_B10_06_ENTRENAMIENTO_UX_P0_TOBE_2026-08-31(1).md:1259-1267`): «Un
  temporizador de descanso puede ser útil, pero: NO requisito P0 contractual. Puede diseñarse como mejora futura sin
  afectar la captura núcleo.»
- **B10-06 §29:** registrar «sin obligar a todos a registrar serie por serie».
- **DL-137:** la agenda de entrenamiento, con «registrar otro día» y «saltear».
- **DL-161:** la duración que mida un cronómetro va en la serie (`durationSeconds`).

**Qué pasaba.** La APK trata distinto el día de hoy: abrir la sesión de hoy arranca la corrida con los cronómetros
(`useAbrirOcurrencia`), y «otro día» registra lo hecho, sin cronómetros. La regla está escrita solo como comentario del
código de la APK —«Hoy se entrena con los cronómetros; otro día se registra lo hecho, sin cronómetros»
(`apps/mobile/src/pantallas/entrenamiento.tsx`, `almacen-de-entrenamiento.ts`, `navegacion.ts`)—. No está en el legajo,
y B10-06 §57 dice lo contrario: el temporizador no es requisito P0.

**Decisión de Dirección (2026-11-02):** desde ahora, el registro rápido y «Ya la hice» valen también el mismo día. Los
cronómetros quedan como una ayuda que la persona elige.

**Qué cambia:**
- **API: nada.** Confirmar la sesión de hoy no exige eventos de tiempo (API-TIE) ni una corrida: si no se declara la
  hora, se usa el comienzo del borrador, que es de ese mismo día (API-TRN-18). Lo confirman, sin eventos, las pruebas
  de integración de siempre (`series-pendientes.int-spec.ts`) y `registro-por-niveles.int-spec.ts`.
- **APK (su rama):** deja de arrancar los cronómetros solos al abrir la sesión de hoy, y ofrece el registro rápido y
  «Ya la hice» también hoy. «Ya la hice» usa el registro resumido (`EXERCISE_OR_SESSION`), que exige un texto de
  resumen: lo resuelve la APK, sin cambiar el contrato.
- **Lo registrado antes** no cambia.

**Lo que queda:** ~~la APK en su rama y~~ la prueba en el teléfono. La APK, con «Ya la hice» también hoy (PA-03), entró a `main` el
2026-11-02 (#224, `b62ce90`) y está en la 0.19.0-candidata.1.

**Condición de cierre:** la APK nueva lo cumple y se prueba en el teléfono.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, tal cual como la decidió el 2026-11-02: el registro rápido y
«Ya la hice» valen también el mismo día, y los cronómetros quedan como una ayuda que la persona elige. Queda la prueba en
el teléfono.

---

## DL-161 — Registro por niveles: la serie dice cómo se cargó y cuánto duró

**Prioridad:** alta (decisión de Dirección del 2026-11-02; demostración del 2026-11-06).

**Documentos:**
- **B10-06 §56** (`…B10_06…md:1242-1255`): «Se puede facilitar: copiar carga anterior, repetir objetivo, como ayuda de
  interacción. Pero el usuario confirma/edita el valor real. No autocompletar sin visibilidad.»
- **09v10:1099-1101:** «El schema específico del resumen admite solo datos realmente capturados. BE no transforma ese
  resumen en series ficticias.»
- **INV-06-152** (citado en `SerieEjecutadaSchema`): las repeticiones, el RIR y el esfuerzo nunca se infieren.
- **DL-152 y C01:** lo que leen las APK instaladas no cambia de forma; lo nuevo va en operaciones nuevas, o lo decide
  Dirección.

**Qué decidió Dirección (2026-11-02):** registro por niveles. La persona carga desde un toque hasta todo el detalle, y el
profesional ve cómo lo cargó, con una marca por serie. En la sesión, una serie sin datos escritos se registra con lo
planificado.

**Cómo se lee con el legajo:**
- **`AS_PLANNED` son valores del plan que la persona vio y confirmó.** Es la ayuda «repetir objetivo» de B10-06 §56, con
  el valor a la vista y la confirmación de la persona (la casilla). Quedan marcados: el profesional no los lee como
  escritos.
- **No se sintetizan series** (09v10:1099-1101). Una serie `AS_PLANNED` existe porque la persona la tildó. Si no trae ni
  la carga ni las repeticiones, no hay nada confirmado: se rechaza con `SET_WITHOUT_DATA`, el mismo código de una serie
  escrita vacía.
- **La duración se mide o se escribe; nunca se infiere.** No sale de los eventos de tiempo (API-TIE) ni de un promedio.

**El contrato** (`423db61`, `SerieEjecutadaSchema`):
- `recordedAs`: `TYPED` (la persona escribió algún valor) o `AS_PLANNED`. Ausente se lee `TYPED`: así quedó todo lo
  registrado antes.
- `durationSeconds`: entero de 0 a 36.000, o `null`; opcional.
- Los dos son opcionales en los pedidos y en las respuestas de API-TRN-15 a 20 y 19-LISTA. `docs/api/openapi.json` los
  suma en las 15 apariciones de la serie ejecutada.

**Lo que se hizo:**
- **Dominio** (`registro-por-niveles.ts`):
  - `serieEnSuForma`: la serie campo por campo, la misma para guardar y para devolver.
  - `nivelDeDetalle` y `nivelDeDetalleDelRegistro`: el nivel de lo que rige —la corrección vigente o el original—.
  - Los textos, en `copy-entrenamiento.ts` (`ETIQUETA_DE_NIVEL_DE_DETALLE`, `COPY_REGISTRO_POR_NIVELES`): «Con detalle»,
    «Cargada como el plan», «Parte como el plan», «Resumida, sin series» y, de la condición registrada, «No realizada».
  - `problemasDeCoherencia` rechaza la serie `AS_PLANNED` sin carga ni repeticiones al guardar.
  - La comparación del original con la corrección cuenta la duración.
  - `filaDeLaSesion` suma el nivel a la sesión, y la marca y la duración a cada serie (solo si están).
- **API:**
  - API-TRN-17 y API-TRN-20 guardan cada serie en su forma.
  - Toda lectura de series ejecutadas pasa por `serieEnSuForma` (`ejerciciosRegistradosApi`): el borrador (TRN-15 a
    17), la ejecución (TRN-19 y 19-LISTA), la corrección (TRN-20), y lo que leen del mismo modelo el entorno
    profesional, la revisión y el análisis.
  - API-DSH-04 suma el detalle «Cómo se cargó» a una sesión registrada por serie.
- **Website del profesional:**
  - Registros: la fila dice el nivel debajo de la cuenta de series; el detalle lo dice en el encabezado.
  - Cada serie «como el plan» lleva esa marca, discreta, debajo de lo registrado, y la duración si existe. Debajo de la
    tabla, qué quiere decir la marca.
  - El registro original y las correcciones dicen lo mismo en su renglón.
  - La línea de tiempo: «6 series con datos · cargada como el plan» en el renglón, y «Cómo se cargó» en los datos del
    hecho.

**Decisiones de implementación** (~~a ratificar~~ ratificadas por Dirección el 2026-11-06):
- **I-1 · Lo que no existe no se guarda.** `TYPED` y una duración `null` dicen lo mismo que la ausencia: la API no los
  guarda ni los devuelve.
  - *Por qué:* lo registrado antes queda idéntico; una corrección «sin cambios» se reconoce; y una ejecución cargada
    toda a mano y sin cronómetro, aunque venga de la APK nueva, la sigue leyendo una APK anterior.
  - *Alternativa descartada:* guardar `TYPED` tal cual llega. Distinguiría «APK nueva, escrita» de «antes de DL-161»,
    pero ninguna APK anterior podría leer lo que registre la nueva.
- **I-2 · La serie `AS_PLANNED` sin carga ni repeticiones se rechaza al guardar**, no recién al confirmar. La duración
  sola no registra una serie: al confirmar sigue siendo `SET_WITHOUT_DATA`, como antes.
  - *Alternativa:* aceptar la duración como dato de la serie (un ejercicio isométrico). Queda para cuando el plan tenga
    objetivos por tiempo.
- **I-3 · La API no recalcula los valores del plan para verificar la marca.** El plan puede indicar un rango de
  repeticiones (que no se completa con un número), y la carga puede ir en otra unidad. La marca la pone el cliente que
  mostró el plan; la API exige que traiga un valor. *Riesgo:* un cliente con un error podría marcar valores que no son
  los del plan. Lo cubre la prueba de la APK.
- **I-4 · Cambiar solo la marca no es una corrección** (`CORRECTION_WITHOUT_CHANGES`), y la tabla no la muestra como
  «Corregida»: la marca dice cómo se cargó, no lo que se hizo. La duración sí cuenta. En una corrección, la marca la
  manda el cliente: si se cambian los valores de una serie, la APK le saca la marca (a cargo de su rama).
- **I-5 · Dónde se ve el nivel.** En el encabezado del detalle, siempre. En la fila de Registros y en el renglón de la
  línea de tiempo, solo los tres niveles por serie: «resumida» y «no realizada» ya los dicen la forma de registro y la
  condición. Lo registrado antes de DL-161 se lee «Con detalle»: esa APK pedía escribir cada serie.
- **I-6 · C01** (`entrenamiento-por-serie.test.ts`) compara el contrato de hoy con lo congelado de la 0.13.2 sacando solo
  los dos campos opcionales de la serie ejecutada, y verifica en qué operaciones aparecen. Cualquier otra diferencia
  sigue fallando. Lo congelado no se tocó.

**Compatibilidad con las APK instaladas (DL-152):**
- **Lo que llega hoy no cambia** cuando los campos no existen: la serie se arma campo por campo y lo ausente no viaja. Las
  pruebas congeladas (`lecturas-de-las-apk.int-spec.ts`, `compatibilidad-de-clientes.int-spec.ts`) siguen iguales, y
  `registro-por-niveles.int-spec.ts` lo comprueba leyendo con lo congelado de la 0.18.0-candidata.1.
- **Los pedidos de las APK instaladas siguen valiendo:** los dos campos son opcionales.
- **El caso que queda: una ejecución cargada con la APK nueva, leída por una APK anterior.**
  - *Qué pasa:* si una serie trae la marca o la duración, la APK anterior rechaza la respuesta por un campo que no
    conoce (valida con esquemas estrictos) y dice «respuesta no reconocida». Le pasa al detalle de esa sesión
    (API-TRN-19), a «Tu historial» del período que la incluye (19-LISTA, la lista entera) y al borrador a medio cargar
    (TRN-15 a 17).
  - *Cuándo:* solo si la misma persona vuelve a una versión anterior o usa dos teléfonos con versiones distintas. El
    profesional no lo ve: el website es siempre el de hoy.
  - *Lo prueba* `registro-por-niveles.int-spec.ts`: la 0.18.0-candidata.1 lee una ejecución sin los campos, y no lee
    una con la marca o con la duración.
  - *Alternativa que lo cierra (no hecha; decide Dirección):* una capacidad nueva en `X-BE-Capabilities`, como DL-122.
    La API devuelve los dos campos solo a quien la declara, y a los demás la serie sin ellos. *Costo:* la APK nueva la
    tiene que declarar (una línea en `apps/mobile/src/api.ts`), y una corrección hecha desde una APK anterior perdería
    las marcas sin aviso. *Recomiendo no hacerla ahora:* el caso es raro, y pasar a estable ya pide actualizar.
- **Al publicar la APK nueva:** congelarla como dice DL-152 (paso 2). Sus esquemas ya traen los dos campos.

**Pruebas:**
- **Dominio:** `registro-por-niveles.test.ts` (10), `registros-de-entrenamiento.test.ts` (2 nuevas) y C01.
- **Website:** `scripts/hecho-en-un-renglon.test.mjs` (el renglón con «Cómo se cargó»).
- **Integración:** `registro-por-niveles.int-spec.ts` (6): el borrador, la base, la confirmación, «Tu historial», la
  corrección, la línea de tiempo y la lectura con la APK congelada.

**Lo que queda:**
- ~~La APK, en su rama.~~ La APK entró a `main` el 2026-11-02 (#224, `b62ce90`) y está en la 0.19.0-candidata.1.
- Ver el website en el navegador, con capturas en los dos temas. No se corrió en esta PC: no alcanza la memoria para
  construirlo; lo construye la CI.
- Un filtro por nivel en la línea de tiempo (sería una calidad nueva en API-DSH-04). Queda para después de la
  demostración.
- La prueba en el teléfono, con profesionales y, al final, con TalkBack.

**Decisión de Dirección del 2026-11-02 sobre los gráficos y la comparación** (rama `wp-escritorio-niveles`, ~~PR en
borrador contra `wp-registro-por-niveles`, sin integrar~~ #230, que entró a `wp-registro-por-niveles` y con ella a `main` el
2026-11-02, #224, `b62ce90`):
- **Lo que dijo Dirección:** que la carga rápida es la opción recomendada solo si la persona no cambia ni ejercicios ni
  series; que puede haber cumplido el plan tal cual, así que «lo ideal en realidad sería que no afecte a los gráficos
  pero sí avise que ese entrenamiento fue en carga rápida, o que destaque a los entrenamientos que tuvieron carga
  completa»; y que se diferencien «si hay modificación en series o datos».
- **Cómo se lee:** una serie `AS_PLANNED` trae los valores del plan; compararla con lo indicado es comparar el plan
  consigo mismo, y meterla en una mediana o en un cambio relativo mezcla lo que nadie escribió con lo que se midió. Lo
  que la persona escribió o cambió es un dato, y se compara como siempre. La cantidad de series, en cambio, es lo que
  hizo: se cuenta siempre.
- **Los nombres** reemplazan a los de «Lo que se hizo»: «Carga completa» (`CON_DETALLE`), «Carga rápida»
  (`COMO_EL_PLAN`), «Carga rápida con cambios» (`PARTE_COMO_EL_PLAN`) y «Resumida, sin series»; «No realizada» sigue
  igual. La marca de cada serie sigue diciendo «como el plan».
- **La comparación con lo indicado** (Registros, detalle de una sesión):
  - una serie `AS_PLANNED` dice «No se compara: tildada sin escribir» en la columna de la comparación; no es una
    diferencia ni entra en la vista «Con diferencias»;
  - la fila de la sesión suma, al final, «N series tildadas sin escribir: no se comparan»;
  - la cuenta de cada ejercicio va siempre («3 de 4 series registradas»): una serie menos se ve aunque nada se haya
    escrito.
- **Los gráficos:** en «Analizar», en el minigráfico del Resumen y en «Planificado y registrado» (por serie y evolución
  de un ejercicio), el punto o la barra de una serie `AS_PLANNED` va hueco, con la leyenda «carga rápida»; no tiene
  diferencia con lo planificado y su rótulo dice «carga rápida». Lo escrito, lleno. El punto sigue unido a su línea.
- **La tendencia:** la media y la mediana de un período, la comparación de dos períodos y de dos etapas, la referencia y
  el cambio relativo dejan fuera la carga rápida y dicen cuántas quedaron fuera. Si en el rango de referencia solo hay
  carga rápida, no hay referencia (`SOLO_CARGA_RAPIDA`) y la pantalla lo dice. Las series registradas se cuentan con
  las tildadas. El resumen en texto, la lectura de la fecha y la exportación (en la calidad de la fila) lo dicen.
- **Destacar la carga completa:** en la lista de sesiones, en el detalle de la sesión y en el renglón de la línea de
  tiempo, «Carga completa» va como etiqueta del acento del tema. Las demás dicen su nivel, sin destacar.
- **Cómo viaja en la API:** API-PRJ-01 pone la marca en el detalle del punto (`DETALLE_DE_CARGA_RAPIDA`: «Cómo se
  cargó: Carga rápida, tildada sin escribir») y una nota en `notes`. El contrato y `docs/api/openapi.json` no cambian.

**Decisiones de implementación de los gráficos** (~~a ratificar~~ ratificadas por Dirección el 2026-11-06; I-10, con el cambio
que se dice al final):
- **I-7 · La marca del punto va en el detalle, no en un campo nuevo del contrato.** El detalle ya es factual y la
  lectura lo muestra. *Alternativa descartada:* un campo propio en `PuntoAnaliticoSchema`, más explícito, pero cambia el
  contrato y el OpenAPI la semana de la demostración. *Riesgo:* si alguien cambia el rótulo o el valor, el website deja
  de reconocerlo. Lo cubren las pruebas: el dominio y el website comparan con la misma constante.
- **I-8 · El punto de carga rápida sigue unido a su línea.** Es algo que la persona hizo y confirmó; cortarla partiría
  tramos sin motivo. *Alternativa:* suelto, como el día en curso.
- **I-9 · El motivo de no comparar es «tildada sin escribir»,** aunque el ejercicio sea otro o lo indicado no se haya
  podido leer: va antes que esos motivos. Solo «Adicional: no se compara» va antes.
- **I-10 · «Carga rápida con cambios» sale solo de la marca de cada serie.** Una sesión con una serie menos, sin nada
  escrito, sigue siendo «Carga rápida», con «3 de 4 series registradas» a la vista. *Alternativa:* llamarla «con
  cambios» también; la decide Dirección si la prefiere. **El 2026-11-06, Dirección eligió la alternativa: a programar**
  (al final).

**Pruebas de los gráficos:**
- **Dominio:** `carga-rapida-en-el-escritorio.test.ts` (nueva: la serie de «Analizar», el resumen, la comparación de
  períodos, la referencia, el cambio relativo, el resumen en texto, la exportación y «Planificado y registrado»),
  `registros-de-entrenamiento.test.ts` (la comparación de una sesión, una serie menos, una tildada fuera de rango) y
  `registro-por-niveles.test.ts` (los nombres y los textos nuevos).
- **Website:** `scripts/hecho-en-un-renglon.test.mjs` (la carga completa destacada) y
  `scripts/geometria-del-minigrafico.test.mjs` (el punto hueco).
- **Integración:** `registro-por-niveles.int-spec.ts`: los nombres nuevos en API-DSH-04, y en API-PRJ-01 la marca del
  punto, la nota y la cuenta de series.

**Lo que queda de los gráficos:** verlos en el navegador, en los dos temas, con una sesión en carga rápida.

**Condición de cierre:** Dirección ratifica I-1 a I-10, la CI pasa, y la APK nueva se prueba en el teléfono.

**Ratificación de Dirección del 2026-11-06.** Por pregunta:
- **I-1 a I-9,** como están escritas.
- **I-10, con el cambio:** eligió la alternativa. Una sesión con una serie menos y nada escrito pasa a decir «Carga rápida
  con cambios», no «Carga rápida»; «3 de 4 series registradas» sigue a la vista. **A programar:** en `main`, el nivel
  todavía sale solo de la marca de cada serie (`nivelDeDetalle`, `packages/domain/src/registro-por-niveles.ts`), así que
  esa sesión sigue diciendo «Carga rápida». El cambio lo hace otra tarea, con sus pruebas.

Queda la APK nueva, probada en el teléfono.

---

## DL-162 — La imagen de un ejercicio del catálogo de todos

**Prioridad:** alta (demostración del 2026-11-06) · **Documento:** REG-06-134 · REG-06-135 inciso 1 (06:4823-4832) · 09v10 §9 · DL-123 · DL-141 D-1 · DL-152 · **Estado:** IMPLEMENTADA 2026-11-02 en la rama `wp-catalogo-visual`, ~~sin integrar ni desplegar~~ integrada en `main` ese día (#225, con #229, `91a894c`) y desplegada en `test` · RATIFICADA 2026-11-06 (D-1 a D-5)

**Qué dice el legajo.** REG-06-134: un recurso didáctico es versionado, con autoría, licencia obligatoria y procedencia.
REG-06-135, inciso 1: cada elemento del catálogo global admite «a lo sumo un recurso visual curado vigente», y el catálogo
no es un repositorio libre; inciso 2: lo propio de un profesional, en su ámbito. 09v10 §9 da la forma del recurso, con
`authorship`, `provenance` y `license`.

**Qué pasaba.** DL-123 implementó solo el inciso 2: la imagen de un ejercicio cargado a mano, por su profesional. Tres
cierres dejaban afuera al catálogo de todos (los 12 de WP-06 y los 186 importados de wger): el trigger de
`asociacion_de_imagen_de_ejercicio` (solo `PROFESSIONAL_MANUAL` de quien asocia), el 404 de API-EJE-02 para lo que no es
propio y la regla de acceso de API-MED-03, que une el medio con el creador del ejercicio (nulo en lo sembrado). Por eso
Diego, Camila, Agustina y Prueba Uno veían la mancuerna de respaldo en vez de la foto (relevamiento del 2026-11-02, r8).

**Lo decidido** (~~a ratificar~~ ratificado por Dirección el 2026-11-06, junto con DL-141 D-1):
- **D-1 · Quién cura.** BE, con el comando interno del operador (`apps/api/src/entrenamiento/curaduria-comando.ts`), como
  la incorporación de un administrador (08 §28.3-bis): lo corre quien tiene la base del ambiente, con su nombre y su
  fundamento en la procedencia de cada cambio (`carga: CURADURIA_BE`). El medio es de una cuenta administradora de BE con el
  rol vigente, que la base vuelve a exigir al asociar. El mismo comando cura las zonas del catálogo de todos (DL-081).
  - *Descartado:* que un profesional asocie imágenes a lo sembrado (choca con REG-06-135 y fijaría contenido de todos).
  - *Diferido:* una pantalla de Administración para curar. Necesita la consola, el segundo factor en una herramienta y su
    propio paquete; el comando alcanza para la demostración.
- **D-2 · Quién la ve.** Su curadora; cualquier profesional de Entrenamiento verificado y habilitado (el catálogo es de
  todos y el website lo muestra), y el asesorado con un plan activado de cualquier profesional cuya instantánea cita el
  ejercicio, con el PDP de ese profesional. Lo demás, el mismo 404 que lo inexistente.
- **D-3 · Por dónde viaja.**
  - En el plan (API-SER-01) y la sesión (API-SER-02), como la de un ejercicio propio: `image` con `mediaId`, procedencia
    (AI_GENERATED o PERSON_PROVIDED), autoría, licencia, texto alternativo y revisión técnica. La lectura ya era por
    identidad del ejercicio, así que **la APK 0.18.0-candidata.1 la muestra sin cambios**.
  - En API-TRN-13 y su búsqueda, como `didacticResources` con la forma congelada que leen las APK instaladas (DL-152):
    `resourceId` es el medio, `resourceVersionId` la asociación vigente y la licencia, `{ id, label }`. Esa forma no tiene un
    campo para la procedencia (09v10 §9 sí lo tiene): si la imagen se generó con IA y la autoría no lo dice, la autoría suma
    «(generada con IA)». Agregar el campo rompería la lectura de las APK instaladas.
  - En la ficha visual del website (**API-EJE-05**), con la forma completa.
- **D-4 · Una sola historia.** La imagen curada usa la misma historia de solo agregar de DL-123: la vigente es la de
  mayor número, así que hay a lo sumo una por ejercicio. Reemplazarla es asociar otra; lo registrado conserva la de entonces.
- **D-5 · Cómo se carga.** `EVIDENCIA/CATALOGO-VISUAL/herramientas/fotos.mjs`: por omisión solo revisa (archivo, tipo,
  peso, medidas, formato, texto alternativo, autoría y licencia) y dice qué ejercicio ya tiene imagen; con
  `--confirmo-escritura`, los propios van por la API como PRO_T y los del catálogo por el comando. Repetir la misma imagen
  no suma nada.

**Pruebas.** `test/integration/catalogo-visual.int-spec.ts` (sobre «Pullover con mancuerna», del catálogo base, que
ninguna otra prueba lee): una cuenta común no cura; sin confirmar no escribe; la imagen curada viaja en el plan y en la
sesión, la leen el asesorado, otro profesional de Entrenamiento y no uno de Nutrición; la búsqueda la trae con la forma
congelada y la ficha visual con la procedencia; la base rechaza la imagen de lo de todos sin la marca de curaduría o de una
cuenta que no es administradora. `contrato.int-spec.ts` cubre API-ZON-01, API-EJE-04 y API-EJE-05.

**Lo que queda abierto:**
- Generar las imágenes (E04 a E23; `EVIDENCIA/CATALOGO-VISUAL/imagenes.json`) y completar los textos alternativos de E04 a E15.
- ~~Integrar, desplegar test y~~ Correr la carga con la autorización de Dirección (escribe en test). La integración y el despliegue se
  hicieron el 2026-11-02 (#229).
- Verlo en el teléfono con la 0.18.0-candidata.1 y en el website (etapa 2 de WP-CATALOGO-VISUAL, programada el 2026-11-02:
  la imagen y la figura de las zonas en el detalle de cada ejercicio y las zonas de cada sesión del plan).

**Condición de cierre:** Dirección ratifica D-1 a D-5, la CI pasa en main y la demostración muestra la foto de un ejercicio
del catálogo en la sesión de Diego.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, D-1 a D-5, junto con DL-141 D-1, el catálogo de todos del que
sale esta imagen: quién cura, quién la ve, por dónde viaja, una sola historia y cómo se carga. Lo abierto de arriba sigue
igual.

## DL-163 — El tablero del profesional: el tiempo a la vista, el rostro, las decisiones de a una y cómo planifica

**Prioridad:** alta (el inicio del profesional, la ficha y los editores de los planes) · **Documento:** RF-052 a RF-056,
RF-017, RF-030 y RF-039 a RF-041 (04) · UC-P23 y UC-P24 (05) · REG-06-123, REG-06-126, REG-06-129, REG-06-139,
REG-06-145, REG-06-178, REG-06-179, REG-06-183, INV-06-133 e INV-06-143 (06) · 08 §11, §11-bis, C-11, C-12 y §21 ·
API-DSH-01 y API-DSH-02 (09 v0.11 §13 y §14) · B10-08 y B10-09 · B10-10 · `docs/ux/GUIA-UX-UI.md` I y I.7 · DL-107 ·
DL-152 · DL-158 · DL-165 · **Estado:** RATIFICADA 2026-11-05, de D-1 a D-21, todas como se recomendaron (la D-9 original
se reemplazó por la D-9 nueva), con el paquete declarado (`docs/paquetes/WP-TABLERO-ALTA-GAMA.md`, #239, ~~en borrador~~
integrado en `main` el 2026-11-06, `758b4d8`). ~~El alcance espera el sí de Dirección (ACTA-DIR-034), después de la
prueba de la APK 0.21: nada programado~~ El alcance, las partes TB-00 a TB-49, ratificado por Dirección el 2026-11-05 (al
final); la etapa A, en programación en #240 y #243, en borrador; el estado de cada parte y las decisiones de la implementación
(TA-01 en adelante, a ratificar) están en la §10 del paquete. El 2026-11-07 Dirección modificó D-11 (kilos con el % al
lado), sumó TB-50 y TB-51 a la etapa A (§3.3 del paquete) y amplió D-13 (TB-52 a TB-56, §3.4)

**Qué pidió Dirección.** El 2026-11-03, sobre el inicio del profesional y el Resumen de la ficha: «todavía lo veo muy
soso»; «los puntos de los gráficos los veo muy burdos»; «pequeñas barras de avance, o círculos porcentuales»; «poner
fotos de perfil»; y «un flujo de pequeñas decisiones guiadas», como el de Entrenamiento. Autorizó desafiar el legajo y
las decisiones anteriores si el fundamento es bueno. El 2026-11-05 sumó ver lo de las otras áreas, algo bien visual en
la ficha, que las 5 semanas sean un programa propio y no de todos, los datos que usan los mejores profesionales y que
planificar sea fácil e intuitivo.

**Qué dice el legajo, y qué decisiones anteriores choca.**
- **La vara de las maquetas** (el criterio de auditoría de las maquetas v4, fuera del repo) manda rehacer una imagen con
  «un avatar» o con «un porcentaje, una barra de progreso o un medidor». Era una regla de fidelidad, porque BE no tenía
  esas piezas, no un rechazo de diseño.
- **La guía:** el acento «marca lo que se elige o se toca: enlaces, lo elegido, las casillas, los títulos de las ayudas,
  los puntos de un gráfico» y «no va en superficies, títulos ni bordes de tarjetas» (`GUIA-UX-UI.md:152-153`); y en el
  minigráfico, «No se quita ningún punto por falta de lugar: se achica la marca» (`:438-441`).
- **Pendientes** (DL-107 y la maqueta 13): siete tipos en orden fijo, una fila por persona, área y tipo, y «Invitar a
  una persona» como único botón lleno.
- **El alcance del 2026-09-22:** API-DSH-01 y API-DSH-02, que el 09 define, quedaron fuera de la entrega.
- **B10-08 §9 y DEC-10-UX-01/02:** el Resumen no adelanta lo que es de Análisis. Tres piezas del Resumen (Nutrición,
  Entrenamiento y Antropometría) adelantan datos de API-PRJ-01 que API-DSH-03 no trae. Esos datos ya llegan, se dibujan
  sin gráficos pesados y suman una sola lectura, y DEC-10-UX-01/02 son todavía candidatas.
- **DL-111, decisión 11,** dejó afuera los anillos, y **la nota de DL-158** dice que «un macro expresado como proporción
  de las calorías no se convierte (se dice, no se dibuja)».
- **El período por omisión del Resumen** es de 90 días.
- **DL-009** aprobó un solo campo de perfil, el nombre visible, y **DL-117 D-2** dejó abierta la foto.
- **El 08 §11:** cada profesional ve la porción de sus Alcances. La compartición que decide el titular queda «para
  diseñar y aprobar por separado» (§11-bis.3 y C-11).
- **BE no tiene programas,** y hay una sola próxima revisión por Proceso.
- **El microciclo no tiene orden en el tiempo** (REG-06-126), y DL-137 dejó como «otra decisión» que la agenda recorra
  las semanas.
- **Ninguna operación descarta un borrador.**

**Qué no cambia:** «ubicar, nunca calificar»; el legajo, que no se edita; API-CAR-01, con sus siete tipos; ningún campo
ni valor nuevo en lo que leen las APK instaladas (DL-152); las pruebas T13, de contraste, de términos de la cartera y de
lo que leen las APK; «registrar, aplicar y activar son tres actos»; «ver no es revisar» (ADV-10-DSH-03).

**Lo decidido.** Ninguna decisión toca el núcleo: nada califica a la persona.

*D-1 a D-12, ratificadas por Dirección el 2026-11-05 a la tarde, como se recomendaron («De las decisiones iremos con
todas las recomendadas»), salvo la D-9 original, que se reabrió:*
- **D-1 · Barras que se llenan solo con el calendario del profesional o con sus actos,** en una lista cerrada: el tramo
  del ciclo de revisión, en la tarjeta de cada área; la franja «Pendiente n de m» del cajón; los pasos de un flujo
  (Listo · Ahora · Después); y la semana del programa (D-9 nueva). Son lineales.
  - *Desafía:* la vara de las maquetas («un porcentaje, una barra de progreso o un medidor») y la lectura amplia de la
    guía (I.1.3 y II.4). La regla de no medir a la persona sigue igual.
  - *Fundamento:* hoy el ciclo son frases sueltas que hay que leer y restar tarjeta por tarjeta; como tramo, se ve
    cuánto del ciclo acordado pasó y si venció. La entrada son fechas y actos del profesional, nunca registros: con las
    mismas fechas, la barra es la misma, registre lo que registre la persona.
  - *Salvaguardas:* `avanceDelReloj`, con una prueba de propiedad; sin «%», sin «te faltan» y sin color nuevo al vencer
    (lo vencido sigue en discontinua neutra y se escribe); sin fecha acordada no hay barra; para el lector de pantalla,
    la frase en palabras (`aria-valuetext`); no van en las filas de /pro.
  - *Descartado:* mantener la vara y escribir el ciclo como texto, y los aros: un aro al lado de datos de salud se lee
    como los anillos de actividad, que miden conducta.
- **D-2 · El rostro.** Un monograma de un solo tono neutro con las iniciales del nombre visible, donde ya se ve el
  nombre y con la regla de DL-040. La foto del profesional, en la etapa B, después de la candidata de la APK, como dato
  profesional (C3), con su alta en el inventario del 08 y su DL. La de las personas, después del piloto, con las mismas
  condiciones y el texto A2.
  - *Desafía:* la vara de las maquetas («un avatar»), las reglas de sus planos («ni avatares, ni fotos»), DL-009 y
    DL-117 D-2.
  - *Fundamento:* en una cola de a una o en una agenda, la cara se reconoce antes que el texto. Sale del nombre que el
    profesional ya ve, con el mismo tono para todos: no expone ningún dato nuevo.
  - *Salvaguardas:* `inicialesDe`, con sus casos; las iniciales en tinta neutra, nunca en el acento; decorativo para el
    lector de pantalla; nunca en solicitudes ni invitaciones a quien no tiene un vínculo vigente, ni en avisos; «Ocultar
    nombres», con una prueba que falla si aparece un nombre o una inicial. DL-138 D-3 se mantiene: sin la foto de
    Google.
  - *Descartado:* seis tonos por persona, los retratos generados por IA y decidir ahora la foto de las personas.
- **D-3 · La dirección de arte y una sola gramática de gráficos.** Inter autoalojada con cifras tabulares, y Poppins 600
  en tres momentos de marca; una sola luz (`--ahora`); marcas según el lugar de cada día, con mínimos por estado, y una
  sola forma de lo elegido; Entrenamiento, con el lenguaje de Analizar.
  - *Desafía:* la regla de la guía sobre dónde va el acento. Los enlaces de texto pasan a `--texto`, con un subrayado
    fino; el acento puede ir en el borde de una vista que filtra, solo mientras está elegida; dentro de un gráfico, los
    puntos y lo elegido van en el color de su métrica, y el acento marca solo «hoy».
  - *Fundamento:* hoy hay unos veinte elementos en acento en la primera pantalla del Resumen, y cuando todo llama la
    atención, nada la llama. Cambia dónde va un color de la interfaz, no qué se dice de la persona.
  - *Salvaguardas:* el subrayado distingue los enlaces sin depender del color (WCAG 1.4.1); los pares nuevos, en
    `contraste.test.cjs`.
  - *Descartado:* la letra y las marcas, con el acento como hoy.
- **D-4 · Pendientes por persona, en dos carriles, y el cajón «De a una».** «Te toca a vos» (revisiones, planes y
  tomas), agrupado por persona, y «Esperan respuesta» (formularios, solicitudes e invitaciones), aparte. La vista «Por
  pendiente», con exactamente el orden de DL-107, queda a un clic. «Empezar por el primero» abre el cajón, que lee el
  contexto al abrir cada cuadro, saltea sin escribir y vuelve a la cola con el lugar guardado, nunca los datos. El cajón
  no registra, no aplica ni activa: aplicar llega con D-6.
  - *Desafía:* DL-107 (una fila por persona, área y tipo, en orden fijo) y la maqueta 13.
  - *Fundamento:* hoy cada decisión es ir, resolver, recargar y volver a filtrar, y lo que espera a la persona se mezcla
    con lo que decide el profesional. El criterio sigue siendo la urgencia objetiva de las fechas
    (`compararPendientes`): las personas se ordenan por su pendiente más urgente. Los carriles separan quién tiene la
    próxima jugada, no cómo se porta nadie.
  - *Salvaguardas:* `compararPendientes` intacta, con tres pruebas de orden; se agrupa por `identityId`, nunca por
    nombre; los atajos funcionan solo con el foco adentro; el cajón va detrás de un interruptor hasta que su recaptura
    esté bien, y apagado cada verbo lleva a su destino exacto.
  - *Descartado:* solo el agrupado, sin cajón.
- **D-5 · El minigráfico, con una línea fina y el estado de cada día en la tira.** Cuando a cada día le toca menos lugar
  que el mínimo de un punto, una línea que une los días completos y se corta en los días sin registros y en los huecos;
  la tira de cobertura lleva el estado de cada día; llevan marca el último día, el elegido y los aislados; lo que cae
  fuera de escala va con una muesca en la base y su cuenta. A 90 días, la línea es la media de cada semana de BE, con su
  denominador, y los días van como puntos claros detrás.
  - *Desafía:* la guía, I.7: «No se quita ningún punto por falta de lugar: se achica la marca».
  - *Fundamento:* a 90 días no hay radio que no pise al vecino, y con los mínimos de cada estado los días menos firmes
    llevarían más tinta que los completos. Ningún día queda sin dibujar: la tira conserva un registro por día con su
    estado. No es un suavizado: es el grano semanal que BE ya tiene.
  - *Descartado:* todos los puntos, siempre, más chicos. Analizar y los gráficos de área conservan todos los puntos.
- **D-6 · La cola de revisiones y aplicar desde el cajón.** API-DSH-02, una operación nueva de solo lectura, con
  «Próxima acción pendiente» (`NEXT_ACTION_PENDING`), primera, y «Sin revisión acordada» (`ACTIVE_PLAN_WITHOUT_REVIEW`),
  última, con la definición de pendiente del dominio de revisión. Desde el cajón se aplica una revisión ya registrada,
  con la misma operación que Revisiones y el efecto escrito antes del botón. «¿Cuándo la revisás?» se pregunta en «Lo
  que decidís», antes de registrar, y al activar, con nada elegido; después de aplicar no se pregunta. «Sin revisión
  acordada» lleva «Revisar», que abre la revisión preparada con «Reprogramar revisión».
  - *Desafía:* el alcance del 2026-09-22, que dejó fuera API-DSH-02, y que solo se escriba desde la ficha. API-CAR-01 no
    cambia.
  - *Fundamento:* es la decisión más corta y la que cierra el ciclo de la North Star. Un plan activado sin próxima
    revisión hoy sale de toda cola: es el caso que más se escapa. Los textos son los que el legajo ya permite (B10-08:
    «Próxima acción pendiente»).
  - *Descartado:* los dos estados como valores nuevos de API-CAR-01 (cambiaría un contrato existente), solo la cola
    aplicando en Revisiones, y una operación aparte para fijar la próxima revisión.
- **D-7 · La persona nueva.** Con un vínculo de menos de 90 días, el período por omisión del Resumen y de Analizar
  arranca en el vínculo más antiguo de las áreas que ve el profesional, y lo dice («Desde el 3 nov, inicio del
  acompañamiento»). En cada tarjeta y en su tira, lo anterior al vínculo de esa área no se dibuja. Con uno a tres días
  con valor no se dibuja línea ni media.
  - *Desafía:* el período por omisión de 90 días.
  - *Fundamento:* una persona de tres días aparecería con 87 días «sin registros». Es un recorte rotulado del período:
    no cambia ningún valor.
  - *Salvaguarda:* antes se verifica qué devuelve la API antes del vínculo. Si el profesional viera historia previa al
    consentimiento, es una pregunta del 08.
- **D-8 · El panorama de la cartera.** API-DSH-01, una operación nueva recortada, leída por conjuntos con una sola
  pasada del PDP, con tope de 200 y los pendientes de API-CAR-01 adentro. Por persona y área trae el plan vigente, la
  última revisión y la próxima acordada a cualquier distancia; la nueva evidencia desde la revisión, solo en un área con
  una revisión vencida, próxima o sin aplicar.
  - *Desafía:* el alcance del 2026-09-22, que dejó fuera API-DSH-01, y la prudencia de B10-08 §5.
  - *Fundamento:* hoy /pro solo ve a quien tiene un pendiente: quien está al día no aparece. Son los hechos operativos
    que el 09 y B10-08 ya definen, con sus textos permitidos, sin valores de salud y sin orden por actividad.
  - *Salvaguardas:* integrar antes la lectura de la cartera por conjuntos (#222, sin integrar); decidir la marca con
    `conteosDesde`, para que /pro y la ficha digan lo mismo. Prohibido: ordenar, filtrar o resaltar por actividad,
    contar personas con o sin registro, la nueva evidencia como columna de toda la cartera y los valores de salud.
- **D-10 · El anillo del reparto declarado, opcional.** Un aro chico de tres tramos, solo cuando el profesional declaró
  los macros como proporción de las calorías, con los números escritos y sin «%». No hay otros anillos en el website.
  - *Desafía:* la nota de DL-158, DL-111 decisión 11 y el «medidor» de la vara.
  - *Fundamento:* dibuja la prescripción del profesional, no lo registrado, y no se llena hacia una meta. B10-05 §59
    habilita para el objetivo la «distribución gráfica». Con la cohorte no aparece: declara kcal y proteínas por kilo.
  - *Descartado:* una barra apilada con los mismos números, o DL-158 tal cual.
- **D-11 · La composición corporal en kg.** Una pieza nueva en Antropometría («Composición corporal»), la pregunta «¿De
  qué está hecho el cambio de peso?» en Analizar y la barra de la última toma en la tarjeta del Resumen. La columna se
  parte solo con un método de dos compartimentos (Durnin y Womersley o Faulkner); la masa muscular de Lee va en su fila,
  porque no suma el peso; un cambio de método corta las diferencias; sin «%» en el Resumen; dos colores propios,
  validados para daltonismo en los dos temas.
  - *Desafía:* nada del legajo: BE ya calcula esas masas en kg y su regla de superposición lo permite. Cambia la tarjeta
    de Antropometría del Resumen.
  - *Fundamento:* ninguna pantalla lo muestra de un vistazo, y dos ecuaciones dan hasta 3 kg de diferencia sobre la
    misma toma: por eso, un método por gráfico.
  - **D-11, modificada por Dirección el 2026-11-07 (kilos con el % al lado).** Al ver la galería de capturas de la etapa
    A, Dirección pidió: «Agregaría la evolución o la imagen de la evolución de la antropometría dentro del resumen del
    usuario. […] Y serviría también la barra de porcentaje de peso, separado en grasa, músculo y el resto. A eso me
    refiero con que hagamos buenos gráficos que resuman la información.» Eligió, por pregunta, «Kilos con el % al lado».
    Desde entonces:
    - la barra de la última toma, en la tarjeta del Resumen y en la pestaña, va en kg con el porcentaje escrito junto a
      cada parte, y el 100 % es el peso de esa toma. Reemplaza «sin «%» en el Resumen»;
    - si el método calcula el músculo, la barra es grasa, músculo y resto. Con De Rose y Guimarães (cuatro componentes),
      la grasa es la de Faulkner y el resto es lo óseo (Rocha) y lo residual (Würch), y lo dice con sus kilos; como
      DL-112 retiró De Rose y Guimarães, Faulkner y Würch para cálculos nuevos, ese caso se lee en las tomas que ya lo
      tienen, y para una toma nueva el músculo sale de Lee con perímetros. Con Lee, la
      grasa es la del método de dos compartimentos de la misma toma, el músculo es el esquelético de Lee y el resto, por
      diferencia, es lo que no es grasa ni músculo esquelético (hueso, órganos, piel y líquidos): son dos ecuaciones, y
      la barra nombra las dos;
    - si el método no calcula el músculo, la barra es grasa y libre de grasa, y el texto dice que la libre de grasa no
      es el músculo;
    - sin colores de bueno o malo; el resto tiene su color propio (`--composicion-resto`), con sus pares;
    - lo que no cambia: las columnas de la pestaña siguen partidas con un solo método de dos compartimentos y sin «%»
      (TEST-TAG-017), y Lee y los cuatro componentes siguen en su fila de «Cuánto cambió cada parte», que no suma con
      las otras. El «%» se admite en T13 en un solo lugar, el de cada parte de la barra.
    - *Partes y decisiones:* TB-51, con TA-79 a TA-84, a ratificar. Con el mismo pedido, TB-50, la evolución de las
      últimas tomas en el Resumen (cintura y pliegue abdominal, suma de 6 pliegues y peso, brazo flexionado y pliegue
      tricipital, en tres o cuatro tomas), con TA-73 a TA-78.
- **D-12 · Los indicadores del Resumen salen de las áreas del profesional.** Los cuatro por defecto, por sus áreas; lo
  que cada cuenta ya guardó manda.
  - *Fundamento:* hoy son los mismos para todos, y cada profesional mira primero lo suyo.

*La D-9 original, reabierta el 2026-11-05 y reemplazada por la D-9 nueva:* «Semana N de 5» para todos, contada desde el
vínculo durante las primeras cinco semanas, con el 5 como constante del website, y una entidad de programa después del
piloto. Queda como registro: las 5 semanas son el método de Elián, no el de BE.

*La D-9 nueva y D-13 a D-16, ratificadas por Dirección el 2026-11-05 a la noche, pregunta por pregunta, todas como se
recomendaron:*
- **D-9 nueva · Los programas de cada profesional.** Cada profesional que trabaja por programas declara los suyos en
  «Plantillas y habituales → Programas»: un nombre, cuántas semanas y, por semana, un nombre y sus hitos, cada uno con
  el acto que lo deja «Listo» (la evaluación registrada, la toma registrada, el plan activado, la revisión aplicada o
  «Lo marco yo»). Por defecto no hay ninguno. Al empezar con una persona se elige uno o ninguno, sin nada elegido. BE
  muestra «Semana N de M · hito» junto al nombre, y los hitos en «Tu semana» y entre las opciones de «¿Cuándo la
  revisás?». Cambiar un programa crea una versión nueva. En el piloto, las 5 semanas de Elián son su programa; si la
  parte no llega antes de la S1, el piloto va con revisiones semanales y sin la semana a la vista. Familia API-PRG.
  - *Desafía:* el alcance: BE no tiene programas, y hay una sola próxima revisión por Proceso.
  - *Fundamento:* así BE no le impone un calendario a nadie. Se queda lo que hacía honesta a la D-9 original: la semana
    sale de las fechas, un hito queda «Listo» solo con un acto del profesional y nunca va un aro alrededor de la cara.
    La barra sigue en la lista cerrada de D-1. Es un dato operativo del vínculo, sin categoría sensible nueva.
  - *Salvaguardas:* una prueba de propiedad (ningún registro de la persona cambia una semana ni un hito); un hito que
    pasa sin su acto se dice como un hecho del profesional («Toma prevista para la semana 5 · sin toma registrada
    todavía»), sin color nuevo; al terminar, la persona sigue con su próxima revisión y no vuelve a la cola como «Sin
    plan activo».
  - *Descartado:* un programa de BE para todos, y contar los hitos a tiempo por profesional (sería la TVCC-30 por la
    puerta de atrás, DL-135 D-8).
- **D-13 · Ver las otras áreas, si la persona lo comparte.** La persona le comparte a un profesional, desde su app, un
  resumen de solo lectura de otra área, profesional por profesional y área por área, con el mismo modelo que «Compartir
  mis hábitos» (DL-165 D-9): lista explícita, revocable, auditada y que ella ve (quién lo miró y cuándo). Qué entra lo
  fija una matriz por pertinencia, asimétrica (el paquete, §3.1): la nutricionista ve de Entrenamiento los días y las
  sesiones por semana, el tipo y la evolución de los ejercicios principales; el entrenador no ve números de Nutrición;
  las molestias no viajan nunca. En la ficha, la franja «Otras áreas · compartido por la persona», las métricas
  compartidas en Analizar y los hitos sin contenido en la Línea de tiempo; en la app, una sola pantalla «Quién ve qué».
  Familia API-RES.
  - *Se aparta del legajo:* el 08 §11 hace que cada profesional vea la porción de sus Alcances. Con el resumen, un
    profesional ve algo de un área que no lleva.
  - *Fundamento:* es la capacidad de compartición explícita que el 08 deja «para diseñar y aprobar por separado»
    (§11-bis.3 y C-11), y el 04 la prevé (RNF-SEC-006, «salvo autorización explícita»). El dato es de la persona y lo
    decide ella, con la lista de quiénes lo ven y la revocación (RNF-PRI-002). La matriz es de Dirección, por acta y
    versionada, y sin fila es no (08 §11-bis.4-bis); una ampliación no se ve hasta que la persona acepta de nuevo (C-12
    y la prueba A-5). No es un Alcance, no da escritura y el profesional no lo pide desde el escritorio (§11-bis.2). Sin
    nada compartido no hay tarjeta, candado ni aviso (§11-bis.7).
  - *Lo legal:* cambia quién ve qué. Con personas reales, después de la revisión legal (VJR-1, VJR-4 y VJR-5 del 08) y
    del gate del 08 §42; en `test`, con datos sintéticos. No frena el piloto, donde Elián lleva las dos áreas.
  - *Descartado:* un tablero de toda la persona que mezcle las áreas, compartir el plan completo, los borradores o las
    notas, y que los profesionales se compartan cosas sin la persona (para eso sigue la nota de coordinación, DL-140).
  - **D-13, ampliada por Dirección el 2026-11-07 (el plan completo, de solo lectura).** Con sus palabras: «el
    nutricionista debería poder ver el resumen y hasta la planificación, y poder dejarle comentarios al otro
    profesional». Eligió, por pregunta, «Sí, plan completo de solo lectura». Desde entonces:
    - el plan completo entra, como un segundo nivel de lo que la persona comparte («resumen» o «resumen y plan»), por
      profesional y por área, con su texto y aceptándolo de nuevo para subir de nivel. Es la versión activada vigente,
      con su objetivo y lo avanzado; los borradores, las versiones anteriores, las revisiones y las notas siguen sin
      viajar;
    - los comentarios son notas de coordinación (DL-140): pueden citar el plan compartido, sin escribir en el área del
      otro, y la persona las lee;
    - un panel «Otras áreas», al planificar y al revisar;
    - la matriz del plan completo es «todos con todos, con permiso» (Dirección, 2026-11-07, TA-87): cada área ve el plan
      de las otras dos con el nivel «resumen y plan»;
    - el profesional puede pedir ver el plan del otro, como los hábitos (DL-165 D-17): una novedad «Importante», la
      persona dice sí o no y lo cambia cuando quiere, con el reenvío a los 7 días (TA-95, TB-56);
    - **Un texto por nivel (Dirección, 2026-11-07),** que no promete lo que no existe. El de «resumen» dice que cada
      apertura queda registrada y la persona la ve. Hoy ese nivel no muestra contenido, así que nada se abre; cuando lo
      muestre, API-RES-05 tiene que registrar cada apertura como el plan (TB-29, TEST-TAG-041). **El texto de «resumen»
      no se ofrece con datos reales sin TB-29.** El de «resumen» va en la propuesta 3, que dice que la autorización del
      plan «incluye también este resumen».
    - *Partes y decisiones:* TB-52 a TB-56, con TA-85 a TA-95; TA-87 y TA-95, decididas por Dirección el 2026-11-07; las
      demás, a ratificar. La API, en la rama del #243. La revisión legal es condición antes de datos reales, no antes de
      programar.
      Con personas reales, después de la revisión legal (VJR-1, VJR-4 y VJR-5) y del gate del 08 §42.
- **D-14 · El mapa corporal, con tres capas.** En el Resumen de la ficha, a la derecha de las tarjetas: el cuerpo de
  frente y de espalda (el set de capas de Dirección) con una capa por vez, según las áreas que ve el profesional.
  Medidas: los perímetros y los pliegues de la última toma, con el cambio desde la comparable anterior, con signo y sin
  color. Trabajo: las series del período como zona principal, en un solo tono de cuatro tramos; la secundaria, rayada;
  cero, sin relleno. Molestias declaradas: lo que la persona contó en «Antes de entrenar», con su fecha y «Declarado por
  la persona», solo para quien lleva Entrenamiento. A un costado, la columna de composición; al otro, la tabla de la
  capa.
  - *Desafía:* que la figura de hoy no cuente: en un ejercicio o en una sesión dice qué zonas nombra, no cuánto
    (DL-081).
  - *Fundamento:* el 06 pide contar por zona, con el rol explícito y sin coeficientes (REG-06-179 y REG-06-183), y el 10
    deja «el mapa corporal exacto y su escala» para que los decida Dirección (B10-08/09 §39 y CAND-10-PRJ-09): la
    intensidad es la contribución observada, nunca riesgo, lesión ni calidad. Usa el lenguaje que BE ya tiene, la lámina
    y la figura de zonas.
  - *Salvaguarda:* la leyenda dice qué es el tono, no hay objetivo ni rango por zona y la tabla dice cada número. Si en
    la prueba con profesionales una zona clara se lee como una falta, la capa Trabajo pasa a barras agrupadas por zona
    (CAND-10-PRJ-04).
  - *Descartado:* un mapa de calor ponderado, la secundaria como media serie, comparar zona por zona con lo que indicaba
    el plan, y rojo, semáforo o escala de dolor en las molestias.
- **D-15 · Los cuatro derivados, con lo que BE ya registra.** Las series por zona muscular por semana (una serie por
  cada zona de su ejercicio, por rol y sin ponderar), el volumen de carga por ejercicio (por ejercicio y por semana,
  nunca sumando ejercicios), la proteína por comida del plan y la somatocarta (los tres componentes que ya se calculan,
  sin el nombre de una categoría ni un «ideal»). Cada uno, con su especificación escrita.
  - *Desafía:* nada del legajo: completa lo que el 06 pide (REG-06-178, REG-06-179 y REG-06-183) y las claves de
    API-PRJ-01 que el 09 declara y hoy responden «especificación pendiente» (DL-126).
  - *Fundamento:* son de lo que más usan los preparadores y las nutricionistas, no piden un dato nuevo y no tocan lo
    legal. Las series por zona son, además, la capa Trabajo del mapa.
- **D-16 · Los datos nuevos, por partes.** El esfuerzo de la sesión, sí: una pregunta opcional al terminar, de 0 a 10
  con palabras, que con la duración medida da la carga interna, sin derivados de riesgo ni de fatiga (familia API-ESF).
  El control semanal, para el piloto, con las preguntas mínimas revisadas por el abogado y por la validación disciplinar
  (LC-41 del plan de datos reales), sin puntaje. El peso en casa, después del piloto, cuando el profesional lo habilita
  para esa persona, como dato reportado en su propia serie (familia API-PCA). Las fotos de progreso, no por ahora, y la
  bioimpedancia, solo si un profesional la usa, cada una con su DL.
  - *Desafía:* lo que BE registra hoy. El esfuerzo es un dato de ejecución, como el de cada serie, y el legajo lo admite
    solo así (REG-06-129); el control semanal es salud y espera lo legal; el peso en casa cambia quién carga una
    medición, y pide su línea en el inventario del 08 y el texto A2.
  - *Fundamento:* el esfuerzo de la sesión es la medida de carga interna más usada en entrenamiento, y es barata. Lo
    demás suma, pero toca salud o cambia quién carga el dato.
  - *Descartado:* puntajes que sumen escalas, la relación aguda:crónica o un «riesgo de lesión», y los datos de relojes
    o del teléfono (terceros, VJR-2).

*D-17 a D-21, de la planificación, ratificadas por Dirección el 2026-11-05, por pregunta, todas como se recomendaron:*
- **D-17 · Los rangos de macros, en el plan de Nutrición.** Por día tipo y, si el profesional quiere, por comida: cada
  macro y las calorías, con un mínimo y un máximo, todos opcionales, en g o en g por kg (con el peso de la última toma,
  que se dice). En el editor, cada opción se ubica frente al rango de su comida con una franja y un punto, sin color; si
  queda afuera, se dice con palabras. «Usar lo que cubren como rango» copia el mínimo y el máximo de las opciones, solo
  cuando el profesional lo toca. El objetivo no cambia y queda como referencia general: en el editor, «Objetivo del día»
  pasa a «Objetivo general». En Analizar, cada día se ubica frente al rango de su día tipo y cada comida frente al de su
  comida. La persona no ve los rangos. Familia API-PLN.
  - *Desafía:* la nota de DL-158 y del catálogo de Analizar: «Calorías previstas del día» no se ofrece, porque sumar las
    alternativas inflaría el objetivo.
  - *Fundamento:* es el pedido de Dirección del 2026-10-09 (los macros planificados por día y por comida). El legajo
    deja abierta la forma de los macros y no prevé rangos ni los prohíbe; el rango lo escribe el profesional, porque BE
    no calcula el requerimiento (INV-06-133). El objetivo y el plan siguen siendo dos cosas con versiones propias
    (REG-06-123).
  - *Descartado:* un objetivo con un valor por día tipo: cambia el formulario, el contrato y lo que lee la app, y ata
    cada versión del objetivo a los días tipo de un plan.
- **D-18 · Los días de cada día tipo.** Cada día tipo dice a qué días de la semana aplica. Los marca el profesional; si
  la persona le comparte su agenda de Entrenamiento (D-13) o él lleva las dos áreas, BE le propone «los días con sesión»
  y él confirma. En la app, «Hoy · Día de entrenamiento», con el selector para elegir otro: nunca se elige en silencio.
  Sin días marcados, sigue como hoy.
  - *Desafía:* que hoy el día tipo sea solo un nombre, y la persona elija cada día cuál corresponde.
  - *Fundamento:* B10-05 §28 pide una «regla canónica» para mostrar el día tipo que aplica, y DL-049 sigue abierta. Con
    la regla, la persona no elige todos los días, y Analizar sabe qué rango corresponde a cada fecha.
- **D-19 · Las semanas del bloque de Entrenamiento, opcionales.** Cada semana es un microciclo, en orden desde el
  «Empieza el» de la agenda. El profesional escribe la semana 1, la copia («Copiar la semana») y la ajusta: «Ajustar la
  semana» suma lo que él dice a las cargas, las repeticiones o el RIR, y escribe valores que se ven y se cambian antes
  de guardar; no queda una regla guardada. Cada semana lleva su nombre y su propósito, libres: la descarga es una semana
  más. La app muestra la semana que toca. Familia API-PLE.
  - *Desafía:* que el microciclo no tenga orden en el tiempo (REG-06-126) y que la agenda no recorra los microciclos:
    DL-137 lo dejó como «otra decisión», y es esta.
  - *Fundamento:* es como los preparadores escriben un mes de trabajo; hoy cada semana distinta es una versión nueva. El
    legajo deja la periodización al profesional (INV-06-143) y no admite que un cálculo cambie el plan solo (B10-06): BE
    escribe solo lo que el profesional pide, cuando lo pide. La semana sale del calendario, nunca de lo que registra la
    persona. En el legajo, «progresión» sigue siendo la próxima acción de una revisión, con «Ajustar» o «Sustituir».
  - *Descartado:* una regla de progresión guardada, que BE aplique sola: el 06 deja las fórmulas de progresión fuera del
    modelo.
- **D-20 · Lo que BE ya sabe calcular, a la vista al planificar.** En Nutrición, la estimación de cada opción para las
  porciones del plan, la misma cuenta que hoy ve la persona en la app. En Entrenamiento, las series de la semana por
  zona, contadas del plan con la regla de D-15, en el cuerpo en un tono y en una tabla. Las dos dicen de dónde salen.
  Las series por zona no tienen mínimos ni un ideal, y nunca se ponen al lado de lo registrado.
  - *Desafía:* nada del legajo. Pide una lectura nueva del profesional, sin cambiar lo que lee la app (DL-152).
  - *Fundamento:* hoy la persona sabe cuánto aporta cada opción, y el profesional que la escribió no. Contar las series
    de la semana por grupo muscular es lo que más usan los preparadores para repartir el trabajo. Ninguna de las dos
    pide un dato nuevo.
- **D-21 · Descartar un borrador que la persona nunca vio.** «Descartar el borrador», con confirmación, en una operación
  nueva de cada área, con su auditoría y su evento. Solo un borrador que nunca se activó: una versión activada no se
  descarta nunca.
  - *Desafía:* que hoy ninguna operación descarte un borrador. Quien empezó desde cero no puede pasar a una plantilla, y
    un borrador viejo traba la aplicación de una revisión con «Ajustar» o «Sustituir».
  - *Fundamento:* el 05 define el borrador como una versión que «no se presenta al asesorado como plan vigente»
    (glosario, «Borrador de plan»): descartarlo no borra nada que la persona haya visto.

**Lo que se descartó.** El aro del porcentaje de grasa, el aro de la semana alrededor de la cara, los anillos del ciclo
en cada fila, la actividad de la cartera, las cuentas de lo que hizo el profesional, los seis tonos por persona, la foto
de las personas decidida ahora, los retratos generados por IA, la mancuerna de Antropometría, la fila de caras de la
celda «Personas», las cuentas y los tachados del cierre de la cola, la nueva evidencia como columna de toda la cartera y
la pregunta de la fecha después de aplicar. Varios tocaban el núcleo por la puerta de atrás.

**Trazabilidad:** RF-052, RF-053, RF-055 y RF-017; B10-08 (CAND-10-DSH-02, ADV-10-DSH-02, ADV-10-DSH-03, ADV-10-PRJ-01,
DEC-10-UX-01, DEC-10-UX-02, §5 y §9); B10-10 (§4, §7 y §11 a §13); B10-05 §59; TEST-PRJ-009. Para planificar: RF-030 y
RF-039 a RF-041; B10-05 §28; B10-06 H10-TRN-04; DL-049, DL-108, DL-109, DL-137 y DL-158.

**Pruebas.** Los oráculos TEST-TAG-001 a 032 del paquete (§6), escritos con sus trece campos antes del código de cada
parte, y las pruebas que ya existen, extendidas: T13, el contraste, la geometría del minigráfico, la prueba de términos
de la cartera, `lecturas-de-las-apk.int-spec.ts` y la guardia de trazabilidad, que suma las siete familias nuevas (PRG,
RES, PLN, PLE, ESF, PCA y RET) con esta DL.

**Lo que queda abierto:**
- ~~El sí de Dirección al alcance, las partes TB-00 a TB-48 (ACTA-DIR-034), después de la prueba de la APK 0.21. Hasta
  entonces no se programa nada.~~ Lo dio el 2026-11-05, con TB-49 (al final).
- La etapa A, en programación (#240): lo hecho y lo que falta, en la §10 del paquete. Las partes que tocan la API van en
  su rama, aparte.
- Lo legal antes de personas reales: D-13 (VJR-1, VJR-4 y VJR-5) y el control semanal de D-16 (LC-41); el alta en el
  inventario del 08 de la foto del profesional, del peso en casa y, después del piloto, de la foto de las personas.
- Cuándo se integra: cuando la escuela cierre su evaluación sobre `test`. Si no la cerró el 2026-12-04, Dirección decide
  si se integran antes las partes del piloto.
- ~~La tarjeta «Lo que contó al empezar», que WP-FORMULARIOS-RONDA-2 mandó a este paquete y que la propuesta no tiene como
  parte.~~ Es TB-49, que Dirección sumó a la etapa A con el sí al alcance.
- Las decisiones de la implementación, desde TA-01, que esperan la ratificación de Dirección.

**Los minigráficos del Resumen y DEC-10-UX-01** (nota de TB-17). DEC-10-UX-01 («Resumen ≠ análisis profundo», B10-08)
es una decisión candidata, y WP-DASHBOARD-PROFESIONAL la leyó como «ningún gráfico de las proyecciones» en el Resumen.
Los minigráficos de los indicadores (E-53 y E-54 de WP-ESCRITORIO-AMABLE, y su versión de TB-04) leen API-PRJ-01, una
proyección, desde octubre: chocan con esa lectura y nadie lo había anotado. Se sostienen porque no analizan: dibujan
las mismas filas que Analizar, sin comparar, sin tendencia ni ajuste, con su descripción en texto y una lectura por
indicador, sin la biblioteca de gráficos; el análisis (comparar, agrupar, cambiar la referencia) sigue en Analizar, a
un clic. Si Dirección consolida DEC-10-UX-01 tal como está escrita, los minigráficos pasan a ser parte del análisis y
el Resumen queda con el valor y la cobertura de cada indicador.
**La guía y el criterio, al día con D-1 a D-5** (TB-17): `docs/ux/GUIA-UX-UI.md` (I.1, I.5, I.6, I.7, I.8, II.4, II.6,
la pauta nueva II.12 «Decisiones guiadas» y V.4) y el criterio de auditoría de las maquetas, fuera del repo, con la
vara de la §6 cambiada por D-1 y D-2 y la validación del 2026-10-10 asentada.

**Condición de cierre:** Dirección da el sí al alcance; cada parte autorizada pasa la CI en `main`, con sus oráculos;
las candidatas de la APK quedan publicadas en `test` y probadas en el teléfono, con TalkBack; y en la prueba con
profesionales (TB-21) nadie lee una barra del reloj como el progreso de la persona.

**Ratificación de Dirección del 2026-11-05, del alcance.** Las 21 decisiones ya figuran arriba, ratificadas ese día: D-1
a D-12 a la tarde; la D-9 nueva y D-13 a D-16 a la noche; D-17 a D-21 por pregunta. Ese mismo día, también por pregunta,
Dirección dio el sí al alcance completo (ACTA-DIR-034): «Ratifico, arrancá la etapa A ya». Con el sí sumó a la etapa A la
tarjeta «Lo que contó al empezar» (TB-49), que WP-FORMULARIOS-RONDA-2 había dejado para este paquete (DL-165 D-8): en el
Resumen de la ficha, las respuestas que rigen de los formularios de inicio que pidió ese profesional, con su fecha y su
procedencia, de solo lectura y sin calificar. El alcance son las partes TB-00 a TB-49.
- La declaración entró a `main` el 2026-11-06 (#239, `758b4d8`), todavía con «el alcance espera el sí».
- El paquete con el sí, TB-49 y su oráculo, TEST-TAG-033, está en la rama de la etapa A (`wp-tablero-etapa-a`,
  `6ca0c13`), y entra a `main` con ella.
- La etapa A se programa en dos PR en borrador, sin integrar: #240, el website, y #243, la API.

## DL-164 — Formularios de inicio: seis tipos nuevos, preguntas condicionales y la carga que la persona confirma

**Prioridad:** alta (el formulario de inicio es el puntapié de la planificación) · **Documento:** RF-071 (04) · UC-P32 y
UC-P33 (05) · REG-06-209 a REG-06-213 (06) · 09v16.1 §22 · DL-152 · DL-137 D-7 · **Estado:** RATIFICADA 2026-11-04,
~~en implementación en~~ programada en la rama `wp-formularios-de-inicio` (`docs/paquetes/WP-FORMULARIOS-DE-INICIO.md`),
integrada en `main` el 2026-11-05 (#234, `92db513`), con su cierre (#235, `bbfe316`), y publicada en la APK
0.20.0-candidata.1. D-10 a D-15, ratificadas por Dirección el 2026-11-05

**Qué dice el legajo.** RF-071 y el 09 §22 definen la información pertinente con tres tipos de respuesta (`TEXT`,
`NUMBER`, `BOOLEAN`; WP-07 §9.3 dejó las opciones afuera), una Solicitud con dos estados (`PENDING → RESPONDED`,
REG-06-210), una respuesta siempre `SELF_REPORTED` (09 §22.7) y ocho operaciones (API-FRM-01 a 08). Responder es un acto
de la persona (UC-P33); el 09 no declara ninguna operación para que el profesional cargue respuestas.

**Qué pidió Dirección.** Dos formularios de inicio de nivel profesional (Nutrición y Entrenamiento) que se respondan
tocando, con alimentos que sí y que no, las comidas habituales de la semana y la pregunta por otro deporte; y que el
profesional pueda cargarlos desde el escritorio con la persona y que ella acepte desde la app que queden en su perfil.

**Por qué no entra tal cual.** Con tres tipos, el formulario es texto libre y el profesional no puede decidir sobre cada
comida. Ampliar `TipoDeCampoSchema` o los contratos FRM rompe a las APK instaladas, que leen FRM-02, 05, 06, 07 y 08 con
esquemas estrictos (DL-152). Y una carga del profesional como respuesta suya chocaría con 09 §22.7.

**Lo decidido** (ratificado por Dirección el 2026-11-04 junto con el paquete):
- **D-1 · Seis tipos nuevos en un contrato V2 aparte:** una opción, varias opciones, lista que se repite, tabla de
  opciones, alimentos y horarios (`contratos-formularios-v2.ts`), con la validación del servidor en el dominio
  (`validarRespuestasV2`, un issue por problema, como DL-104).
  - *Descartado:* ampliar `TipoDeCampoSchema` (la APK instalada no abriría ningún formulario) y el texto libre (camino 1
    de la propuesta, que Dirección no eligió).
- **D-2 · Preguntas condicionales:** `showIf` sobre un campo anterior. Lo que queda oculto no se responde ni se guarda
  (`FORM_ANSWER_NOT_VISIBLE`) y el obligatorio oculto no se exige.
  - *Descartado:* resolverlas solo en pantalla (el servidor guardaría lo que no se preguntó).
- **D-3 · La propuesta del profesional es una entidad aparte.** La Solicitud sigue con sus dos estados; la propuesta la
  acompaña mientras está pendiente, con su versión, y la ven solo quien la cargó y la persona.
  - *Descartado:* un tercer estado «cargada» de la Solicitud (choca con REG-06-210).
- **D-4 · Confirmar es responder.** La persona registra la respuesta (sigue `SELF_REPORTED`), y la transcripción queda
  escrita en ella: quién la cargó, cuándo, cuándo la confirmó y qué campos corrigió antes de confirmar.
  - *Descartado:* que la respuesta sea del profesional (choca con 09 §22.7 y con la autoría de la persona).
- **D-5 · Compatibilidad: la familia nueva API-FRI-01 a 08** (lo nuevo va en operaciones nuevas, DL-137 D-7). FRM-06 no
  lista las solicitudes de versiones con tipos nuevos y FRM-02, 05, 07 y 08 responden para ellas el mismo 404 que a lo
  inexistente. Las APK instaladas no cambian y `lecturas-de-las-apk.int-spec.ts` lo prueba.
  - *Descartado:* negociar por `X-BE-Capabilities` en las mismas rutas: es viable, pero cada operación tendría dos
    contratos bajo un mismo ID del 09.
- **D-6 · Lo no confirmado se borra.** Rechazar (la persona) o retirar (el profesional) borra las respuestas propuestas;
  queda solo cuándo y cómo terminó, para quien la cargó.
  - *Descartado:* conservarlas (un dato de salud que la persona no confirmó).
- **D-7 · Las plantillas, por migración que solo agrega:** FRM-NUTRICION-INICIO v1 y FRM-ENTRENAMIENTO v2, sucesora de la
  v1 (que queda histórica). El contexto de entrenamiento (DL-100) sigue con sus seis códigos, que la v2 reutiliza.
  - *Descartado:* una plantilla nueva de antecedentes de entrenamiento (dejaría dos vigentes para lo mismo).
- **D-8 · Lo legal, en un legajo aparte para el abogado**, fuera del repo público: no frena el desarrollo y sí el paso a
  datos reales (gate del 08 §42).
- **D-9 · Las comidas habituales:** las cuatro decisiones (tal cual, ajustar la porción, mejorar, cambiar) son una ayuda de
  pantalla y no se guardan; lo que queda es el habitual creado en «Mis habituales» (DL-109).

**Pruebas.** `packages/domain/src/formularios-v2.test.ts` (los tipos, las condiciones, la minimización, las correcciones y
la traducción de P0); en la API, los oráculos TEST-FRI-001 a 006 del paquete; `lecturas-de-las-apk.int-spec.ts` y
`contrato.int-spec.ts` siguen verdes.

**Decisiones de la implementación** (2026-11-05, ~~a ratificar por Dirección~~ ratificadas por Dirección el 2026-11-05):
- **D-10 · La APK instalada no deja una propuesta colgada.** Con una propuesta pendiente sobre una versión de P0, FRM-07
  responde `422 FORM_REQUEST_NOT_RESPONDABLE` (código ya declarado) y FRM-06 la da con `respondable: false`, sin cambio de
  forma; la persona la resuelve con la app nueva (FRI-04 o FRI-08).
- **D-11 · Descartar no es tratar.** API-FRI-08 (rechazar) exige la pertenencia y la versión, no el A3 ni el PDP. La
  novedad del rechazo al profesional sale solo si sigue autorizado sobre el Alcance.
- **D-12 · Lo no confirmado se borra también cuando la persona corta.** Revocar el A3 (API-CON-08) y cerrar la cuenta
  (API-ACC-P1-03) retiran en la misma transacción las propuestas pendientes de la persona: contenido en NULL y el retiro a
  su nombre, por esa operación.
- **D-13 · Cargar y responder van en fila.** FRI-06, FRI-04 y FRM-07 toman la fila de la Solicitud antes del PDP; una carga
  sobre una Solicitud recién respondida da `422 FORM_REQUEST_NOT_RESPONDABLE` en lugar de un 500.
- **D-14 · La cota de elementos sube de 1 500 a 6 000:** el contrato V2 admite cuerpos válidos de hasta 5 461 elementos
  (80 respuestas × 40 códigos de opción). Riesgo residual acotado a FRI-04, 05 y 06.
- **D-15 · Lo corregido no depende de cómo lo guarda la base:** la comparación de la transcripción ordena las claves de
  cada objeto (jsonb las reordena) y conserva el orden de los renglones, que es de la persona.

**Lo que queda abierto:** que el abogado revise el legajo legal (la confirmación de lo que carga un tercero, los datos de
salud y las incumbencias) antes de usar los formularios con personas reales.

**Condición de cierre:** la CI pasa en main, la candidata de la APK está publicada en test y el recorrido completo (cargar,
corregir, confirmar y ver la procedencia) queda en `EVIDENCIA/FORMULARIOS-DE-INICIO/`.

**Ratificación de Dirección del 2026-11-05.** Por pregunta, D-10 a D-15, las de la implementación: «Ratifico las seis».
Son la propuesta que la APK instalada no deja colgada, descartar sin el A3 ni el PDP, lo no confirmado que se borra también
cuando la persona corta, cargar y responder en fila, la cota de 6 000 elementos y lo corregido que no depende de cómo lo
guarda la base.

## DL-165 — Formularios de inicio, ronda 2: una pantalla por parte, las ayudas plegadas, los días en una tabla y una sección común de hábitos

**Prioridad:** alta (la experiencia de la persona con el formulario que arranca su plan) · **Documento:** RF-071 y
RNF-SEC-006 (04) · UC-P32 y UC-P33 (05) · REG-06-209 (06) · 08 §11, §11-bis, C-11 y C-12 · DL-164 · DL-152 · DL-122 ·
**Estado:** RATIFICADA 2026-11-05, programada en la rama `wp-formularios-ronda-2` (PR #237;
`docs/paquetes/WP-FORMULARIOS-RONDA-2.md`), ~~sin integrar~~ integrada en `main` el 2026-11-05 (`bdbf490`): FR-03 a
FR-10; FR-01 y FR-02, ese mismo día, con #236 (`3231364`). FR-10, la sección común de hábitos, pasó del diseño a
programado el mismo día (§4 y §7 del paquete). Publicada en la APK 0.21.0-candidata.1, con su cierre (#238, `b91dc3f`).
D-10 a D-13, ratificadas por Dirección el 2026-11-05. **Ronda 2.1 (2026-11-06; §8 del paquete):** D-15 y D-17 nuevas de
Dirección, que reemplazan a las anteriores; D-14, D-16 y D-18, ratificadas por Dirección el 2026-11-06; D-19, ~~a
ratificar~~ ratificada el 2026-11-06; D-20 a D-28 (las de la ronda 2.1), ~~a ratificar~~ ratificadas el 2026-11-06.
Programada en la rama `wp-habitos-formulario-aparte` (#241), ~~sin integrar~~ integrada en `main` el 2026-11-06
(`67d7f61`) y publicada en la APK 0.22.0-candidata.1, con su cierre (#242, `47522b8`). **D-29 (2026-11-06)**, nueva de
Dirección y ratificada el mismo día: desde Entrenamiento, «Antes de entrenar» llega completo. Programada en la rama
`wp-entrenamiento-pedido-completo` (#244), ~~sin integrar~~ integrada en `main` el 2026-11-06 (`33dcad9`)

**Qué dice el legajo.**
- Una versión de plantilla no se cambia (REG-06-209): lo que cambia una pregunta es una versión nueva.
- La APK instalada lee con esquemas estrictos, y lo que ya lee no cambia de forma (DL-152; DL-164 D-5).
- Cada profesional ve la porción de sus Alcances: «el profesional la obtiene únicamente si la unión de sus Alcances
  autorizados la habilita» (08 §11, principio rector y nota 2); Nutrición no obtiene lo de Entrenamiento «salvo
  autorización explícita» (04 RNF-SEC-006).
- El 08 dejó «cualquier compartición excepcional […] como capacidad futura que requeriría diseño propio» (C-11), y una
  ampliación de categoría exige una aceptación nueva del titular (C-12).

**Qué pidió Dirección** (la prueba del 2026-11-05 en la APK 0.20.0-candidata.1 y en el escritorio,
`EVIDENCIA/FORMULARIOS-DE-INICIO/LEEME.md`, «Resultados»): «es lo mismo pero cambia la experiencia de la persona». Un solo
desplazamiento agobia; las ayudas ensucian la pantalla; los ejemplos sí, sobre todo en las respuestas de texto; no avisar
cuánto demora; hay días de mañana y días de tarde, y los días por semana pueden no coincidir con los elegidos; otra
actividad con su día y su horario; el embarazo, sin elegir; una sección de hábitos para todos los que ven el historial; y
las respuestas a mano en el escritorio y en la Línea de tiempo.

**Por qué no entra tal cual.**
- Las preguntas nuevas (el renglón con varias opciones, el tope desde una tabla) y «pedida por defecto» cambian la forma
  de la definición: una APK 0.20 que las leyera no abriría el formulario.
- La regla «no más días que los marcados» relaciona dos preguntas: el contrato V2 validaba cada una por separado.
- La sección común de hábitos haría que un profesional vea algo que la persona respondió para otra área: es lo que el 08
  no deja sin una autorización explícita.

**Lo decidido** (ratificado por Dirección el 2026-11-05, pregunta por pregunta, sobre la propuesta del paquete):
- **D-1 · Una pantalla por parte**, en la app y en «Cargar con la persona»: «Parte N de 6», «Anterior», «Siguiente» y un
  repaso antes de enviar. Si falta una obligatoria, se avisa al pasar de parte y se deja seguir y volver.
  - *Fundamento:* las mismas preguntas en tandas cortas agobian menos, y la persona sabe cuánto le falta.
  - *Descartado:* un solo desplazamiento con un índice de partes arriba.
- **D-2 · Las ayudas, plegadas:** el «para qué» detrás de «¿Para qué?»; «declarado por vos», una vez al empezar; «Quitar
  respuesta» en vez de «tocá de nuevo», solo con algo elegido en una pregunta opcional; los ejemplos como texto de muestra
  en las respuestas de texto; TalkBack sigue leyéndolo todo.
  - *Fundamento:* el texto está, pero no tapa las preguntas; cada pregunta sigue diciendo para qué se pide el dato
    (minimización).
- **D-3 · Sin los minutos.** «Parte 1 de 6» dice cuánto falta.
  - *Fundamento:* un tiempo estimado se lee como una promesa, y cada persona tarda distinto.
- **D-4 · El embarazo, sin elegir al pedir y no obligatorio**, en los dos formularios; cada pregunta dice si viene pedida
  por defecto. En Entrenamiento, la pregunta de las indicaciones médicas suma «un embarazo o un parto reciente» como
  ejemplo.
  - *Fundamento:* se le pedía a todas las personas, y su importancia es muy particular. La minimización es del
    profesional (09:1528): la plantilla le sugiere no pedirla, y él la suma cuando corresponde.
  - *Descartado:* sacarla de los dos formularios.
- **D-5 · Los días y el horario, en una tabla:** una fila por día y una opción por fila (Temprano, Mañana, Mediodía,
  Tarde, Noche, Varía o No puedo); reemplaza a `trn_dias_posibles` y `trn_franja`. `trn_dias_por_semana` no puede pasar
  de los días marcados: es una regla del dominio y de la API, y la app la avisa antes de enviar.
  - *Fundamento:* hay días de mañana y días de tarde; con la tabla, el entrenador ubica cada sesión sin traducir un texto.
  - *Descartado:* la opción «Mixto», con un texto que la persona completa.
- **D-6 · Otra actividad, con sus días:** cada renglón de «Contame cuáles» suma «Qué días» (varios) y «En qué momento»,
  con un subtipo nuevo de varias opciones dentro del renglón. La APK que no lo conoce no lo ve.
  - *Fundamento:* el plan pone las sesiones lejos de los días más exigentes.
  - *Descartado:* «Días por semana», sin decir cuáles.
- **D-7 · Quedan las 20 obligatorias de «Cómo comés hoy»** (Dirección eligió distinto de la propuesta, que bajaba a 8).
  Al pedir, la web las muestra más claras; en «Cargar con la persona», más visibles.
  - *Fundamento:* en la prueba, el problema fue que no se notaban, no que fueran muchas.
- **D-8 · Las solicitudes, a la vista:** «Cargar con la persona» arriba, junto al estado; «Pedir información» en el
  Resumen de cada área con formulario; la Línea de tiempo suma los formularios (pedido, respondido, cargado, confirmado o
  rechazado).
  - *Fundamento:* las respuestas solo se veían entrando por «Más» → «Pedir información» → «Solicitudes».
  - La Línea de tiempo le muestra a cada profesional solo las solicitudes que pidió él, en sus Alcances permitidos: la
    regla de FRI-03 (solo los dos actores de la Solicitud) y de la matriz del 08 §11.
- **D-9 · Una sección común de hábitos, ya** (Dirección eligió distinto de la propuesta, que la dejaba para el legajo
  legal y el tablero). Entran solo hábitos: el sueño y los horarios, la actividad del día, el deporte en la semana y el
  estrés. La salud (medicación, condiciones, embarazo) queda en cada área. La ven los profesionales de la persona solo si
  ella activa en su app «Compartir mis hábitos con mis profesionales», con la lista de quiénes los ven, y la puede
  retirar. Sin activarla, cada profesional ve solo lo de su formulario.
  - **Se aparta del legajo:** el 08 §11 hace que cada área vea solo lo suyo. Con la autorización, un profesional ve
    hábitos que la persona contó para otra área.
  - *Fundamento:*
    - el 04 lo prevé: RNF-SEC-006 separa los dominios «salvo autorización explícita», y esta lo es: del titular y aparte
      de B2;
    - el dato es de la persona (08 §7, principio 1) y lo decide ella, con la lista de quiénes lo ven y la revocación a
      futuro (RNF-PRI-002);
    - la pertinencia se respeta por categoría (08 §11-bis): el sueño, los horarios, la actividad, el deporte y el estrés
      cambian el plan de las dos áreas, y lo que no es pertinente para las dos (la salud) queda afuera;
    - es la «compartición excepcional» que el 08 dejó para un «diseño propio» (C-11), y la autorización es la aceptación
      nueva que pide una ampliación (C-12), con la lista explícita de profesionales;
    - sin la autorización no cambia nada: es el default seguro del 08 §11-bis.4.
  - *Lo legal:* cambia quién ve qué. Las preguntas para el abogado van al legajo legal, fuera del repo público. Con
    personas reales, solo después de esa revisión (VJR-1, VJR-4 y VJR-5 del 08: el perfil no sanitario, el
    consentimiento por categoría y el paso de información entre los profesionales de una persona) y del gate del 08 §42.
    En `test`, con datos sintéticos.
  - *Diseño:* FR-10, en el paquete (§4): qué preguntas, dónde vive el dato, la autorización y sus operaciones, qué ve cada
    profesional y qué pasa al retirarla. Dirección lo revisó el 2026-11-05 y quedó **programado** el mismo día, con la
    familia API-HBT (D-14) y las decisiones D-14 a D-19.

**Decisiones de la implementación** (2026-11-05). D-10 a D-13: **ratificadas por Dirección el 2026-11-05**. De las del
FR-10, D-14, D-16 y D-18: **ratificadas por Dirección el 2026-11-06**; D-15 y D-17: **reemplazadas ese día por las nuevas
de Dirección**, con sus palabras; D-19: ~~**a ratificar**~~ **ratificada por Dirección el 2026-11-06**, tal como está
programada.
- **D-10 · El formato 3 y la capacidad `forms-format-3`** (FR-08; ratificada por Dirección el 2026-11-05). Lo que la APK 0.20 no lee (el subcampo de varias
  opciones de un renglón, el ejemplo de un subcampo de texto y lo que suman FR-06 y FR-07) va en versiones de formato 3.
  Se entregan solo a un cliente que declara `forms-format-3` en `X-BE-Capabilities`, como los objetivos por serie de
  DL-122: para los demás, FRI-02 no las lista y FRI-01 y FRI-03 a 08 responden el 404 de lo inexistente (el motivo real,
  `CLIENT_CAPABILITY_REQUIRED`, queda en la auditoría); FRM tampoco las sirve. La declaran el website, que se despliega con
  la API, y la APK nueva, que las dibuja.
  - *Descartado:* una tercera familia de operaciones (duplicaría las ocho FRI por un subtipo) y entregarle a la 0.20 la
    versión sin lo que no lee (dos contratos bajo el mismo ID: lo que DL-164 D-5 descartó para FRM).
  - *Consecuencia:* lo que se pida de los dos formularios desde que esto esté en `test` lo responde la APK nueva (FR-11),
    o se carga con la persona desde el escritorio. Lo pedido antes sigue en su versión, y la 0.20 lo responde como hoy.
- **D-11 · La regla de los días es una propiedad del número, no un caso especial** (FR-07; ratificada por Dirección el 2026-11-05). Un número puede tomar su tope
  de una tabla anterior (`maxFromMatrix`: la tabla y las columnas que no cuentan, como «No puedo»), y `validarRespuestasV2`
  lo rechaza con `FORM_ANSWER_MORE_THAN_MARKED` en el número. Lo aplican igual la API (FRI-04, 05 y 06), la app y la web,
  que además dicen junto al número cuánto admite («Hasta 4, por lo que marcaste en…»). Si la tabla no se respondió no hay
  tope, y un número fuera de sus límites dice solo eso.
  - *Descartado:* escribir la regla para `trn_dias_por_semana` en el código (otra plantilla no la podría usar, y la
    plantilla no diría que la tiene).
- **D-12 · Las versiones nuevas, y cómo se leyó cada decisión en ellas** (FR-06; ratificada por Dirección el 2026-11-05).
  FRM-NUTRICION-INICIO v2 y FRM-ENTRENAMIENTO v3, de formato 3, por la migración
  `20261105120000_formularios_ronda_2_plantillas`, que solo agrega; las de DL-164 quedan históricas y su migración no
  cambia. Con FR-10, las dos suman la parte «Tus hábitos» en esa misma migración, que no había corrido en ningún ambiente
  (D-15). Lo que se interpretó:
  - «pedida por defecto» es `requestedByDefault`, que va solo cuando es `false`: sin la propiedad, la pregunta viene pedida;
  - la pregunta de las indicaciones médicas es `trn_salud_supervision` («¿Algún médico te dijo que solo hagas actividad
    física con supervisión médica?»), que suma «Por ejemplo, por un embarazo o un parto reciente.»;
  - en el renglón de otra actividad, «Qué días» reemplaza a «Días por semana» (eran el mismo dato) y «En qué momento» tiene
    las opciones de la tabla salvo «No puedo»;
  - D-2 en la plantilla: en «Cómo comés hoy» v2, los ejemplos de las comidas pasan de la ayuda de la pregunta al texto de
    muestra de «Qué comés» y «Cuánto»;
  - las «20 obligatorias» de D-7 son 22 en la plantilla (21, y la de las alergias, que aparece solo si hay alergia), y
    quedan todas.
- **D-13 · Los formularios en la Línea de tiempo son de quien los pidió** (FR-09; ratificada por Dirección el 2026-11-05). Cinco tipos de hecho nuevos en
  API-DSH-04 (`FORM_REQUESTED`, `FORM_RESPONDED`, `FORM_LOADED`, `FORM_CONFIRMED` y `FORM_REJECTED`) y un origen
  (`FORM_REQUEST`, la Solicitud). Los ve solo el profesional que pidió el formulario, en sus Alcances permitidos: la regla
  de API-FRI-03, que deja ver una Solicitud solo a sus dos actores. Cada hecho dice qué pasó, cuándo y quién lo hizo
  (pedir y cargar, el profesional; responder, confirmar y rechazar, la persona), con cuántas preguntas se pidieron y
  cuántas se respondieron, quién cargó lo confirmado y si se corrigió algo antes de confirmar; nunca lo respondido, que
  se lee en la solicitud (el enlace «Ver en Información · Solicitudes» la abre). Un rechazo dice que lo cargado se borró
  (DL-164 D-6), sin contarlo. Son hitos, pero no de la planificación: no cambian lo que se le indica a nadie.
  - *Descartado:* mostrarlos a todo el equipo de la persona (otro profesional vería qué se le preguntó y cuándo, que es
    del vínculo de quien preguntó; con D-9, eso lo decide la persona) y leerlos de la bitácora de eventos de formularios
    (las filas ya tienen sus instantes; la bitácora es para la auditoría).
- **D-14 · La familia es API-HBT, no API-HAB** (FR-10; **ratificada por Dirección el 2026-11-06**). El diseño nombraba API-HAB-01 a 05, pero HAB ya es
  «Mis habituales» de entrenamiento (DL-109) y un ID repetido es lo que DL-116 prohíbe: la guardia de trazabilidad
  (`scripts/trazabilidad-de-operaciones.test.cjs`) lo frenaba. Las rutas y lo que hace cada operación son las del diseño;
  HBT queda declarada como familia de BE con esta DL.
- **D-15 (nueva, decidida por Dirección el 2026-11-06) · «Tus hábitos», un formulario aparte.** Reemplaza a la D-15
  anterior, que ponía la parte dentro de las dos versiones de área (así quedaron, y siguen, «Cómo comés hoy» v2 y «Antes de
  entrenar» v3). En palabras de Dirección: «Puede estar en un formulario separado que sea de hábitos, que puedan enviar
  ambos profesionales. Por ejemplo, inicia hoy el nutricionista y le envía el formulario de nutrición y hábitos, y en 3
  meses el entrenador comienza y le envía el formulario de entrenamiento y el de hábitos si es que quiere actualizarlo, y si
  no ya lo tiene disponible. O, por ejemplo, pasan 6 meses más y algún profesional quiere reenviarle el formulario de
  hábitos para saber si todo sigue igual.»
  - «Tus hábitos» es una plantilla propia, de formato 3, con las seis preguntas de §4.1: FRM-HABITOS v2, porque FRM-HABITOS
    ya existía en P0. La pide y la vuelve a pedir cualquier profesional con el vínculo vigente, en su área.
  - Las de área salen en versiones nuevas sin esa parte, «Cómo comés hoy» v3 y «Antes de entrenar» v4, por una migración
    que solo agrega. Las v2 y v3 ya corrieron en `test` y no se tocan: sus Solicitudes siguen andando y siguen sumando
    hábitos al responderse.
  - La regla de FRI-04 queda general: cualquier versión que tenga las preguntas de hábitos agrega una versión de los
    hábitos.
  - Al pedir un formulario de área, el cajón muestra «Sumar «Tus hábitos»» (ratificado el mismo día): marcada si este
    profesional no ve hábitos de la persona (ni de una respuesta suya ni compartidos, HBT-05) o si los que ve tienen más de
    3 meses; sin marcar, con su fecha, si son recientes. Nunca puede revelar que la persona contó sus hábitos a otro
    profesional: se decide solo con lo que este profesional ya puede ver. Con la casilla marcada, las dos solicitudes van en
    un paso, y si una falla se dice cuál.
  - *Programado:* FR-12 y FR-13 (§8 del paquete), con D-20 a D-22.
- **D-16 · La versión que agrega un formulario, y «Mis hábitos»** (FR-10; **ratificada por Dirección el 2026-11-06**: «lo
  respondido reemplaza lo vigente»). Lo que el formulario preguntó de
  la parte (lo pedido en la Solicitud) reemplaza lo vigente, y lo que la persona dejó sin responder sale; lo que no
  preguntó queda como estaba (`habitosDespuesDeUnFormulario`). Cada formulario respondido o confirmado agrega una versión,
  aunque no cambie nada: es lo que la persona confirmó ese día. Rectificar una respuesta (FRI-05) no cambia los hábitos:
  lo vigente puede ser más nuevo que ese formulario. «Mis hábitos» (API-HBT-02) no exige ninguna pregunta, pide la vigente
  que se vio (409 si entró otra) y valida con las reglas de V2.
  - *Descartado:* guardar solo lo respondido en cada formulario (un formulario que pidió dos preguntas borraría las otras
    cuatro) y que una rectificación pise lo vigente.
- **D-17 (nueva, decidida por Dirección el 2026-11-06) · La persona siempre decide, y el profesional puede pedir.**
  Reemplaza a la D-17 anterior (la lista explícita por componente de vínculo, con el «no» que no se volvía a preguntar): el
  mecanismo de la lista sigue (D-26), pero el «no» deja de ser definitivo. En palabras de Dirección: «Debería tener la opción
  siempre de poder cambiar su opinión y darle acceso, ya que es parte del beneficio al profesional. Tiene que entender la
  persona que es importante brindar ese acceso... obvio, siempre que quiera. El profesional puede reenviar la solicitud de
  acceso y que a la persona le llegue como importante... igualmente, siempre, indiscutiblemente, el acceso de sus datos a
  terceros es su decisión... nunca una obligación.»
  - La persona siempre puede cambiar de opinión, desde «Mis hábitos»: sumar o sacar a cualquier profesional en cualquier
    momento («Cambiar con quiénes»; sumar a alguien que dijo «no» funciona, y una prueba lo fija).
  - El profesional tiene «Pedir acceso a sus hábitos», en la tarjeta «Sus hábitos» de Información, para cuando la persona
    no se los comparte. Es una operación nueva de la familia HBT, y a la persona le llega como novedad destacada como
    importante, con aviso push. El push sigue siendo genérico, sin datos de salud (DL-133).
  - La novedad dice quién pide, para qué le sirve («le ayuda a armar un plan que entre en tu semana», o lo que corresponda
    al área) y que es su decisión. «Sí, que los vea» y «No, por ahora» tienen el mismo peso: sin presión, sin «recomendado»
    y sin culpa.
  - Un límite para que no sea insistente: una solicitud pendiente por vez por profesional, y reenviar recién a los 7 días
    de la última. Va como decisión nueva, ~~a ratificar~~ ratificada el 2026-11-06 (D-24).
  - Ya no va la repregunta automática al actualizar los hábitos.
  - *Programado:* FR-14 y FR-15 (§8 del paquete), con D-23 a D-27.
- **D-18 · «¿Sigue igual?»** (FR-10; **ratificada por Dirección el 2026-11-06**, solo en el teléfono de la persona; desde la
  ronda 2.1 vale también para «Tus hábitos» aparte, que trae la misma parte). En el teléfono de la persona: una solicitud nueva (sin respuesta, sin
  nada cargado y sin borrador recuperado) cuya versión trae la parte abre con lo vigente de lo que pide, y la parte dice
  «Ya lo respondiste el <fecha>: ¿sigue igual?». En la web, «Cargar con la persona» no precarga nada de los hábitos, salvo
  que ese profesional ya los reciba (API-HBT-05): «Sus hábitos, como los compartió el <fecha>: preguntale si siguen
  igual.». Así, un profesional nunca ve por esta vía lo que la persona respondió en el formulario de otra área.
- **D-19 · El acto, el corte y la pregunta** (FR-10; ~~**sigue a ratificar**~~ **ratificada por Dirección el 2026-11-06**,
  tal como está programada). El texto es una versión propia del catálogo
  (`habitos-compartidos-2026-11-propuesta`, tipo `HABITOS_COMPARTIDOS`), marcada como propuesta pendiente de validación
  jurídica, como `EVIDENCIA_VISUAL` en DL-125; no hay interruptor de configuración. Compartir pide el A3 y la versión
  vigente del texto (409 CONSENT_VERSION_STALE, como CON-02); retirar no pide el A3, porque siempre se puede. Revocar el A3
  no la retira, pero la suspende: el PDP niega HBT-05, como todo lo demás, hasta que vuelva a estar. Cerrar la cuenta la
  retira. Un retiro queda antes o después de cada lectura, nunca en el medio: un cerrojo por persona, compartido para leer
  y exclusivo para escribir. Cada lectura de HBT-05 registra las tres decisiones del PDP. La pregunta por un profesional
  nuevo va en «Mis hábitos» y, solo cuando hay algo que preguntar, en una tarjeta de Inicio.
  - *Límite:* compartir pide al menos un profesional. Si hoy nadie los recibe (todos terminaron su vínculo), «No, por
    ahora» no se ofrece: la persona puede sumar al nuevo o dejar de compartir.

**Decisiones de la ronda 2.1** (2026-11-06; WP-FORMULARIOS-RONDA-2 §8, FR-12 a FR-15). D-20 a D-28: ~~**a ratificar**~~
**ratificadas por Dirección el 2026-11-06, en bloque**.
- **D-20 · La regla general de FRI-04** (FR-12; ratificada el 2026-11-06). Una versión «tiene las preguntas de hábitos» si trae la parte
  con el código `tus_habitos` (`traeLaParteDeHabitos`): hoy, «Cómo comés hoy» v2, «Antes de entrenar» v3 y «Tus hábitos»
  v2. Responderla o confirmarla agrega una versión de los hábitos, con D-16; no hizo falta cambiar FRI-04, que ya miraba la
  parte y no la plantilla. FRM-HABITOS v1 (P0) no la trae: sus preguntas son otras (`horas_de_sueno` sin límites, el nivel
  de actividad en texto, `fuma`), y responderla no cambia los hábitos.
  - *Descartado:* reconocer las plantillas por su clave (una versión nueva de cualquier plantilla con la parte no sumaría
    hábitos).
- **D-21 · Las tres versiones nuevas** (FR-12; ratificada el 2026-11-06). En la migración `20261106120000_formularios_ronda_2_1_plantillas`,
  generada desde el dominio (las dos anteriores salen iguales, byte por byte):
  - «Tus hábitos», FRM-HABITOS v2: sucede a la v1 de P0, sin área propia (como la v1), con `SECCION_DE_HABITOS` campo por
    campo como su única parte. Cinco obligatorias en la plantilla, cuatro a la vista (la lista del deporte, detrás del «Sí»).
  - «Cómo comés hoy» v3 y «Antes de entrenar» v4: la v2 y la v3 sin la parte. Seis partes cada una; 19 obligatorias en
    Nutrición (18 a la vista) y 18 en Entrenamiento. D-7 sigue: las obligatorias que se fueron están en «Tus hábitos».
  - «¿En qué momento del día solés entrenar?» (`nut_hora_de_entrenamiento`) se abría con el «Sí» de la parte común. Sin la
    parte queda a la vista, opcional, y suma la opción «No entreno»: así se distingue «no entreno» de «no respondí».
  - *Descartado:* dejar la pregunta con una condición que apunta a otra plantilla (no se vería nunca) y sacarla de Nutrición
    (es de ese área: qué comer antes y después de entrenar).
- **D-22 · La sugerencia al pedir** (FR-13; ratificada el 2026-11-06). La decide `sugerenciaDeSumarHabitos` con lo que devuelve
  API-HBT-07, que sale solo de lo que este profesional ya puede ver: sus Solicitudes con la parte que pidieron alguna
  pregunta de la parte, en las áreas que el PDP le permite hoy, y lo que la persona le comparte (HBT-05). Nunca mira las
  Solicitudes de otro profesional.
  - «Más de 3 meses» es de calendario: del 6 de agosto al 6 de noviembre todavía no; un instante después, sí.
  - Si espera una Solicitud suya con la parte, la casilla no se marca y lo dice («Ya le pediste sus hábitos el …: esperan su
    respuesta.»): pedirla otra vez no le suma nada a la persona.
  - Las dos solicitudes van en un paso, primero la de área y después «Tus hábitos», en la misma área, con todas sus preguntas
    y las obligatorias que sugiere la plantilla, y el «para qué» «Que tu plan entre en tu semana». Cada una con su clave.
    Si falla la de área no se manda la otra; si falla la de hábitos, se dice que la de área quedó; si el resultado es
    incierto, se reintenta con la misma clave y, si sigue, se pide mirar «Solicitudes» antes de repetir.
  - Si API-HBT-07 da el 404 de lo inexistente, la casilla no aparece; mientras se lee o si falla, aparece sin marcar y sin
    motivo: no se afirma lo que no se sabe ni se manda lo que el profesional no eligió.
  - *Descartado:* decidirlo en el website con FRM-04 (tendría que conocer cada versión y su parte, y la regla viviría en dos
    lugares).
- **D-23 · «Pedir acceso a sus hábitos»** (FR-14; ratificada el 2026-11-06). Operaciones nuevas API-HBT-06 a 09 (las cuatro que lee la
  0.21 no cambian). El pedido sale de un área en la que el profesional la acompaña con el acceso vigente (la del Resumen del
  que llega o, si no, la primera de las suyas, y lo dice); el PDP decide esa área.
  - La novedad es un tipo nuevo, `HABITS_ACCESS_REQUESTED`, con la vista `MY_HABITS` y el pedido como referencia. La APK
    0.22 la destaca por su tipo (`esNovedadImportante`): un campo nuevo en `NovedadSchema` dejaría sin leer el centro a las
    APK instaladas. El texto: «‹Nombre›, de ‹Área›, te pide ver tus hábitos. ‹Para qué le sirve›. Es tu decisión: lo respondés
    en «Mis hábitos».» El push, «Tenés una novedad.», como siempre.
  - El profesional sabe si los recibe (como con HBT-05) y si su último pedido espera o ya se respondió, **nunca qué
    respondió** la persona: «Le pediste acceso el …». No recibe una novedad cuando ella responde (sigue siendo una idea,
    §6).
  - *Descartado:* reusar la pregunta por un profesional nuevo (no la puede iniciar el profesional) y un campo «importante» en
    la novedad.
- **D-24 · El límite para que no sea insistente** (FR-14; pedido por Dirección como decisión nueva, ratificada el 2026-11-06). Una
  pendiente por vez por profesional y persona (un índice parcial en la base), y volver a pedir recién a los 7 días del
  último pedido, esté pendiente o respondido. Pedir de nuevo con uno pendiente lo reemplaza (`REEMPLAZADO`): sigue habiendo
  uno solo, y a la persona le llega la novedad otra vez. Antes de los 7 días, 422 `HABITS_ACCESS_REQUEST_TOO_SOON` con
  desde cuándo; si ya los recibe, 422 `HABITS_ALREADY_SHARED`.
  - *Descartado:* que el pendiente venza solo (la persona dejaría de verlo sin haber decidido nada) y contar los 7 días
    desde la respuesta (un «no» rápido habilitaría a pedir antes).
- **D-25 · La respuesta de la persona** (FR-14; ratificada el 2026-11-06). «Sí, que los vea» es compartir: pide el A3 y el texto
  vigente del acto, como API-HBT-03, y la app siempre muestra el texto antes de «Acepto y comparto».
  - Con la autorización activa, suma a quien pidió y nadie más cambia.
  - Sin compartir todavía (nunca o retirada), la activa solo para quien pidió, y los demás quedan como «No los ve»: la
    persona respondió un pedido, no eligió a nadie más, y no se le pregunta por ellos. Los suma cuando quiera.
  - «No, por ahora» solo resuelve el pedido: no cambia la autorización ni pide el A3 (decir que no siempre se puede).
  - Sumarlo desde «Mis hábitos» (API-HBT-03, también desde la 0.21) da por aceptado su pedido.
  - Un pedido de un vínculo en pausa no se muestra mientras dure; con el vínculo terminado ya no se responde (422
    `HABITS_RECIPIENT_NOT_AVAILABLE`).
- **D-26 · Lo que queda del mecanismo anterior** (FR-14 y FR-15; ratificada el 2026-11-06). La lista explícita por componente de vínculo
  (lo que era la D-17 anterior) sigue como mecanismo: la base y API-HBT-05 no cambian. Lo que cambia es el «no»: ya no es
  definitivo, porque la persona lo cambia cuando quiere y el profesional puede pedir.
  - No hay repregunta automática: actualizar los hábitos (un formulario o «Mis hábitos») no hace aparecer ninguna pregunta
    por quienes no los ven. Una prueba de la APK lo fija.
  - La pregunta por un profesional que empieza a acompañarla después sigue (D-19), salvo que ese profesional ya le haya
    pedido acceso: el pedido la reemplaza, para no preguntar dos veces lo mismo. En Inicio va primero el pedido.
- **D-27 · En la APK 0.22** (FR-15; ratificada el 2026-11-06).
  - «Importante» se dice con la palabra y el ícono, y TalkBack lo lee antes del título: no depende solo del color.
  - «Sí, que los vea» y «No, por ahora» son el mismo tipo de botón, uno al lado del otro. Si todavía no comparte y tiene
    otros profesionales, el «Sí» avisa «Solo ‹Nombre› los va a ver.».
  - Un formulario de una sola parte («Tus hábitos») no dice «Parte 1 de 1»: el título de la parte ya dice qué se responde. El
    repaso sigue (D-1). La 0.21 sí lo dice.
  - Un 409 del «Sí» puede venir del pedido o de la autorización: tiene su propio texto («El pedido o lo que compartís cambió
    mientras respondías…») y se vuelve a leer.
- **D-28 · La 0.21 y el texto del acto** (FR-14 y FR-15; ratificada el 2026-11-06). La 0.21 recibe la novedad y la muestra con su texto,
  sin destacarla; al abrirla se queda en Novedades. No hizo falta ocultársela: la puede responder sumándolo en «Mis
  hábitos», y eso cierra el pedido (D-25). El texto del acto («Compartir mis hábitos con mis profesionales») no cambia: pedir
  acceso no cambia lo que la autorización permite, y un texto nuevo obligaría a aceptar de nuevo.

**Decisión del 2026-11-06 sobre el pedido desde Entrenamiento.** D-29: **ratificada por Dirección el 2026-11-06**.
- **D-29 · Desde Entrenamiento, «Antes de entrenar» llega completo** (ratificada por Dirección el 2026-11-06, por pregunta:
  «Que venga completo»). Desde el Resumen de Entrenamiento («Abrir Entrenamiento» → «Pedir información») y desde su Plan,
  el cajón precarga «Antes de entrenar» en su versión vigente (v4) con todas sus preguntas marcadas y, requeridas, las que
  sugiere la plantilla: lo mismo que al pedirlo desde «Más», y como llega «Cómo comés hoy» desde Nutrición. El embarazo
  sigue sin venir pedido (D-4). El «para qué» («Planificar tu entrenamiento») y el área siguen precargados, y el
  profesional desmarca lo que no quiera antes de enviar: la minimización sigue siendo suya (09:1528).
  - *Fundamento:* la precarga de DL-100 (PF-02, CA-FOR-06, el «contexto de entrenamiento») traía solo seis preguntas, de
    cuando el formulario tenía seis. En la v4 dejaba afuera, entre otras, la tabla «¿Qué días y en qué momento podés?»: el
    entrenador no sabía qué días ni en qué momento puede la persona, y el tope de D-5 (los días por semana no pasan de los
    marcados) no actuaba, porque sin la tabla respondida no hay tope (D-11).
  - *Qué cambia:* solo el website (`apps/web/src/app/pro/advisees/forms/pedir.tsx`; se retira `precargaDeEntrenamiento`).
    El aviso del cajón dice «Viniste desde Entrenamiento: el formulario y el «para qué» ya están elegidos. Podés cambiarlos
    antes de enviar.», el paso 2 suma «Vienen todas elegidas: desmarcá las que no necesites.», y la ayuda «Qué se le pide a
    la persona» del Resumen nombra «Antes de entrenar» y sus partes.
  - *Qué no cambia:* la API, FRM-03 y lo que leen las APK instaladas. Una Solicitud con la v4 completa es la misma que se
    pide desde «Más», y la APK 0.22 la responde como hoy. `CONTEXTO_DE_ENTRENAMIENTO` conserva la clave y los seis
    códigos de la v1: las versiones siguientes los conservan, sus respuestas se siguen leyendo y citando, y las pruebas de
    la API y las lecturas congeladas de las APK anteriores al contrato V2 los siguen usando.
  - *Descartado:* seguir con las seis y marcar la tabla a mano, como decía la guía de la prueba de la 0.22
    (`EVIDENCIA/FORMULARIOS-RONDA-2/LEEME.md`): la precarga sería una lista aparte que hay que revisar con cada versión, y
    el profesional tendría que saber qué falta.
  - *Pruebas:* `apps/web/test/formulario-de-inicio.test.mjs` (lo marcado desde Entrenamiento es lo de «Más», con la tabla
    y los días por semana requeridos, y el tope actúa; con las seis, no había tope) y `plantillas-de-inicio.int-spec.ts`
    (FRM-03 acepta la v4 completa en Entrenamiento y FRI-02 la lista con eso).

**Pruebas** (las suma cada parte): la lógica de las partes y las reglas nuevas en el dominio; la APK y la web en sus
pruebas de lógica pura; la API en `formularios-ronda-2.int-spec.ts`, `formularios-de-inicio.int-spec.ts` y
`plantillas-de-inicio.int-spec.ts`; lo que lee la 0.20 en `lecturas-de-las-apk.int-spec.ts`. FR-10 suma
`habitos-de-la-persona.test.ts` (dominio: la parte, D-16, la precarga, la autorización, el texto y los contratos), la
integración con PostgreSQL en `habitos-de-la-persona.int-spec.ts` (el agregado de FRI-04, «Mis hábitos», el 404 sin
autorización y fuera de la lista, el corte al retirar, al pausar y al terminar el vínculo, el profesional nuevo que no se
suma solo, el cierre de la cuenta y lo que la base rechaza), `habitos-en-el-telefono.test.ts` (APK) y
`sus-habitos.test.mjs` (website). La ronda 2.1 suma, en el dominio, las versiones nuevas, la regla general, la sugerencia,
los tres meses, el límite, el «Sí» a un pedido y la novedad (`plantillas-de-inicio.test.ts`, `habitos-de-la-persona.test.ts`);
en la integración con PostgreSQL, «Tus hábitos» aparte en cada área, las de la ronda 2 pedidas antes que siguen sumando, lo
que sabe el profesional sin ver lo de otro, pedir acceso con su novedad, su límite y su reemplazo, la respuesta con y sin
compartir, sin el A3, en pausa y con el vínculo terminado, y lo que la base rechaza (`habitos-de-la-persona.int-spec.ts`), la
semilla (`plantillas-de-inicio.int-spec.ts`), el contrato de HBT-06 a 09 (`contrato.int-spec.ts`) y lo que lee la 0.21
(`lecturas-de-las-apk.int-spec.ts`: «Tus hábitos» aparte, la novedad nueva y «Mis hábitos» con un pedido esperando); en el
website, `sumar-habitos.test.mjs` y `sus-habitos.test.mjs`; en la APK, `habitos-en-el-telefono.test.ts` y
`novedades-en-el-telefono.test.ts`.

**Lo que queda abierto:** ~~la ratificación de D-19 y de D-20 a D-28 (la ronda 2.1); la candidata 0.22, sus lecturas
congeladas y~~ la prueba de la 0.22 en el teléfono, con TalkBack (FR-16): la 0.22.0-candidata.1 está publicada y lo que
lee, congelado (#242); la revisión legal del texto del acto, de D-9 y de D-17 nueva (el pedido de acceso) antes de
personas reales, y el gate del 08 §42.

**Condición de cierre:** la CI pasa en main, la candidata está publicada en `test` y el recorrido (las partes, el repaso,
la tabla de días, otra actividad, la Línea de tiempo y, de FR-10, «Mis hábitos», compartir, la pregunta por un profesional
nuevo, retirar, «¿Sigue igual?» y «Sus hábitos» en el escritorio) queda en la evidencia. De la ronda 2.1: «Tus hábitos»
aparte, «Sumar «Tus hábitos»» al pedir, «Pedir acceso a sus hábitos», la novedad importante y las dos respuestas, en la
prueba de la 0.22.

**Ratificación de Dirección del 2026-11-06.** Por pregunta, sobre la ronda 2 y la 2.1:
- **D-14, D-16 y D-18,** como están escritas: la familia API-HBT, lo respondido que reemplaza lo vigente y «¿Sigue igual?».
- **D-15 y D-17 nuevas,** con las palabras de Dirección que están arriba: «Tus hábitos» como formulario aparte, y la
  persona que siempre decide mientras el profesional puede pedir acceso.
- **D-19, tal como está programada.** Dirección eligió «Retirar también pide confirmar», y es lo que ya hace la app:
  «Dejar de compartir» pregunta «¿Dejás de compartir tus hábitos?» y retira con «Sí, dejar de compartir». Retirar no pide
  volver a aceptar el texto del acto ni el A3 (API-HBT-04), porque siempre se puede.
- **D-20 a D-28,** en bloque.
- **D-29,** como ya estaba escrita («Que venga completo»), integrada en `main` el 2026-11-06 (#244, `33dcad9`).

## DL-166 — La APK más simple: acciones claras primero, Perfil en lugar de «Información» y el descanso automático

**Prioridad:** alta (la experiencia de la persona en toda la APK) · **Documento:** TEST-PRJ-009 · RNF-ACC-001 y B10-10
(§9) · 08 §33 · 10-B04 · B10-06 §57 · REG-06-130 y 131 · DL-117 · DL-124 · DL-122 · DL-152 · DL-160 ·
`WP-ENTRENAMIENTO-SERIES.md` §7.3 y §7.4 · PA-02 · **Estado:** DECIDIDA 2026-11-07 por Dirección · etapas 1 y 2
(solo app, AV-01 a AV-14, AV-17 y AV-18) integradas en `main` el 2026-11-07 (#247, `64508a8`) y publicadas en la APK
0.23.0-candidata.1 el 2026-11-08 y, con el arreglo del cierre al empezar un entrenamiento (#250), en la
0.23.0-candidata.2 el 2026-11-11, la «latest» que ofrece el website; la etapa 3 (AV-15 y AV-19) y la prueba en el
teléfono (AV-16), pendientes
(`docs/paquetes/WP-APP-VUELTA-DE-ROSCA.md`). PV-1 a PV-12, ratificadas por Dirección el 2026-11-07. PV-13, elegida por
el continuador el mismo día y a ratificar. Las partes AV-01 a AV-19 esperan el sí de Dirección. De las decisiones de la
implementación, AVD-1 y AVD-3 (con la alternativa) y AVD-5 y AVD-8 (como se recomendaba) fueron ratificadas por
Dirección el 2026-11-07. AVD-2, AVD-4, AVD-6, AVD-7 y AVD-9 están a ratificar.

**Qué dice lo vigente.**
- La barra tiene cinco destinos, el quinto es «Información», y la cabecera lleva el menú auxiliar y el avatar, que abre
  Cuenta (DL-117).
- Guardar una serie no inicia un descanso (§7.3). El descanso empieza con «Iniciar descanso», el aro es solo apoyo
  visual y no lo termina, y no hay cierre automático (§7.4). Para empezar la serie siguiente con un descanso corriendo,
  la persona usa la acción compuesta «Finalizar descanso e iniciar la serie N».
- Durante la sesión, la barra es la cápsula flotante de siempre (PA-02).
- Los eventos de tiempo (API-TIE-01 a 03) tienen una forma estricta, y las APK instaladas la validan entera (DL-152).

**Qué pidió Dirección** (2026-11-07, sobre la página de maquetas «App más simple»): «Las pantallas deben llevar a
acciones claras, y recién en esas acciones el desarrollo o más texto (…) bien segmentado, con información clara, y si es
necesario más información, un desplegable». Para el descanso: «las configuraciones así tienen que ser contextuales».

**Lo decidido** (ratificado por Dirección el 2026-11-07):
- **PV-1 · Perfil reemplaza a «Información»** y absorbe Cuenta y el menú. Vínculos pasa a Perfil, «Tu historial» a
  Entrenamiento y los registros nutricionales a Nutrición. La cabecera queda con la marca y Novedades.
- **PV-2 · Las comidas del día, como fichas en Inicio.** «La que sigue» es la primera sin registrar en el orden del
  plan, nunca por la hora. *Enmendada por DL-170 (2026-11-11), AV2-D1 paso 1: la siguiente a la última registrada hoy.*
- **PV-3 · «Quién ve qué», en esta vuelta:** es solo de lectura, usa operaciones que ya existen y sus textos se revisan
  contra 10-B04.
- **PV-4 · La regla de los desplegables:** se pliega lo que explica y nunca lo que hace falta para decidir (estado,
  fecha, quién y si se puede responder). Está en la GUIA-UX-UI, III.7.
- **PV-5 · «Tu actividad» en Inicio, un solo número** en 30 días. El desglose va en «Tu historial». *Reemplazada por DL-170 (2026-11-11), AV2-D2: realizadas y no realizadas por separado.*
- **PV-6 · Una marca de pendientes en Perfil** (Dirección eligió distinto de la recomendación). Es un punto sin número
  que desaparece cuando la persona responde o dice que no: negarse vale igual.
- **El ícono de «Mis hábitos»:** un reloj envuelto por una flecha circular.
- **PV-7 · El descanso arranca solo al guardar la serie.** La barra llega al 100 % en el descanso recomendado por el
  entrenador. El bloque va debajo del ejercicio y arriba de las series.
  - *Fundamento:* guardar la serie es un acto de la persona, así que el descanso que arranca con ella no pide ningún dato
    nuevo.
- **El engranaje, contextual,** junto al bloque del descanso, con tres ajustes:
  - el descanso, automático o manual;
  - al 100 %, la serie siguiente: «La inicio yo» (de fábrica) o «Arranca sola» (**PV-8**). «Arranca sola» queda guardada
    como automática y pide un campo nuevo en los eventos de tiempo, en el servidor y en la base;
  - vibrar al 100 %, también con el teléfono bloqueado, con un aviso programado y su permiso (**PV-9**; Dirección eligió
    distinto de la recomendación). El permiso se pide en contexto, y el aviso no nombra el ejercicio.

  Los valores de fábrica son descanso automático, «La inicio yo» y vibrar encendido, también con el teléfono bloqueado.
- **PV-10 · Los ajustes del descanso se guardan en el teléfono**, como la apariencia.
- **PV-11 · En la sesión, la fila fija de acciones va apilada sobre la navegación,** también fija y opaca. La fila tiene
  Pausar o Reanudar, la acción del momento y Siguiente ejercicio. Nada flota.
- **PV-12 · «Empezar serie N», con un descanso corriendo, lo termina y arranca la serie en un toque.** Los dos tiempos se
  guardan en el mismo instante. Es la acción compuesta que ya existía, en su lugar nuevo.

**Las decisiones de la implementación ratificadas** (Dirección, 2026-11-07; §6 del paquete):
- **AVD-1 · «Eligió no responder»** (con la alternativa). Hoy una solicitud de formulario solo puede estar sin
  responder o respondida, y PV-6 necesita que la persona pueda decir que no. Se decidió un estado nuevo de la
  solicitud, que el profesional ve. Son una operación y un estado nuevos, con servidor y base, y van en la etapa del
  servidor junto a AV-15 (AV-19). Respetan las lecturas congeladas y la capacidad de cliente. Para el profesional se dice
  sin juicio: es un hecho, no una falta.
  - *Descartado:* guardarlo solo en el teléfono, sin que el profesional lo sepa.
- **AVD-3 · El descanso automático, solo entre series del mismo ejercicio** (con la alternativa). Tras la última serie
  de un ejercicio, no arranca. Destildar una serie con su descanso corriendo lo termina.
- **AVD-5 · La vibración con el teléfono bloqueado, con un aviso común y sin alarma exacta.** La demora se mide en el
  teléfono de Dirección.
- **AVD-8 · El permiso de avisos se pide en el primer descanso,** porque «Vibrar» viene encendido de fábrica.

**A ratificar.**
- **PV-13 · La sesión con letra grande.** La eligió el continuador porque es reversible. Con letra ×1,3 o más, la
  navegación pasa a dos filas debajo de la fila de acciones, sin excepción a PV-11. La alternativa es esconder la
  navegación durante la sesión, que es una excepción a PV-11.
- **AVD-2, AVD-4, AVD-6 y AVD-7,** con la recomendación del paquete: los 30 días en «Tu historial», la acción del medio
  de la fila fija, el campo opcional de los eventos y «Arranca sola» solo con la app viva. *AVD-2, reemplazada por DL-170 (2026-11-11), AV2-D2.*
- **AVD-9, nueva** (sale de AVD-1): la persona puede responder después de haber dicho que no, mientras la solicitud siga
  abierta, y decir que no queda en la historia de la solicitud.

**Qué modifica.**
- **`WP-ENTRENAMIENTO-SERIES.md` §7.3 y §7.4.**
  - Con el ajuste automático (el de fábrica), guardar una serie inicia el descanso, solo entre series del mismo
    ejercicio (AVD-3).
  - Con «Arranca sola», el descanso se cierra solo al 100 %, y queda marcado como automático.
  - La barra reemplaza al aro, y con «La inicio yo» llegar al 100 % no termina nada.
  - El texto de §7.4 queda como registro histórico, con una nota que apunta acá.
- **DL-117 y PA-02:** el quinto destino, la cabecera y, durante la sesión, la forma de la barra. Las cinco raíces, su
  orden y las reglas de Atrás no cambian.
- **La guía:** suma III.7, la regla de los desplegables.
- **Las solicitudes de formulario** (con AVD-1): a sin responder y respondida se suma «Eligió no responder». «No
  responder es una opción» pasa de texto a acto de la persona, y queda registrado.

**Cómo se respeta el legajo.**
- Cada dato de Inicio, de Perfil y de «Quién ve qué» se lee con la misma operación y el mismo permiso que en su módulo.
  Ninguna de esas pantallas escribe.
- Ningún número califica (TEST-PRJ-009): «Tu actividad» es una cuenta, y el tiempo del descanso se informa sin juzgar
  la diferencia con el recomendado.
- Con «Arranca sola», el inicio automático de la serie queda distinguido del que marcó la persona, para que el tiempo no
  se presente como una decisión suya.
- Nunca se cierra nada a la hora de reabrir (DL-124): si la app no está viva al 100 %, no arranca nada sola.
- El campo nuevo de los eventos y el estado nuevo de la solicitud viajan solo con una capacidad declarada (DL-122), así
  que las APK 0.20, 0.21 y 0.22 leen lo de siempre (DL-152). Para ellas, una solicitud en la que la persona eligió no
  responder sigue como pendiente.
- «Eligió no responder» no califica (TEST-PRJ-009): el profesional lo ve como un hecho, sin color de alerta.

**Pruebas** (las suma cada parte, §4 del paquete): en la APK, las pruebas de lógica pura de la navegación, la marca,
«Quién ve qué», «la que sigue», la corrida y los avisos; en el dominio, el contrato de los eventos y `calcularTiempos`
con un fin automático, y el estado nuevo de la solicitud con su transición; en la integración con PostgreSQL, el campo
y el estado con y sin la capacidad, y `lecturas-de-las-apk.int-spec.ts`. Los oráculos son TEST-AVR-001 a 033, en
`WP-APP-VUELTA-DE-ROSCA-ORACULOS.md`, que se escribe al programar.

**Lo que queda abierto:** el sí de Dirección a las partes; PV-13, AVD-2, AVD-4, AVD-6, AVD-7 y AVD-9; la revisión de los dos íconos nuevos a
18, 20 y 24 px; TalkBack y la vibración con la pantalla apagada en un teléfono real.

**Avance (2026-11-07):** con el sí de Dirección a lo que es solo de app, las etapas 1 y 2 (AV-01 a AV-14, AV-17 y AV-18)
quedaron programadas en la rama `wp-app-vuelta-de-rosca` (PR #247, en borrador, sin integrar), con los oráculos
TEST-AVR de esas partes (`WP-APP-VUELTA-DE-ROSCA-ORACULOS.md`), verificados con mutación. Los dos íconos nuevos se
revisaron a 18, 20 y 24 dp (`EVIDENCIA/APP-VUELTA-DE-ROSCA/iconos/`). Las decisiones técnicas AVT-01 a AVT-16 están en
el §6.1 del paquete, a ratificar. Faltan la etapa 3 (AV-15 y AV-19, con servidor), la candidata y AV-16.

**Avance (2026-11-11):** el cierre de la 0.23.0-candidata.1 (#249) congeló lo que lee, escribió TEST-AVR-034 a 036 y la
guía de la prueba en el teléfono. La .1 se cerraba al empezar o continuar un entrenamiento, porque la fila fija de la
sesión se volvía a dibujar sin fin. El arreglo, solo de la app, se integró con #250 el 2026-11-08, y la
0.23.0-candidata.2 se publicó el 2026-11-11 como la «latest» que ofrece el website. Lee las mismas operaciones que la .1
(DL-152). La prueba en el teléfono (AV-16, TEST-AVR-036) se hace con la .2.

**Condición de cierre:** la CI pasa en `main`, la candidata está publicada en `test`, sus lecturas quedan congeladas, y el
recorrido queda en `EVIDENCIA/APP-VUELTA-DE-ROSCA/LEEME.md`: Perfil, Inicio, «Quién ve qué», la cuenta nueva, la letra
grande y la sesión con su descanso. La prueba en el teléfono queda escrita como hecha o como pendiente.

## DL-167 — Los editores del profesional: crear con un asistente de cuadros y presets, editar en una estación de trabajo

**Prioridad:** alta (cómo planifica cada profesional en el website) · **Documento:** RF-030 y RF-039 a RF-041 ·
UC-P10, UC-P11, UC-P15 y UC-P16, con UC-I04 · UC-P32 · REG-06-119 y REG-06-120 · REG-06-123 e INV-06-133 · REG-06-126
e INV-06-143 · REG-06-145 · B10-05 · B10-06 · B10-10 · DL-091 · DL-108 · DL-109 · DL-119 · DL-122 · DL-131 · DL-137 D-7 ·
DL-145 · DL-148 · DL-152 · DL-161 · DL-163 (D-17 a D-21; TB-38, TB-39, TB-43, TB-46 y TB-47) · DL-168 · DL-169 (UF-00) ·
DL-170 · DL-171 · **Estado:** DECIDIDA por Dirección el 2026-11-11 y **APROBADA el 2026-11-12** (00:30, Buenos Aires),
con la página de maquetas v3 entera · la etapa 1 se programa desde el 2026-11-12
(`docs/paquetes/WP-EDITORES-PROFESIONAL.md`, ED-00 a ED-76). **Ratificadas el 2026-11-11**, sobre el juicio del paquete
V3: DJ-1, DJ-2, DJ-4 a DJ-11 y DJ-13 a DJ-16 (DJ-12, reemplazada), ED-D5 (por DJ-4), ED-D7 (por DJ-5), ED-D9, ED-D10 y
ED-D12. **Decididas el 2026-11-12, como se recomendaban:** ED-D1 a ED-D4, ED-D6, ED-D8, ED-D11 y ED-D13 a ED-D16 y, de
la fuerza, ED-D17 a ED-D21. **Ratificadas el 2026-11-12:** DJ-3 y las demás recomendaciones de Claude del 2026-11-11
(R1 a R13 de la página de maquetas).

**Qué dice lo vigente.**
- Los editores de Entrenamiento y de Nutrición son una página larga: el marco del área, la barra de la versión, la
  estructura y lo elegido, uno debajo del otro.
  - La agenda mide 2,7 pantallas, la prescripción de un ejercicio 2,2 y la receta 2,9.
  - Pedir información, con un formulario elegido, 10,2.
- Un borrador no se descarta desde el website, aunque la API ya lo hace (TB-47).
- Lo que impide activar aparece después de abrir la confirmación, y la limitación de la app de la persona aparece al
  final.
- Crear una receta obliga a salir del plan y volver con cuatro clics.
- El editor de Nutrición no muestra cuánto aporta cada opción (D-20 está ratificada, sin programar).
- Los avisos de un formulario se calculan solo al enviar.
- Un enlace interno no avisa de los cambios sin guardar.
- El website dice «asesorado» donde la app dice «persona», y una descripción de plantilla muestra códigos internos
  («DL-165, ronda 2.1»).
- Lo que destapó la revisión del paquete V3, confirmado en el código: el autoguardado vuelve a intentar cada 4 s ante
  un error que no se arregla solo; una respuesta perdida puede terminar en un conflicto falso; activar con un 409 da un
  error genérico; «Analizar» llama «declarado» a un RIR que pudo venir del plan; los habituales siguen con 16 KB; y el
  editor de recetas y las plantillas no avisan al salir con cambios.
- El website es mate (GUIA II.2), y BE no estima la repetición máxima (09v10:356; ver DL-171).

**Qué pidió Dirección** (2026-11-11):
- Sobre la auditoría de UX de los editores, «todo el rediseño antes de congelar la app el 25/11».
- Que los editores sean «aptos para cualquiera, con las funciones de un profesional de alto nivel», con «menos scroll»,
  y que «cada pantalla lleva a acciones claras».
- Como dirección de diseño: «hacé intuitiva la creación de planes, que sean pequeñas pantallas o cuadros cuando aparece
  mucha información, que sea un flujo de pantallas y cuadros para tomar decisiones, y que la carga de presets sea fácil
  de usar e intuitiva».
- El mismo día, el paquete V3 de ChatGPT (los editores y una vertical de fuerza) y, sobre el juicio de Claude a ese
  paquete, las decisiones DJ-1 a DJ-16.
- El vidrio del website, en este paquete (DL-170: «El vidrio del website va en WP-EDITORES-PROFESIONAL»).

**Lo decidido** (Dirección, 2026-11-11):
- **Crear es un asistente por pasos:** una decisión por paso, en cuadros, con «Paso N de 7». Se puede volver sin perder
  nada, y el borrador se guarda entre pasos.
  - En Entrenamiento: punto de partida, estructura, ejercicios, prescripción con un preset, días, revisar y activar.
  - En Nutrición: punto de partida, objetivo con un reparto, tipos de día, comidas, opciones y alimentos con totales al
    instante, revisar y activar.
- **Editar es una estación de tres zonas:** la estructura, lo elegido y el contexto, con la barra de comandos fija y
  cada zona con su desplazamiento. Es la Alternativa B de la auditoría.
- **Mucha información va en un cuadro enfocado,** con un solo botón principal: el detalle de una serie, una receta, los
  buscadores y «Antes de activar».
- **Los presets son de primera clase:** una galería con vista previa, «De BE» y «Tuyos», que se aplican con un clic y
  se ajustan después; y «Guardar como preset».
- **Simple por defecto, potente cuando hace falta.**

**Las ratificaciones del 2026-11-11, sobre el juicio del paquete V3** (§6.2 del paquete):
- **DJ-1:** Epley v1 como el método de BE para estimar la repetición máxima, en esta actualización (DL-171).
- **Las fuentes de la estimación:** la serie que observa el profesional; las series que escribió la persona; y su uso
  para planificar: el profesional elige un % y BE sugiere los kilos, con el redondeo a la vista, que él confirma. Nunca
  hay carga automática. Reemplaza la recomendación DJ-12 del juicio.
- **DJ-2:** la app nueva guarda qué escribió la persona y qué vino del plan, en la APK de esta actualización (ED-70).
  Las series de antes quedan fuera del cálculo.
- **DJ-4:** el rango del día en Nutrición, «el día va de X a Y kcal según lo que elija», con «Sin dato» si falta, sin
  una opción elegida y solo para el profesional (ED-34; reemplaza ED-D5).
- **DJ-5:** la app de la persona deja de bloquear la activación: es un aviso (ED-08; reemplaza ED-D7).
- **DJ-6:** una sola entrada fija, «Revisar y activar…», que abre «Antes de activar»: valida al abrirse, lleva a cada
  cosa por corregir y deja «Activar la versión de [área]» apagado, con su motivo, hasta resolverlas. «Guardar ahora»,
  fijo y secundario junto al estado. El borrador se numera («Versión 9 · en preparación») (ED-07 y ED-15).
- **DJ-7:** sin % de macros antes del 25/11; los repartos, en gramos (ED-30 y ED-D2).
- **DJ-8:** al aplicar un preset, las cargas se conservan y se marcan para revisar, con vista previa cuando el preset
  pisa valores o cambia la cantidad de series (ED-11).
- **DJ-9 a DJ-16, con la recomendación del juicio:** antes del 25/11, solo el arreglo del conflicto falso (ED-61);
  «Guardado» sin hora después de recargar; «Guardar como preset» dice antes qué receta no entra; el tipo de serie,
  después; la historia empieza con el profesional actual (RF-025); registrar fuera del plan u otro deporte, fuera; y de
  los pedidos, solo el aviso de pendiente.
- **ED-D10 y ED-D12,** reescritas como recomendó el juicio (§6.1 del paquete). **ED-D9** («persona»), aprobada antes.
- **El vidrio,** también en el website del profesional, con la línea de la APK (ED-18).
- **Se suman como P0** los seis defectos que destapó V3 (ED-60 a ED-65).

**La aprobación del 2026-11-12** (Dirección, 00:30, Buenos Aires): la página de maquetas v3 entera.
- El alcance de las 53 partes y las maquetas v3: se programa por etapas (§8 del paquete), desde la etapa 1.
- Las ED-D, como se recomendaban, incluidas las de la fuerza (ED-D17 a ED-D21).
- Las recomendaciones de Claude del 2026-11-11 (R1 a R13 de la página), ratificadas. Sobre R3, el RIR obligatorio de
  0 a 2 en la serie observada: «de acuerdo con lo del RIR, aclarémoselo a los profesionales nomás». El website del
  profesional explica la regla en tres lugares y la persona no ve nada de esto en la v1 (DL-171).

**Lo que desafía o modifica.**
- **TB-38 y TEST-TAG-025** (ratificadas el 2026-11-05), por DJ-4: el profesional ve el rango del día. La prueba de TB-39
  pasa de «las opciones nunca se suman como un total del día» a «las alternativas de una comida nunca se suman entre sí;
  el rango del día suma el mínimo y el máximo de cada comida». «Analizar» y DL-158 no cambian.
- **La regla «un borrador no tiene número»** (`packages/domain/src/versiones-de-plan.ts`), por DJ-6: el borrador es
  «Versión N · en preparación», con N = las activadas más uno.
- **El 409 CLIENT_CAPABILITY_REQUIRED al activar** (DL-122), por DJ-5: activar deja de esperar que la persona haya
  abierto una app con la capacidad. La entrega a un cliente sin ella sigue retenida.
- **DL-161,** por DJ-2: la serie ejecutada suma un campo opcional, la procedencia por campo (ED-70). La
  0.23.0-candidata.2 no lee una ejecución registrada con él: es el caso que DL-161 ya declaró.
- **El límite de los habituales** (API-HAB-04 y 05, API-HAN-04 y 05) pasa de 16 KB a 700 KB, como en DL-168 (ED-64).
- **La métrica del RIR de «Analizar»** cambia de nombre y de explicación (ED-63).
- **El texto `noSePudoReintento` de `COPY_GUARDADO`** («… o con «Guardar cambios»») pasa a nombrar «Reintentar», la
  acción que tiene al lado, por DJ-6 (ED-03). La etapa 1 lo había pasado a «Guardar ahora», que hace lo mismo; lo
  corrigió la revisión adversaria del 2026-11-12. **La barra dice cada fallo de DL-168 con su texto**
  (`falloEnLaBarra`), también el del autoguardado: sin respuesta, «No pudimos guardar los cambios. Tus cambios siguen
  acá. Reintentá.»; demasiado grande, «No se pudo guardar: es demasiado grande. Tus cambios siguen acá.»; el rechazo,
  «No se pudo guardar: no se aceptó el cambio. Tus cambios siguen acá.». Sin respuesta, ya no hay un segundo aviso igual
  debajo de la barra.
- **GUIA II.2, «Superficies mates»,** por el vidrio del website (ED-18).
- **Los presets de BE son contenido nuevo de BE** (ED-D2): esquemas sin datos de la persona (estructuras, prescripciones
  sin cargas y estructuras del día), sin repartos en % (DJ-7). Ningún ejercicio ni alimento elegido por BE, porque la
  periodización y la elección son del profesional (INV-06-143).
- **Las familias HAB y HAN suman operaciones** (API-HAB-06 a 08 y API-HAN-06 a 08) para la prescripción habitual y el
  reparto habitual, en gramos: DL-109 se extiende acá.
- **`leerNumero` no cambia** (DL-091). Si se aprueba ED-D8, una función nueva lee «2.400» como 2400 solo en los campos
  enteros.
- **La estimación de fuerza** y lo que enmienda del legajo (09v10:356, 06:5431, REG-06-182 y DL-126): DL-171.

**Cómo se respeta el legajo.**
- Versión privada → revisar → activar con confirmación, e historial (UC-I04). «Revisar» no juzga la calidad.
- «¿Cuándo la revisás?», con «Sin fecha por ahora», no cambia (REG-06-145, TB-15).
- BE no calcula el requerimiento (INV-06-133) ni escribe por su cuenta: un preset, la progresión o el escalado escriben
  solo cuando el profesional los toca, con vista previa y sin una regla guardada.
- Un hueco no es un cero. Nada califica (TEST-PRJ-009): ni «cumplimiento», ni «adherencia», ni «racha», ni colores que
  juzguen.
- Lo que lee la APK no cambia sin una decisión (DL-152, con la enmienda de DL-169: cuenta solo la última distribuida).
  La única excepción es la procedencia por campo (ED-70), que decidió Dirección. Lo nuevo va en operaciones nuevas
  (DL-137 D-7), y las que suma este paquete son solo del profesional.
- La regla de B10-06 queda: el plan nace de un objetivo vigente, y el objetivo, de una evaluación.
- La estimación de fuerza sigue DL-171: nunca desde la prescripción, nunca como marca y nunca para la persona.

**Pruebas:** TEST-EDP-001 a 067 y, del método, RM-01 a RM-43, en `WP-EDITORES-PROFESIONAL-ORACULOS.md`, que se escribe
al programar y empieza con la definición de terminado de diez puntos. Cada negativa, con su mutación. Las 73 tareas de
`flujos-de-planificacion.mjs` se miden antes y después con el mismo script (§7 del paquete), y las nuevas (AC, BC y AF),
aparte.

**Recomendaciones de Claude del 2026-11-11, ratificadas por Dirección el 2026-11-12** (con el criterio que Dirección
delegó: «salvo una decisión crítica, hacé lo que recomiendes»):
- **DJ-3:** se aplica la regla de Dirección del 8/11, registrada en DL-170: «se celebra un acto, nunca un número». En la
  v1 la estimación es solo del profesional (ED-D21), así que la app no celebra nada de fuerza, y el ejemplo del juicio
  («Primera vez con 82,5 kg × 5») queda descartado. Si una etapa posterior muestra algo a la persona, se celebra el acto
  (por ejemplo, «Registraste las 4 series»), nunca la carga ni la estimación.
- **Los redespliegues:** `render.yaml` reconstruye la API con cualquier cambio en `packages/domain/**`. Lo que no
  altera lo que la API acepta o devuelve (funciones que solo usa el website: textos, estados de guardado, cálculos de
  pantalla) no necesita ventana; lo que cambia su conducta (rutas, migraciones, validaciones, el contrato de ED-70) va
  en la ventana del vie 20. La IP del operador solo importa cuando hay una carga directa en la base de `test`, y se pide
  después del último merge del día: no hacen falta ventanas fijas por ella (§8 del paquete).
- **El orden de integración:** WP-USO-FINAL (DL-169), después WP-APP-VUELTA-2 (DL-170) y después este paquete (DL-167 y
  DL-171), para que el índice de este documento no choque. UF-06 y UF-11, de WP-USO-FINAL, entran antes que la API de
  fuerza (ED-72 y ED-74), o en la misma ventana.
- **El vidrio del website (ED-18)** es una hoja: si no da el contraste medido en el peor punto, el website queda mate.
- **Los presets de BE de Entrenamiento son siete:** tres estructuras («Cuerpo entero · 3 días», «Torso / Piernas ·
  4 días» y «Empuje / Tirón / Piernas · 6 días») y cuatro prescripciones («Hipertrofia 4×8-12 · RIR 2 · 90 s», «Fuerza
  5×5 · RIR 2 · 3 min», «Resistencia 3×15 · RIR 3 · 45 s» y «Técnica 3×8 · RIR 4»). Sigue valiendo ED-D2.
- **La historia de una persona** empieza «desde el inicio del acompañamiento» (RF-025, DJ-14).
- Las de la fuerza (el RIR de la serie observada, el rótulo, el interruptor de la evolución y lo que viaja con el plan),
  en DL-171.

**La etapa 1, programada el 2026-11-12** (rama `wp-editores-profesional`, PR #251, en borrador; §8 del paquete):
- en el website, ED-01 a ED-07, ED-60 a ED-63 y ED-65; en el dominio, ED-71 (Epley v1, DL-171). Cada parte va en su
  commit, con sus oráculos (TEST-EDP-002 a 009, 047 a 050 y 052; RM-01 a RM-35 y RM-43) y sus mutaciones;
- nada de lo que la API acepta o devuelve cambia: se integra sin ventana (R1);
- las decisiones que tomó Claude al programarla, EDT-01 a EDT-10, están en §6.3 del paquete, a ratificar por Dirección.
  Entre ellas, EDT-04: el detalle técnico de un guardado que falla muestra el código del error, plegado
  (10-B01:1146-1189 dice que no se muestra). Y EDT-10: lo que también devuelve la API y dice «asesorado» cambia con
  ED-08.

**Lo que queda abierto:**
- ~~el sí de Dirección a las partes (ED-00 a ED-76) y a las maquetas corregidas~~: dado el 2026-11-12 (arriba);
- EDT-01 a EDT-10 (§6.3 del paquete), a ratificar por Dirección;
- ~~DJ-3, las recomendaciones de Claude del 2026-11-11 y las ED-D que faltaban~~: decididas y ratificadas el
  2026-11-12;
- la validación de los presets de BE (ED-D2), antes de publicarlos;
- la ventana de redespliegue de la API, el vie 20, para lo que cambia su conducta: ED-08, ED-13, ED-64, ED-70, ED-72,
  ED-74 y API-PLN-01 a 03;
- la candidata del 25/11 con ED-70, armada junto con UF-01 (WP-USO-FINAL) y el vidrio de la APK (WP-APP-VUELTA-2);
- ~~DL-169 todavía no está en `main`~~: integrada con #253 (`549f41e3`) y traída a esta rama. DL-170 sigue en #255:
  este paquete la cita, así que se integra antes que él;
- **ED-50** (P2): el texto de la declaración, «−10 % de carga», choca con la guardia de Entrenamiento, que solo admite
  «% RM». Recomendación de Claude del 2026-11-11, ratificada por Dirección el 2026-11-12: cuando se programe, el texto
  es «Bajar las cargas un 10 %», y la guardia admite «% de la carga» además de «% RM» (bajar una carga es una
  indicación, no una calificación). Queda abierto solo hasta que se programe ED-50.
- ~~El arreglo del límite de 16 KB por pedido (B28), en otro carril~~: resuelto por DL-168 (#252 y #254).

**Condición de cierre:**
- la CI pasa en `main` con las partes integradas;
- la corrida de los flujos queda en `EVIDENCIA/EDITORES-PROFESIONAL/` antes y después, con las metas de §7 medidas,
  cumplidas o no;
- la galería de capturas está en Claro y Azul noche, a 1280, 1440 y 1920, con el vidrio;
- la candidata del 25/11 trae ED-70 y se probó en el teléfono de Dirección;
- Dirección probó el asistente, la estación y la estimación de fuerza.

## DL-168 — Un plan grande no se guardaba: el límite de 16 KB por pedido

**Prioridad:** alta (Dirección carga casos reales en `test`) · **Documento:** 09v7 §4.1 (`400 INVALID_REQUEST`, «JSON/shape/parámetros
inválidos»; el catálogo no tiene 413) · el límite de 16 KB que fijó WP-02 para toda la API (`apps/api/src/bootstrap.ts`:
«los contratos de WP-02 son JSON chicos»; el legajo no fija un tamaño) · API-NUT-07 y 10 · API-TRN-07 y 10 · API-REC-01
y 04 · API-TPN-01 y 04 · API-TPL-01 y 04 · DL-148 (el autoguardado) · DL-152 · GHSA-mrhx-c7xc-m3w5 · **Estado:** ARREGLADA
e integrada en `main` (#252, 6a05fee). La ampliación a las plantillas,
integrada en `main` con #254 (autorizada por Dirección el 2026-11-11)

**Qué pasó.** En las capturas de los flujos de planificación (rama `wp-tablero-flujos-capturas`, B28 en el análisis), el
plan de Diego Sosa, con su «Día habitual» duplicado y una colación con un alimento, dejó de guardarse: cada guardado del
borrador se rechazaba antes de llegar a una ruta, en un milisegundo. La web decía «El servicio no está disponible en este
momento. Probá de nuevo más tarde.»; el autoguardado, «No se pudo guardar: se reintenta al seguir editando o con «Guardar
cambios»», y «Activar plan», «No pudimos guardar los cambios, y sin guardarlos no se puede activar.».

**La causa, con evidencia.**
- El registro de la API de la primera corrida (corrida 42943855087 de `capturas-del-tablero`, artefacto
  `flujos-de-planificacion`, `api.log`): el borrador se crea (201) y se guarda dos veces (200, en 24 y 21 ms). Desde que
  se agrega la banana, seis PATCH seguidos salen con 400, `ruta: SIN_RUTA` y 0 o 1 ms: los cortó el parser, antes del
  router.
- El mismo recorrido, reconstruido como lo arma la web (`estructuraNutricionalComoEntrada`, con el plan de Diego de la
  cohorte): el primer guardado (la copia sin identificadores) pesa 13.612 bytes; el segundo (la copia ya con los
  identificadores que le dio la API, más la colación y su opción vacía), 16.180; el tercero (más la banana de 120 g),
  16.406. El límite es de 16.384: el tercero lo pasa por 22 bytes, y desde ahí ninguno entra.
- El camino del rechazo: el parser corta con 413 (`entity.too.large`); el filtro de errores lo pasa a `400
  INVALID_REQUEST`, sin issues; la web no tenía ese caso y caía en el mensaje genérico, que hace pensar que BE está caído.
- Las rutas que llevan el plan entero: el borrador nace con API-NUT-07 (`POST /api/v1/advisees/{adviseeId}/nutrition/plans`)
  y se guarda con API-NUT-10 (`PATCH /api/v1/nutrition/plans/{planId}`), que reemplaza la estructura completa;
  Entrenamiento, igual, con API-TRN-07 y 10; las recetas, con API-REC-01 y 04. Validar, activar y descartar llevan solo la
  versión.

**Los tamaños** (bytes de UTF-8, con los identificadores de cada nodo, como los manda la web):

| Caso | Bytes |
|---|---|
| El plan de Diego solo: 1 día tipo, 4 comidas, 36 alimentos | 8.081 |
| El guardado que ya no entró en las capturas: la copia del día, la colación y la banana | 16.406 |
| Realista chico: 2 días tipo × 5 comidas × 3 opciones × 4 alimentos, una nota en cada alimento | 37.187 (36 KB) |
| Realista grande: 3 × 5 × 3 × 5, una nota de 92 caracteres en cada alimento | 67.933 (66 KB) |
| Entrenamiento de 4 semanas × 4 sesiones × 7 ejercicios × 4 series, con notas | 108.760 (106 KB) |
| Entrenamiento de 12 semanas × 5 sesiones × 8 ejercicios × 4 series, con notas | 462.847 (452 KB) |
| La receta más grande que admite el contrato: 40 ingredientes y 20 pasos de 500 caracteres | 18.330 (18 KB) |

**El arreglo.**
- **El límite.** Las seis escrituras que llevan un plan entero o una receta (API-NUT-07 y 10, API-TRN-07 y 10, API-REC-01
  y 04) aceptan hasta **700 KB** (`apps/api/src/http/limite-de-cuerpo.ts`). Su parser va antes que el general y lee solo
  el JSON de esas seis rutas; el general no vuelve a leer un cuerpo ya leído. Con la ampliación (abajo) se suman las
  cuatro de las plantillas: diez rutas. El resto de la API sigue en 16 KB, también las vecinas: validar, activar,
  descartar, cambiar el nombre o el estado de una plantilla, el cálculo y la imagen de una receta.
- **Por qué 700 KB.** Es diez veces el plan realista más grande (66 KB), redondeado hacia arriba. Entra también el
  Entrenamiento de 12 semanas (452 KB, el 65 % del límite), y la receta más grande queda muy por debajo.
- **Lo que no cambia.** La validación del contrato, con sus topes por lista. La cota de elementos
  (`apps/api/src/http/validacion.ts`), con el mismo techo de 6.000 para todas las rutas: el peor cuerpo inválido cuesta lo
  mismo que antes, porque el trabajo de zod crece con los elementos y no con los bytes (si el techo crecía con el límite,
  el peor de 700 KB costaba cinco veces más). A cambio, en esas seis rutas un cuerpo válido de más de 6.000 elementos de
  listas se rechaza con TOO_BIG. Un plan real queda muy lejos: el de Nutrición más grande tiene 288 elementos; el de
  Entrenamiento de 12 semanas, unos 2.900.
- **El rechazo dice qué pasó.** Sigue siendo `400 INVALID_REQUEST`, porque el catálogo del 09 no tiene 413, y ahora trae
  el issue `TOO_BIG` en `(body)`, el mismo que ya usaba la cota de elementos. Es aditivo: el sobre de error ya llevaba
  `issues`.
- **El website.** Los dos editores de planes distinguen tres casos (`falloDeGuardado`, en `@be/domain`). Si el plan no
  entra (el 400 con TOO_BIG, o un 413 de un intermediario), dicen «El plan es demasiado grande para guardarlo de una vez.
  Tus cambios siguen acá: quitá lo que no haga falta (opciones, semanas o notas largas) y volvé a guardar.», también en el
  autoguardado, porque reintentar no lo arregla, y sin sacar el foco de lo que se edita. Si no hubo respuesta, no se
  entendió o el servidor falló (5xx), dicen «No pudimos guardar los cambios. Tus cambios siguen acá. Reintentá.». El resto
  (un conflicto, un problema con su lugar en el plan) sigue como antes.
- **Lo escrito no se pierde.** Al fallar, el editor no toca la estructura ni la marca de «sin guardar»: el próximo
  guardado lo vuelve a mandar, y recargar o salir con cambios sin guardar pide confirmar (`useCambiosSinGuardar`). Como
  dice DL-148, lo que nunca llegó al servidor no se guarda en el navegador.
- **La APK.** No lee nada nuevo (DL-152): las rutas que usa siguen con 16 KB y la forma del error es la misma. Solo si una
  APK mandara más de 16 KB, cosa que no pasa en el uso normal, vería el mismo 400 con el issue nuevo: en el borrador de
  una sesión diría «Hay un dato que no se puede guardar» en lugar del mensaje genérico.

**Lo que se descartó.**
- Responder 413: es el estado HTTP justo, pero el catálogo del 09 no lo tiene y cambiaba el contrato de error de toda la
  API. El website igual lo entiende si lo manda un intermediario.
- Subir el límite general: abría 700 KB a todas las rutas sin necesidad.
- Hacer crecer el techo de la cota con el límite: el peor cuerpo inválido de 700 KB costaba cinco veces más por pedido.
- Guardar el plan por partes: es otro contrato y otra forma de editar; con este límite no hace falta.

**Pruebas.**
- `apps/api/src/http/limite-de-cuerpo.spec.ts`, sin base: las seis rutas son las de los controladores y las vecinas no;
  con la app armada como en producción (`crearApp`), 100 KB llegan al guard en las seis, 700 KB justos pasan y un byte
  más da TOO_BIG, y las vecinas y una ruta sin sesión aceptan 16 KB y rechazan un byte más.
- `apps/api/src/http/filtro-de-errores.spec.ts`: el 413 del parser sale como 400 con TOO_BIG; otro rechazo del parser,
  sin issues.
- `test/integration/guardado-de-planes-grandes.int-spec.ts`, con PostgreSQL: se guardan el borrador de Nutrición realista
  (creado con la estructura y guardado de nuevo con sus identificadores, como el editor), el de Entrenamiento de 12
  semanas y la receta más grande (creada y editada); una ruta cualquiera y las vecinas siguen rechazando más de 16 KB;
  más de 700 KB da el mismo 400, y el borrador no cambia. Con el límite de planes y recetas en 16 KB, fallan las tres
  que guardan (mutación verificada en la CI, corrida 43057610161). La ampliación suma las plantillas (abajo).
- `test/integration/cors.int-spec.ts`: el 400 de un cuerpo grande lleva TOO_BIG, con CORS y `X-Request-Id`.
- `apps/web/test/guardado-de-planes-grandes.test.mjs`: la regla y los textos, y que los dos editores la usan sin tocar
  lo escrito. Con el autoguardado cortando antes, o con el mensaje de antes para la falta de respuesta, la prueba falla
  (mutaciones verificadas).

**Lo que queda abierto, a decidir por Dirección.**
- ~~Las plantillas siguen en 16 KB~~: Dirección pidió sumarlas al integrar #252 («lo de 16 KB, ¿no lo íbamos a mover de
  límite porque no entraban?»). Es la ampliación de abajo.
- El 413 en el catálogo del 09, si Dirección lo prefiere al 400 con TOO_BIG.

**Ampliación (2026-11-11, pedido de Dirección al integrar #252): las plantillas.**
- **Por qué.** «Guardar como plantilla» manda la estructura que está en el editor, con el identificador de cada nodo, así
  que pesa lo mismo que el guardado del plan. Con 16 KB, la plantilla del plan realista no entraba, y el diálogo decía el
  mensaje genérico.
- **Las rutas que se suman** al límite de 700 KB (`apps/api/src/http/limite-de-cuerpo.ts`): crear una plantilla y crear
  una versión nueva, en Nutrición (API-TPN-01, `POST /api/v1/nutrition/plan-templates`, y API-TPN-04,
  `POST /api/v1/nutrition/plan-templates/{templateId}/versions`) y en Entrenamiento (API-TPL-01 y API-TPL-04, las mismas
  rutas bajo `training`). Cambiar el nombre, la descripción o el estado (API-TPN-05 y API-TPL-05) no lleva la estructura y
  sigue en 16 KB. El website hoy solo crea plantillas; la versión nueva existe en la API y queda cubierta igual.
- **Los tamaños**, como los manda el diálogo: la plantilla del plan de Nutrición realista, 67.957 bytes (diez veces entra
  en el límite); la del Entrenamiento de 12 semanas, 461.952.
- **El diálogo.** Los dos «Guardar como plantilla» usan `falloDeGuardado`: si el plan no entra, dicen lo mismo que el
  editor, «El plan es demasiado grande para guardarlo de una vez. Tus cambios siguen acá: quitá lo que no haga falta
  (opciones, semanas o notas largas) y volvé a guardar.». El nombre tomado y los demás rechazos siguen como antes, y el
  diálogo queda abierto con lo escrito.
- **Lo que no cambia:** la validación del contrato y la cota de elementos, con el mismo techo de 6.000.
- **Pruebas.** `limite-de-cuerpo.spec.ts` suma las cuatro rutas, contra sus controladores, y con la app armada por
  `crearApp` aceptan 100 KB; cambiarle el nombre a una plantilla sigue en 16 KB. `guardado-de-planes-grandes.int-spec.ts`
  crea y versiona las dos plantillas grandes con PostgreSQL. `guardado-de-planes-grandes.test.mjs` prueba los dos
  diálogos (si uno vuelve al mensaje genérico, falla: mutación verificada). Sin las cuatro rutas en el límite, las
  pruebas de las plantillas fallan con 400 (mutación verificada en la CI).

**Condición de cierre:** el PR integrado en `main` con la CI en verde y desplegado en `test`, y un plan real de Dirección
de dos o más días tipo guardado en `test`. La ampliación, igual: integrada, y una plantilla de un plan real guardada.

---

## DL-169 — El uso final: el nombre obligatorio, las APK anteriores en suspenso y lo que la demostración no necesitaba

**Prioridad:** alta (la línea entre la demostración y el uso real) · **Documento:** 08 §42 (Ready-for-Real-Data) · 08 §33
· 08 §12 · 08 §18 y §19 · 04 RF-005 · 09 v0.12 (API-ACC-P1-01 y 02, API-RGT-01 a 03, API-EXP-01 y 02) · 09 v0.8
(API-PRO-01 a 08) · DL-009 · DL-040 · DL-024 · DL-036 · DL-138 · DL-152 · DL-155 · DL-114 · **Estado:** DECIDIDA por
Dirección el 2026-11-11 · sin implementar (`docs/paquetes/WP-USO-FINAL.md`). Las partes UF-00 a UF-24 esperan el sí de
Dirección a los IDs, y las decisiones UF-D1 a UF-D13, su ratificación.

**Qué dice lo vigente.**
- **El nombre visible es optativo** (DL-009, opción B, y DL-040):
  - el alta con correo no lo pide: API-ACC-01 lleva `profile: {}`, porque no había «campos mínimos» aprobados;
  - el alta con Google no tiene perfil;
  - la persona lo agrega, lo cambia o lo quita en su perfil;
  - sin nombre, el profesional ve la referencia neutral.
- **DL-152:** lo que leen y hacen las APK instaladas no cambia. `VIGENTES` tiene la estable 0.13.2 y las candidatas 0.20
  a 0.22.
- **El 08 §42 pide 24 condiciones antes del primer dato real sensible** y dice que «hoy NO se cumple». Varias partes del
  sistema se resolvieron para datos de prueba:
  - no hay recuperación de contraseña ni correo de BE;
  - no hay entrada para profesionales reales;
  - los textos legales son de demostración;
  - los avisos de prueba están escritos fijos y el catálogo de demostración está en las migraciones;
  - no hay producción ni segundo factor para el profesional.

**Qué pidió Dirección** (2026-11-11): «En la creación de la cuenta ya tiene que ponerle el nombre. Empecemos a completar
esas secciones que por ser datos de prueba no tuvimos en cuenta, pero ya lo tenemos que armar como para el uso final:
poner el nombre de la persona no puede ser una opción. Si se te ocurren otras cosas que ya tenemos que estar puliendo,
decime.» El mismo día, sobre las apps anteriores: «no te preocupes de las apps viejas: hasta que te diga, solo mi celular
tiene las apps, o 2 o 3 personas de mi familia que instale para probar».

**Lo decidido** (Dirección, 2026-11-11):
- **El nombre es obligatorio:**
  - en el alta con correo y en la de Google, que propone el nombre de la cuenta de Google para que la persona lo
    confirme o lo corrija;
  - las cuentas que ya existen sin nombre lo completan al entrar, en la web y en la app nueva;
  - el profesional también tiene un nombre visible.
- **Las APK anteriores quedan en suspenso** (enmienda de DL-152):
  - mientras Dirección no establezca una estable, `VIGENTES` conserva solo la última versión distribuida, hoy la
    0.23.0-candidata.2;
  - las pruebas de lecturas congeladas se achican en consecuencia, sin borrar la historia ni las herramientas;
  - la API puede exigir lo nuevo a las versiones anteriores, con el código que esas versiones ya traducen a «Actualizá
    la app para continuar» (DL-138 D-10).
- **La descarga del website sirve siempre la última versión.**
- **En el website, a la persona se la nombra por su nombre** y, si no hay uno posible, «persona». Lo programa
  WP-EDITORES-PROFESIONAL (ED-06 y ED-D9).

**Lo que queda a decidir:** UF-D1 a UF-D13, con su recomendación, están en el §7 del paquete. Entre ellas:
- qué responde un alta sin nombre;
- de dónde sale el nombre de Google;
- si el nombre se puede quitar;
- el paso «Antes de seguir»;
- cómo entra un profesional real;
- el correo de BE;
- el catálogo de demostración en producción;
- el segundo factor del profesional;
- DL-114 antes del 30/11.

**Lo que no es código y también bloquea el uso real** (§9 del paquete):
- la validación jurídica de los textos (condición 1 del 08 §42, que un acta no dispensa);
- los DPA con los proveedores;
- la transferencia internacional;
- el registro de las bases;
- el runbook de incidentes;
- el procedimiento de menor descubierto;
- el acceso del operador.

**Condición de cierre:**
- UF-00 a UF-12 integradas, con su evidencia;
- el documento del gate (UF-02), con cada condición del 08 §42 cumplida con evidencia o con su dueño y su fecha.

**Ratificación y etapa 1 (2026-11-11).** Dirección ratificó ese día **UF-D1 a UF-D13**, tal como se recomendaban, y pidió
la etapa 1: lo que bloquea y tiene que entrar antes de congelar la app el 25/11. Quedó programada en el PR #253, en
borrador y **sin integrar** (el detalle, las decisiones de implementación UF-T y lo que falta, en el §12 del paquete):
- **UF-12:** DL-114 sin excepciones. node-forge pasa a la 1.4.3 y la CLI de Expo a la 57.0.33, del mismo SDK, que ya no
  pide zod; la auditoría no depende de una fecha y no falla el 2026-12-01 (TEST-UF-016).
- **UF-00:** `VIGENTES = ['0.23.0-candidata.2']`, congelada desde su tag; salen los congelados viejos y C01 y D10
  (TEST-UF-006). La enmienda está escrita en DL-152.
- **UF-01:** el nombre obligatorio en la API (el alta con correo y con Google, no se quita, la base lo sostiene,
  API-ACC-07), en la web y en la APK, con «Antes de seguir» para las cuentas anteriores (TEST-UF-001 a 005).
- **UF-08:** los avisos de prueba dependen del ambiente y se apagan en `test` con `BE_AVISOS_DE_PRUEBA=no`, que Dirección
  carga en Render cuando quiera (TEST-UF-012).

**La numeración de las APK (2026-11-11).** Dirección decidió:
- **la 0.24** lleva el nombre obligatorio, es la descarga del website («latest») y sale **sin los avisos de prueba**.
  Por eso el perfil `test` de `apps/mobile/eas.json` lleva `BE_AVISOS_DE_PRUEBA=no`, y toda APK de `test` sale
  sin ellos;
- **la muestra con vidrio** de WP-APP-VUELTA-2 sale después como **0.25**, prerelease y solo para Dirección, construida
  sobre `main` con este paquete integrado, así que ya trae el nombre obligatorio.

**Integración y la 0.24 (2026-11-12).** La etapa 1 se integró con el sí de Dirección (main `549f41e3`) y se desplegó
en `test`. La 0.24.0-candidata.1 salió ese día como «latest» (tag en `1cb3cdc`, versionCode 38) y su cierre congela lo
que lee: `VIGENTES = ['0.24.0-candidata.1']`, 89 operaciones (las 88 de la 0.23 y API-ACC-07). El congelado de la
0.23.0-candidata.2 sale y se regenera desde su tag. Falta la prueba en el teléfono (§12.5 del paquete).

**La etapa 2 (2026-11-12).** Dirección pidió todo el P0 antes del 25/11, cuando se congela la app, y ese día delegó las
decisiones técnicas: «Okey a tus recomendaciones, cualquier cosa lo revisamos, pero no podemos frenar». La etapa 2 son
las ocho partes P0 que quedan, sin UF-10 (§13 del paquete):
- **el orden:** UF-09 (el catálogo sin demostración en producción), UF-11 (el segundo factor del profesional), UF-04 (la
  entrada de los profesionales reales, API-ADM-14 y 15), UF-06 (los derechos de la persona), UF-07 (ayuda y contacto),
  UF-03 (recuperar el acceso), UF-05 (los textos legales de verdad) y UF-02 (el gate del 08 §42), al final porque cita
  la evidencia de todas;
- **lo que depende de Dirección:**
  - UF-03, la cuenta del proveedor de correo y el dominio propio. Mientras tanto, la recuperación asistida de UF-D9 y el
    adaptador del proveedor, listo para cuando Dirección cargue la clave en Render; sin clave, la API no manda correos y
    lo dice;
  - UF-05, el texto, que redacta y valida la asesoría jurídica (condición 1 del gate). Se programa el mecanismo, y la
    versión nueva queda sin publicar hasta esa validación;
  - UF-07, las direcciones de soporte y de privacidad, por configuración;
  - UF-10, que decide y aplica Dirección;
  - UF-06, los plazos de la Ley 25.326, a confirmar con la asesoría;
- **las decisiones técnicas nuevas** (UF-T15 en adelante) se toman con la recomendación y quedan a ratificar por
  Dirección. Nada se integra sin su sí: la etapa va en un PR en borrador.

**La primera mitad, programada (2026-11-12, PR #257 en borrador).** UF-09, UF-11, UF-04 y UF-06 quedaron en la rama
`wp-uso-final-2`, cada una con su oráculo escrito antes del código y probado en rojo (TEST-UF-013, TEST-UF-014,
TEST-UF-009 y TEST-UF-011), y con sus decisiones técnicas UF-T15 a UF-T33, a ratificar (§13.4 y §13.5 del paquete):
- **UF-09:** con `APP_ENV=production`, la API no ofrece lo sembrado como demostración y nada nuevo lo acepta;
- **UF-11:** una sesión actúa como profesional solo con el segundo factor verificado en ella (familia MFA, API-MFA-01 a
  06); `/pro` lo pide y «Seguridad» lo administra. La app de la persona no cambia;
- **UF-04:** Administración incorpora a un profesional real y le cambia el nombre profesional, con sus hechos
  (API-ADM-14 y 15);
- **UF-06:** la persona descarga lo suyo por una ruta firmada de 15 minutos y pide el acceso, la rectificación o la
  supresión, que Administración resuelve con fundamento (API-RGT-01 a 03, API-EXP-01 y 02, API-ADM-16 y 17). Pide una
  APK nueva («Tus datos», en Perfil).

**La segunda mitad, programada (2026-11-12, PR #257 en borrador).** Siguió en la misma rama, en el orden UF-03, UF-07,
UF-05 y UF-02, con los oráculos escritos antes del código y probados en rojo, y las decisiones técnicas desde UF-T34, a
ratificar (§13.5 y §13.6 del paquete):
- **UF-03:** la persona recupera el acceso con un código de un solo uso (API-ACC-P1-01 y 02, del 09 v0.12): la respuesta
  es la misma exista o no la cuenta, la identidad no cambia y sus sesiones terminan. El correo de BE es un adaptador para
  Brevo o Postmark que Dirección prende con `BE_CORREO_*`; sin él, Administración da el código con la recuperación
  asistida (API-ADM-18). Pide una APK nueva (Iniciar sesión → «¿Olvidaste tu contraseña?»).
- **UF-07:** el canal de ayuda y contacto sale de la configuración de la API (`BE_CONTACTO_SOPORTE` y
  `BE_CONTACTO_PRIVACIDAD`, que define Dirección) y lo publica API-SOP-01, sin sesión. Está en el pie y en la cuenta del
  website y en Perfil de la app (APK nueva); ninguna dirección real queda escrita en el código.
- **UF-05:** el mecanismo de los textos de uso real. Las diez versiones nuevas (términos, privacidad, datos de salud,
  cierre, B2 sanitario y no sanitario, evidencia visual y lo que se comparte entre áreas) están escritas **sin publicar**
  (`packages/domain/src/textos-sin-publicar.ts`): no dicen «demostración», suceden a la vigente de su tipo con su hash y no
  se pueden publicar sin la validación jurídica (condición 1 del gate) ni con datos «[A COMPLETAR …]». Publicadas,
  «Antes de seguir» pide los términos y la privacidad nuevos a quien aceptó los anteriores (API-ACC-07, solo a un cliente
  que declara la capacidad `pending-steps-texts-1`, así la 0.24 no los recibe) y API-ACC-08 registra el acto con la versión
  que la pantalla mostró. Pide una APK nueva.
- **UF-02:** el gate del 08 §42, condición por condición, en `EVIDENCIA/USO-FINAL/GATE-08-42.md`, con las cuatro del
  §56.9. **Está cerrado:** 10 condiciones con evidencia, 1 en el PR, 10 parciales y 7 pendientes, la mayoría de Dirección
  y la asesoría jurídica (los textos validados, los DPA, la transferencia, el plan de la base con sus copias y los
  ensayos). Cada una tiene su evidencia o su dueño y una fecha propuesta, y una guardia (TEST-UF-018) lo sostiene en cada
  PR. Hallazgo: suspender la cuenta de una persona (el menor descubierto, §24.7 c) no tiene operación de Administración.

**Las revisiones adversarias de la etapa 2 (2026-11-12, mismo PR).** Dos revisiones, «aprobado con arreglos»; todos los
hallazgos se comprobaron contra el código y se arreglaron (§13.8 del paquete), con las decisiones UF-T56 a UF-T60, a
ratificar. Suma dos operaciones con DL-169: **API-ADM-19** (familia ADM, propia de BE: Administración restablece el
segundo factor de un profesional, con fundamento) y **API-ACC-09** (ID nuevo de la familia ACC, que el 09 no usa: el texto
de una versión publicada, sin sesión, para que la APK del 25/11 lea los textos que se publiquen después). Corrige el plan
para publicar los textos (§13.7): no hace falta otra APK para los términos y la privacidad; A3, B2 y los que se aceptan
al usarlos quedan pendientes para el PR de publicación.

## DL-170 — La APK con profundidad: vidrio en toda la app, primero en Inicio, y los errores de lógica de Inicio

**Prioridad:** alta (la primera impresión de la APK, y datos equivocados a la vista en Inicio) · **Documento:**
TEST-PRJ-009 · RNF-ACC-001 y B10-10 (WCAG 2.2 AA) · 08 §33 · REG-06-158 · DL-166 (PV-2, PV-5, PV-11 y AVD-2) · DL-117 ·
DL-152 · DL-169 (UF-00, UF-01 y UF-08) · DL-167 · DL-049 · DL-077 · DL-106 · DL-111 · `WP-ENTRENAMIENTO-SERIES.md` §7.7 y
la excepción 13 de `REFERENCIAS_VISUALES.md` · GUIA-UX-UI I.6, I.8, II.2, III.3 y III.4 · F-143 de WP-ESCRITORIO-AREAS ·
**Estado:** DECIDIDA por Dirección el 2026-11-11 · etapa A programada en #255, sin integrar. El 2026-11-11 Dirección
aprobó la etapa A (AV2-01 a AV2-18), AV2-D1 (paso 1), AV2-D2 y AV2-D11; para AV2-D3, D4, D5, D7 y D8 rigen las
recomendaciones; la etapa B espera el visto bueno a la muestra. Las técnicas AV2-T1 a AV2-T22, del continuador (T17 a
T22, de la revisión de la etapa A), están a ratificar (`docs/paquetes/WP-APP-VUELTA-2.md` §6.1 y §10).

**Qué dice lo vigente.**
- **La superficie de la APK es mate.** Desde el 2026-10-06 no tiene brillo interno (`WP-ENTRENAMIENTO-SERIES.md` §7.7,
  por la excepción 13: nada adentro que pueda quedar recortado). Hay vidrio solo en la barra, ahumada y sin desenfoque,
  y en las tarjetas de la figura. El website es mate (GUIA II.2).
- **El fondo es liso, y el botón principal de Azul noche, casi blanco** (#E8F5FE). El tenue de la APK sigue en el
  celeste #8DCAE5, aunque el website pasó a #A3B1C2 el 2026-10-15 (F-143: «la APK conserva el celeste hasta su próxima
  versión»).
- **GUIA I.8:** los íconos no tienen color propio, y una tilde no va al lado de un dato, porque se leería como «cumplió».
- **DL-166:** «la que sigue» es la primera comida sin registrar en el orden del plan, nunca por la hora (PV-2), y «Tu
  actividad» es un solo número, las sesiones registradas en 30 días (PV-5).
- **El encuadre del 2026-10-04** (GUIA III.4): el cuerpo del mapa, grande y recortado por el borde derecho, donde no hay
  sitios.

**Qué pidió Dirección** (2026-11-11). Pasó una referencia del tema de vidrio para la apariencia de la app, porque
«actualmente lo siento todo muy plano», y decidió: «Sí, Inicio + glassy en toda la app». Antes, la crítica de las
capturas de la 0.23 (2026-11-09) había encontrado seis errores de lógica en Inicio.

**Lo decidido** (Dirección, 2026-11-11):
- **Vidrio en toda la APK,** con la maqueta oficial (dos imágenes, Azul noche y Claro) como referencia aprobada: un fondo
  con degradé y destellos, tarjetas de vidrio con un borde de luz, un botón principal con brillo y una barra fina.
- **Primero el Inicio, en su teléfono.** Se extiende a toda la app recién con su visto bueno.
- **En la misma APK que UF-01,** antes del congelamiento del 25/11.
- **El vidrio del website va en WP-EDITORES-PROFESIONAL.**
- **Se puede celebrar lo que la persona hace** (Dirección, 2026-11-08; no estaba escrito en el repo), sin rachas que
  castiguen. Lo no hecho queda neutro, nunca rojo.

**La receta, medida** (§3.1 y §5.2 del paquete):
- **El fondo** es un degradé con dos destellos, al 12 % y al 14 % en Azul noche. En Claro, los destellos aclaran, y el
  «gris azulado» sale de la sombra de las tarjetas: un fondo más oscuro deja el texto por debajo de 4,5:1.
- **El vidrio va en dos niveles:** el de afuera, con el borde de luz, la línea de luz y la sombra; el de adentro, sin
  sombra.
- **`superficie` sigue opaca:** es el vidrio ya resuelto sobre el fondo liso. Los diálogos y la fila fija de la sesión
  siguen opacos.
- **Sin vistas hijas ni librerías nuevas:** `boxShadow` y `experimental_backgroundImage`, de React Native 0.86. Plan B,
  `expo-linear-gradient`.
- **Cambian tokens:** el tenue (#A3B1C2 en Azul noche, el del website, y #5B6B82 en Claro), el borde de los campos de
  Azul noche (#6497BD) y el botón principal (cian, con degradé).
- **En el peor punto,** el texto pasa 4,5:1 en los dos temas y los bordes de control, 3:1. Los márgenes más finos son el
  tenue de Azul noche sobre el fondo (4,55), las etiquetas de la barra (4,58) y el error de Claro (4,54); entre los bordes,
  el de un campo directo sobre el fondo (3,17 y 3,03), que se mide desde la revisión de la etapa A.

**Qué modifica.**
- **`WP-ENTRENAMIENTO-SERIES.md` §7.7:** la superficie mate deja de ser la regla de la APK. Se conserva la intención de
  la excepción 13: el vidrio no agrega vistas hijas, y el brillo y la línea de luz los dibuja la propia vista, recortados
  a su radio.
- **La guía,** con el código que la cambia (AV2-17):
  - III.3: las superficies, con la receta;
  - I.6: el tenue de la APK pasa a #A3B1C2, y los destellos del fondo son la única luz que no marca algo que se toca;
  - I.8: la tilde de lo que la persona hizo (la sesión de un día, la comida registrada) va en `exito`. Es la decisión
    del 2026-11-08: celebra un acto, nunca un número ni una medida del cuerpo;
  - y `INICIO-Y-NAVEGACION.md`: la barra al 88 % y la cabecera sin «BE» en texto.
- **Lo que enmiendan las decisiones ratificadas** (Dirección, 2026-11-11), cada prueba con su mutación, nunca para que
  pase:
  - **PV-2 queda enmendada por AV2-D1, paso 1:** la que sigue es la siguiente a la última comida registrada hoy en el
    orden del plan, y las anteriores sin registrar quedan neutras («Sin registrar»). Sin nada registrado hoy, la primera
    del plan. TEST-AVR-010 pide la regla nueva. El paso 2 (la hora habitual de la persona, AV2-27) sigue sin decidir;
  - **PV-5 y AVD-2 quedan reemplazadas por AV2-D2:** Inicio dice «2 realizadas · 1 no realizada · 30 días», como la
    maqueta, nunca un total que mezcle lo hecho con lo no hecho; «Tu historial» da el desglose de los mismos 30 días, sin
    ceros, y la tira, «N sesiones realizadas esta semana». Las tres salen de la misma lectura. TEST-AVR-012 y 013 piden la
    regla nueva.
- **Solo con AV2-D6 ratificada** (a ratificar, etapa B), y con su mutación: el encuadre del 2026-10-04 y su prueba; el
  cuerpo entero, escalado con su capa de puntos.

**Cómo se respeta el legajo.**
- El contraste AA se mide en el peor punto, en los dos temas, con su prueba (RNF-ACC-001).
- Nada califica (TEST-PRJ-009). La tilde celebra un acto; no hay cuenta de días seguidos; lo no hecho es neutro, sin
  rojo ni cruz. Ningún texto nuevo dice «cumplimiento», «adherencia» ni «racha».
- El cuerpo se ubica y no se califica: la figura entera se escala con sus puntos, y ninguno se mueve.
- Inicio no escribe nada, y lee con las operaciones y los permisos de cada módulo. La muestra no toca la API.
- En `test`, el ambiente sigue a la vista (08 §33) hasta UF-08.
- TalkBack lee cada ícono por su texto, y el fondo y los brillos no se recorren. La letra ×1,3 cambia la composición y
  no achica nada. Nada se anima. Con el texto de alto contraste de Android, todo vuelve a ser opaco.

**Los defectos nuevos que encontró la verificación.**
- **Severidad alta:** las comidas de Inicio leen API-NUT-14, que no ve la «comida diferente». Inicio la deja sin
  registrar y la cuenta «fuera del plan», mientras Nutrición (API-ING-01) la muestra registrada. Confirmado en el
  código, sin probar en el teléfono. Se arregla en la APK (AV2-13), sin tocar API-NUT-14.
- **Tocar una ficha de comida no abre esa comida** (AV2-14).

**Pruebas:** TEST-AV2-001 a 026 (§8 del paquete), en `WP-APP-VUELTA-2-ORACULOS.md`, que se escribe al programar. Cada
una, con su mutación. El rendimiento se mide con `dumpsys gfxinfo`, antes y después, en el teléfono de Dirección.

**Lo que queda abierto:**
- el visto bueno de Dirección a la muestra (AV2-18), que abre la etapa B (AV2-19 a AV2-26), y su sí a esas partes;
- de las decisiones: el paso 2 de AV2-D1 (la hora habitual, AV2-27) y AV2-D6, D9, D10 y D12, de la etapa B. AV2-D3, D4,
  D5, D7 y D8 rigen con la recomendación, y cambian si Dirección lo pide al ver la muestra;
- las técnicas AV2-T1 a AV2-T22, a ratificar (T14 a T16, de la programación; T17 a T22, de la revisión de la etapa A);
- la muestra en su teléfono;
- TalkBack y el rendimiento en un teléfono real.

**Condición de cierre:**
- la candidata con UF-01, publicada en `test` antes del congelamiento del 25/11 (o la siguiente), con sus lecturas
  congeladas;
- la prueba de contraste en verde, y el rendimiento medido antes y después;
- en `EVIDENCIA/APP-VUELTA-2/LEEME.md`: las capturas de cada pantalla en los dos temas y con letra ×1,3, el visto bueno
  de Dirección a la muestra, y TalkBack escrito como hecho o como pendiente.

## DL-171 — Epley v1: BE estima la repetición máxima, solo para el profesional, desde una serie escrita u observada

**Prioridad:** alta (enmienda una regla del legajo, es una pregunta segura del tribunal, y la APK que se congela el
25/11 tiene que traer la procedencia) · **Documento:** 09v10:356 · 06:5431 · REG-06-182 e INV-06-192 · REG-06-202 a 207
(T-06-N12) · REG-06-158 · INV-06-152 · TEST-PRJ-004 · B10-06:426-431 · B10-08 (l. 87 y 122) · RF-025 · 08 §11 y §29 ·
DL-126 · DL-152 y DL-169 (UF-00) · DL-161 · DL-163 D-13 · DL-167 (DJ-1, DJ-2 y DJ-12) · **Estado:** DECIDIDA por
Dirección el 2026-11-11 y **APROBADA el 2026-11-12** con la página de maquetas v3 entera: ED-D17 a ED-D21, decididas
como se recomendaban, y las recomendaciones de Claude del 2026-11-11, ratificadas, con la regla del RIR explicada al
profesional (abajo) · el método (ED-71) se programa en la etapa 1, desde el 2026-11-12
(`docs/paquetes/WP-EDITORES-PROFESIONAL.md`, ED-70 a ED-76).

**Qué dice lo vigente.**
- **09v10:356:** «No se fija fórmula propia de estimación de RM.» El contrato de la intensidad lo repite: la referencia
  del % RM es un texto, «1RM estimado por método X» (B10-06:426-431), y «BE no fija fórmula»
  (`contratos-entrenamiento.ts`, `IntensidadEntradaSchema`).
- **06:5431:** «B-08 no fija fórmula de repetición máxima ni conversión automática entre criterios.»
- **REG-06-182:** una marca personal deriva de ejecuciones registradas, bajo un criterio explícito; «B-11 no estima una
  repetición máxima, no proyecta una marca futura y no introduce fórmulas de rendimiento no aprobadas». **INV-06-192:**
  no se presenta «una estimación no declarada o un 1RM inferido como marca medida».
- **B10-08** excluye el «1RM estimado como PR» y dice «marca observada ≠ 1RM estimado» (l. 87 y 122).
- **DL-126:** ninguna carga se llama 1RM; la métrica de carga de «Analizar» dice «No es 1RM ni fuerza máxima, y no es una
  marca personal».
- **El dominio:** «B-08 no calcula», y el único canal para un valor derivado es el patrón T-06-N12 (REG-06-202), que hoy
  tiene dos finalidades, la antropométrica y la del objetivo nutricional (`entrenamiento.ts`; `calculo.ts`).
- **El dato:** al tildar una serie, la APK completa lo vacío con el plan y la marca `TYPED` en cuanto se escribe un campo
  (`apps/mobile/src/series-de-la-sesion.ts`, `serieAlTildar`). Un RIR registrado puede ser el del plan sin ninguna
  marca, aunque el contrato diga que «nunca se infiere» (INV-06-152; TEST-PRJ-004).

**Qué pidió Dirección.** Trajo el paquete V3 de ChatGPT (2026-11-11), que propone seguir la fuerza por ejercicio, con la
repetición máxima medida y la estimada, «especialmente útil cuando el peso corporal o cambios estéticos no reflejan una
adaptación temprana» (V3, 03). Sobre el juicio de Claude a ese paquete, decidió el mismo día.

**Lo decidido** (Dirección, 2026-11-11):
- **DJ-1: sí a Epley v1 como el método de BE para estimar la repetición máxima, y se implementa en esta
  actualización,** antes de congelar el 25/11, con las reglas de abajo: Epley con n/30; las bandas sobre las repeticiones
  equivalentes; el RIR de 0 a 2 escrito por la persona; sin carga rápida, sin valores heredados del plan, sin ejercicios
  sustituidos y sin 0 kg; kg y lb por separado; la carga por implemento o por lado, fuera de la v1; una lista cerrada de
  ejercicios; por sesión, la serie elegible de mayor carga; el rótulo «estimación orientativa»; solo para el profesional
  y en el website; nunca como marca; nunca invitar a un test máximo.
- **Las fuentes:**
  - **(a) la evaluación del profesional:** en el ejercicio, el profesional escribe una serie observada (kg ×
    repeticiones, y el RIR si aplica) y BE calcula y guarda la estimación de esa persona para ese ejercicio, con la
    fecha, el autor y el método;
  - **(b) las series que hizo la persona:** solo las que escribió ella. Para eso, **la app nueva guarda la procedencia
    por campo** (qué escribió la persona y qué vino del plan): **DJ-2 = sí, en la APK de esta actualización.** Las series
    de antes, sin procedencia, quedan fuera del cálculo;
  - **(c) planificar con ella:** el profesional elige un % y BE sugiere los kilos, con el redondeo a la vista, que el
    profesional confirma. Nunca hay carga automática. Reemplaza la recomendación DJ-12 del juicio, que decía no calcular
    cargas.

**La especificación: `BE-E1RM`, versión 1, método `EPLEY_V1`** (ED-71).
- **La cuenta.** n_eq = repeticiones + RIR. Si n_eq es 1, la estimación es la carga: una repetición con RIR 0 da la
  carga, nunca 103,3 sobre 100. Si no, carga × (1 + n_eq/30), con n/30 exacto: con la constante 0,0333, 70 × 12 con RIR
  2 daría 102,6 en lugar de 102,7.
- **Las bandas, sobre n_eq:** núcleo, hasta 10; orientativa, de más de 10 a 12; fuera, más de 12, sin valor. Sobre n_eq y
  no sobre las repeticiones: 70 × 10 con RIR 2 y 70 × 12 con RIR 0 dan lo mismo (98,0) y caen en la misma banda.
  Dirección dijo «de 2 a 10» para el núcleo; lo que va de 1 a 2 entra también ahí, y con n_eq 1 la estimación es la
  carga, como recomendó el juicio.
- **Las entradas admisibles** (REG-06-204), todas juntas:
  - el ejercicio, de la lista cerrada de la v1 (ED-D18) y sin sustituir en esa sesión;
  - la fuente: una serie que escribió la persona (`TYPED`, con la carga, las repeticiones y el RIR de procedencia
    `PERSON`) o una serie que observó el profesional (ED-72);
  - la carga, mayor que 0, en kg o en lb, sin convertir;
  - las repeticiones, enteras, desde 1;
  - el RIR, de 0 a 2, con decimales;
  - la base de la carga, ausente o TOTAL_EXTERNAL, y la de las repeticiones, ausente o PER_SET.
- **Lo que queda fuera, con su motivo a la vista:** la carga rápida (`AS_PLANNED`); un valor que vino del plan; una serie
  sin procedencia (registrada antes); sin RIR o con un RIR mayor que 2; más de 12 repeticiones equivalentes; un
  ejercicio sustituido; sin carga o con 0 kg; la carga por implemento o las repeticiones por lado; un ejercicio fuera de
  la lista.
- **La regla por sesión:** de las series que entran de un ejercicio en una ejecución (el registro vigente: la corrección
  vigente o el original), la de mayor carga, por unidad; a igual carga, la primera. No «la mayor estimación»: el máximo
  de varias estimaciones con ruido sube solo cuando hay más series, y las series pesadas y cortas estiman mejor. Con el
  interruptor «Incluir las de 11 a 12» de la evolución apagado, elige entre las de hasta 10 repeticiones equivalentes;
  encendido, entre todas las de hasta 12 (abajo, en las recomendaciones de Claude).
- **Cómo se muestra:** «≈ 98 kg», al medio kilo o a la libra entera, con «estimación · Epley v1» (de 11 a 12,
  «estimación orientativa · Epley v1»: abajo, en las recomendaciones de Claude); la décima, solo en «Cómo se
  calculó» (REG-06-158: mostrar no redondea en silencio). Con 8 repeticiones equivalentes, un RIR de diferencia mueve
  cerca de un 2,6 %: la décima no es una precisión del método. Sin intervalo ni «±».
- **La lista cerrada** es parte de la especificación: sumar un ejercicio es una versión nueva, y cada valor dice con qué
  versión salió.
- **Dónde vive.** Un método con identidad y versión inmutable (REG-06-203), especialización de T-06-N12 para
  Entrenamiento (REG-06-202). Las estimaciones de la fuente (b) se calculan al leer, porque las ejecuciones no cambian;
  las de la fuente (a) se guardan con la observación, como hecho histórico (REG-06-205). Una versión futura no reescribe
  las anteriores.

**Lo que enmienda** (el legajo no se edita; esta DL lo deja escrito):
- **09v10:356.** BE fija un método propio, Epley v1, versionado, para que el profesional lo use. No reemplaza la
  referencia del % RM de B10-06: el profesional puede seguir nombrando otro método en su referencia.
- **06:5431.** B-08 sigue sin fijar una fórmula: el método vive en el canal de cálculo (REG-06-202), no en la captura.
  Tampoco hay conversión automática entre criterios: ED-76 calcula una carga desde un % RM que escribe el profesional y
  la escribe solo con su confirmación; nunca convierte un RIR en un % RM, ni al revés.
- **REG-06-182.** Epley v1 queda aprobada por Dirección. La estimación no es una marca: es una métrica aparte, de la
  familia «estimación», y nunca va en TRAINING_PERSONAL_RECORDS. Las marcas observadas, si llegan, siguen siendo un dato.
- **DL-126.** Se aclara: ninguna carga se llama 1RM, y la métrica de carga sigue diciendo «No es 1RM ni fuerza máxima».
  La estimación se llama «1RM estimado (Epley v1)» y siempre lleva su rótulo.
- **La recomendación DJ-12** del juicio («la referencia nombra el método y la fecha, y no se calculan cargas») queda
  reemplazada por la fuente (c). De ella se conserva que la referencia nunca lleva el valor.

**Lo que se conserva tal cual.**
- **INV-06-192 y B10-08:** la estimación nunca se presenta como una marca medida ni como un PR, y nunca se celebra.
- **INV-06-143 e INV-06-133:** la decisión es del profesional. BE hace una cuenta cuando él la pide, la muestra y escribe
  solo con su clic; una estimación nueva no cambia ninguna carga ya escrita.
- **INV-06-152 y TEST-PRJ-004:** nada se infiere; con la procedencia por campo, por fin se puede comprobar.
- **REG-06-207:** usarla para planificar no es adoptar una referencia (T-06-74): no se guarda una relación, y la
  prescripción nombra el método y la fecha en su referencia del % RM.
- **Lo indicado no es fuerza:** una prescripción nunca produce una estimación.

**Quién la ve.**
- Solo el profesional, en el website, con los permisos de Entrenamiento: para la serie observada, los de la evaluación
  de entrenamiento (API-TRN-01 a 03); para la evolución, los de «Analizar» (el PDP y ser el profesional del plan). Lo
  ajeno recibe el 404 de lo inexistente, y cada lectura queda auditada (08 §29).
- La historia empieza con el profesional actual (RF-025): «desde el inicio del acompañamiento».
- La persona no la ve: nada nuevo llega a la APK. Su serie observada entra en lo que puede pedir de sus datos cuando
  exista UF-06 (ED-D21).
- No viaja a otra área: no tiene fila en la matriz §3.1 (DL-163 D-13). La referencia del % RM, que sí viaja con el plan
  (RES-06), nombra el método y la fecha, nunca el valor.

**Los textos.** Ninguno dice «1RM real», «máximo real», «récord», «marca personal», «nuevo máximo», «test de 1RM» ni
«probá tu máximo», tampoco en negación, y ninguno invita a hacer un máximo. La guardia de Entrenamiento suma esos
términos para los textos de fuerza, con su mutación. Ninguna estimación dispara un aviso, una novedad ni «Te toca a
vos».

**La regla del RIR, explicada al profesional** (Dirección, 2026-11-12, sobre la recomendación R3: «de acuerdo con lo del
RIR, aclarémoselo a los profesionales nomás»). El website del profesional dice por qué solo entran las series con RIR
de 0 a 2, con un texto corto que sale del dominio (`COPY_FUERZA.reglaDelRir`, ED-71) y es el mismo en los tres lugares:
«BE estima solo con series de RIR 0 a 2: más lejos del fallo, el RIR que se escribe es menos confiable.» La persona no
ve nada de esto en la v1 (ni la regla, ni la serie observada, ni la estimación).
- **El cuadro «Registrar una serie observada»** (ED-72), debajo del campo del RIR. *Dado* el cuadro recién abierto,
  *cuando* el profesional llega al campo del RIR, *entonces* el campo dice «De 0 a 2» y, debajo, la regla; con 80 kg × 5
  y RIR 3, el cuadro dice «Con un RIR mayor que 2 no se estima» y no guarda nada.
- **«Cómo se calculó»** (ED-73), junto a la banda. *Dado* una sesión con 80 × 8 con RIR 2 y otra serie con RIR 3,
  *cuando* el profesional abre «Cómo se calculó» de su valor, *entonces* lee la regla y, entre las series que no
  entraron, «Serie 2: el RIR es mayor que 2».
- **El estado vacío de la tarjeta** (ED-75), cuando falta una serie que entre. *Dado* un ejercicio de la lista cuyas
  series escritas por la persona tienen RIR 3, o ningún RIR, *cuando* se abre su «Detalle», *entonces* la tarjeta dice
  «Todavía no hay series que permitan estimar» y la regla, con «Registrar una serie observada», sin ningún valor.

**La API, la base y la APK.**
- **La procedencia** (ED-70): un campo opcional de la serie ejecutada, `fieldOrigins`, con `PERSON` o `PLAN` para la
  carga, las repeticiones y el RIR que tengan valor, en API-TRN-15 a 20 y 19-LISTA. Sin migración: las series viven en
  el JSON del borrador, la ejecución y la corrección. Como DL-161 I-1, lo que no existe no se guarda.
- **La serie observada** (ED-72): la familia nueva **API-FZA-01 a 03** (registrar, listar, y corregir o anular por
  sucesión) y una tabla nueva, de solo agregar; la migración solo agrega. La guardia de trazabilidad suma FZA con esta
  DL.
- **La evolución** (ED-74): una clave nueva de API-PRJ-01, con su derivación (`BE-E1RM`, versión 1, `EPLEY_V1`).
- **La APK de esta actualización** manda la procedencia y no muestra nada nuevo. La API la acepta antes (la ventana de
  redespliegue del vie 20), y la 0.23.0-candidata.2 no lee una ejecución registrada con ella: es el caso de DL-161,
  aceptado por UF-00.
- **Si la candidata del 25/11 no llega con ED-70,** rige la regla conservadora hasta la próxima APK: solo cuenta la
  fuente (a).

**Las fuentes.** La fórmula y su forma n/30: Epley, B. (1985), *Poundage chart*, Boyd Epley Workout. Las bandas y sus
límites: Brzycki (1993), sobre la predicción desde las repeticiones hasta la fatiga; Reynolds, Gordon y Robergs (2006,
*Journal of Strength and Conditioning Research*), sobre la precisión según las repeticiones; Nuzzo y colaboradores
(2024, *Sports Medicine*), sobre cuántas repeticiones se hacen a cada porcentaje del máximo. El RIR como medida: Zourdos
y colaboradores (2016, *Journal of Strength and Conditioning Research*); y su precisión: Halperin y colaboradores (2022,
*Sports Medicine*). Ninguna valida que repeticiones + RIR tenga el mismo error en todas las personas, ejercicios y
equipos: por eso es una estimación, y la banda de 11 a 12, «orientativa». **No se citan:** Hughes y colaboradores
(2020), que está retractada (PMID 33337690; la retractación, PMID 33470601), ni Macarilla (2022), que trata la
predicción por velocidad y no Epley. Las fichas completas se verifican al citarlas en la tesis.

**Pruebas:** RM-01 a RM-43 (§5.8 del paquete): las del método (RM-01 a RM-35 y RM-43), en
`estimacion-de-fuerza.test.ts`; las de la observación, el cálculo de la carga y los permisos (RM-36 a RM-42), en las
de ED-72, ED-76 y ED-74. Y los oráculos TEST-EDP-059 a 067, cada negativa con su mutación.

**Recomendaciones de Claude del 2026-11-11, ratificadas por Dirección el 2026-11-12** (con el criterio que Dirección
delegó: «salvo una decisión crítica, hacé lo que recomiendes»):
- **El RIR de la serie observada** («y el RIR si aplica», de la fuente (a)): obligatorio, de 0 a 2. Si la serie fue al
  fallo, el RIR es 0 y se escribe igual; con un RIR mayor que 2, Epley no estima, y una observación que no se puede
  estimar no se guarda (ED-D19). Sin RIR, el cuadro dice el motivo en palabras: «Sin RIR no se puede estimar» (ED-72).
- **El rótulo:** «orientativa» pasa a ser solo el nombre de la banda de 11 a 12. Cualquier estimación se rotula
  «estimación» («≈ 86,5 kg · 11 nov · estimación · Epley v1»), y la de 11 a 12, «estimación orientativa». Precisa el
  rótulo de lo decidido (ED-71 y ED-73 a ED-75).
- **El interruptor «Incluir las de 11 a 12» y la regla por sesión** (ED-74): viene apagado. Apagado, la regla elige la
  serie que entra de mayor carga entre las de hasta 10 repeticiones equivalentes, y una sesión que solo tiene series de
  11 a 12 queda sin punto; encendido, entre todas las de hasta 12. La tarjeta (ED-75) usa la regla apagada; si la
  última sesión con series que entran solo tiene de 11 a 12, muestra la de mayor carga de ellas como «estimación
  orientativa». Una sesión con 70 × 12 con RIR 0 y 65 × 8 con RIR 2 da, apagado, 65 × (1 + 10/30) = 86,67 kg, núcleo,
  «≈ 86,5 kg» al medio kilo; encendido, 70 × (1 + 12/30) = 98,0 kg, hueco (RM-43).
- **«Cómo se calculó»** (ED-73) dice «No es una indicación de carga: la carga la elegís vos con un % RM», como ED-76.
- **Lo que viaja con el plan:** con el criterio % RM, el plan lleva el % y la carga (RES-06), y con los dos se deduce la
  estimación (72,5 ÷ 0,75 ≈ 96,7 kg). Se acepta: es un dato de la propia persona y no expone nada a terceros. RES-06 no
  cambia.

**Precisiones de la etapa 1 (2026-11-12), a ratificar por Dirección** (las destapó la revisión adversaria; no cambian el
método):
- **La banda orientativa se nombra «de más de 10 a 12».** El RIR admite decimales: 10 con RIR 0,5 son 10,5 repeticiones
  equivalentes, y ya es orientativa. «De 11 a 12» la dejaba afuera en palabras, al lado de su propia cuenta en «Cómo se
  calculó». El texto de la banda dice «de más de 10 a 12 repeticiones equivalentes», y el interruptor de ED-74, «Incluir
  las de más de 10 a 12» (la maqueta decía «las de 11 a 12»). «Las de 11 a 12», en esta DL y en el paquete, nombra esa
  misma banda.
- **Lo que se muestra se redondea sobre la cuenta exacta.** El valor se calcula con una sola división, y el medio kilo,
  la libra y la décima salen de la cuenta hecha con enteros, mitad hacia arriba: 41,25 × 12 con RIR 0 es 57,75 justo, y
  se muestra «≈ 58 kg» y 57,8 kg, como en la cuenta a mano. En binario quedaba 57,749999… y se mostraba 57,5 y 57,7.

**Lo que queda abierto:**
- ~~ED-D17 a ED-D21~~: decididas el 2026-11-12 como se recomendaban (el redondeo hacia abajo, de a 2,5 kg de entrada;
  los seis ejercicios con barra de la lista de la v1; la observación que no se estima no se guarda; la estimación la
  elige el profesional; la persona no ve su observación en la v1). ~~DJ-3 y las recomendaciones de Claude del
  2026-11-11~~: ratificadas el 2026-11-12;
- el 1RM medido con protocolo (D-V3-03), para después.

**Condición de cierre:**
- ED-70 integrada, con la API desplegada en `test` y la candidata del 25/11 publicada y probada en el teléfono de
  Dirección;
- ED-71 y ED-72 integradas, con RM-01 a RM-43 en verde;
- en `test`, una serie observada y una sesión escrita con la app nueva, con su estimación y «Cómo se calculó», vistas por
  Dirección.

---

## DL-172 — Las incidencias mínimas (RF-068) y los métodos de acceso de la cuenta (RF-004): familias INC y MET

**Prioridad:** alta (RF-068 es P1 y no estaba; RF-004, P2, estaba en parte; los dos se recomendaron cerrar antes del
25/11) · **Documento:** 04 RF-068 y RF-004 · 05 UC-P28 y UC-E06 · 06 T-06-06, REG-06-21 y 22 · 09 v0.16.1 §4 · 09 v0.12 §12 y §16 ·
08 §24.5, §24.6 y §25 · DL-017 · DL-138 · DL-155 · DL-169 · **Estado:** PROGRAMADA el 2026-11-13 en `wp-rf068-rf004`
(PR en borrador), con D-1 a D-12 a ratificar (`docs/paquetes/WP-RF068-RF004.md` §3). No integrada.

**Qué dice lo vigente.**
- **RF-068 (P1):** reportar y gestionar incidencias operativas «sin convertir el MVP en una plataforma general de
  soporte»; la incidencia «conserva reportante, categoría, fecha, estado, responsable y resolución», el historial «no se
  sobrescribe» y el reportante «puede conocer el estado de su caso». El 09 vigente (v0.16.1 §4) la pone en la familia
  `ADM-P1` («incidents minimal — P1»), sin IDs ni rutas. El 09 v0.12 §16 bosqueja `POST /incidents`, `GET /me/incidents`,
  `GET /incidents/{incidentId}`, `POST /admin/incidents/{incidentId}/updates` y `/resolve`, sin IDs.
- **RF-004 (P2):** asociar o retirar métodos sin fragmentar la identidad, sin dejar la cuenta sin un método utilizable y
  con los cambios trazables. El 09 vigente (v0.16.1 §4) la pone en la familia `ACC-P2` («GET/POST/DELETE
  /me/access-methods — P2»), sin IDs. El 09 v0.12 §12 bosqueja las mismas rutas y dice que «la remoción puede exigir
  step-up».
- **Lo que había:** WP-USO-FINAL §11 dejaba RF-068 afuera; Google se vinculaba solo al entrar (API-GOO-02, DL-138);
  `metodo_de_acceso` es de solo agregar (WP-02) y tiene un índice único «una cuenta de Google por identidad».

**Por qué no se implementó tal cual.** El 09 no da IDs ni contratos cerrados (a diferencia de RF-005, cuyo 09 v0.12 sí
nombró API-ACC-P1-01 y 02), y una sesión de Administración no sirve para las operaciones de la persona (DL-155): una sola
ruta `/incidents/{id}` para las dos no se puede.

**Por qué INC y MET y no `ADM-P1` y `ACC-P2`.** La familia del 09 v0.16.1 §4 agrupa capacidades, no numera operaciones.
`ADM-P1` no le sirve a RF-068 entero: dos de sus cinco operaciones (avisar y ver lo propio) son de la persona, con su
sesión, y `ADM` es la familia de la consola, con su segundo factor (DL-155). `ACC-P2` sí le cabría a RF-004, pero
numerarla como API-ACC-P2-0x sería inventar IDs en una familia del 09 que el 09 no numeró. Por eso INC y MET son
familias propias de BE, declaradas en la guardia de trazabilidad, que **trazan** a `ADM-P1` (INC) y a `ACC-P2` (MET).
Si Dirección prefiere los nombres del 09, renombrarlas es mecánico (IDs, guardia, OpenAPI y pruebas), sin cambiar rutas
ni contratos.

**Qué se hizo** (provisorio, del lado que no viola una garantía):
- **Familias propias INC y MET** con las rutas del bosquejo; lo de Administración, bajo `/admin` y con su segundo
  factor. La guardia de trazabilidad las declara (`scripts/trazabilidad-de-operaciones.test.cjs`).
- **La historia, de solo agregar:** `cambio_de_incidencia` y `cambio_de_metodo_de_acceso`, con triggers que no dejan
  cambiar una incidencia sin su cambio, ni retirar el último método utilizable.
- **Las decisiones D-1 a D-12** del paquete, entre ellas: las rutas de Administración sobre el bosquejo (D-4: una sola
  operación de cambio de estado, el detalle bajo `/admin` y la consulta con filtros), volver a vincular solo la misma
  cuenta de Google después de desvincularla (D-5, porque cambiar el índice no es una migración que solo agrega), que
  desvincular no cierre las sesiones pero aconseje cambiar la contraseña (D-8), el aviso por correo de cada cambio
  (D-11) y que el correo de una cuenta de Google desvinculada siga asociado a la cuenta (D-12).
- **La revisión del 13/11:** el hecho `MetodoDeAccesoRetirado` (REG-06-21, una migración que solo agrega el valor) y
  `MetodoDeAccesoAsociado` en cada reasociación; una cuenta de Google desvinculada ya no identifica la cuenta para
  recuperar el acceso ni para Administración; API-MET-01 dice cuál cuenta de Google se puede volver a vincular; y la APK
  0.24, que muestra su aviso general ante `GOOGLE_ACCOUNT_UNLINKED`, queda aceptada y documentada.

**Opciones para Dirección.**
- **A (recomendada):** ratificar D-1 a D-12 como están, integrar el PR y verificarlo en test (con una cuenta de Google
  real en `/account`), y sumar la APK (Perfil) en su próxima versión.
- **B:** lo mismo, pero con D-5 en su opción B (una migración que cambie el índice, para poder vincular otra cuenta de
  Google) y D-8 en su opción B (cerrar las otras sesiones al desvincular).

---

## DL-173 — Pulir BE como las grandes: diecinueve partes con su ID y su fecha de salida

**Prioridad:** media (pulido de uso; ninguna parte cambia una garantía del legajo) · **Documento:** TEST-PRJ-009 ·
RNF-ACC-001 y B10-10 · B10-06 · B10-01 §36 · 02 §14 · REG-06-131 · DL-049 · DL-077 · DL-096 · DL-117 · DL-136 · DL-137
D-7 · DL-140 · DL-152 · DL-166 · DL-167 · DL-169 · DL-170 · **Estado:** DECLARADA el 2026-11-13, sin programar
(`docs/paquetes/WP-PULIDO-GRANDES.md`, PR en borrador). PG-D1 a PG-D15, a ratificar, salvo PG-D1 (decidida por
Dirección el 2026-11-13) y PG-D10 y PG-D11 (aprobadas el 2026-11-14: «Tienes mi sí para las notas»).

**El pedido.** El 2026-11-13, Dirección eligió quince ideas de la página «Pulido como las grandes» y pidió: «Armá el
paquete con sus IDs y decime cuándo sale cada cosa». Ese mismo día, al probar la 0.27, dejó cuatro ideas de Inicio, la
carga y la cabecera, «para la próxima». La primera idea del catálogo (la palabra prohibida de la portada) ya está hecha
en #266 y queda como antecedente, no como parte.

**Las partes.**
- **PG-01 a PG-04**, las de Dirección: Inicio con la sesión que sigue y «Otra sesión»; el logo que llena el círculo de la
  carga; «BE está preparando tu espacio»; y el título de cada pantalla en la cabecera.
- **PG-05 a PG-19**, las quince elegidas: la pantalla encendida en la sesión, el QR para bajar la APK, la página «no
  encontrada», la háptica que confirma, tirar para actualizar con la hora de lo que se ve, los avisos repetidos en un
  renglón, «La vez pasada», quién miró lo compartido, la primera vez, las fechas como se leen acá, la nota para el profe
  al finalizar, las notas propias del profesional, el plan impreso, el ejercicio en el tiempo y lo que se anota sin
  señal.

**El calendario.**
- **Tanda A, APK 0.28, objetivo martes 17/11:** PG-01 a PG-10 y PG-14, sin operaciones nuevas. Lo del website (PG-06,
  PG-07, PG-10 y PG-14) sale al integrarse en `main`, sin esperar a la APK.
- **Tanda B, APK 0.29, objetivo viernes 20/11:** PG-11, PG-12, PG-13, PG-15, PG-16 y PG-17. Lo que no esté estable el
  20/11 pasa a después del 25/11.
- **Después del 25/11:** PG-18, con el paquete de gráficos, y PG-19, que es grande.
- **Congelamiento:** desde el lunes 23/11, solo arreglos.

**Lo que toca el legajo o una DL.**
- **DL-077** (BE no elige la sesión): PG-01 propone la que sigue en el orden que armó el profesional. Solo con PG-D1
  ratificada; la alternativa es el desplegable que pensó Dirección, sin ninguna destacada.
- **DL-137 D-7** (lo nuevo, en operaciones nuevas): PG-15 suma API-TRN-25 y API-TRN-25-LISTA, aparte de confirmar la
  sesión (PG-D10), y PG-16, una familia propia de BE, **NPP** (API-NPP-01 a 03), que la guardia de trazabilidad declara
  con esta DL al programarse (PG-D11).
- **B10-01 §36 y 02 §14:** PG-19 guarda en espera lo que se anota sin señal y nunca lo muestra como guardado; no es el
  «modo offline integral» que el MVP deja fuera.

**Opciones para Dirección.**
- **A (recomendada):** ratificar PG-D1 a PG-D15 como se recomiendan y programar por tandas, con el calendario de arriba.
- **B:** lo mismo, con PG-D1 en su alternativa (el desplegable, sin destacar ninguna sesión), y PG-15 y PG-16 después
  del 25/11, para que la tanda B no toque la API.

---

## DL-174 — Los gráficos de BE: la historia de la persona en el tiempo, alineada o superpuesta, y los enfoques del profesional

**Prioridad:** alta (la visión longitudinal de BE; amplía una regla de «Analizar» y suma una familia de operaciones, sin
cambiar una garantía del legajo) · **Documento:** TEST-PRJ-009 · RNF-ACC-001 y B10-10 · RF-025 · REG-06-105 ·
REG-06-162 · REG-06-165 y 166 · B10-07 · B10-08 §21-§23 · B10-09 §15-§28 · 09 v0.11 §18-§23 · INV-06-153 · INV-06-192 ·
M-11 · DL-126 · DL-128 · DL-137 D-7 · DL-152 · DL-153 · DL-158 · DL-161 · DL-163 · DL-165 · DL-167 · DL-169 · DL-171 ·
DL-173 · **Estado:** DECLARADA el 2026-11-14 (`docs/paquetes/WP-GRAFICOS.md`, sin integrar). GR-D0 a GR-D10, tomadas
por la delegación de Dirección según la recomendación; GR-T01 a GR-T19, a ratificar.

**El pedido.** El 2026-11-14, Dirección aprobó la propuesta de gráficos («Aprobadas las 25 sugerencias de gráficos») y
sumó dos ideas: que los profesionales puedan ver los gráficos «uno arriba del otro, superpuestos en el mismo gráfico si
comparten la x o alineados uno arriba del otro […] además de los sugeridos», y «su stand de gráficos favoritos para
elegir ver en ese plan o persona hasta que lo vayan cambiando». Pidió, además, empezar ya («ya tienes que ponerte a
trabajar en eso»). Las decisiones de la propuesta se toman por la delegación vigente: «a menos que sea una decisión
crítica con criterio haz lo que me recomiendes».

**Las partes.**
- **GR-01 a GR-25**, los 25 gráficos de la propuesta: diez de Entrenamiento (GR-01 a GR-10), cinco de Nutrición (GR-11
  a GR-15), siete de Antropometría (GR-16 a GR-22) y tres que cruzan áreas (GR-23 a GR-25: la cinta del tiempo, dos
  etapas y lo de sus semanas anteriores).
- **SP-01 a SP-08**, los ocho cruces entre áreas, cada uno con su ventana de lectura fijada antes de mirar, lo que
  también cambió, la frase «Coinciden en el tiempo; esto no prueba que una cosa cause la otra.» y su prueba del caso
  negado.
- **GR-26, «Armá tu gráfico»:** «Alineadas» (por defecto) y «Superpuestas» (si comparten el eje X), en «Analizar» y en
  «Patrones».
- **GR-27, los enfoques:** conjuntos de hasta seis gráficos, propios del profesional, que se eligen para una persona o
  para uno de sus planes y quedan hasta que se cambien.
- **«Patrones»:** una vista nueva de la ficha, entre «Resumen» y «Línea de tiempo», y una pestaña del panel de la
  estación en los dos editores.

**El calendario.**
- **Sin congelamiento (Dirección, 2026-11-14):** «Todo se integra lo antes posible una vez que esté aprobado, no
  retrasamos las cosas por la planificación, si adelantamos la producción se adelanta todo». Aprobado = la revisión
  adversaria sin altas ni medias pendientes y la CI en verde.
- **Fase 1:** GR-01 (reducida), GR-04 (la marca) y GR-16, en `wp-graficos-fase-1`, programada el 14/11.
- **Fase 2, adelantada:** se programa desde el 14/11 en cinco ramas (la base; Entrenamiento; Nutrición y Antropometría;
  los cruces y «Analizar»; «Patrones» y los enfoques), y cada una entra apenas queda aprobada: la base primero; la API
  de los enfoques, después de la base y de la rama de los cruces.
- **Fases 3 y 4, a continuación:** lo ratificado que espera programación y el caso 2 (fase 3), y lo que pide una DL o un
  desafío del legajo (fase 4). **Fase 5, después del piloto** (una condición de producto ratificada, que Dirección puede
  adelantar): el peso en casa, los hábitos y otras áreas.

**Lo que toca el legajo o una DL.**
- **DL-126 (se amplía, no se cambia; GR-T04):** dos series comparten un eje solo si comparten familia y unidad, como
  hoy. Por el pedido de Dirección, «Superpuestas» admite además dos unidades, una a cada lado, con hasta tres series del
  mismo eje X, la escala de «Alineadas» y la frase. En la URL y en API-VAN siguen `PANELS` y `OVERLAY`, y las vistas
  guardadas de antes se ven igual. La regla de la propuesta de no usar doble eje sigue en los sugeridos y en los cruces
  preparados.
- **DL-137 D-7:** GR-27 suma una familia propia de BE, **GRF** (API-GRF-01 a 07), que la guardia de trazabilidad declara
  con esta DL al programarse, y dos tablas con una migración que solo agrega. La APK no la lee (DL-152).
- **ED-75 (DL-171):** el cuadro del ejercicio se abre para todos los ejercicios («La vez pasada» en la fase 1; el
  historial de GR-03, GR-05 y GR-06 en la fase 2). La tarjeta de fuerza sigue solo en la lista de la v1 (RM-16).
- **RF-025 y DJ-14 (GR-D6):** los gráficos arrancan en el inicio del acompañamiento y lo dicen. Abrir la historia de un
  profesional anterior sería un desafío, después del piloto.
- **INV-06-153 y M-11:** la palabra prohibida sigue prohibida; GR-09 espera su término (GR-D2, con su DL en la fase 3) y
  GR-08 entra solo como desafío de M-11.
- **DL-163 D-13:** el caso 2 de los cruces llega por API-RES, después de TB-29 y de la revisión legal (fase 3).
- **Las DL que se abren después, cada una en su fase:** GR-D2 (el término de TB-34), GR-D4 (el error técnico de
  medición), GR-D8 (lo de sus semanas anteriores), GR-D9 (el perímetro corregido) y GR-D10 (las versiones anteriores de
  los hábitos).

**Opciones para Dirección.**
- **A (vigente, por la delegación):** las decisiones como se recomiendan, y todo se integra apenas queda aprobado.
- **B:** lo mismo, pero «Superpuestas» solo con una unidad (la regla de hoy de DL-126, sin doble eje).

---

## DL-175 — Tu historia anterior: el profesional nuevo ve lo que pasó antes en su área, si la persona lo autoriza

**Prioridad:** alta (es un pilar con que Dirección presenta BE; cumple una previsión del 08 que no estaba programada, sin
cambiar una garantía del legajo) · **Documento:** 08 §14.1 (la fila «Cambio de profesional») · REG-06-55 · RF-025 ·
05 §5.8.2.1.4 (escenario 4) · 08 §12.2 · 08 §19.7 · RNF-PRI-002 · PG-12 · PG-16 · DL-034 · DL-115 · DL-137 D-7 · DL-152 ·
DL-163 D-13 · DL-167 (DJ-14) · DL-174 (GR-D6) · **Estado:** PROGRAMADA el 2026-11-15 en `wp-historia-anterior` (PR
abierto, sin integrar), con la revisión adversaria del mismo día arreglada. HA-T01 a HA-T16, a ratificar.

**Qué dice el legajo.**
- **08 §14.1, la fila «Cambio de profesional»:** «El nuevo profesional NO hereda acceso: nuevo Vínculo + nuevo
  consentimiento; ve la historia previa **solo si el titular lo consiente** en el alcance del nuevo consentimiento»
  (REG-06-55; RF-025).
- **REG-06-55:** «La Identidad BE del asesorado permanece; autoría/procedencia históricas no cambian; el nuevo profesional
  requiere Solicitud, aceptación, Consentimiento y Autorización propias».
- **RF-025:** BE conserva la identidad longitudinal y la procedencia «sin transferir acceso automáticamente a otro
  profesional»; «cada profesional solo consulta lo autorizado». El escenario 4 del 05 (§5.8.2.1.4): «el nuevo profesional
  solo accede a lo autorizado específicamente».

**Qué había.** Nada que lo permitiera: cada lectura del profesional se acota a sus propios planes
(`apps/api/src/analisis/fuentes.ts` filtra con `versionDePlan: { plan: { profesionalId } }`), y `hayRegistrosDeOtros` solo
avisa que hay registros con otro profesional. DJ-14 (WP-EDITORES-PROFESIONAL) respondió «No: RF-025, desde el inicio del
acompañamiento», y GR-D6 (WP-GRAFICOS, DL-174) lo dejó como un desafío para después del piloto.

**El pedido.** Dirección presenta BE con este pilar: «si la persona cambia de profesional, con BE no tiene que empezar de
cero; el nuevo puede ver su historial y en qué contexto ocurrió, para ver qué le funcionó mejor y decidir con más
información». El 2026-11-15 eligió «Programarlo», con estas reglas, que no se discuten:
- **quién y cuándo:** la persona autoriza, desde la app, a un profesional nuevo de un área a ver su historia anterior **de
  esa área** (lo que pasó con otros profesionales en esa misma área);
- **cómo lo ve:** en solo lectura y marcado como de otro profesional;
- **qué entra:** los planes que tuvo (las versiones activadas, nunca los borradores), lo que registró bajo esos planes, las
  tomas antropométricas (con su método) y las decisiones de las revisiones (resultado, fundamento y próxima acción);
- **qué no entra nunca:** las notas privadas del profesional anterior (PG-16), sus borradores ni sus notas internas;
- **cómo se controla:** se puede retirar en cualquier momento, queda auditada y la persona ve cuándo la miró (como «quién
  miró» de PG-12).

**Qué se hizo** (`docs/paquetes/WP-HISTORIA-ANTERIOR.md`).
- **Una autorización propia, no un campo del B2** (HA-T04 y HA-T05): `autorizacion_de_historia_anterior`, de la persona,
  por componente de vínculo (un profesional en un área, DL-034), versionada y de solo agregar, con el texto aceptado y su
  hash. Es el patrón de lo que la persona comparte con un profesional (los hábitos y lo de otras áreas, DL-163 D-13): se da
  y se retira sola, sin tocar el consentimiento del vínculo.
- **La familia HIA** (DL-137 D-7: lo nuevo va en operaciones nuevas): API-HIA-01 a 03, de la persona (ver, autorizar y
  retirar, con Idempotency-Key), y API-HIA-04, del profesional (la historia anterior de un área, por tramos). La lectura
  pasa por el PDP del área y por la autorización vigente; si falta algo, el 404 de lo inexistente. Cada lectura queda
  registrada y la persona la ve. Migración `20261115120000_historia_anterior`, que solo agrega.
- **La APK:** «Tu historia anterior de …» en «Quién ve qué», debajo del profesional de cada área, con el interruptor y
  «Miró tu historia anterior el …»; y la tarjeta opcional al aceptar a un profesional nuevo de un área en la que ya hubo
  otro (por omisión, no se comparte).
- **El website, lo mínimo:** la ruta `/pro/advisees/previous-history`, desde «Más» en la ficha, con el aviso fijo, las
  versiones de los planes con sus fechas, lo registrado por semana, las tomas con su método y las decisiones. Sin la
  autorización, cómo pedírsela, sin insinuar datos. No toca los gráficos, «Analizar» ni la cinta.

**La tensión con el legajo.** El 08 dice «en el alcance del nuevo consentimiento»: leído al pie de la letra, la historia
previa sería un alcance más del B2 del vínculo nuevo. Se programó como una autorización aparte, con su texto propio, por
tres razones: el B2 es un texto legal que las personas ya aceptaron (cambiarlo pide una revisión legal y una versión nueva
que todas tendrían que volver a aceptar); una autorización aparte se da y se retira sin tocar el acceso del vínculo
(RNF-PRI-002); y es el patrón que BE ya usa para lo que la persona comparte con un profesional. El consentimiento del
vínculo sigue siendo condición: sin el B2 vigente, el profesional no la ve (HA-T09). Y desde la revisión adversaria, la
autorización vive dentro del B2 de su componente: revocarlo la retira, y otorgarlo de nuevo no la devuelve (HA-T14).

**La revisión adversaria (2026-11-15).** Veinticuatro hallazgos (privacidad, datos y experiencia), nueve medios. Se
arreglaron todos los medios y los bajos con su prueba, salvo dos: el tope de filas (el website pide hasta 90 días y la
medición del tramo de 366 queda para la cohorte) y el objetivo nuevo de «Cambiar objetivo» (declarado en HA-T07). Lo
principal: la última lectura es por componente de vínculo; revocar el B2 retira la historia (HA-T14); API-HIA-01 dice si
hoy hay acceso, y la APK no dice «La ve» sin él (HA-T15); compartir abre el texto entero (HA-T16); lo de antes se ve como
estaba en el corte (HA-T03); la tarjeta también al aceptar por invitación; el origen de cada medición en el website; un
índice parcial para las lecturas que ve la persona; y las carreras, probadas contra la base. El texto que se acepta
cambió antes de integrar, con su hash nuevo. La tabla, en el §6 del paquete.

**Lo que amplía.** DJ-14 (DL-167) y GR-D6 (DL-174) quedan ampliadas, no reemplazadas: el profesional nuevo ve la historia
anterior **solo con la autorización de la persona y en su página propia**; los gráficos, «Analizar» y la cinta siguen
arrancando en el inicio del acompañamiento hasta la segunda etapa, cuando entren las ramas de WP-GRAFICOS.

**Lo que queda.**
- La segunda etapa: la historia anterior en los gráficos (un tramo marcado «de otro profesional», antes del inicio del
  acompañamiento), con su desafío de GR-D6.
- Las lecturas nuevas de la APK se congelan con su próxima candidata (DL-152); los fixtures no se tocaron.
- La validación jurídica del texto (es una propuesta, HA-T05), TalkBack en el teléfono y la evidencia de pantalla.

**Lo que cambió después (DL-176, WP-COMPARTIR, 2026-11-15).** Dirección pidió que compartir sea casi por omisión: al
aceptar a un profesional nuevo, la historia anterior es una cosa más de la pantalla única de consentimiento, **marcada** si
antes hubo otro profesional en esa área, y se desmarca con «Elegir qué compartir». HA-T01 quedó actualizada en el paquete;
la tarjeta opcional (HA-07) se retiró. La autorización, su texto, su retiro y la lectura del profesional no cambian.

**Opciones para Dirección.**
- **A (programada):** la autorización aparte, como está, con HA-T01 a HA-T16 como se recomiendan.
- **B:** sumar la historia previa como un alcance del B2 (otra versión del texto del vínculo, que las personas vuelven a
  aceptar); la autorización aparte quedaría como el interruptor dentro de ese consentimiento.
- **Sobre HA-T14:** como está (revocar el B2 la retira; el A3 y la pausa, no, y la APK dice que no la ve), o más estricta
  (también el A3 la retira, distinto de los hábitos y de lo de otras áreas), o como antes de la revisión (ninguna la
  retira, y la APK solo avisa que vuelve sola).

## DL-176 — Compartir casi por omisión: una sola pantalla de consentimiento al aceptar el vínculo

**Prioridad:** alta (Dirección lo pone en el centro de la app: «que se pueda ver el historial para planificar con
conciencia de otras áreas») · **Documento:** Ley 25.326 art. 5 y art. 7 · 08 §12.2, §12.3, C-12 y §14.1 · 10-B04 §7-§9
(«Aceptar y compartir datos»; CAND-10-CON-A) · INV-06-53 · 10-B02 §7 · RNF-PRI-002 · DL-115 · DL-137 D-7 · DL-152 · DL-163
D-13 · DL-165 D-9 y D-25 · DL-175 (HA-T01 y HA-T16) · **Estado:** PROGRAMADA el 2026-11-15 en `wp-compartir` (PR abierto,
sin integrar). CMP-D1 a CMP-D16, a ratificar.

**La decisión de Dirección (2026-11-15, textual).** «tiene que ser algo casi por default, o que la opción sea súper
sencilla, lo único que tiene que generar rozamiento debería ser el conectar con el profesional, sea por QR, link, o lo que
sea, pero después los permisos para que vean los datos y que puedan compartir los datos de otras áreas etc… sea casi como
aceptar todo, pero es el centro de la app casi, que se pueda ver el historial para planificar con conciencia de otras
áreas… simplemente el permiso es por el área legal y su consentimiento de datos de salud».

**Qué había.**
- **Compartir entre áreas no tenía pantalla.** API-RES-02 y 03 y API-RES-09 y 10 existían, la APK solo leía API-RES-01
  («quién miró», PG-12) y ni la APK ni el website escribían: solo las cuentas de la cohorte, cargadas así.
- **La historia anterior era opt-in** (DL-175, HA-T01: la tarjeta al aceptar, con «Ahora no» por omisión).
- **Aceptar a un profesional eran varios actos:** aceptar el vínculo, autorizar su área (B2) en otra pantalla, el A3 si
  faltaba (el «último paso»), y los hábitos en «Mis hábitos».

**Qué dice el legajo, y dónde tensiona.**
- **10-B04 §7-§9:** el botón para aceptar el vínculo es «Aceptar vínculo», y «Aceptar y compartir datos» está prohibido
  «porque fusiona vínculo + B2»; el siguiente paso es revisar el consentimiento. **INV-06-53:** aceptar no crea el B2.
  Se respetan: el vínculo se sigue aceptando aparte, y «Aceptar y compartir» es el botón de la pantalla de consentimiento,
  que aparece enseguida (CMP-D1).
- **CAND-10-CON-A (10-B04):** el B2 es un acto explícito, «sin casilla premarcada». **10-B02 §7:** el A3 es un acto aparte.
  Se tensionan: la pantalla única trae todo marcado y un toque lo acepta. El acto sigue siendo explícito (nada se escribe
  sin tocar «Aceptar y compartir», que dice qué acepta) y cada cosa queda como un acto separado, con su texto, su versión y
  su auditoría; pero van juntos y preseleccionados. Es la duda legal principal (abajo).
- **Ley 25.326, art. 5:** libre, expreso e informado. La pantalla dice en pocas líneas qué ve el profesional y para qué,
  cada cosa en una línea (qué, de quién, para quién y para qué) y los textos completos de lo marcado en la misma pantalla,
  plegados con su versión y su huella; «Elegir qué compartir» deja desmarcar cada cosa y «Ahora no» no escribe nada.
- **08 §12.2 (la mostrada es la aceptada) y C-12 (ampliar es una aceptación nueva):** el toque manda los ids de los textos
  mostrados y la API los exige vigentes; cada ampliación es una versión nueva de su autorización.

**Qué se hizo** (`docs/paquetes/WP-COMPARTIR.md`).
- **La familia CMP** (DL-137 D-7), sin migración: API-CMP-01 (lo que la persona puede compartir y lo que ya comparte, con la
  versión de lo que vio y los textos), API-CMP-02 (un toque: todos los actos elegidos en una sola transacción, todo o nada,
  cada uno con su texto, su versión, su hecho y su fila de auditoría) y API-CMP-03 (dejar de compartir una cosa, desde
  ahora, sin el A3). El B2 y el A3 se otorgan con la misma lógica de API-CON-02 y 06, ahora dentro de otra transacción.
- **La APK:** la pantalla única al aceptar (en Vínculos y por el enlace, el QR o el código), con «Aceptar y compartir»,
  «Elegir qué compartir» y «Ahora no»; la tarjeta única de Inicio para quien ya tiene vínculos («Compartir todo con tus
  profesionales», una vez); y en «Quién ve qué», un interruptor por cosa debajo de cada profesional y los pedidos para
  responder («Sí, compartir» / «Ahora no»).
- **Las reglas que no cambian:** retirar siempre se puede y corta hacia adelante; lo ajeno o no autorizado responde igual
  que lo inexistente; las notas privadas del profesional nunca se comparten; Administración no ve datos de salud; el
  vocabulario (ubicar, nunca calificar; sin «asesorado», «cumplimiento», «adherencia», «racha» ni «puntaje»; en Nutrición,
  sin «%»); TalkBack, la letra grande y los dos temas.

**Decisiones a ratificar** (CMP-D1 a CMP-D16, con el detalle en el §3 del paquete): el vínculo aparte y la pantalla
enseguida (D1); qué trae marcado, con lo recíproco (D2); lo retirado antes no vuelve marcado (D3); el A3 en la misma
pantalla y como condición de lo demás (D4); los hábitos «si corresponde» (D5); la versión de lo que se vio (D6); solo lo
elegido, sin extender en silencio (D7); los textos en capas (D8, distinto de HA-T16 en esta pantalla); retirar una cosa con
CMP-03 (D9); lo ajeno igual que lo inexistente (D10); la auditoría por acto (D11); la tarjeta marcada en el teléfono (D12);
«Quién ve qué» deja de ser solo de lectura (D13); los pedidos (D14); una familia propia, congelada con la próxima
candidata (D15); y HA-T01 actualizada (D16).

**Las dudas legales** (para la validación jurídica): lo preseleccionado con un solo botón frente al art. 5 y el art. 7 (y
frente a CAND-10-CON-A); varios consentimientos en un toque (¿es granular?); el A3 junto al B2 y a lo demás (10-B02 lo
trata como un acto aparte); los textos en capas (¿alcanza para «informado» y 08 §12.2?); lo recíproco (la persona comparte
un plan que escribió otro profesional); que los textos siguen siendo propuestas o de demostración (ninguno nuevo); y, lo
sumó la revisión del PR, que los botones no pesan lo mismo («Aceptar y compartir» es el principal y «Ahora no» un enlace).

**Lo que corrigió la revisión del PR (2026-11-15).** Lo retirado de a una cosa en «Quién ve qué», con otras todavía
compartidas, volvía marcado en «Compartir todo» y en lo recíproco al aceptar a otro profesional (la versión vigente no lo
dice): ahora la propuesta lee lo que la persona ya decidió (cada renglón que tuvo alguna versión y el último pedido de cada
profesional), y CMP-D3 lo detalla. «Quién ve qué» dice el nivel en que se ve hoy, no el que se ofrece.

**Opciones para Dirección.**
- **A (programada):** el vínculo aparte, y después una pantalla única con todo preseleccionado y un toque.
- **B:** un solo toque que acepte el vínculo y comparta (cambia 10-B04 e INV-06-53; los mismos toques que A).
- **C (más conservadora):** la misma pantalla, sin nada preseleccionado más que su área (el B2), y «Compartir todo» como
  segundo botón (menos «casi por omisión», más cerca de CAND-10-CON-A).

**Lo que queda.** Congelar las lecturas nuevas de la APK con la próxima candidata (DL-152); verlo en el teléfono (TalkBack,
la letra grande, los dos temas) con la evidencia de pantalla; la validación jurídica de las dudas; y, si Dirección lo
quiere, la marca de la tarjeta en la base (CMP-D12).

---

## DL-177 — El profesional entra solo con su contraseña: sin el autenticador hasta tener un código por correo

**Prioridad:** alta (toca el acceso a datos de salud de terceros) · **Documento:** 08 §25 (el segundo factor del
profesional «antes de operar con datos reales») · 08 §42, condición 6 del gate · Ley 25.326 art. 2, 7 y 9 (datos
sensibles y medidas de seguridad) · RNF-PRI-002 · DL-155 (Administración) · DL-169 (UF-11, UF-D12, UF-T19 y UF-T56) ·
DL-172 (RF-004, la familia MET) · **Estado:** DECIDIDA por Dirección el 2026-11-18 · PROGRAMADA en
`wp-sin-autenticador-profesional` (PR abierto, sin integrar) · la transición y lo demás, **a ratificar**.

**La decisión de Dirección (2026-11-18).** El profesional ya no usa el autenticador (TOTP) para entrar: se loguea solo con
su contraseña, o con Google, y nunca se le pide el código de 6 dígitos. Más adelante habrá una verificación por correo, que
hoy está apagada y no se programa. Administración sigue igual: contraseña y autenticador, con su vencimiento de 15 minutos
sin actividad. La persona no cambia: nunca tuvo segundo factor.

**Qué había (UF-11, DL-169).** Una sesión común de una identidad con perfil profesional actuaba como profesional solo con
el segundo factor verificado en esa sesión. Sin él, no respondían el PDP, las áreas, las listas donde es el profesional,
las invitaciones, sus novedades como profesional ni vincular o desvincular Google. La primera vez lo configuraba dentro de
los 10 minutos de entrar (el QR, la clave y diez códigos de recuperación), y en cada sesión nueva escribía el código
(«Confirmá que sos vos»). Administración podía restablecerlo (API-ADM-19, UF-T56).

**La transición elegida: «solo contraseña hasta tener correo».**
- **Una sola llave de política, en el dominio:** `SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO`, hoy en `false`. Así,
  `SesionGuard` decide NO_REQUERIDO para toda sesión común, con perfil profesional o sin él, y lo profesional responde con
  la contraseña o con Google. No es una variable de entorno: cambiarla es un cambio de código revisado, no un interruptor
  del servidor.
- **API-MFA-01** responde NOT_REQUIRED, y **API-MFA-02 a 06**, 422 INVALID_STATE_TRANSITION sin crear filas. La auditoría
  registra el motivo `SEGUNDO_FACTOR_NO_EXIGIDO`; la persona sigue con `SIN_PERFIL_PROFESIONAL`. El contrato conserva su
  forma y solo cambia su descripción.
- **Los datos no se tocan:** las tablas del autenticador, los autenticadores ya configurados, los códigos y los
  restablecimientos quedan como están, sin uso para el profesional. No hay migraciones.
- **En el website,** la compuerta de `/pro` sigue puesta y deja pasar, porque la API dice NOT_REQUIRED. «Seguridad de tu
  acceso» sale del menú. Si alguien entra por la dirección, la pantalla dice cómo entra hoy, que vendrá un código por correo
  y cómo cuidar la contraseña. También avisa que una aplicación de códigos ya configurada para BE se puede borrar. La APK
  no tenía nada del segundo factor, así que no cambia.
- **API-ADM-19 sigue en el contrato y funciona, pero la consola no la ofrece** mientras la política no lo exija. Las
  razones:
  - Ofrecer «restablecer el segundo factor» de algo que el profesional no usa confunde a quien administra.
  - Borrar la operación obligaría a reescribirla y volver a probarla cuando vuelva una verificación.
  - Por la API, todavía sirve para dar de baja un autenticador que configuró otra persona antes de que vuelva la política.

  Para un profesional que no puede entrar, el camino es la recuperación asistida (API-ADM-18), que ya estaba en la misma
  pantalla y cierra sus sesiones.
- **Administración no se debilita:** no lee esta política, porque su guard y su segundo factor son los de DL-155. Las
  pruebas fijan cuatro cosas:
  - la contraseña sola no lee ni decide nada (403 MFA_REQUIRED);
  - el código vence a los 15 minutos sin actividad;
  - la sesión común de un profesional no sirve en la consola;
  - su contraseña no abre la consola.

**El riesgo, dicho con honestidad.**
- **Una sola llave para datos de salud de terceros.** Hasta que exista el código por correo, alcanza con la contraseña de un
  profesional para ver y decidir sobre los datos de salud de todas las personas que acompaña. Alguien puede conseguirla por
  phishing, porque el profesional la reutilizó en otro sitio que se filtró o mirándola por encima del hombro. Con el
  autenticador, la contraseña sola no alcanzaba.
- **Ley 25.326:** el art. 9 obliga al responsable a adoptar medidas técnicas y organizativas que garanticen la seguridad y
  la confidencialidad de los datos, y los de salud son sensibles (art. 2 y art. 7).
  - Bajar a un factor no incumple la ley por sí solo, pero debilita una medida que el propio 08 §25 declaraba necesaria
    «antes de operar con datos reales» y que 08 §42 ponía como condición 6 del gate.
  - **Esta DL contradice esas dos líneas del legajo, por decisión de Dirección.** El gate queda con la condición 6
    suspendida hasta la etapa siguiente, y conviene que la validación jurídica lo sepa.
- **Lo que sigue protegiendo:**
  - la contraseña, con su política y el límite de intentos de la API;
  - las sesiones con vencimiento, y la revocación que vale desde el pedido siguiente;
  - el aviso por correo al cambiar cómo se entra (DL-172 D-11);
  - la auditoría de cada lectura profesional;
  - el PDP, con el consentimiento de la persona;
  - la recuperación asistida, que cierra todas las sesiones;
  - si el profesional entra con Google, el segundo factor de su cuenta de Google.
- **Mitigaciones sin código, recomendadas mientras tanto:**
  - pedir a los profesionales reales una contraseña que no usen en otro lado, o que entren con Google con la verificación
    en dos pasos activa;
  - no usar BE en computadoras compartidas.

  La pantalla «Seguridad de tu acceso» ya lo dice.

**La etapa siguiente (no programada; a declarar con sus IDs).** Un código de un solo uso por correo, que se pide **solo al
entrar desde un dispositivo nuevo** (o desde uno que no se usó en un tiempo), no en cada sesión. Es lo que hacen las apps
líderes para que el profesional no sienta fricción todos los días. Necesita:
- un envío de correo confiable en producción (hoy el correo es de mejor esfuerzo);
- una marca de dispositivo conocido que no sea un dato de seguimiento;
- el límite de intentos y la auditoría;
- el texto de la pantalla.

Cuando esté, la política vuelve a exigir un segundo factor, con el correo como método. El autenticador puede quedar como
opción para quien lo quiera.

**Opciones para Dirección.**
- **A (programada):** solo contraseña hasta tener el correo, y la consola no ofrece API-ADM-19.
- **B:** lo mismo, con el autenticador como opción para el profesional que lo quiera. Es más seguro para quien lo elige,
  pero vuelve a mostrar la pantalla de configuración y suma un caso que probar.
- **C (la más cuidadosa):** solo contraseña para los profesionales de prueba, y el autenticador obligatorio para los que
  operan con datos reales hasta tener el correo. Respeta la condición 6 de 08 §42, con la fricción que Dirección quiso
  sacar.

**Decisiones a ratificar.**
- La transición «solo contraseña hasta tener correo» (opción A).
- Que la política sea una constante del dominio y no una variable de entorno.
- Que API-ADM-19 quede en el contrato y fuera de la consola.
- Que lo configurado no se borre.
- La suspensión de 08 §25 y de la condición 6 de 08 §42 hasta la etapa siguiente.

**Lo que queda.**
- Integrar el PR.
- Declarar la etapa del correo con sus IDs.
- Avisar a los profesionales que ya habían configurado el autenticador que no lo van a necesitar.
- Llevar el riesgo a la validación jurídica.

---

## DL-178 — Las series de calentamiento: se indican y se registran, pero no cuentan

**Qué decidió Dirección (2026-11-18).** Dentro de un mismo ejercicio, el profesional indica series de calentamiento,
escalonadas en carga, antes de las efectivas. Las de calentamiento se registran, pero no cuentan.

**Qué dice el legajo.** El 06 y el 09 no tienen un tipo de serie: toda serie planificada o registrada es una serie del
ejercicio, y todo lo que compara, cuenta o estima las toma a todas (REG-06-105, la comparación serie por serie, DL-122,
DL-161, la estimación BE-E1RM de DL-171). Un calentamiento cargado como serie entraba en:
- la cuenta de series y la barra de la sesión;
- «La vez pasada», el historial del ejercicio y Analizar;
- el 1RM estimado: 140 kg × 5 de una aproximación pesaba como la serie efectiva más cargada del día.

**Lo programado (`wp-series-de-calentamiento`, PR abierto, sin integrar).**
- **El dato.**
  - Cada serie, la indicada en el plan y la registrada por la persona, lleva `setKind`: `WORKING` (efectiva, el valor por
    omisión) o `WARM_UP` (calentamiento).
  - Es un enum y no un booleano, para sumar otros tipos después (`TipoDeSerieSchema`).
  - Las reglas viven en un solo módulo del dominio, `packages/domain/src/tipos-de-serie.ts`, que usan la API, el website y
    la APK.
- **La migración.** Las series no son filas: viven dentro del JSONB de la versión de plan, de su instantánea, del borrador
  y de la ejecución, como todo lo de cada serie (DL-122, DL-161). Por eso el «default `WORKING`» es la ausencia de la clave:
  - no se reescribe ninguna fila ni ninguna huella de instantánea;
  - todo lo indicado y registrado antes queda con todas sus series efectivas y responde igual;
  - solo se guarda `WARM_UP` (`tipoGuardado`): una serie efectiva queda idéntica a las de antes;
  - lo único que cambia en la base es la lista de capacidades que acepta `capacidad_de_cliente_declarada`, que suma
    `training-set-kinds-1` (migración aditiva `20261118120000_capacidad_tipos_de_serie`).
- **El contrato.** El campo es opcional en lo que entra (si falta, vale `WORKING`) y explícito en lo que sale. DL-152 pone
  una condición: las APK instaladas validan con esquemas estrictos y rechazarían un campo que no conocen.
  - La API arma cada serie con su tipo, `WORKING` incluido.
  - Un interceptor de Entrenamiento (`SinTipoDeSerieInterceptor`) lo saca solo para el cliente que no declara
    `training-set-kinds-1`. La 0.29.0-candidata.1 recibe exactamente lo de antes, y su prueba de lecturas no cambia.
  - Un plan con calentamiento no se le entrega a un cliente sin la capacidad, que lo vería todo efectivo y lo registraría
    así. «Hoy» lo informa como no disponible y el detalle es el 404 no revelador, como en DL-122.
  - Un plan así no se activa mientras el titular no haya usado una APK que declare la capacidad (409
    `CLIENT_CAPABILITY_REQUIRED`, con su texto). API-SER-01 se lo informa al profesional en `setKindsDelivery`, y el
    editor lo dice antes de activar.
  - La APK vieja no se rompe: sin el campo, todo es efectivo.
- **El orden.** En el plan, las de calentamiento van arriba. La API rechaza una de calentamiento después de una efectiva
  (`WARM_UP_AFTER_WORKING_SET`, dentro de `TRAINING_PLAN_STRUCTURE_INVALID`): no reordena en silencio.
- **La numeración.**
  - `setIndex` sigue siendo la posición real de la serie, contando el calentamiento. Es la identidad con la que se
    registra, se corrige y se mide el tiempo.
  - Lo que se muestra y lo que se compara entre sesiones es el **número efectivo**: las efectivas se numeran 1, 2, 3, como
    hoy, y el calentamiento lleva «C».
  - La serie 1 de hoy (la tercera que hizo) se compara con la serie 1 de una sesión sin calentamiento.
  - Sin calentamiento, el número efectivo es el `setIndex`.
- **Lo que no usa las de calentamiento.**
  - La comparación serie por serie (`compararEjecucion`): saca el calentamiento de las filas y lo deja aparte. De ahí
    salen la tira de cada sesión, «La vez pasada», el historial del ejercicio, la evolución por serie, Analizar
    (`SETS_RECORDED` y las métricas por serie), las comparaciones de etapas y los cruces.
  - El 1RM estimado (Epley v1): «la de mayor carga por sesión» se elige solo entre las efectivas (`seriesDeLasSesiones`).
  - Las cuentas de series: la de la línea de tiempo («Series efectivas con datos»), la de «Registros» y la del plan.
  - En la APK, la barra de la sesión y la cuenta del registro.
  - Una serie es de calentamiento si lo dice el registro **o** el plan para ese `setIndex`: así tampoco entra un registro
    hecho sin el campo.
- **Los textos.** Cuando un texto cuenta las series de un ejercicio o de una sesión con calentamiento, dice «series
  efectivas» y nombra el calentamiento aparte: «3 series efectivas + 2 de calentamiento». Sin calentamiento, el texto queda
  como siempre («4 series»), así lo de antes responde igual.
- **El website.**
  - En la planilla del editor, cada serie tiene la marca «C». Al marcarla, la serie sube arriba del ejercicio, las
    efectivas se numeran 1, 2, 3 y la ayuda dice que el calentamiento se registra y no entra en los cálculos.
  - El plan, la hoja para descargar, las ejecuciones y los tiempos lo muestran como «C» o «Calentamiento».
  - La prescripción rápida («4×8») describe las efectivas y deja el calentamiento como estaba.
- **La APK.** Declara `training-set-kinds-1`.
  - La fila de un calentamiento lleva «C» y se nombra «Calentamiento». El lector de pantalla dice además que no cuenta.
  - Su banda dice «Plan del calentamiento», y la acción, «Empezar», «Terminar» o «Registrar calentamiento».
  - Se registra con `setKind: WARM_UP`: en la sesión, en el registro rápido y en la corrección.
  - La barra de la sesión, «Serie N de M» y la cuenta del registro son de las efectivas.

**Por qué así y no de otra forma.**
- **Una columna por serie** obligaba a sacar las series del JSONB. Era una migración de datos grande, con riesgo sobre las
  huellas de las instantáneas, para un dato que el JSONB ya guarda con el mismo «default».
- **Mandar `WORKING` también a la APK instalada** la rompía, porque valida con esquemas estrictos (DL-152).
- **Renumerar `setIndex`** (que el calentamiento fuera 0, −1…) cambiaba la identidad de lo registrado, de las correcciones
  y de los tiempos.

**Opciones para Dirección.**
- **A (programada):** lo de arriba. El calentamiento se ve en todas las pantallas, se registra y no entra en ningún cálculo.
  Los textos dicen «series efectivas» solo donde hay calentamiento.
- **B:** decir «series efectivas» en todos los textos que cuentan series, también sin calentamiento. Es más uniforme, pero
  cambia textos que hoy leen las personas y las capturas de evidencia, sin que haya nada distinto que distinguir.
- **C:** además, un tercer tipo (por ejemplo, «aproximación» o «vuelta a la calma»). El enum lo admite, pero cada tipo nuevo
  pide decidir si cuenta.

**Decisiones a ratificar.**
- D-1: el «default `WORKING`» como ausencia de la clave en el JSONB, sin una columna nueva.
- D-2: `setKind` explícito solo para el cliente que declara `training-set-kinds-1`, y el plan con calentamiento retenido
  para el que no.
- D-3: el calentamiento arriba como regla del contrato (422), no como reorden silencioso.
- D-4: el número efectivo para mostrar y comparar, con `setIndex` como identidad.
- D-5: una serie es de calentamiento si lo dice el registro o el plan.
- D-6: «series efectivas» solo donde hay calentamiento (opción A).

**Lo que queda.**
- Integrar el PR.
- **Congelar las lecturas nuevas de la APK con la próxima candidata (DL-152).** La APK que declara `training-set-kinds-1`
  lee `setKind` en API-SER-02, API-TRN-09, 14, 14-PERIODO, 15 a 20 y 19-LISTA. Al publicarla, se congela con
  `scripts/congelar-lo-que-lee-la-apk.mjs` y reemplaza a la 0.29.0-candidata.1 en `VIGENTES`.
- Probar en el teléfono una sesión con calentamiento, también con TalkBack:
  - la fila «C» y «Terminar calentamiento»;
  - la barra que no avanza con el calentamiento;
  - el registro con su tipo.
- Revisar con un profesional si la marca «C» se entiende sin la ayuda.

---

## DL-179 — El contexto de la persona en el editor: el panel, la familia CTX y la cita en la evaluación de Nutrición

**Prioridad:** alta (planificar con el contexto a la vista es el centro del trabajo del profesional) · **Documento:** 04
RF-036, RF-057 y RF-071 · 06 §20.4, REG-06-109, CA-FOR-04 · 08 §11-bis, §19.7 y §27.3 · 10-B10:407 · B05 · DL-102 ·
DL-137 D-7 · DL-163 D-13 · DL-164 y DL-165 · DL-173 · DL-176 · **Estado:** DECIDIDA por Dirección el 2026-11-18 (el panel y
su alcance) · PROGRAMADA en `wp-contexto-de-la-persona` (PR abierto, sin integrar) · CTX-D01 a CTX-D18 y CTX-P01 a
CTX-P09, **a ratificar**. Si al integrar el número choca con otro paquete de la misma planificación, se renumera.

**La decisión de Dirección.** «El profesional tiene que tener el contexto de la persona a mano mientras planifica, sin salir
del editor», en el editor del plan de Entrenamiento y de Nutrición, en la evaluación y en el objetivo, con cinco pestañas
(Lo importante, Formularios, Cuerpo, Otras áreas y Notas) y «Citar» al lado de cada respuesta.

**Lo que se declara.**
- **Familia propia de BE, CTX** (el 09 no la tiene; DL-137 D-7): **API-CTX-01** `GET /advisees/{adviseeId}/person-context/answers`
  (las respuestas vigentes a las Solicitudes propias, de las áreas con el PDP permitido) y **API-CTX-02**
  `GET /advisees/{adviseeId}/person-context/body` (la última toma y la anterior: enteras para quien lleva Antropometría; el
  peso y la composición en kilos, con su método, para quien recibe el resumen compartido, con la lectura registrada).
- **API-NUT-01, 02 y 03, aditivas:** `formResponseReferences` en la evaluación de Nutrición, como DL-102 en Entrenamiento,
  con la migración `20261118120000_citas_en_evaluacion_nutricional` (solo agrega una tabla y sus guardias).
- **El criterio de «Lo importante»** por área (el §1 del paquete), con sus fuentes, aplicado solo a lo que los formularios
  de BE preguntan. Lo que las guías piden y BE no pregunta queda propuesto (CTX-P01 a CTX-P05), sin campos nuevos.

**Lo que no cambia.** Ninguna operación de siempre pierde un campo. El texto de «resumen» aceptado por la persona no se
amplía: el cuerpo compartido es lo que ese texto ya promete («de Antropometría, el peso y la composición en kilos, con su
método»). Administración no lee nada de esto. Detalle completo: `docs/paquetes/WP-CONTEXTO-DE-LA-PERSONA.md`.

---

## DL-180 — Los alimentos del catálogo: corregirlos, retirarlos, revisarlos y su grupo

**Decisión de Dirección del 2026-11-16** (el alcance del segundo tramo de la planificación de Nutrición). Paquete:
`docs/paquetes/WP-NUTRICION-ALIMENTOS.md`. Reservada para Nutrición; si al integrar choca con otra, se renumera.

**El hueco.** El legajo prevé que un elemento del catálogo tenga versiones inmutables y una disponibilidad (REG-06-99 a
101), pero no había forma de corregir ni de retirar lo cargado a mano: un error de carga («Proteína en polvo» en test)
quedaba para siempre en el buscador. El buscador tampoco distinguía una tabla oficial de lo que cargó cualquiera, y
Administración no tenía cómo revisarlo.

**Lo programado (NUA-01 a NUA-07).**
- Corregir: una versión nueva, contra la versión vista, con el bloqueo y el conflicto de las recetas. Lo activado, las
  recetas y los registros conservan la versión que citaban (REG-06-101).
- Retirar: una versión RETIRADO. Sale del buscador y de todo lo nuevo; lo que lo cita lo sigue mostrando, marcado.
- Tres niveles de origen: «Verificado», «Tuyo» y «De otro profesional». Lo cargado a mano desde DL-180 se comparte con los
  demás profesionales de Nutrición (con el aviso a la vista); lo de antes, solo cuando su autor lo corrige.
- Administración certifica con una fuente (vale para esa versión) o marca un equivalente de la tabla oficial, viendo solo
  el nombre y los valores, y solo de lo compartido (lo que su autor no compartió lo ve solo él).
- Un ícono por grupo (doce dibujos nuevos de la familia y «Otros» con el genérico), sembrado para la tabla oficial.
- La imagen de la receta al crearla, y los campos de los pasos 3 y 4 del asistente con el estilo de BE.

**Lo que no cambia.** La APK instalada recibe exactamente lo de antes. Nada se borra ni se reescribe: tres migraciones que
solo agregan (tres tablas de solo agregar, sus guardias y la siembra de los grupos).

**Decisiones a ratificar:** NUA-D01 a NUA-D13 (§4 del paquete). Las que más pesan: qué se comparte (NUA-D05), que un
borrador con un alimento retirado se siga guardando (NUA-D03) y que la certificación sea de una versión (NUA-D07).

**Lo que queda.** Medidas caseras, micronutrientes y platos argentinos (NUA-08 a 10, §5 del paquete); validar los íconos;
retirar «Proteína en polvo» en test con la operación nueva, después de integrar (§6 del paquete).

### DL-180, segundo tramo (rama `wp-nutricion-alimentos-2`, 2026-11-19)

**Cambio de dirección de Dirección (Elián, 2026-11-19):** «si carga algo, que sea propio; Administración debe poder ver
quién lo cargó y tener control; si hay x profesionales pidiendo eso, lo puede meter al canon; es un problema si cargan todos
y son compartidos». Reemplaza el «compartir con control» que se había pedido esa misma mañana y deja **sin efecto NUA-D05
y NUA-D13**.

**Lo programado.**
- **Lo propio es propio (NUA-D14):** lo cargado a mano lo ve y lo cita solo quien lo cargó; para los demás, el mismo 404 que
  lo inexistente. No hay nivel «De otro profesional». `alimento_compartido` queda como historia y se cierra.
- **Administración ve y controla (NUA-D15):** todas las cargas, con el nombre de profesional de quien las cargó (nunca sus
  personas ni sus planes), agrupadas por nombre parecido con cuántos profesionales cargaron algo así (API-ALI-08).
- **Sumar al canon (NUA-D16, API-ALI-09):** un alimento verificado de BE, de todos, con la fuente obligatoria; puede partir
  de una carga y marcar las del grupo como equivalentes. El buscador de cada autor sugiere el verificado antes del suyo, y
  crear uno con el nombre de un verificado se avisa antes de guardar, sin impedirlo.
- **Las bajas de la revisión adversaria sobre lo retirado (NUA-D17 a D19):** el borrador acepta solo lo retirado que ya
  citaba; una receta no cita ninguna versión de un alimento retirado; la imagen de una receta recién creada que no quedó
  porque venció la sesión se avisa al volver, con su reintento; «Revisar» lleva el foco al formulario.
- **Medidas caseras (NUA-08, NUA-D20 y D21):** la unidad, la cucharada, la taza y la porción, con su equivalencia; las
  define quien carga el alimento; en la fila del plan se elige la cantidad con ellas; la cuenta va en gramos y la persona
  recibe solo los gramos. La tabla oficial no trae medidas (no se inventan).

**Lo que no cambia.** La APK instalada recibe exactamente lo de antes. Dos migraciones nuevas que solo agregan:
`20261120120000_lo_propio_es_propio` y `20261120130000_medidas_caseras`.

**Lo que queda.** Los micronutrientes clave (NUA-09) y los platos argentinos como recetas de ejemplo (NUA-10), declarados
en el §5 del paquete; mostrar la medida casera en la APK (sin capacidad de cliente: Dirección dijo el 19/11 que nadie tiene
APK viejas); ratificar NUA-D14 a D23. **Dirección ratificó el 19/11 NUA-D01 a D13** con dos ajustes: NUA-D03 (una
receta nueva o corregida no suma un alimento retirado: NUA-D18) y NUA-D07 (Administración ve el nombre de quien lo cargó,
nunca a quién se le indicó; lo del canon nace como un alimento nuevo, con su fuente y sin el nombre de quien lo cargó; el
aviso de no escribir datos de personas en el nombre se mantiene).

---

## DL-181 — La planificación de Entrenamiento: «Fase» para la etapa de varias semanas y el bloque dentro de la sesión

**Prioridad:** alta (es la forma en que el profesional arma cada sesión) · **Documento:** 09v10 §5-§6 (la jerarquía),
B10-06 §8-§23 (el editor), REG-06-104, 105, 111 y 112 (la instantánea y su huella) · DL-122 · DL-152 · DL-178 · B05 ·
**Estado:** DECIDIDA por Dirección el 2026-11-18 (la fase, el bloque y sus dos tipos) · PROGRAMADA en
`wp-entrenamiento-planificacion` (PR abierto, sin integrar, con #288 y #289 adentro) · ENP-D01 a ENP-D16, **a ratificar**.
La 180 queda para `wp-nutricion-planificacion`; si al integrar el número choca, se renumera.

**Qué decidió Dirección.** Lo que se llamaba «Bloque» (la etapa de varias semanas, el mesociclo) se llama «Fase» en todas
las pantallas, y la sesión suma un nivel opcional, el «Bloque» (Torso, Pierna, Core…), que agrupa ejercicios: «Seguido»
(un título; los ejercicios de a uno) o «En vueltas» (dos o más alternados, con las vueltas y el descanso al terminar cada
vuelta). Se guarda como dato aditivo: los planes existentes quedan iguales, con sus huellas e instantáneas.

**Qué dice el legajo.** El 09 nombra «bloque» al mesociclo (`blocks`, `blockId`) y no tiene una agrupación de ejercicios
dentro de la sesión: la sesión es una lista ordenada de prescripciones (REG-06-111).

**Lo programado.**
- **En pantalla, «Fase»; en el contrato, `blocks` sigue igual** (ENP-D01): renombrarlo tocaría el JSONB de cada versión y
  de cada instantánea, la APK instalada y lo congelado de sus lecturas, sin ganancia para la persona.
- **El bloque de la sesión es una marca sobre la lista** (ENP-D02): la sesión puede llevar `exerciseGroups` (`groupId`,
  `label`, `kind` `SEQUENTIAL` o `ROUNDS`, y en `ROUNDS`, `rounds` y `restAfterRoundSeconds`) y cada prescripción, su
  `exerciseGroupId`. Los ejercicios siguen en una sola lista, en orden: nada de lo que la recorre cambia. Lo que no tiene
  bloques no lleva las claves, así que su huella no cambia, y no hay migración de base.
- **Las reglas** (`packages/domain/src/bloques-de-la-sesion.ts`): al guardar, el bloque existe en la sesión, sus ejercicios
  van seguidos y su identificador no se repite (422); para activar, ningún bloque vacío y ninguno «En vueltas» con menos de
  dos ejercicios (API-TRN-11 y 12).
- **La APK instalada recibe lo de antes** (ENP-D06, DL-152): la capacidad `training-session-groups-1` decide si salen las
  dos claves; sin ella, `SinBloquesDeLaSesionInterceptor` las saca en el borde. A diferencia de DL-178 no se retiene ni se
  bloquea nada: el registro sigue siendo por ejercicio y nada se cuenta distinto.
- **La APK nueva** muestra los ejercicios bajo su bloque y, en uno «En vueltas», «Alterná estos 2 ejercicios · 3 vueltas ·
  descansá 90 s al terminar cada vuelta». Sin guía alternada paso a paso.
- **Las plantillas y las sesiones habituales** guardan la estructura tal como entra: conservan los bloques.

**Lo que queda.**
- Ratificar ENP-D01 a ENP-D16.
- Congelar la lectura nueva de la APK con la próxima candidata (DL-152): la que declara `training-session-groups-1` lee
  `exerciseGroups` y `exerciseGroupId` en API-SER-02, API-TRN-09, 14, 14-PERIODO, 15 a 20 y 19-LISTA.
- Probar en el teléfono una sesión con un bloque «En vueltas», también con TalkBack.
- Lo que dejó abierto la revisión adversaria del 2026-11-19 (todo de severidad baja: el preset con la sesión vacía
  recordado por posición, el tope de 20 bloques en el editor, la lectura de la versión activa sin los bloques, entre
  otros), en §7 del documento del paquete.
- El tramo siguiente del paquete (C5 a C11). Detalle completo: `docs/paquetes/WP-ENTRENAMIENTO-PLANIFICACION.md`.

---

## DL-182 — Las plantillas de entrenamiento independientes: crearlas y editarlas sin una persona

**Prioridad:** alta (preparar los planes base es trabajo diario del profesional) · **Documento:** RF-037 · DL-108 (PF-09)
· DL-122 · DL-178 · DL-181 · B05 · **Estado:** DECIDIDA por Dirección el 2026-11-19 (crear y editar sin persona, con el
mismo editor, y el recorte de la v1) · PROGRAMADA en `wp-plantillas-de-entrenamiento` (PR en borrador, sin integrar, sobre
`wp-entrenamiento-planificacion-2`) · PLT-D01 a PLT-D18, **a ratificar**. Si al integrar el número choca con otro paquete,
se renumera.

**Qué decidió Dirección.** Que un profesional pueda crear y editar una plantilla de Entrenamiento desde «Mis plantillas»,
sin elegir a nadie (en blanco o desde una existente), con el mismo núcleo del editor del plan, autoguardado, «Guardar
plantilla» la primera vez y «Guardar nueva versión» después, con una revisión antes; que editarla no toque los planes ya
creados y que el plan diga el número de la versión que se aplicó. Afuera, como lo siguiente: el historial con
diferencias, el conflicto con un diff y «usar una versión vieja como base».

**Qué dice el legajo.** El 09 no tiene plantillas: son una familia propia de BE (TPL, DL-108), que solo se creaba desde el
plan de una persona. DL-108 fija que la plantilla no lleva nada de una persona (D-5) y que las cargas se copian solo con
el interruptor (D-2).

**Lo programado.**
- **La preparación de una plantilla** (tabla nueva, migración aditiva escrita con `prisma migrate diff`): el trabajo en
  curso, privado, que se autoguarda sin tocar ninguna versión; guardarla crea la plantilla o la versión siguiente (con
  las escrituras de API-TPL-01 y 04) y la borra. Una por plantilla.
- **Nueve operaciones aditivas, API-TPL-06 a 14:** crear (en blanco o copia), abrir la de una existente, listar, leer,
  autoguardar, revisar, guardar, descartar y las versiones de una plantilla con cuántos planes salieron de cada una. Lo
  ajeno es 404; las escrituras simultáneas, 409. Ninguna operación de antes cambia de forma, y la APK no recibe nada
  nuevo.
- **El website:** el editor del plan recibe qué edita y, con una plantilla, guarda, revisa y guarda como versión con sus
  operaciones; lo de la persona no aparece. «Mis plantillas» suma «Nueva plantilla», lo que está en preparación,
  «Editar» y «Crear otra desde esta», y el detalle agrupado por bloque con sus versiones. La nota de origen del plan dice
  la versión aplicada (antes, la vigente).

**Lo que queda.**
- Ratificar PLT-D01 a PLT-D18.
- Lo declarado como siguiente (arriba) y, fuera del paquete, el mismo error de la nota de origen en Nutrición.
- La prueba manual con el teclado y un lector de pantalla. Detalle completo: `docs/paquetes/WP-PLANTILLAS-DE-ENTRENAMIENTO.md`.

## DL-183 — «Patrones» y los enfoques: los gráficos de la persona en el mismo tiempo, en la ficha y en el editor

**Prioridad:** alta (es el corazón de la visión de BE: el seguimiento en el tiempo y los patrones entre áreas) ·
**Documento:** RF-053 · RF-054 · RF-034 · RF-045 · DL-174 (GR-27) · DL-176 · **Estado:** DECIDIDA por Dirección el
2026-11-19 (terminar la rama E e integrarla) · PROGRAMADA en `wp-graficos-patrones-y-enfoques` (#277, en borrador, sin
integrar) · GR-T60 a GR-T64 y GR-VE01 a GR-VE14, **a ratificar**.

**Qué decidió Dirección.** Terminar la rama E de WP-GRAFICOS e integrarla: «Patrones» y los enfoques (GR-27), porque son
el corazón de la visión de BE —seguir a la persona en el tiempo y ver los patrones entre sus áreas, sin afirmar causas—
y porque los documentos de la entrega ya los describen.

**Qué dice el legajo.** RF-053 pide la ficha como síntesis del proceso, sin calificar a la persona; RF-054, la línea del
tiempo. El 09 no tiene enfoques: son una familia propia de BE (GRF), declarada en DL-174 con su migración que solo agrega.
08 §12.2 y DL-176: lo que la persona comparte de otras áreas se ve donde ella lo comparte, no en los gráficos del
profesional.

**Lo programado.**
- **La vista «Patrones»** de la ficha (`vista=patrones`, entre «Resumen» y «Línea de tiempo»): la cinta del tiempo fija
  arriba, los gráficos del enfoque sobre el mismo eje con un solo cursor, «Comparaciones», «Ver la relación» (los cruces
  del caso 1, a pedido), «Agregar un gráfico» con «Armá tu gráfico» y «Lo que falta», sin nombrar un área sin acceso.
- **Los enfoques en pantalla:** el menú «Enfoque: … ▾» con los sugeridos para tus áreas, tus enfoques, «Guardar lo que
  ves como enfoque…», «Editar este enfoque» y «Mis enfoques…»; elegir guarda en el momento, con «Deshacer»; editar avisa
  en cuántos otros lugares está elegido y ofrece guardarlo como uno nuevo.
- **La pestaña «Patrones»** del panel de los editores de Entrenamiento y Nutrición: el enfoque de este plan o el de la
  persona, «Para este plan» y «Para la persona», en densidad compacta. Nada escribe en el plan.
- **Las reglas puras** en el dominio (`enfoques.ts`) y en el website (`graficos/patrones/patrones.ts`), con sus
  pruebas y mutaciones (TEST-GRF-090 a 099, TEST-GRPE-001 a 003 y TEST-GRPE-010 con la base).
- **La migración de los enfoques** se fecha al traer `main` (`20261120150000`), como pide DL-174.

**Lo que queda.**
- Ratificar GR-T60 a GR-T64 y GR-VE01 a GR-VE14.
- Los niveles de lectura («Simple · Detalle · Datos») y la política de datos dudosos, para todos los gráficos a la vez,
  después de su maqueta (GR-VE06).
- Recontar las cifras de la entrega el día que se congela (322 operaciones, 156 modelos y 99 migraciones con esta rama).
- La prueba con un lector de pantalla. Detalle completo: `docs/paquetes/WP-GRAFICOS.md` §13.6.

## DL-184 — El entorno del tutor: la muestra de demostración, generada, verificada y cargada a pedido

**Prioridad:** alta (es lo que recorre el tutor) · **Documento:** «Requisitos del entorno del tutor» (REQ-TUT-01 a 79) ·
DL-036 · DL-171 · DL-178 · DL-181 · B05 · la cohorte de #161 · **Estado:** DECIDIDA por Dirección el 2026-11-19 (cinco
personas en profundidad y diez livianas, la Lic. Julieta Arce, nombres con la inicial del apellido, a pedido y sin tarea
programada, la marca solo en la guía, los casos reales intactos, sin Administración para el tutor) · PROGRAMADA en
`wp-entorno-del-tutor` (PR en borrador, sin integrar) · TUT-D01 a TUT-D14, **a ratificar**. Si al integrar el número
choca con otro paquete, se renumera.

**Qué decidió Dirección.** Lo de arriba, sobre el documento de requisitos: la profesional, la cartera, los nombres, que se
rehaga cuando Elián diga (de cero con semilla fija, o poniéndose al día sin duplicar), que nada toque lo que el
generador no creó y que el tutor no reciba Administración.

**Qué dice el legajo.** Nada propio: es una muestra sintética (08 §33), que sigue las reglas de la cohorte de #161 (la
API para lo de hoy; el pasado por SQL con los disparadores activos y cada transición con su hecho).

**Lo programado.** El generador puro (la historia como datos, con semilla fija y fechas relativas), el verificador de
verosimilitud y de la matriz de los gráficos (que bloquea la carga con una sola falla), la carga idempotente con «armar»,
«al-dia» y «comprobar», sus pruebas y la CI contra un PostgreSQL efímero con capturas.

**Lo que queda.**
- Ratificar TUT-D01 a TUT-D14; cargar en test con Elián (el comando está en el paquete).
- Lo escrito que todavía no se carga (formularios, coordinación, recetas, medidas caseras, habituales, vistas) y las
  fotos. Detalle completo: `docs/paquetes/WP-ENTORNO-DEL-TUTOR.md`.

## DL-185 — Los formularios que la persona respondió, vinculados a la evaluación inicial

**Prioridad:** alta (Dirección prueba de punta a punta las planificaciones el 2026-11-20) · **Documento:** 04 RF-026,
RF-036 y RF-071 · 06 REG-06-97, REG-06-209 y §4.4 · 08 §11, §11-bis y §19.7 · DL-048 · DL-057 · DL-102 · DL-137 D-7 ·
DL-145 · DL-152 · DL-164 · DL-165 · DL-179 · **Estado:** DECIDIDA por Dirección el 2026-11-19 (vincular en la evaluación
inicial los formularios ya respondidos) · PROGRAMADA en `wp-evaluacion-y-formularios` (PR en borrador, sin integrar) ·
EVF-D01 a EVF-D13, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué decidió Dirección.** «En la evaluación inicial: poder vincular los formularios que la persona ya respondió.»

**Qué dice el legajo.** Nada propio: el 09 no tiene esta operación, y la evaluación es un hecho que no se edita
(REG-06-97). DL-102 fijó cómo una evaluación usa lo que declaró la persona: por referencia, con la versión vigente y sin
volverlo observación del profesional. Este paquete aplica la misma regla al formulario entero.

**Lo programado.**
- **La familia EVF, propia de BE** (lo nuevo va en operaciones nuevas): API-EVF-01 (los vinculados), 02 (vincular, con la
  versión vista, todos o ninguno), 03 (desvincular) y 04 (abrir uno, con lo respondido en la versión vinculada). Las de la
  evaluación no cambian de forma. Lo ajeno, lo inexistente y lo no autorizado: el mismo 404; un formulario que no se
  puede vincular: el mismo 422 neutral.
- **Una tabla que solo agrega** (`vinculo_de_formulario_en_evaluacion`, migración
  `20261120170500_formularios_vinculados_a_la_evaluacion`, escrita con `prisma migrate diff`): la respuesta y la versión
  vinculada, nunca una copia; desvincular es la única escritura, una vez, y la fila no se borra. La base repite la
  pertenencia.
- **El website:** en «Empezar el plan» y en Resumen, al registrar la evaluación se eligen los formularios del área que la
  persona respondió; en la evaluación registrada se abren, se desvinculan, se suman otros y, si la persona corrigió
  después, se avisa y se puede vincular la más nueva.

**Lo que no cambia.** Ninguna operación de antes pierde ni gana un campo; la APK no cambia; la persona no ve nada nuevo;
ninguna respuesta se copia a un campo que lea otra persona u otra área (la lección del 19/11 con «Citar»).

**Lo que queda.** Ratificar EVF-D01 a EVF-D13 y lo que el paquete declara fuera de alcance (Antropometría, mostrarle a la
persona qué se vinculó, el hecho en la línea de tiempo). Detalle completo: `docs/paquetes/WP-EVALUACION-Y-FORMULARIOS.md`.

## DL-186 — El objetivo con una toma de referencia y el calculador de macros

**Prioridad:** alta (Elián prueba la planificación de los profesionales de punta a punta) · REG-06-123 · INV-06-133 ·
B05:312-318 · REG-06-157 · REG-06-205 · RNF-PRI-002 · DL-111 · DL-163 (D-17, TB-39) · DL-176 · **Estado:** PEDIDO por
Dirección el 2026-11-19 · PROGRAMADA en `wp-objetivo-y-calculador` (PR en borrador, sin integrar) · OBC-D01 a OBC-D17,
**a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Vincular el objetivo a una toma de Antropometría de referencia; conectarlo con un calculador de
macros que estime el gasto con su método a la vista y proponga los rangos por día y por comida; y mantener aparte el
rango de referencia de cada comida, que dice si una receta entra en esos rangos aproximados.

**Qué dice el legajo.** El objetivo es una decisión profesional con fundamento obligatorio y BE no lo calcula (REG-06-123;
INV-06-133); B05:312-318 no quería un botón de «Calcular» en el objetivo. BE no impone una fórmula: ofrece varias, con su
fuente, y elige el profesional (REG-06-157; DL-111).

**Cómo se lo enmienda sin romperlo.** El calculador es una estimación a pedido, con el método, los datos y la cita a la
vista; el profesional elige el método y lo que se guarda en el objetivo lo escribe él, con su fundamento (lo calculado
queda aparte, como trazabilidad). B05:312-318 queda enmendado por este pedido; INV-06-133 sigue: BE no decide el
objetivo. No se edita el legajo.

**Lo programado.** El cálculo puro en el dominio (`calculador-de-macros.ts`), con sus pruebas sobre los coeficientes
publicados; la familia OBC (API-OBC-01 a 03) con la frontera de Antropometría (sin permiso, ninguna toma por ningún
camino, y el intento registrado) y la toma retenida si se revoca el acceso; una tabla nueva, append-only; el calculador,
la referencia en el resumen y la propuesta de rangos en el website; las capturas en la CI.

**Lo que queda.**
- Ratificar OBC-D01 a OBC-D17.
- Sumar el cálculo del objetivo a la exportación de los datos de la persona.
- La prueba con un lector de pantalla. Detalle completo: `docs/paquetes/WP-OBJETIVO-Y-CALCULADOR.md`.

## DL-187 — Los gráficos por período corto o por versión del plan, la franja y lo indicado frente a lo hecho

**Prioridad:** alta (Elián mostró los gráficos a un profesor de powerlifting) · DL-174 · DL-181 · DL-122 · DL-178 · TB-16 ·
09v10:356 · 09v10:1285-1295 · B10-06 · B05 · **Estado:** PEDIDO por Dirección el 2026-11-20 · PROGRAMADA en
`wp-graficos-por-fase` (PR en borrador, sin integrar) · GPF-D01 a GPF-D13, **a ratificar**. Si al integrar el número choca
con otro paquete, se renumera.

**Qué pidió Dirección.** Que un año no sea la única manera de mirar: períodos de unas semanas o por los ciclos o fases del
plan, con un tamaño que se pueda elegir; la franja de lo indicado (si el plan dice de 8 a 10 repeticiones, pintar el rango
y marcar lo hecho); y lo planificado frente a lo realizado del volumen.

**Qué dice el legajo.** La comparación de entrenamiento no calcula volumen, marcas, promedios ni sumas (09v10:1285-1295)
y «volumen» está entre los términos prohibidos de Entrenamiento (B10-06); un % RM no se convierte a kg (09v10:356). La
«Fase» de DL-181 es la etapa del contenido del plan, sin fechas propias.

**Cómo se lo enmienda sin romperlo.** El período por fase se elige por la **versión** del plan, que sí tiene vigencia
(GPF-D01). La franja y la ubicación de cada punto describen sin calificar (GPF-D06). Lo indicado y lo hecho del volumen
se calculan con una convención declarada (GPF-D08): carga × repeticiones de las series efectivas, con la carga como se
registró y en una unidad, sin completar lo que falta; en pantalla se nombra «carga × repeticiones» y no «volumen», que
sigue prohibido hasta que Dirección lo ratifique (GPF-D09). 09v10:1285-1295 queda enmendado por este pedido solo para
esta suma, a la vista con su método. No se edita el legajo.

**Lo programado.** Lo puro en el website (el período, la franja, lo indicado y lo hecho) con sus pruebas (TEST-GPF-001 a
013); el selector único en el cuadro del ejercicio, «Patrones» y «Analizar»; tres series nuevas del catálogo (dominio)
para «Armá tu gráfico», leídas del comparador con la misma autorización que GR-03 y GR-05; el ejercicio elegible en
«Patrones»; las capturas en la CI del entorno del tutor. Sin migraciones ni operaciones nuevas en la API.

**Lo que queda.**
- Ratificar GPF-D01 a GPF-D13 (sobre todo la fase sin fechas y la palabra «volumen»).
- Por grupo muscular; el gráfico de series y carga × repeticiones como sugerido de «Patrones».
- La prueba con un lector de pantalla. Detalle completo: `docs/paquetes/WP-GRAFICOS-POR-FASE.md`.

**El pulido (rama `wp-graficos-por-fase-pulido`, sin integrar).** Lo indicado y lo hecho de un mismo ejercicio en un solo
panel en «Armá tu gráfico», con el par «Indicado y hecho» en un clic; lo cargado después dicho una vez; las vistas
guardadas con 4 o 12 semanas, 6 meses o «Desde que la acompañás» siguen siendo relativas (extensión aditiva del contrato
de API-VAN, sin migración); un solo redondeo en el rótulo de un punto; y las versiones del año, pedidas una vez en
«Analizar». Detalle: §5 del paquete.

## DL-188 — El recorrido de la planificación: cabecera, calculador y reparto por comida

**Prioridad:** alta (Dirección recorrió la planificación de Nutrición en su pantalla y pidió arreglarlo todo) · DL-186 ·
DL-146 · DL-163 (TB-07) · ED-02 · NUP-06 a 08 · NUP-10 · B10-01 · B10-10 §6-§8 · REG-06-157 · **Estado:** PEDIDO por
Dirección el 2026-11-21 · PROGRAMADA en `wp-recorrido-plan-pulido` (frente 1 del paquete; PR en borrador, sin integrar) ·
RP-D01 a RP-D17, **a ratificar**. El frente 2 (`wp-evaluacion-inicial-2`) lleva el resto del paquete. Si al integrar el
número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Que la cabecera de cada área ocupe una franja, sin «Actualizar» ni «Consultado a las», y avise si
hay algo nuevo al volver; que un error no desalinee una fila de campos; que el calculador del objetivo sea más corto y claro
(«Calcular», la toma con un toque, lo largo plegado, el desplegable entero, el día de descanso a la vista, los g/kg con
límites, el ajuste sin signo, «Usar estos valores» como acción principal); que la distribución por comida salga del
objetivo y pase al plan, en cada día tipo; el ícono del macro antes de cada cantidad; la cuenta de los gramos detrás de un
«?»; y la ecuación de ten Haaf (2014) para deportistas.

**Qué dice el legajo.** B10-01 pedía «Actualizar» con la hora de la consulta en el marco de la ficha; Dirección lo retira
para las áreas y la ficha, y en su lugar la ficha y cada área se revalidan al recuperar el foco, sin pisar lo que se está
escribiendo (ED-02). El método a la vista (REG-06-157) sigue: la fórmula y la cuenta con los números quedan a la vista; lo
que se pliega es la explicación y la cita. El «%» va siempre con su base (decisión del 18/11). No se edita el legajo.

**Lo programado.** El marco del área y la ficha (RP-01), la regla global de las filas de campos (RP-03), el calculador
(RP-05) con `LIMITES_DE_LOS_GRAMOS_POR_KG` en el dominio, el reparto por comida a la vista que reemplaza al cuadro de la
propuesta (RP-06), `CantidadDelMacro` (RP-07), el «?» del objetivo del día (RP-08) y ten Haaf y Weijs (2014) con sus
coeficientes verificados en el artículo original (RP-09). El contrato no cambia: el enum de los métodos crece al final y
la APK no lo lee. Pruebas: `calculador-de-macros.test.ts`, `objetivo-y-calculador.test.mjs` y
`recorrido-plan-pulido.test.mjs`.

**RP-19 · Sin saltos (pedido del 2026-11-22, con capturas).** «Cuando hay un error se mueve todo de lugar»: en el reparto
por comida, con partes que suman 99, cada fila perdía su rango, la tabla se reacomodaba y un párrafo de error empujaba el
botón; al proponer, el cuadro de la suma de los rangos aparecía arriba de las comidas. **INTEGRADA con el PR #310
(`wp-recorrido-sin-saltos`) · RP-D18 a RP-D26, a ratificar.** La regla: lo que aparece o se va
mientras se escribe tiene su lugar reservado (el renglón del aviso, `.avisos-con-lugar`, tablas con columnas fijas) y el
resumen de errores no se achica al corregir. Cada fila del reparto muestra siempre su rango; «Todo el día» dice la suma y
lo que falta; el chequeo de la suma de los rangos frente al objetivo es una línea del reparto. La misma regla en el
calculador, el objetivo, la evaluación inicial, el paso 1 de los asistentes y el cuadro del rango. Sin operaciones nuevas
ni migraciones; no toca la APK. Pruebas: `recorrido-plan-pulido.test.mjs` y el recorrido de navegador `sinSaltos`.

**RP-20 y RP-21 · Las franjas por comida y «Rangos y totales» (pedido del 2026-11-22).** «Que esté en cada comida con cada
uno de los macros, así se ve cómo sumando alimentos se va llegando a los macros planteados para esa comida»: lo crítico no
es la suma del día frente al objetivo (da bien por construcción) sino que cada opción entre en el margen de su comida, y
que en promedio vaya por buen camino. **INTEGRADA en main eadc32fb (PR #309) · RP-D40 a RP-D49, a ratificar.** En cada
comida, una franja por kcal, P, C y G con la banda del rango indicado, una marca por opción (llena adentro, hueca afuera,
sin rojo ni verde: ubica, no califica) y la del promedio; la misma franja con la opción abierta, en vivo; la porción de
cada receta al elegirla, con «Primero las que entran». El panel «Rangos y totales» rediseñado con íconos, el día arriba y
los textos largos detrás de «?». Sin operaciones nuevas ni migraciones; no toca la APK. Pruebas:
`franjas-por-comida.test.mjs` y el recorrido de navegador `franjasPorComida`.

**RP-22 · Entrenamiento antes de la prueba (pedido del 2026-11-22).** Lo aprendido en el recorrido de Nutrición, llevado a
la planificación de Entrenamiento antes de que Dirección la recorra. **INTEGRADA con el PR #311 · RP-D60 a RP-D72, a
ratificar.** La tabla de series marca lo que no se entiende sin cambiar de tamaño y lo dice en un renglón fijo debajo; las
repeticiones, el descanso y la carga tienen mínimo, máximo y paso (1 rep, 15 s, 2,5 kg o 5 lb; ×4 con Mayúsculas) con
flechitas; el bloque «En vueltas» y el criterio con su aviso en su lugar; el catálogo de 35 rem desde 1280; plantillas,
habituales y «Todavía no podés activar» con lo largo detrás de «?»; un `id` por problema en el resumen; lo que no se entiende
(NaN) ya no cuenta como objetivo distinto por serie en la compatibilidad de clientes. Sin operaciones nuevas ni
migraciones; no toca la APK. Pruebas: `entrenamiento-antes-de-la-prueba.test.mjs` y el recorrido `sinSaltos` en
Entrenamiento, a cuatro anchos.

**RP-23 · El promedio, y las opciones que se eligen (pedido del 2026-11-22).** Dirección, con capturas: las franjas por
comida «se ven muy sucias» cuando se juntan todas las opciones. **En borrador · RP-D80 a RP-D84, a ratificar.** La franja
de la comida y la del panel «Rangos y totales» muestran por macro la banda del rango y la raya del promedio (con una sola
opción, su valor); al desplegar la comida, cada opción lleva una casilla y un punto de su color (cinco colores por lugar,
sin rojo ni verde, `--opcion-1` a `--opcion-5` en los dos temas), y las tildadas suman su punto en ese color, lleno
adentro y hueco afuera. Por defecto no hay nada tildado; se recuerda por plan en la sesión. La franja de la opción
abierta y la de la receta, como estaban. El día sin dato deja su pista vacía (antes, la banda sola parecía un punto en el
medio). Tildar no cambia ningún alto (RP-19). Sin operaciones nuevas ni migraciones; no toca la APK. Pruebas:
`franjas-por-comida.test.mjs`, `scripts/contraste.test.cjs` y el recorrido `franjasPorComida`.

**RP-24 · Cierre de Nutrición (pedido del 2026-11-22).** Dirección cierra el recorrido de Nutrición para pasar a
Entrenamiento: «no usar texto subrayado como enlace para acciones, a menos que lo amerite: ensucia mucho y da aspecto de web
vieja»; el «?» en la esquina superior derecha de su sección; la imagen de la receta en el editor; y lo BAJA que se veía.
«Ver como la persona» salió del alcance el mismo día (queda como idea, RP-D99). **En borrador, sobre RP-23 · RP-D90 a
RP-D99, a ratificar.** Las acciones de la planificación (Nutrición, Entrenamiento, la evaluación, plantillas, habituales,
recetas y las piezas de la ficha) son botones discretos (`boton--discreto`); queda subrayado lo que navega (otra página,
otra vista dentro de una frase, el salto al lugar de un problema, el índice de una lista), marcado con `data-navega`.
«Rangos indicados», en renglones: el nombre, «Cambiar» o «Indicar» a la derecha y los tres macros en columnas. El «?» va
en la esquina (`EncabezadoConAyuda`, `con-ayuda-en-la-esquina`) y lo que abre flota: no corre nada; en todo /pro. La
opción de receta muestra su miniatura y deja cargar o cambiar la imagen, con las rutas firmadas en lote de la lista
propia. Lo BAJA: el ajuste sin signo («Déficit de 300 kcal por día»), «Hay datos nuevos» que ya no aparece a medianoche,
`objetivoPedido` que vuelve a `false`, la versión del objetivo en su renglón, los íconos en las tarjetas del cuadro de la
opción y el 422 de /admin/recipes en palabras. Fuera: Kerr «dentro del 4 %» (texto del catálogo, pide una migración) y «Sin
anotar» (solo en la APK). Sin operaciones nuevas ni migraciones; no toca la APK. Pruebas:
`scripts/acciones-y-ayudas.test.cjs` (la guardia), `cierre-de-nutricion.test.mjs` y el recorrido `cierreDeNutricion`.

**RP-25 · Guardar como receta (pedido del 2026-11-23).** Una opción armada con alimentos sueltos («Galletas de arroz con
huevo») no podía tener foto, porque la foto es de la receta (DL-191, RP-24). Dirección: que se pueda convertir en receta
desde el editor y cargar la foto ahí mismo, «así no carga muchas fotos para cada plan; una vez que carga una foto es porque
se vuelve una de sus recetas». **En borrador, en `wp-opcion-como-receta` · RP-D100 a RP-D105, a ratificar.** En una opción
de alimentos, «Agregar foto» al lado de su cabecera y «Guardar como receta» junto a «Cambiar el nombre» (los dos
`boton--discreto`) abren el mismo cuadro: lo que lleva para una porción, lo que una receta no admite alimento por alimento
(sin cantidad, sin estado, en unidades) y, al guardar, la receta en Mis recetas (API-REC-01: el nombre de la opción, una
porción, las notas de los alimentos en la descripción, la versión vigente de cada alimento por API-ALI-04). La opción pasa
a citar la versión 1 con su identidad y su nombre, sobre la estructura vigente, y viaja con el autoguardado. En el mismo
cuadro, la foto con `ImagenDeReceta`; la miniatura de una imagen recién cargada se pide una vez por su medio, porque
API-REC-05 no firma sus rutas (también arregla la imagen cargada en el cuerpo de una opción de receta, que dejaba el plato
en la cabecera). Sin operaciones nuevas ni migraciones; no toca la APK. Pruebas: `opcion-como-receta.test.mjs` y el
recorrido `opcionComoReceta`.

**Lo que queda.**
- Ratificar RP-D01 a RP-D17, RP-D18 a RP-D26, RP-D40 a RP-D49, RP-D60 a RP-D72, RP-D80 a RP-D84, RP-D90 a RP-D99 y RP-D100
  a RP-D105.
- RP-24: el texto de Kerr en el catálogo (una migración), «Sin anotar» en la próxima APK, la guardia de las acciones fuera
  de la planificación, y «Ver como la persona» si Dirección la retoma.
- RP-19 anotado: la comida plegada suma el renglón «Indicado» al proponer y la cantidad de un alimento avisa en su fila
  (`comida-del-editor.tsx`, de otro frente); el mismo patrón fuera de la planificación (Entrenamiento, Seguimiento,
  formularios de la persona, recetas).
- Los íconos con el número en la APK (RP-07).
- Mirarlo en pantalla a 1920 × 1080 con Windows al 125 % y el navegador al 75 %, y con un lector de pantalla.
- «Te toca a vos» sigue con «Actualizar» (otra pieza). Detalle completo: `docs/paquetes/WP-RECORRIDO-PLAN-PULIDO.md`.

## DL-189 — La evaluación inicial como pantallazo del caso

**Prioridad:** alta (Dirección recorrió «Empezar el plan» de Nutrición y la evaluación «no le cierra») · RF-026 · RF-036 ·
RF-071 · REG-06-97 · REG-06-109 · DL-048 · DL-145 · DL-146 · DL-164 · DL-165 · DL-169 · DL-173 · DL-185 · DL-186 ·
**Estado:** PEDIDO por Dirección el 2026-11-21, con el rediseño ratificado · PROGRAMADA en `wp-evaluacion-inicial-2` (PR
en borrador, sin integrar) · EI-D01 a EI-D16, **a ratificar**. Si al integrar el número choca con otro paquete, se
renumera.

**Qué pidió Dirección.** Que la evaluación inicial sea un pantallazo de lo fundamental del caso y no una planilla: lo que
contó la persona, lo medido y lo que necesita el cálculo, con el origen y la fecha de cada dato; los pasos de «Empezar el
plan» en una franja; la fecha automática; un espacio de anotaciones privado; completar el formulario con la persona en
un clic, primero lo crítico; y que se vea lo que la persona corrigió.

**Qué dice el legajo.** La evaluación registra cada dato con su fuente (REG-06-109; DL-048) y un dato calculado declara su
método; la evaluación es un hecho que no se sobrescribe (REG-06-97). Lo cargado por el profesional es una transcripción
que la persona confirma, y lo no confirmado se borra (DL-164 D-4 y D-6).

**Cómo se lo cumple sin romperlo.** La forma de la evaluación no cambia: los tres bloques arman, al registrar, los mismos
datos con su fuente (la toma, observado; lo demás, informado) y su procedencia en `evidenceReferences`; los formularios se
vinculan por referencia (EVF, DL-185), sin copiar respuestas. «BE no calcula» deja de ser cierto desde DL-186 (el
calculador, con su método a la vista): sale de la pantalla. «Anotaciones» es el campo de notas del profesional de la
evaluación, que ninguna lectura de la persona devuelve. No se edita el legajo.

**Lo programado.** Dominio: `evaluacion-inicial.ts` (los campos críticos por plantilla, lo que necesita el cálculo, lo que
se registra, el punto de unión con el calculador y la corrección), con TEST-EVI-001 a 006. Website: la franja, la fecha, los
tres bloques, «Completarlo ahora» y «Cargar con la persona» con lo crítico primero, con TEST-EVI-020 a 026; el calculador
del objetivo arranca con lo que registró la evaluación (TEST-EVI-027). Integración: TEST-EVI-010 y 011 (las anotaciones no
llegan a la persona ni a sus otros profesionales). Sin migraciones, sin operaciones nuevas en la API y sin APK nueva:
la APK ya deja completar lo que falta al confirmar una propuesta parcial.

**Lo que queda.**
- Ratificar EI-D01 a EI-D16 y la lista de campos críticos.
- Los tres bloques en Entrenamiento.
- **Pendiente legal:** por la Ley 26.529 la persona es titular de su historia clínica; si la evaluación y sus anotaciones
  entran en lo que puede pedir (hoy la exportación no trae las evaluaciones), lo revisa el abogado. Detalle completo:
  `docs/paquetes/WP-EVALUACION-INICIAL-2.md`.

## DL-190 — Elegir el método antes de medir y Kerr de cinco componentes

**Prioridad:** alta (Dirección mide con Jackson y Pollock y usa Kerr con ISAK) · DL-110 · DL-111 · DL-112 · REG-06-152 ·
REG-06-157 · REG-06-203/204/205 · RF-048 · RF-049 · ficha de métodos (D-1, D-3) · DL-152 · **Estado:** DECIDIDA por
Dirección el 2026-11-21 · PROGRAMADA en `wp-antropometria-metodo-y-kerr` (PR en borrador, sin integrar) · AK-D01 a AK-D14,
**a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Sumar el fraccionamiento de Kerr (1988) en cinco componentes, el cálculo que más se usa con ISAK en
Argentina, y elegir el método antes de medir: que la toma pida solo lo que ese método necesita. Hasta acá había un único
protocolo de 30 mediciones y el método se elegía después; Kerr estaba en reserva por D-3 (a qué nivel se mide el muslo y
si el pecho es el mesoesternal) y le faltaban siete mediciones.

**Qué dice el legajo.** Un método publicado no se edita: una corrección es una versión nueva (REG-06-203); BE ofrece varios
métodos con su fuente y el profesional elige, sin que ninguno gane solo (REG-06-157 superado por DL-110 y DL-111;
REG-06-205). La comparabilidad compara la versión del protocolo: por eso las mediciones de Kerr no van en una versión nueva
del perfil completo, que cortaría todas las series (AK-D03). No se edita el legajo.

**Lo programado.**
- **RP-17 · Kerr (1988), cinco componentes.** Seis métodos en la migración `20261121150000_kerr_cinco_componentes`,
  generada por `scripts/catalogo-antropometrico/` (las tres anteriores quedan idénticas): la masa de la piel (hombres y
  mujeres), adiposa, muscular, ósea y residual, con las ecuaciones de la tabla 4.3 de la tesis (Simon Fraser University,
  https://summit.sfu.ca/item/5139) y sus erratas resueltas. **D-3 resuelta con la fuente primaria:** el apéndice A de la
  tesis tiene «33. Thigh girth (1 cm dist. glut.line)» y «30. Chest girth (mesosternale)», y el Phantom (muslo 55,82) cierra
  la suma de referencia (207,20 frente a 207,21). Siete mediciones nuevas en el catálogo del dominio: talla sentado,
  perímetro de la cabeza, del muslo a 1 cm del pliegue glúteo, y los diámetros biacromial, biiliocrestal, transverso y
  anteroposterior del tórax. En la toma, `fraccionamientoDeKerr`: el peso medido primero, las cinco masas, su suma (el peso
  estructurado) y la diferencia en kg y en % del peso, como valida Kerr. Pruebas a mano, con el Phantom y con las medias
  de los 25 cadáveres de la tabla 5.5.
- **RP-18 · Elegir el método antes de medir.** «Qué vas a calcular» en la carga de la toma: uno o varios métodos (por
  familia, con las variantes por sexo juntas) o un conjunto de un toque; la figura y la lista piden la unión de lo que
  piden, más peso, talla y edad; lo medido no se esconde; «+ Otra medición» suma un punto suelto; la nota de dónde mide BE
  el suprailíaco de Jackson y Pollock (cresta ilíaca, D-1). Vienen elegidos los métodos con los que el profesional calculó
  en su última toma, con cualquier persona: **API-MHA-01** (`GET /professional-methods/usual`), familia propia MHA, que
  devuelve solo la identidad del método. Sin migración: la elección vive en la dirección (AK-D08). Al calcular con un
  método al que le faltan medidas, BE las dice todas.

**La APK publicada.** La 0.31 lee API-ANT-06 en su variante propia con `metricCode` como texto: las métricas nuevas no rompen
su esquema y se publican; las nombra con el código legible hasta la próxima APK (AK-D12).

**Lo que queda.**
- Ratificar AK-D01 a AK-D14.
- Que Dirección confirme que su práctica coincide con los sitios de Kerr y con la cresta ilíaca de Jackson y Pollock.
- Mirarlo en pantalla y con un lector de pantalla; la evidencia en capturas.
- Los nombres en la próxima APK, con sus lecturas congeladas (DL-152).
- Calcular las cinco masas de un toque y partir el peso en las cinco masas en «Composición corporal» y en la lámina.
  Detalle completo: `docs/paquetes/WP-ANTROPOMETRIA-METODO-Y-KERR.md`.

## DL-191 — El Recetario de BE e imágenes livianas

**Prioridad:** alta (Dirección, licenciado en nutrición: «tus recomendaciones me parecieron perfectas, aplicalas así») ·
DL-119 · DL-120 · DL-180 (el patrón del canon) · DL-152 · REG-06-135 · 08 §21 · Ley 25.326 · Ley 11.723 ·
**Estado:** DECIDIDA por Dirección el 2026-11-22 · PROGRAMADA en `wp-recetario-e-imagenes` (PR en borrador, sin integrar)
· REC-D01 a REC-D17, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Que las imágenes pesen menos (dos medidas, pedidas según dónde se muestran, y achicadas antes de
subir); que la imagen de una receta se cargue donde la receta se crea o se agrega; y un **Recetario de BE**: recetas
curadas por Administración, a la vista de todos los profesionales de Nutrición y de solo lectura, que se usan tal cual o se
copian a «Mis recetas», con el camino para que un profesional proponga una suya cediendo su foto, y las 66 del repertorio
del 2026-10-28 como semilla.

**Qué dice el legajo.** La receta es una preparación propia del profesional con sus recursos visuales en su ámbito
(REG-06-135, inciso 2); los medios son privados, con rutas firmadas de 15 minutos como máximo y cada acceso auditado (08
§21). El recetario no cambia eso para lo propio: suma una receta de BE, sin profesional, como el alimento de BE de DL-180,
cuya foto se lee por la cesión que aceptó quien la propuso. La foto de una comida de la persona no cambia de régimen. No se
edita el legajo.

**Lo programado.**
- **Imágenes livianas (REC-01 a REC-04):** la imagen de una receta en dos WebP de calidad 78 (la grande de 1200 px, lo
  guardado, y la miniatura de 400 px; medidas, 146-178 kB y 24-29 kB); API-MED-03 con `?variant=thumbnail|large`, firmada en
  la ruta; los medios de antes, con sus variantes generadas la primera vez (perezosas e idempotentes, REC-D02); sin variante,
  lo guardado, como lo pide la APK publicada; una sola copia por huella del mismo dueño (nunca entre dueños); el website
  achica a 1600 px antes de subir.
- **El Recetario de BE (REC-05 a REC-09), familia propia RCT:** la lista con las rutas ya firmadas y guardables de 6 a 7
  horas (REC-D10: sin un acceso ni un registro por miniatura; lo privado sigue igual), copiar con el mismo medio, proponer
  con la cesión versionada (`REC-CESION-FOTO-1`: versión, SHA-256 y momento), y Administración en `/admin/recipes` con el
  autor, la cesión y las parecidas, que suma o rechaza con motivo. La semilla de las 66 es un comando idempotente
  (`comando-del-recetario.js`), solo contra una base local salvo autorización explícita; **no se corrió contra test**.
- **La imagen donde se agrega una receta (REC-10):** la miniatura y «Cargar la imagen» en el cajón de recetas del editor del
  plan, con el recuadro de siempre; el recetario también en el cajón. Las plantillas no llevan recetas (DL-119) y el
  asistente de 7 pasos no se tocó (DL-193).
- Una migración que solo agrega (`20261122120000_recetario_e_imagenes`): cuatro tablas de solo agregar, la de las variantes,
  dos columnas que admiten NULL solo en una receta del recetario y sus guardias.

**La APK publicada.** No se toca y no se rompe (REC-D03, REC-D12): pide sin variante y recibe lo guardado; la foto de una
comida sigue en JPEG. Lo que le falta va en DL-194 (APK 0.32): la miniatura en el carrusel y las listas, la grande en el
detalle y achicar antes de subir.

**Lo que queda.**
- Ratificar REC-D01 a REC-D17.
- **Pendiente legal:** que el abogado valide el texto de la cesión de la foto y diga si hace falta poder retirarla (la
  pregunta, en el §6 del paquete; el legajo legal vive fuera del repositorio público).
- Cargar el recetario en test (lo decide Dirección) y las fotos de las 66.
- DL-194. Mirarlo en pantalla y con un lector de pantalla. Detalle completo: `docs/paquetes/WP-RECETARIO-E-IMAGENES.md`.

## DL-192 — El RPE como otra forma de escribir el RIR, y el máximo estimado en esa notación

**Prioridad:** media (Dirección, licenciado, prescribe por RPE y quiere que la persona responda en esa escala) · REG-06-128 ·
REG-06-129 · INV-06-138/139 · INV-06-152 · REG-06-182 · REG-06-203 · B10-08 · DL-122 · DL-152 · DL-161 · DL-171 · DL-178 ·
**Estado:** DECIDIDA por Dirección el 2026-11-22 · PROGRAMADA en `wp-rpe-y-maximo-estimado` (PR en borrador, sin integrar) ·
RPE-D01 a RPE-D11, **a ratificar**. La parte de la APK va en la 0.32 (DL-194). Si al integrar el número choca con otro
paquete, se renumera.

**Qué pidió Dirección.** «Estábamos haciendo RPE, escala de esfuerzo percibido, dentro de cada serie? ¿Hay forma de
relacionarlo con el RIR técnicamente?» Aprobó la propuesta: una sola medida, dos notaciones, con la escala de RPE basada en
RIR (Zourdos y colaboradores, 2016; la que usan Helms y el powerlifting), RPE = 10 − RIR de 6 a 10 con medios puntos; lo
guardado sigue siendo el RIR; el profesional elige la notación y la persona responde y ve todo en ella; y el máximo
estimado de cada serie, dicho en esa notación y separado del máximo probado. El RPE de la sesión (Foster, CR-10 × minutos)
queda afuera, con «registrar otro deporte».

**Qué dice el legajo.** El criterio de intensidad es exactamente uno de dos, % RM o RIR (REG-06-128), y el esfuerzo
percibido es dato de la ejecución, nunca un tercer criterio (REG-06-129; INV-06-139): un `criterion: "RPE"` es
`INTENSITY_CRITERION_INVALID`. «RPE prescripto» es un término prohibido en los textos de Entrenamiento. La estimación de
la repetición máxima es Epley v1 (DL-171), un método con versión inmutable (REG-06-203), que nunca es una marca (REG-06-182;
B10-08). No se edita el legajo.

**Cómo se lo cumple sin romperlo.** El RPE de este paquete no es el esfuerzo percibido: es otra forma de escribir el RIR.
La prescripción sigue con el criterio RIR y su valor en RIR («RPE 8» es RIR 2), y el RPE como criterio sigue siendo un 422.
La notación vive en la versión del plan (`effortNotation`), no en la prescripción; `perceivedExertion` (de 0 a 10, del 09)
no se toca y no se mezcla. Ningún texto dice «RPE prescripto». El método de la estimación no cambia: Epley v1, RIR de 0 a 2
(RPE 8 a 10) y hasta 12 repeticiones equivalentes.

**Lo programado.**
- **RPE-01 · La notación en la versión del plan:** `effortNotation` opcional en API-TRN-07 y 10, en las lecturas del
  profesional (API-TRN-07 a 10 y API-SER-01) y en el contenido de la versión, solo cuando es RPE (lo que no existe no se
  guarda); se congela con la instantánea y la sucesora la hereda. Sin migración.
- **RPE-02 · La conversión** (`notacion-del-esfuerzo.ts`): RPE = 10 − RIR; «6 o menos» se guarda como RIR 4 y todo RIR de 4
  o más se lee así en RPE; lo escrito se lee como el RIR que se guarda.
- **RPE-03 · Prescribir en RPE** en el editor: el selector al pie de las sesiones (lo largo y las fuentes detrás del «?»);
  el criterio, el objetivo, cada serie y la escritura en varias series, en la notación.
- **RPE-04 · Leer en la notación** el plan, los registros (con el sentido de la comparación al revés: menos RIR es más
  RPE) y la fuerza estimada. Los gráficos siguen en RIR (RPE-D04).
- **RPE-05 · El máximo estimado** dice con qué serie salió («estimado con 5 reps a RPE 8 · 100 kg» o «a RIR 2»), con la
  regla y los motivos en la notación. BE no guarda todavía un máximo probado (D-V3-03): la estimación no entra en las marcas
  ni se llama máximo, y cuando exista el probado, va en su renglón.
- **RPE-06 · Para la app:** la capacidad `training-effort-notation-1`; con ella, el titular recibe `effortNotation` en
  API-TRN-09 y API-SER-02. Sin ella, la forma de siempre; la API acepta el RIR de la APK actual tal cual, y un plan en RPE no
  se retiene ni bloquea su activación (RPE-D08).
- **RPE-07 · El valor inicial:** la pedida; si no, la de la versión de la que parte; si no, la última del profesional con
  cualquier persona; si nunca eligió, RIR.
- Pruebas: TEST-RPE-001 a 012 (dominio), 020 a 025 (integración, en la CI), 030 (navegador) y 040 a 045 (website).

**La APK publicada.** No cambia: pregunta el RIR, lo manda y se guarda igual. La última APK congelada lee y registra con un
plan en RPE sin un rechazo (TEST-RPE-024).

**Lo que queda.**
- Ratificar RPE-D01 a RPE-D11.
- DL-194 (APK 0.32): declarar la capacidad, preguntar y mostrar en la notación y mandar el RIR; congelar sus lecturas.
- Mirarlo en pantalla y con un lector de pantalla; la escritura rápida en RPE; si Dirección lo pide, `BE-E1RM` v2 con RPE 6
  a 7,5; el RPE de la sesión con «registrar otro deporte». Detalle completo: `docs/paquetes/WP-RPE-Y-MAXIMO-ESTIMADO.md`.

## DL-193 — El plan de Nutrición sin el asistente de 7 pasos

**Prioridad:** media (Dirección, al probar la planificación de Nutrición) · RF-030 · RF-031 · UC-P10 · UC-P11 · B10-05 §12 ·
DL-145 · DL-167 (ED-30, EDC-11 y EDC-12) ·
**Estado:** DECIDIDA por Dirección el 2026-11-22 · PROGRAMADA en `wp-sin-asistente-de-nutricion` (PR en borrador, sin
integrar) · SAN-D01 a SAN-D10, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** «El asistente de 7 pasos la verdad que lo sacaría, porque está muy engorroso, y le pusimos tanto
esfuerzo a la forma normal que quedó muy bien, y hace anticuado el asistente ya.» El asistente de Entrenamiento queda: no
lo probó todavía.

**Qué dice el legajo.** **Ningún documento del legajo nombra un asistente** (lo buscado en `docs/legajo`: «asistente»,
«wizard», «paso a paso», «guiado»; la única mención de «asistentes» es la de los asistentes de código en 08 §556, sin
relación). El asistente nació en WP-EDITORES-PROFESIONAL (ED-30, del pedido de Dirección de DL-167: «crear con un asistente
de cuadros y presets»). Lo que el legajo pide del diseño del plan no cambia y lo sigue cumpliendo el editor:
- **RF-030 y UC-P10** (crear y editar un plan nutricional en borrador): el borrador se guarda y se retoma, no es vigente y
  las inconsistencias se informan antes de activar (el panel en vivo y «Antes de activar»).
- **RF-031 y UC-P11** (validar, versionar y activar): «Revisar y activar…», sin cambios.
- **B10-05 §12** (crear borrador): «Plan → Crear nuevo plan → elegir objetivo de referencia → crear estructura inicial →
  editor». Sin el asistente, el flujo vuelve a ser ese: el objetivo es el vigente (o se escribe antes, en los pasos de
  «Empezar el plan» de DL-145) y la versión se abre en el editor.

**Qué cambia.**
- Se retiran ED-30 y las partes de EDC-11 (los siete pasos de Nutrición) y de EDC-12 que eran del paso 2. El número de la
  versión del objetivo (EDC-12) sigue: ahora lo dice el editor, además del cuadro de la opción.
- «Empezar el plan» de la ficha de Nutrición va a la vista del plan (no a `asistente=1`); sin «Armar con el asistente» ni
  «Seguir con el asistente»; una dirección vieja con `asistente=N` abre la vista del plan y se le quita el parámetro.
- Lo que solo tenía el asistente pasa al editor: «Empezar en blanco» con una versión activa (SAN-03), el objetivo con su
  versión y su fecha y lo que está en proporción de las kcal (SAN-04), y «Usarla ahora» para que la versión en preparación
  pase al objetivo vigente sin esperar otro cambio (SAN-05).
- **La API, la base y la APK no cambian.** El asistente no guardaba estado propio (el paso vivía en la dirección y se
  deducía del borrador): un borrador armado con él se abre entero en el editor, y no queda ningún campo sin uso.

**Lo que queda.**
- Ratificar SAN-D01 a SAN-D10.
- Mirarlo en pantalla; la vista de todos los días tipo a la vez, si se extraña (SAN-D07); y, en el repaso de la entrega,
  los documentos de paquetes cerrados que describen el asistente de Nutrición, que quedan como registro de su momento.
  Detalle completo: `docs/paquetes/WP-SIN-ASISTENTE-DE-NUTRICION.md`.

## DL-194 — La app para la APK 0.32: el carrusel, la foto grande, el título en la cabecera, los macros con íconos, Kerr, RPE e imágenes livianas

**Prioridad:** media (Dirección prueba la app en su teléfono y la 0.32 junta DL-190, DL-191 y DL-192) · DL-170 (AV2-21,
AV2-D10) · DL-173 (PG-04) · DL-188 (RP-07) · DL-190 · DL-191 · DL-192 · DL-152 · B10-06 · **Estado:** DECIDIDA por
Dirección el 2026-11-22 · PROGRAMADA en `wp-app-0-32` (PR en borrador, sin integrar) · A32-D01 a A32-D15, **a ratificar**.
La APK 0.32 no se armó ni se publicó en el paquete. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** En Nutrición · Hoy, volver al carrusel en lugar de los segmentos «Opción 1 | 2 | 3» (DL-170,
AV2-21): deslizar con imán y también flechas, «por si no se entiende», con los puntitos y «Opción n de m», sin la tarjeta
vecina asomando (su queja del 2026-10-29). La foto grande, «como estaba antes»: el hueco enorme de octubre era la falta de
fotos, y «lo visual suma mucho». El título de Nutrición y de Entrenamiento solo en la cabecera, para que sin desplazar se
vean la imagen, los macros y la carga de una foto. Los macros con ícono, número y abreviatura, como en el website (RP-07).
Y que la 0.32 muestre Kerr (DL-190), pregunte en RPE (DL-192) y use las imágenes livianas (DL-191).

**Qué dice el legajo.** Nada en contra: la navegación entre opciones, el lugar del título y la forma de los macros son
decisiones de interfaz de Dirección (B10-06: sin gestos exclusivos, por eso las flechas; 48 dp de toque; el lector de
pantalla dice lo que cambia). Lo previsto no se convierte en consumido y elegir una opción no registra. No se edita el
legajo.

**Lo programado.**
- **A32-01 · El carrusel:** imán de a una tarjeta entera a todo el ancho, flechas con nombre, «Opción n de m», puntitos;
  con una sola opción, ningún control; el anuncio una vez; la opción recordada por su identidad; la imagen solo de la
  opción que estuvo a la vista.
- **A32-02 · La foto grande** a todo el ancho (16:10); sin foto, la miniatura de 72 dp al lado del nombre.
- **A32-03 · El título fijo en la cabecera** en Nutrición y Entrenamiento, leído como encabezado.
- **A32-04 · Los macros con íconos** del website, en su orden y con su abreviatura; el lector lee la palabra entera.
- **A32-05 · Imágenes livianas:** la miniatura o la grande según el tamaño del marco, tolerante a una API sin variantes;
  la foto de una comida achicada a 1600 px en JPEG al elegirla (`expo-image-manipulator` 57.0.22, dependencia nueva).
- **A32-06 · Kerr:** las siete mediciones y las cinco masas con su nombre del dominio, en su bloque de Indicadores.
- **A32-07 · Lecturas congeladas:** el script de DL-152 lee la consulta armada a mano de API-CMP-01; la 0.31 ya se puede
  congelar.
- **A32-08 · RPE:** la capacidad `training-effort-notation-1`, `effortNotation` de API-TRN-09 y API-SER-02, el esfuerzo
  elegido con `OPCIONES_DE_RPE` y mandado como `rir` con `fieldOrigins.rir`, y lo indicado y lo registrado en la notación.
- Pruebas: TEST-A32-001 a 007 (`registro-de-comidas`), 010 a 014 (`imagen-de-medio`), 020 (`selector-de-tomas`), las de
  `esfuerzo-en-la-app` y las del título fijo (jest).

**La APK publicada.** La 0.31 no cambia: sigue con los segmentos, pregunta el RIR y pide las imágenes sin variante.

**Lo que queda.**
- Ratificar A32-D01 a A32-D15.
- Armar y publicar la 0.32; congelar sus lecturas, con la prueba de integración cubriendo CMP-01 a 03, HIA-01 a 03,
  RES-09 y 10, sin pedir CON-01 ni 02 a una APK que no las lee, y lo nuevo de la 0.32.
- Probarla en el teléfono y con TalkBack. Detalle completo: `docs/paquetes/WP-APP-0-32.md`.

## DL-195 — Recorridos guiados: la primera vez en cada editor, zona por zona

**Prioridad:** media (Dirección empieza a recorrer el editor de Entrenamiento y quiere que un profesional nuevo entienda
el flujo sin que se lo expliquen) · DL-146 · DL-145 · DL-167 (ED-15) · DL-188 (RP-19, RP-24) · B10-10 §7 · RNF-ACC-001 ·
**Estado:** PEDIDA por Dirección el 2026-11-23 · PROGRAMADA en `wp-recorridos-guiados` (PR en borrador, sin integrar) ·
GUI-D01 a GUI-D12, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** «Como en las buenas apps, un tutorial para las primeras veces que se usan las interfaces,
mostrando sección por sección cuál es el flujo. Que todo se oscurezca menos la zona que estamos explicando y aparezca un
cartel de fácil lectura que explique cómo funciona o qué es. Tiene que aparecer la primera vez, tener un botón de omitir y
un botón para volver a mostrar el tutorial si lo omitiste».

**Qué dice el legajo.** Nada en contra: es una ayuda de la interfaz (B10-10 deja el sistema visual a BE; RNF-ACC-001 pide
contraste y manejo con teclado, que la pieza cumple). Lo que se guarda es una preferencia de la pantalla, sin datos de
salud: no la decide el PDP. El 09 no tiene la operación: es una familia propia de BE (RGU). No se edita el legajo.

**Lo programado.**
- **GUI-01 a GUI-05 y GUI-11 a GUI-13 · La pieza:** `components/recorrido-guiado.tsx`, propia, sin librería (GUI-D01):
  el velo con un hueco sobre la zona, el cartel al lado sin taparla y adentro de la ventana, «Paso n de m», «Omitir»,
  «Anterior» y «Siguiente»/«Terminar»; modal, con Escape, las flechas y Tab atrapado; salta lo que no está y se desplaza
  hasta lo cortado; con los tokens de los dos temas y un velo nuevo (`--velo-del-recorrido`); nada se corre (RP-19).
- **GUI-14 y GUI-15 · Los recorridos:** el del editor de Entrenamiento (sesiones y días, bloques «Seguido» y «En vueltas»,
  el ejercicio y sus series, «Cómo se escribe el esfuerzo», «Agregar ejercicios», «Revisar y activar…») y el de Nutrición
  (días tipo y comidas, opciones y alimentos, «Reparto por comida» y las franjas, «Rangos y totales», «Opción de receta» y
  el Recetario de BE, «Revisar y activar…»). Los textos, en `packages/domain/src/recorridos-guiados.ts`.
- **GUI-06 a GUI-09 · Recordarlo por usuario:** API-RGU-01 (`GET /me/guided-tours`) y API-RGU-02
  (`PUT /me/guided-tours/{tourId}`), solo lo propio; la tabla `recorrido_guiado_visto` con la migración
  `20261123120000_recorridos_guiados`, que solo agrega; el navegador guarda solo lo que no se pudo mandar.
- **GUI-10 · «Ver el recorrido»:** `boton--discreto`, el primero de la barra de comandos de cada editor (GUI-D07).
- Pruebas: TEST-GUI-001 a 010 (dominio), 011 a 015 (servicio, sin base), 016 a 019 (integración), 020 a 023 (website) y el
  recorrido de navegador `recorridosGuiados`. La guía de UX suma II.15.

**Lo que queda.**
- Ratificar GUI-D01 a GUI-D12.
- Mirarlo en pantalla en los dos temas, a 1280, 1440 y 1920 de ancho, y con un lector de pantalla.
- La APK, en una versión siguiente: anotado en `docs/paquetes/WP-RECORRIDOS-GUIADOS.md` §8. Otros recorridos (la ficha,
  Analizar, Antropometría) usan la misma pieza con una definición nueva. Detalle completo:
  `docs/paquetes/WP-RECORRIDOS-GUIADOS.md`.

## DL-196 — El rediseño del editor de Entrenamiento (parte A): dos columnas, el plan con fechas, el almanaque y las aproximaciones

**Prioridad:** alta (Dirección recorrió el editor el 2026-11-23: «la pantalla está muy sobrecargada»; «la estética es
primordial: altos estándares») · DL-122 · DL-137 · DL-178 · DL-181 · DL-188 · DL-192 · DL-195 · B10-06 · B10-10 ·
RNF-ACC-001 · **Estado:** PEDIDA por Dirección el 2026-11-23 · PROGRAMADA en `wp-editor-entrenamiento-a` (PR en borrador,
sin integrar) · EE-D01 a EE-D17, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Sacar la columna izquierda y hacerlo como Nutrición, una pantalla que se desplaza con
desplegables; elegir cuándo empieza y cuándo termina la planificación; la duración de cada fase (decidido: por semanas),
con su objetivo y sus anotaciones; un almanaque mensual con las fases por semana y las sesiones marcadas; el panel derecho
contextual; «Antes de activar» de última, al lado de «Revisar y activar»; la «C» como serie de aproximación, calculada por
BE con un redondeo sin decimales raros; varias series a la vez y acciones rápidas; la máscara mm:ss; y sin ninguna traba
por la versión de la APK («las APK viejas no se usan»).

**Qué dice el legajo.** Nada en contra: la jerarquía Fase → microciclo opcional → sesión → ejercicio → series y el
criterio de intensidad no cambian (B10-06); las aproximaciones son las series de calentamiento de DL-178, que se indican, se
registran y no entran en ninguna cuenta; las fechas de cada fase salen del inicio y de las semanas y no se guardan, como
las fechas previstas de la agenda (DL-137). No se edita el legajo.

**Lo programado.**
- **EE-01 a EE-06 · La pantalla:** dos columnas; el plan y las fases en el centro; el almanaque y «La vez pasada» en el
  panel contextual, con «Abrir grande»; «Antes de activar» junto al botón; el contexto de la persona como cajón.
- **EE-07 y EE-09 · La planilla:** las aproximaciones «Por porcentaje» o «A mano»; el criterio en un renglón con su «?»
  (el RPE, primero como escala de esfuerzo percibido); la barra de varias series como frase; las acciones rápidas; la
  máscara mm:ss; la celda del descanso que ya no se corta.
- **EE-08 · Sin trabas por la versión de la app:** fuera el 409 al activar y la retención de la entrega; quedan solo los
  recortes de forma que necesita la APK 0.32. Nutrición no tenía ninguna.
- **EE-10 y EE-11 · Las reglas:** ningún botón subrayado (la guardia lo exige) y el «?» en la esquina.
- **EE-12 · Lo que se guarda:** `planning` en el contenido de la versión (sin migración), por API-TRN-10 y en API-SER-01;
  las anotaciones privadas no salen para la persona, tampoco en la exportación de sus datos. `docs/api/openapi.json`
  regenerado.
- Pruebas: TEST-EE-01 a 09 (dominio), 10 a 23 (website), TEST-EE-API-01 a 03 (integración, en la CI) y los recorridos de
  navegador `editorDeEntrenamiento` y `aproximacionesPorPorcentaje`.

**La APK publicada.** No cambia: lee igual (los campos nuevos no le llegan) y ya no hay nada que la espere para activar.

**Lo que queda.**
- Ratificar EE-D01 a EE-D17.
- Mirarlo en pantalla en los dos temas y a los anchos de Dirección, y con un lector de pantalla.
- La parte B: programada (abajo).

### DL-196, parte B — Progresiones y descargas, la distribución por músculo con la silueta y los gráficos X/Y

**Estado:** PROGRAMADA en `wp-editor-entrenamiento-b` (PR en borrador, sin integrar) · EE-D30 a EE-D43, **a ratificar**.

**Qué pidió Dirección** (E7, E12, E13, E18, E19 y E20 del 2026-11-23): progresiones y descargas que se encuentren y no
abrumen, con su vista previa; copiar una fase y aplicarle una progresión; gráficos X/Y de lo que se cambia; la carga para N
repeticiones; las series por semana por grupo muscular, las estructuras y la silueta, «sacándole mucho jugo»; los gráficos
favoritos del plan.

**Desvío del legajo decidido por Dirección (EE-D34).** REG-06-139 y B10-06 §59 dicen que **no se cuenta por zona**: la
relación de un ejercicio con una zona es principal o secundaria, sin porcentajes, y el área pintada no mide nada. La
sección «Distribución» cuenta **series por semana por músculo**: 1 por serie efectiva si el músculo es principal en el
ejercicio y ½ si es secundario, por cada día en que va la sesión; las aproximaciones no cuentan.
- **Fundamento:** Dirección pidió expresamente esta sección en su recorrido (E13: «pensar cómo arma hoy un entrenador su
  rutina: la distribución por grupo muscular»; E20: «una sección gráfica de series por semana por grupo muscular»), y el
  conteo 1 y ½ quedó escrito el mismo día como decisión a ratificar. Es la herramienta con la que un entrenador reparte el
  trabajo de la semana; sin contar, la silueta no diría nada que la lista de zonas no diga.
- **Lo que no cambia:** la relación sigue siendo principal o secundaria (sin porcentajes en el catálogo); el conteo es una
  lectura del editor del profesional, no se guarda ni llega a la persona; el mapa ubica en cuatro niveles relativos a la
  fase, sin umbrales ni colores de juicio; la figura de zonas del catálogo y de la sesión sigue sin contar.
- **Pendiente:** ratificación de Dirección; si el legajo se reescribe, REG-06-139 tendría que nombrar esta excepción.

**Lo programado.**
- **La progresión es una regla de la fase** (EE-D30): se guarda en la planificación de la versión (`progressions`, sin
  migración) y se ve en el editor, la vista previa y los gráficos. La persona ve, por ahora, la carga de la sesión: la APK
  recibe la carga de cada semana en una versión siguiente (el dominio ya la calcula).
- Lineal, doble progresión, ondulante y la semana de descarga, a toda la fase o a los ejercicios elegidos, con la vista
  previa (gráfico X/Y y tabla semana × ejercicio) y las cargas redondeadas como las aproximaciones (EE-D31 a EE-D33).
- Copiar la fase anterior abre el asistente, con «Arrancar donde terminó».
- En el panel: vistas (Almanaque, Distribución, Progresión, Favoritos, EE-D40); en un ejercicio, la carga por semana
  (planificado, realizado y máximo estimado) y la carga para N repeticiones con su cuenta (EE-D36, EE-D43).
- La distribución con la silueta como mapa de calor, la frecuencia, los equilibrios (EE-D35), las zonas a cuidar del
  formulario (EE-D39) y las estructuras en la galería de presets (versión 2, con «Por grupo muscular», EE-D37).
- El catálogo por músculo: `zoneId` en API-TRN-13-BUSQUEDA (EE-D41).
- Los favoritos del plan en la planificación (`favoriteCharts`), con el enfoque GR-27 debajo (EE-D38).
- Pruebas: TEST-EE-30 a 37 y 40 a 44 (dominio), 50 a 57 (website), TEST-EE-API-10 y 11 (integración, en la CI) y el
  recorrido de navegador `progresionYDistribucion` (TEST-EE-NAV-03). `docs/api/openapi.json` regenerado.

**La APK publicada.** No cambia: la planificación no le llega, y el buscador con `zoneId` es del website.

**Lo que queda.** Ratificar EE-D30 a EE-D43 (y el desvío de EE-D34); la carga de cada semana en la APK; separar el
deltoides anterior y posterior si se quiere ese par; la silueta femenina; la pasada de densidad (E5). Detalle:
`docs/paquetes/WP-EDITOR-ENTRENAMIENTO.md`, parte B.

## DL-197 — Las correcciones del editor de Entrenamiento, tanda 1: la barra de fases, los cuadros, la intensidad del plan y el catálogo con filtros

**Prioridad:** alta («la estética es primordial: altos estándares») · DL-141 · DL-178 · DL-188 · DL-192 · DL-196 · B10-06 ·
REG-06-128 · RNF-ACC-001 · **Estado:** PEDIDA por Dirección el 2026-11-25 · PROGRAMADA en
`wp-editor-entrenamiento-tanda-1` (PR en borrador, sin integrar) · ET1-D01 a ET1-D20, **a ratificar**. Si al integrar el
número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Recorrió el editor de DL-196 y encontró fallas (F1 a F25): la tarjeta del plan descuadrada; las
fases que no se plegaban; el almanaque sin el color de la fase 1; fases que suman más semanas que el plan (**decidido: no
se puede activar**); el panel que se desbordaba; la carga para N repeticiones repetida; gráficos que no empezaban en 0; la
tarjeta del ejercicio con el chevrón corrido; «Unidad de la carga» que rompía el encabezado; bases que parecían datos
faltantes; avisos que corrían los campos; un % RM sin mínimo; la planilla descentrada con las aproximaciones, que además
heredaban el RIR y el descanso; demasiados controles a la vista; «de calentamiento» en vez de «aproximaciones»; «?» sin
ejemplos; el catálogo de BE en «Mis ejercicios»; y filtros del catálogo con datos que no se guardaban. Eligió, de un
prototipo, «Fases del plan» con una barra horizontal, cuadros para configurar, las sesiones como tarjetas y un «Agregar
ejercicios» central con todo el catálogo y filtros, y la intensidad del plan elegida una vez. El 25/11 sumó la captura de
una planilla con 30 kg de trabajo: las aproximaciones salieron 15, 25 y 25.

**Qué dice el legajo.** Nada en contra: la jerarquía del plan, el criterio de intensidad por ejercicio (uno o ninguno,
REG-06-128) y el RPE como notación del RIR no cambian; las aproximaciones siguen siendo las de DL-178. La clasificación del
catálogo ordena para buscar y no calcula (09v10:854). No se edita el legajo.

**Lo programado.**
- **ET1-01 a ET1-05 · La estructura:** «Fases del plan» con la barra (pestañas con el teclado, lo de más rayado), los
  cuadros «Configurar plan», «Editar fase» (con «Duplicar fase» y «Quitar fase») y «Días de la semana» (la matriz, con el
  nombre de cada sesión), y las sesiones como tarjetas.
- **ET1-06 · Fases de más:** no se activa (validar y activar dicen `PHASES_EXCEED_PLAN_WEEKS`); nada se ubica después del
  fin del plan, tampoco en «Hoy» de la persona; «Antes de activar» con «Llevar el plan a N semanas» y «Recortar la última
  fase».
- **ET1-07 · La planilla:** «Común» a la vista y tres cuadros (aproximaciones, todas las series y «Más opciones»); la unidad
  en un chip; los anchos por columna; las aproximaciones sin RIR, con su descanso, que nunca repiten la carga anterior ni
  llegan a la de trabajo, con un paso más fino en cargas chicas.
- **ET1-08 · Los «?»:** definición y ejemplo resuelto; en los cuadros, en la esquina de la cabecera.
- **ET1-09, ET1-11 y ET1-12 · El catálogo:** «Agregar ejercicios» con todo el catálogo al abrir, los filtros, «Favoritos»
  y la selección múltiple; «Catálogo de BE» en «Mis ejercicios»; la clasificación en la base (migración aditiva y siembra),
  con la de los 186 **propuesta por BE y a validar por Elián** (`prisma/datos/catalogo-base/clasificacion-de-ejercicios.csv`).
- **ET1-10 · La intensidad del plan** (RIR, RPE, % RM o solo carga y repeticiones), heredada por cada ejercicio y con su
  excepción en «Más opciones», sin cambiar el modelo (`planning.intensity` y `planning.withoutIntensity`).
- **ET1-13 y ET1-14:** el panel sin desbordes, la carga para N en un renglón si no aplica, los ejes desde 0 (GUIA-UX-UI
  II.16) y el renglón del profesional con «aproximaciones» y las repeticiones una por una.
- **La regla de diseño** (GUIA-UX-UI II.16): los cuadros configuran; el panel lateral es para mirar.
- Pruebas: TEST-ET1-01 a 03 (dominio y catálogo), 10 a 20 (website), TEST-ET1-API-01 a 03 (integración, en la CI) y los
  recorridos de navegador `editorDeEntrenamiento` y `agregarEjerciciosConFiltros` (más los ajustados).

**La APK publicada.** No cambia: la planificación no le llega; el buscador trae la clasificación solo si se pide, y la
APK 0.32 no la pide; el renglón de la persona dice lo mismo que antes.

**Lo que queda.** Ratificar ET1-D01 a ET1-D20; validar la clasificación de los 186; mirarlo en pantalla con Dirección;
la tanda 2 (el 1RM numérico del % RM, editar la clasificación de un propio). Detalle:
`docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-1.md`.

---

## DL-198 — El editor de Entrenamiento, tanda 2: el 1RM de referencia, la carga de cada semana, «Ver como la persona», el esfuerzo de la sesión y las plantillas con su planificación

**Prioridad:** alta («la estética es primordial: altos estándares») · DL-152 · DL-171 · DL-182 · DL-192 · DL-196 · DL-197 ·
B10-06 · REG-06-128 · RNF-ACC-001 · **Estado:** PEDIDA por Dirección el 2026-11-25 · PROGRAMADA en
`wp-editor-entrenamiento-tanda-2`, que sale de la tanda 1 (#324); PR en borrador, sin integrar · ET2-D01 a ET2-D17, **a
ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Que el 1RM se estime por cálculo en todos los ejercicios con carga externa, con el último registro
de la persona en rango (RIR 0 a 2, de 8 a 12 repeticiones), que también se pueda declarar y que el profesional lo pueda
**calcular** en una calibración del día cero («30 kg × 8 a RIR 1 → 39 kg, calculado en la calibración del 25/11»), con el
origen siempre a la vista. Además, lo que la tanda 1 dejó: el % RM con ese 1RM, la carga de cada semana en la app, ver el
plan como le llega a la persona, el esfuerzo de la sesión, las plantillas con su planificación, la clasificación de un
propio editable y los desplegables prolijos.

**Qué dice el legajo.** Nada en contra. 09v10:356 («No se fija fórmula propia de estimación de RM») ya se enmendó con
DL-171 sin tocar el legajo; la v2 es otra versión del mismo método con su identidad (REG-06-203). La progresión sigue siendo
una regla de la fase y la prescripción, la de la instantánea (REG-06-112): la carga de la semana se calcula al leer, con la
misma regla, sin reescribir nada. No se edita el legajo.

**Lo programado.**
- **ET2-01 a ET2-04 · El 1RM de referencia:** los tres orígenes, el más reciente, el aviso que no cambia nada solo, el %
  RM con su base y «Poner las cargas»; tabla de solo agregar `uno_rm_de_referencia`; API-RMX-01 y 02.
- **ET2-05 y ET2-06 · La carga de cada semana:** las lecturas del titular la entregan en los mismos campos; con
  `training-week-load-1`, el rótulo de la semana; la APK lo muestra.
- **ET2-07 a ET2-09 · El esfuerzo de la sesión:** la opción del plan, la pregunta al terminar (`training-session-effort-1`),
  la tabla `esfuerzo_de_sesion_de_entrenamiento`, API-ESF-01 y 02, lo registrado y el gráfico de la carga de la sesión.
- **ET2-10 · Las plantillas con su planificación** (columna `planificacion`), también en su editor.
- **ET2-11 · La clasificación de un propio** (API-EJE-06). **ET2-12 · «Ver como la persona».** **ET2-13 · Los
  desplegables parejos** y sin `plan-y-fases.tsx` ni `notacion-del-plan.tsx`. **ET2-14 y ET2-15 · Las fases de más:** sus dos salidas también en el cuadro «Antes de activar», y el aviso en un plan activo que ya las tiene.
- Pruebas: TEST-ET2-01 a 09 (dominio), 10 a 19 (website), TEST-ET2-API-01 a 07 (integración, en la CI), el recorrido
  `editorTanda2` (TEST-ET2-NAV-01) y las de la APK.

**La APK publicada.** Lee igual: las cargas de la semana le llegan en los campos que ya conoce, y lo nuevo (`week`,
`askSessionEffort`) solo sale con su capacidad (TEST-ET2-API-04). La APK nueva declara las dos y llama API-ESF-01; al
publicarla, se congelan sus lecturas (DL-152).

**Lo que queda.** Ratificar ET2-D01 a ET2-D17; publicar y probar la APK; mirarlo en pantalla con Dirección. Detalle:
`docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-2.md`.

---

## DL-199 — El editor de Entrenamiento, tanda 3: las Plantillas de BE, la sugerencia de progresión, el cardio, reordenar y «Deshacer», lo BAJA y la densidad

**Prioridad:** alta (Dirección prueba todo el 2026-11-26: «la calidad tiene que ser excelente y la estética primordial») ·
DL-152 · DL-155 · DL-178 · DL-191 · DL-196 · DL-197 · DL-198 · B10-06 · REG-06-128 · RNF-ACC-001 · **Estado:** PEDIDA por
Dirección el 2026-11-25 · PROGRAMADA en `wp-editor-entrenamiento-tanda-3` (salió de la tanda 2, #325, ya integrada); PR en
borrador, sin integrar · ET3-D01 a ET3-D39, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Plantillas de BE curadas por Administración, como el Recetario de BE: planes completos (cuerpo
completo, torso y pierna, empuje, tracción y pierna, por grupo muscular) con su planificación, las cargas en % RM resueltas
con el 1RM de cada persona y, si no lo tiene, dicho y para completar; una sugerencia de progresión desde lo que hizo la
persona (doble progresión), que el profesional acepta o descarta; el cardio con duración, distancia e intensidad; reordenar
arrastrando o con el teclado y «Deshacer»; lo BAJA de las tandas 1 y 2, y menos texto a la vista en el editor (E5).

**Qué dice el legajo.** Nada en contra. Las plantillas de BE son, como las propias (DL-108), un molde sin persona: aplicarla
crea el borrador de la persona y nada de ella vuelve al molde. El % RM se resuelve con la misma referencia de DL-198 (09v10:356
enmendado por DL-171, sin tocar el legajo). La sugerencia no prescribe sola: el profesional decide (REG-06-128). El cardio
usa los «parámetros del profesional» de B10-06:390, con su unidad (REG-06-111). No se edita el legajo.

**Lo programado.**
- **ET3-01 a ET3-06 · Las Plantillas de BE:** cuatro, datos versionados de BE en el dominio (ET3-D01); el selector «Mis
  plantillas · Plantillas de BE» en «Empezar desde una plantilla», con la vista de cada una; API-TPB-01 (leerlas) y 02
  (aplicarla, con las cargas resueltas y el aviso de lo que falta); `/admin/training-templates` con API-TPB-03 y 04 (ofrecer
  o retirar, con su historia); la tabla de solo agregar `decision_sobre_plantilla_de_be`.
- **ET3-10 a ET3-12 · La sugerencia de progresión** en el panel del ejercicio, desde «La vez pasada», con «Aplicar» y
  «Descartar». **ET3-13 a ET3-15 · El cardio** en el editor, en el renglón y en «Ver como la persona», en los parámetros del
  profesional (sin cambiar el contrato: ET3-D13).
- **ET3-20 a ET3-23 · «Deshacer» y reordenar** (Ctrl+Z, el aviso de 8 segundos, el asa, Alt+↑/↓). **ET3-24 a ET3-29 · Lo
  BAJA:** el catálogo en caché y el aviso si corta, el descanso común al desmarcar una aproximación, «Catálogo de BE» por
  quién lo cargó (`loadedByProfessional`, solo con la clasificación), una parada de Tab por fila en «Días de la semana» y
  un solo nombre accesible en la barra de fases.
- **ET3-30 en adelante · La pasada de densidad (E5).**
- Pruebas: TEST-ET3-01 a 19 (dominio), 20 a 44 (website), TEST-ET3-API-01 a 06 (integración, en la CI) y los recorridos
  `plantillaDeBe`, `editorTanda3Reordenar` y `editorTanda3Cardio` (TEST-ET3-NAV-01 a 03).

**La APK publicada.** Lee igual: no hay lecturas nuevas que congelar (DL-152). El cardio le llega en los parámetros que ya
muestra. La próxima versión puede dibujarlo como tarjeta propia.

**Lo que queda.** Ratificar ET3-D01 a ET3-D39 y validar las cuatro Plantillas de BE; la tarjeta del cardio en la APK;
mirarlo en pantalla con Dirección. Detalle: `docs/paquetes/WP-EDITOR-ENTRENAMIENTO-TANDA-3.md`.

---

## DL-200 — El resultado completo de cada método, encadenado y sin casilleros

**Prioridad:** alta («la estética es primordial: Elián va a probar todo mañana») · DL-111 · DL-112 · DL-190 · REG-06-156/157/158
· REG-06-203/204/205 · RF-048 · RF-049 · TEST-PRJ-009 · **Estado:** PEDIDA por Dirección el 2026-11-25 · PROGRAMADA en
`wp-antropometria-resultados`; PR en borrador, sin integrar · AR-D01 a AR-D16, **a ratificar**. Si al integrar el número
choca con otro paquete, se renumera.

**Qué pidió Dirección.** «Hoy en día hay que tildar casilleros para tener más de un resultado… no es práctico. Revisá la
experiencia que le estamos dando a los profesionales en esa área». Su ejemplo: Jackson y Pollock de 7 pliegues entrega de
una vez la suma, la densidad, el % de grasa (Siri o Brožek), la masa grasa y la libre de grasa y, en una evaluación
completa, el fraccionamiento en cuatro componentes con Rocha y Würch.

**Qué dice el legajo.** Nada en contra. REG-06-157 (lo medido antes que lo inferido, con su ecuación) ordena las etapas de
cada método; REG-06-205 (los cálculos conviven, sin «el mejor») ordena los métodos por el catálogo; REG-06-156/158 piden la
regla versionada y la precisión: cada paso lleva su regla (la publicada o una derivación `be/derivacion/…@1`) y su
precisión. Un método publicado no se edita (REG-06-203): las cuentas usan las mismas piezas de `formulas-antropometricas.ts`.
No se edita el legajo.

**Lo programado.**
- **AR-01 · La cadena de derivaciones** (`resultados-antropometricos.ts`): 20 métodos, cada paso con su origen, su fórmula,
  la cuenta con los números de la toma, su fuente, su regla y lo que le falta.
- **AR-02 a AR-04 · La pantalla de la toma:** el resumen, los métodos en desplegables, el «?» en la esquina con un ejemplo
  resuelto, el cambio desde la anterior, las ecuaciones por sexo y la conversión una vez por toma.
- **AR-05 · Guardar en la historia** lo que tiene método seleccionable en el catálogo, al registrar y desde la toma.
- **AR-06 · «Qué vas a calcular» por método**, con lo que pide y lo que va a dar, y el fraccionamiento con un toque.
- **AR-07 · Sin acciones subrayadas** en el área, con la guardia extendida. **AR-08 · El recorrido** `resultadosAntropometricos`.
- Pruebas: TEST-AR-01 a 14 (dominio, con Durnin y Womersley, Heath y Carter y Kerr contra lo publicado), TEST-AR-WEB-01 a
  08 y TEST-AR-NAV-01.

**Lo que queda.** Ratificar AR-D01 a AR-D16 (sobre todo AR-D02, qué se guarda; AR-D03, lo retirado se ve; AR-D05, el
fraccionamiento con otra grasa); decidir si la densidad y las masas de cada ecuación se publican como métodos para que
entren en «Evolución» y «Composición corporal»; mirarlo en pantalla con Dirección. Detalle:
`docs/paquetes/WP-ANTROPOMETRIA-RESULTADOS.md`.

## DL-201 — La progresión por ejercicio, en un cuadro ancho

**Prioridad:** alta (Dirección prueba el editor de Entrenamiento de punta a punta) · DL-196 parte B (EE-D30) · DL-197
(ET1-D11, ET1-D17, ET1-D20) · DL-199 · B10-06 · **Estado:** PEDIDA por Dirección el 2026-11-26 · PROGRAMADA en
`entrenamiento/progresion-por-ejercicio`; PR en borrador, sin integrar · PE-D01 a PE-D16, **a ratificar**. Si al integrar
el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Dos cosas. Que «Progresión…» deje el panel lateral angosto y pase a un cuadro ancho, porque los
cuadros configuran y el panel lateral solo muestra: el título en un renglón, el «?» pegado al título, la configuración a
la izquierda y la vista previa en vivo a la derecha, sin desplazarse a 1280 × 720. Y que la progresión se pueda dar por
ejercicio, con el mismo patrón que la intensidad: la regla de la fase la heredan sus ejercicios, y un ejercicio puede
tener la suya o quedar «Sin progresión» aunque la fase tenga una.

**Qué dice el legajo.** Nada en contra. B10-06 ordena la jerarquía del plan (fase, sesión, ejercicio); la regla se lee
encima de la sesión, como en DL-196 (EE-D30), y la intensidad ya tenía este patrón (ET1-D11). No se edita el legajo.

**Lo programado.**
- **PE-01 · El contrato:** `prescriptionIds` en `null` es la regla de la fase; con ejercicios, una regla propia. El arreglo
  `progressions` sube de 12 a 200 y se valida sin pisarse (`ProgresionesDelPlanSchema`, con `superRefine`).
- **PE-02 · La precedencia** en el dominio (`progresionDelEjercicio`, `reglaQueRige`): la propia, si no la de la fase, si
  no ninguna. La carga de cada semana (`prescripcionDeLaSemana`) y la descarga de la sesión la usan, así que la API manda
  la carga de cada ejercicio con su regla.
- **PE-03 · El cuadro ancho** (`asistente-de-progresion.tsx`): dos columnas; «Se aplica a» agrupado por sesión, con la
  ficha «Regla propia» en los ejercicios que ya tienen una; el ejercicio de muestra, elegido entre los afectados; la
  descarga marcada; casillas y radios con el estilo de BE; el pie con la aclaración y «Aplicar a N ejercicios» o «Aplicar
  a la fase»; «Usar la de la fase» al editar una propia.
- **PE-04 · En el editor:** «Progresión…» en el «Más» de cada ejercicio, con ese ejercicio elegido; el ejercicio plegado
  muestra su regla («↑ +2,5 kg/sem»); la fase dice «· N ejercicios con progresión propia»; «Deshacer» cubre aplicar,
  quitar y volver a la de la fase.
- **PE-05 · Las copias:** «Duplicar fase» y las Plantillas de BE llevan las reglas propias, con los ejercicios nuevos.
- Pruebas: TEST-PE-01 a 07 (dominio) y TEST-PE-10 a 14 (web).

**Al integrar (2026-11-26): el techo de elementos.** Con las 200 reglas de progresión (PE-D04), la cota de elementos de
un cuerpo válido de 16 KB de EditarPlanDeEntrenamientoRequestSchema y de las tres escrituras de plantillas sube a 6.461,
por encima del techo de 6.000 de la API (`MAXIMO_DE_ELEMENTOS`, `apps/api/src/http/validacion.ts`). El techo pasa a
7.000: una suba chica, con el mismo margen que antes sobre la cota más alta, como cuando llegaron los formularios V2
(DL-164). La alternativa era bajar PE-D04 a 60 reglas (la cota queda en 5.244, sin tocar el techo); se descartó porque
cambia una decisión de producto que todavía está a ratificar. Si al ratificar PE-D04 se baja el tope, el techo puede
volver a 6.000.

**Lo que queda.** Ratificar PE-D01 a PE-D16; mirarlo en pantalla con Dirección a 1280 × 720. Detalle:
`docs/paquetes/WP-PROGRESION-POR-EJERCICIO.md`.

## DL-202 — «Pedir el esfuerzo de cada serie»

**Prioridad:** alta · DL-192 · DL-196 · DL-198 · DL-178 · DL-161 · DL-171 · REG-06-129 · INV-06-152 · **Estado:** DECIDIDA
por Dirección el 2026-11-26 · PROGRAMADA en `entrenamiento/esfuerzo-por-serie`; PR en borrador, sin integrar · EP-D01 a
EP-D09, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué decidió Dirección.** Una casilla nueva en «Configurar plan», al lado de «Pedir el esfuerzo de la sesión al
terminar»: «Pedir el esfuerzo de cada serie», apagada por defecto, con el texto «La app le pregunta a la persona el RPE (o
el RIR, según el plan) de cada serie efectiva, no de las aproximaciones.». Encendida, la app muestra el campo en cada serie
efectiva, como hasta ahora; apagada, no lo muestra. Las aproximaciones nunca lo piden. Lo ya registrado se sigue viendo en
la historia y en la corrección. Las Plantillas de BE y «Duplicar» copian el valor. Los planes de antes: el campo es
opcional; ausente es apagado, salvo que la persona ya haya registrado esfuerzo en ese plan. En Registros y Revisiones, sin
columnas vacías de esfuerzo si el plan no lo pide.

**Qué dice el legajo.** Nada en contra. El RIR de una serie realizada es opcional y nunca se infiere (INV-06-152;
REG-06-129 para el esfuerzo percibido); DL-171 separa lo que escribió la persona de lo que vino del plan. Que el plan decida
si se pregunta es una opción de prescripción, como la del esfuerzo de la sesión (DL-198, ET2-07). No se edita el legajo.

**Lo programado.**
- **EP-01 · El dominio** (`esfuerzo-de-cada-serie.ts`): los textos, qué es declarar un esfuerzo, cómo se resuelve la
  opción de un plan y qué serie muestra el campo.
- **EP-02 · El contrato:** `planning.askSetEffort` (opcional, `true` o `false`), y `askSetEffort` resuelto en API-SER-01 y,
  para la app que declara `training-set-effort-1`, en API-SER-02. Lo copian la poda, las plantillas y «Duplicar».
- **EP-03 · La API:** la resolución de un plan de antes, con las ejecuciones de la persona en ese plan y sus correcciones.
- **EP-04 · «Configurar plan»:** la casilla, en el bloque del esfuerzo de la sesión.
- **EP-05 · Registros:** sin «RIR: sin dato» ni la medida del RIR vacía en una versión que no lo pide.
- **EP-06 y EP-07 · La app:** la sesión, «Ya la hice» y la corrección, encendida y apagada.
- Pruebas: TEST-EP-01 a 06 (dominio), `scripts/esfuerzo-de-cada-serie.test.mjs` (app), `esfuerzo-de-cada-serie.spec.ts`
  (API) y `apps/web/test/esfuerzo-de-cada-serie.test.mjs` (website).

**Lo que queda.** Ratificar EP-D01 a EP-D09 (sobre todo EP-D02, cómo se resuelve un plan de antes; EP-D03, apagada no se
registra el RIR del plan; EP-D04, las aproximaciones dejan de mostrar el campo); construir y publicar la APK (hasta
entonces, la instalada sigue preguntando el esfuerzo de todas las series); mirarlo en pantalla con Dirección. Detalle:
`docs/paquetes/WP-ESFUERZO-POR-SERIE.md`.

---

## DL-203 — Los presets en todos los niveles: plan, fase, sesión y series; sin microciclos nuevos

**Prioridad:** alta (Dirección, 2026-11-26: «poder reutilizar patrones en cada nivel y adaptarlos después») · DL-109 ·
DL-167 (ED-11, ED-13) · DL-192 · DL-196 · DL-197 · DL-198 (ET2-D05, ET2-D18) · DL-199 · ED-D2 · B10-06 · 09v10:281-283 ·
**Estado:** PEDIDA por Dirección el 2026-11-26 · PROGRAMADA en `entrenamiento/presets-por-nivel` (desde
`ux/zoom-escritorio`, #329, sin integrar); PR en borrador, sin integrar · PN-D01 a PN-D17, **a ratificar** salvo lo que
fijó Dirección (sacar los microciclos, el nombre «Presets» y los % de Hipertrofia, Fuerza y Resistencia). Si al integrar
el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Tres cosas del mismo día: sacar del editor la organización por microciclos, porque las fases de N
semanas con su semana tipo, la progresión, la descarga y «Duplicar la fase» la cubren; arreglar la galería de presets de
prescripción (decían «RIR 2» en cualquier plan, «Elegí un preset para ver qué trae» aparecía dos veces y el «?» no tenía
ejemplo); y poder guardar y reutilizar una fase y una sesión enteras, con una sola galería por niveles.

**Qué dice el legajo.** Nada en contra. El microciclo es opcional (09v10:281-283, B10-06:275-281): dejar de crearlo no
cambia el contrato y los planes que lo tienen se siguen leyendo. Los presets propios siguen las reglas de DL-109 y DL-167:
solo los ve su profesional, sin cargas ni notas (ED-D2, A05), nombre único con reemplazo explícito. BE sigue sin elegir
ejercicios (ED-D2): no hay presets de BE de fase ni de sesión. No se edita el legajo.

**Lo programado.**
- **Parte 1 · Sin microciclos nuevos:** fuera «Organizar por microciclos» y «Agregar microciclo»; un plan viejo se elige,
  se renombra, se quita y se edita por semana; quitar la última semana deja la fase con sus sesiones.
- **Parte 2 · La galería de series:** los presets de BE en la intensidad del plan o del ejercicio (RIR; RPE = 10 − RIR;
  % RM con Hipertrofia 70, Fuerza 85, Resistencia 60 y Técnica 50, a ratificar; sin esfuerzo), con la carga del 1RM y el
  redondeo del plan; `VERSION_DE_LOS_PRESETS_DE_BE` = 3; un solo «Elegí un preset»; el «?» con un ejemplo resuelto.
- **Parte 3 · Presets por nivel:** «Guardar como preset» en el «⋯» de la fase y de la sesión; la galería con las pestañas
  Plan, Fase, Sesión y Series, cada una con «De BE» y «Tuyos», abierta en la del lugar; aplicar con «antes → después» si
  pisa algo y un solo «Deshacer». API-HAB-06 a 08 con `kind` (`SERIES`, `SESION`, `FASE`), sin migración (el nivel va en
  el JSON guardado), con el límite de 700 KB en API-HAB-07 y la validación como parte de un plan.
- Pruebas: dominio (`presets-por-nivel.test.ts`, `prescripcion-rapida.test.ts`), web (`presets-por-nivel.test.mjs`,
  `editores.test.mjs`) y API (`limite-de-cuerpo.spec.ts`).

**Lo que queda.** Ratificar PN-D01 a PN-D17 (sobre todo PN-D04, el % de Técnica; PN-D09, el nombre único entre niveles;
PN-D10, que las indicaciones y el objetivo de la fase viajen; PN-D14, unificar las sesiones habituales); la prueba de
integración de los tres niveles contra PostgreSQL; renombrar y quitar estos presets desde «Plantillas y habituales»;
mirarlo en pantalla con Dirección. Detalle: `docs/paquetes/WP-PRESETS-POR-NIVEL.md`.

---

## DL-204 — Los gráficos del ejercicio: la progresión, la serie por serie y la historia

**Prioridad:** alta (Dirección prueba el editor de Entrenamiento de punta a punta) · DL-196 parte B (E7, E18) · DL-197
(ET1-D17, ET1-D20) · DL-198 · DL-201 · DL-174 · B10-06 · RNF-ACC-001 · **Estado:** PEDIDA por Dirección el 2026-11-26 ·
PROGRAMADA en `entrenamiento/graficos-del-ejercicio` (desde `entrenamiento/presets-por-nivel`, #332, con
`entrenamiento/progresion-por-ejercicio`, #330, unida); PR en borrador, sin integrar · GE-D01 a GE-D12, **a ratificar**.
Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Tres cosas en el panel del ejercicio del editor. Que «La carga por semana» diga arriba qué
progresión rige al ejercicio (la propia o la de la fase), marque la descarga, dibuje la progresión semana a semana y tenga
«Cambiar progresión…», que abre el cuadro ancho de DL-201 con el ejercicio elegido. Un gráfico nuevo, «Serie por serie»,
con las aproximaciones y las efectivas en orden, la carga desde 0, el 1RM de referencia punteado, el tooltip con la carga
y su parte del 1RM y un selector de semana. Y, en los dos, lo anterior y lo realizado, con la regla «ubica, no califica».

**Qué dice el legajo.** Nada en contra. Los gráficos siguen las reglas de honestidad de WP-GRAFICOS (DL-174): solo lo
registrado, sin flechas ni juicios, lo que no hay queda sin dato. El «%» va con su base (B10-06:418-423; DL-198, ET2-D08).
No se edita el legajo.

**Lo programado.**
- **GE-01 y GE-02 · La regla y el botón:** «Progresión: Lineal · +2,5 kg/sem · descarga S4 (la de la fase)» y «Cambiar
  progresión…», solo en el panel del ejercicio abierto (no en los favoritos ni en el cardio).
- **GE-03 y GE-04 · La historia:** hasta 12 semanas antes del inicio de la fase, desde la más vieja con dato: lo
  planificado antes (la carga de trabajo en la instantánea de cada sesión registrada, con la carga de esa semana) en línea
  tenue punteada y lo realizado (lo más alto de cada semana) en puntos llenos, sin línea. La línea «Inicio del plan» o
  «Inicio de la fase»; la leyenda siempre con los tres; «Sin registros todavía» en un renglón reservado. Sin lectura
  nueva: es la misma de «La vez pasada» (API-TRN-21, 91 días, con su alcance).
- **GE-05 a GE-07 · Serie por serie:** barras por serie (A1… más suaves, S1…), desde 0, el 1RM vigente punteado con «1RM
  101,5 kg», el tooltip «25 kg · 25 % del 1RM», el selector de semana con la progresión que rige (`prescripcionDeLaSemana`)
  y lo realizado de la vez más reciente de esa semana en un punto sobre cada serie. Con el teclado, su lectura y «Ver la
  tabla».
- **GE-08:** «% del 1RM» entra en la regla de los términos prohibidos como porcentaje con su base.
- Pruebas: dominio (`graficos-del-ejercicio.test.ts`, TEST-GE-01 a 08) y web (`graficos-del-ejercicio.test.mjs`,
  TEST-GE-WEB-01 a 07).

**Lo que queda.** Ratificar GE-D01 a GE-D12 (sobre todo GE-D02, qué es «planificado antes»; GE-D04, lo realizado sin
línea; GE-D09, barras y punto); mirarlo en pantalla con Dirección en los dos temas; si se quiere lo planificado antes en
semanas sin sesión registrada, una lectura de solo lectura de las versiones anteriores del plan. Detalle:
`docs/paquetes/WP-GRAFICOS-DEL-EJERCICIO.md`.

## DL-207 — Los ejercicios del catálogo de todos en Administración: alta, cambios y baja

**Prioridad:** alta (pedido de Dirección del 2026-12-01) · DL-155 (WP-ADMINISTRACION) · DL-180 (API-ALI-09, el canon) ·
DL-081 y DL-162 (zonas e imagen curadas por BE) · DL-141 D-1 y D-2 · DL-197 · UF-09 (DL-169) · REG-06-112 · REG-06-135 ·
**Estado:** PROGRAMADA en `ux/abm-ejercicios`, sin integrar · CEJ-D1 a CEJ-D7, **a ratificar**. Si al integrar el número
choca con otro paquete, se renumera.

**Qué pidió Dirección.** «Que Administración tenga un alta, baja y modificación de los ejercicios: que los pueda crear o
dar de baja en vez de eliminar, que le pueda poner un nombre y rellenar todos los campos que necesita.» Hasta acá el
catálogo de todos (198 en `test`: 186 de wger y 12 de demostración) solo se tocaba con el comando del operador
(`apps/api/src/entrenamiento/curaduria.ts`), y solo las zonas y la imagen.

**Qué dice el legajo.** Nada en contra. El catálogo global «no es un repositorio libre» (REG-06-135): lo sigue curando BE,
ahora también desde la consola, con la sesión administrativa, el segundo factor y la auditoría de WP-ADMINISTRACION. La
historia es por adición y lo ya citado no cambia (REG-06-112). No se edita el legajo.

**Lo programado.**
- **La familia CEJ (API-CEJ-01 a 07)**, bajo `/admin/exercises`: listar con la búsqueda que tolera tildes y nombres
  alternativos y el filtro disponibles/dados de baja; leer uno; dar de alta; cambiar; dar de baja o de alta de nuevo; y la
  imagen (la intención de subida, con los bytes por API-MED-02, y asociarla o quitarla). Las escrituras con
  `Idempotency-Key`, `FOR NO KEY UPDATE` y la versión que se vio (`expectedVersion`; 409 VERSION_CONFLICT).
- **Website `/admin/exercises`**, en el grupo «Catálogo de BE» de la navegación: la lista con el buscador y el filtro,
  «Nuevo ejercicio» y, de cada uno, el formulario con el nombre, los otros nombres, la clasificación y las zonas (con la
  figura), la imagen con su procedencia, autoría, texto alternativo, licencia y revisión técnica, «Dar de baja» con su
  confirmación en la página y «Volver a dar de alta».
- Pruebas: dominio (TEST-CEJ-D01 a D05), integración con PostgreSQL (TEST-CEJ-01 a 07 y el bloque CEJ del contrato) y web
  (TEST-CEJ-WEB-01 a 04).

**Las decisiones, a ratificar.**
- **CEJ-D1 · Lo que da de alta Administración es CONTROLLED_IMPORT sin profesional, no BE_SYNTHETIC_SEED.** El pedido
  decía BE_SYNTHETIC_SEED, pero esa procedencia es la de la demostración: producción no la ofrece (UF-09) y el website la
  rotula «Demostración». Los 186 de wger tampoco son BE_SYNTHETIC_SEED: son CONTROLLED_IMPORT de BE. Se copia el canon de
  los alimentos (API-ALI-09): CONTROLLED_IMPORT, `creado_por_id` nulo. La procedencia de la versión dice
  `carga: CURADURIA_BE`, `via: ADMINISTRACION`, quién (`administradorId` y su nombre administrativo) y la operación.
- **CEJ-D2 · «De todos» es lo que no cargó un profesional.** `ejercicioVisible` pasa a la regla de los alimentos: lo de BE
  sin creador (salvo una carga a mano), lo de un ítem externo y lo propio; el filtro de la demostración no cambia. Para lo
  que ya había, es lo mismo; suma lo que da de alta Administración. Sin migración: los triggers de las zonas y de la imagen
  ya aceptan la curaduría de BE sobre CONTROLLED_IMPORT, y la imagen la asocia una cuenta administradora.
- **CEJ-D3 · Un solo token de concurrencia por ejercicio:** «v» y la cantidad de filas de todas sus historias (versiones,
  clasificaciones, asignaciones de zonas, imágenes, nombres alternativos y sus retiros). Cualquier cambio, también del
  comando del operador, lo mueve.
- **CEJ-D4 · Dado de baja no se cambia** (422): primero se vuelve a dar de alta. Darlo de baja es una versión RETIRADO con el
  mismo nombre; los planes activados y las sesiones conservan su versión y su nombre.
- **CEJ-D5 · No hay dos disponibles con el mismo nombre** (sin tildes, mayúsculas ni espacios de más) en el catálogo de
  todos: el alta y el cambio de nombre dan 422 NAME_ALREADY_IN_CATALOG. Volver a dar de alta no lo mira.
- **CEJ-D6 · Los nombres alternativos de Administración** usan el origen SIEMBRA_DE_BE (curados por BE, sin proveedor ni
  profesional) y la procedencia de Administración; quitar uno es su retiro, sin profesional y con el motivo «Lo quitó
  Administración».

- **CEJ-D7 · La imagen desde la consola es la de la curaduría del operador (DL-162):** el medio es de la cuenta
  administradora que la sube (la base exige que la dueña del medio sea la autora, con el rol vigente), con la procedencia
  CURADURIA_BE. Por eso solo puede asociar una imagen quien la subió. Para verla, API-CEJ-02 y 07 traen una ruta firmada de
  lectura (API-MED-04), de vida corta; la lista no la trae.

**Lo que queda.** Ratificar CEJ-D1 a CEJ-D7; mirarlo en pantalla con Dirección (no se corrieron los recorridos del
navegador). El comando del operador sigue sirviendo para cargar zonas e imágenes en tanda.

## DL-208 — El sexo para los cálculos y el teléfono celular, en el perfil propio

**Prioridad:** alta (pedido de Dirección del 2026-12-02) · DL-009 y DL-040 (el perfil propio) · DL-169 (el nombre
obligatorio) · DL-111 (el sexo no es un dato de la toma) · RR-D1 (la figura de «Última toma») · 06 §5.5 y REG-06-20 ·
08 §4 y §11 (C3, contacto mínimo del vínculo) · **Estado:** PROGRAMADA en `ux/perfil-de-la-persona`, sin integrar ·
PD-D1 a PD-D6, **a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** Que la persona cargue su sexo y su teléfono celular desde la app, y que el profesional los use en
la web: «la persona solo toca la aplicación; esa es su herramienta». Hasta acá BE no conocía el sexo de la persona (la
calculadora lo pide en cada cálculo y DL-111 decidió que no es un dato de la toma), así que la figura de «Última toma» no
sabía cuál mostrar; y no había un teléfono para escribirle.

**Qué se hizo.** Dos columnas opcionales en la versión del perfil propio (migración `20261202120000`, con un CHECK del
teléfono), API-ACC-10 (`PATCH /me/profile/personal-data`) para guardarlos, la capacidad `profile-details-1` para leerlos
en API-ACC-06-PROPIA, y `adviseeProfile` en API-DSH-03 para el profesional. En la APK, «Datos para tus profesionales» en
Mis datos y la tarjeta «Completá tus datos (2)» en Inicio; en la web, el teléfono en el encabezado de la ficha y la figura
que empieza en el sexo declarado.

- **PD-D1 · Los dos son opcionales y van en la versión del perfil:** cada cambio es una versión que copia lo demás
  (cambiar el nombre no borra el teléfono, y al revés). NULL es «no contestó»; NO_INDICA, «Prefiero no decirlo»: en ese
  caso el profesional elige el sexo en cada cálculo, como antes. Una vez contestado, el sexo no vuelve a NULL.
- **PD-D2 · El teléfono se guarda normalizado:** solo dígitos con el código de país, de 8 a 15 (E.164 sin el «+»). En la
  Argentina la APK agrega el 9 del celular (54 9 11 …), que es como lo marca WhatsApp.
- **PD-D3 · Lo ve el profesional con un vínculo activo** (algún alcance ACEPTADO), más estricto que el nombre (que se ve
  también en pausa): una pausa es la persona diciendo que por ahora no. Va en la ficha (API-DSH-03), que ya exige un
  alcance que el PDP permita.
- **PD-D4 · Una operación nueva, no un campo más en API-ACC-06,** y la lectura con capacidad: la APK 0.32 valida el perfil
  con un objeto estricto y, sin la capacidad, recibe lo de siempre.
- **PD-D5 · El teléfono no va a los logs, ni a los avisos push, ni a los correos;** la auditoría registra la operación, no
  el valor. El sexo, tampoco.
- **PD-D6 · El título en la APK es «Datos para tus profesionales»,** no «Tus datos»: así se llama la pantalla de los
  derechos (descargar, pedir) en Perfil.

**Lo que queda.** Ratificar PD-D1 a PD-D6; usar el sexo declarado en la calculadora de energía y en la de composición
(hoy solo empieza la figura); mostrarlo en pantalla con Dirección y TalkBack en la sección nueva.

## DL-209 — El registro diario de la persona: pasos, peso y horas de sueño

**Prioridad:** media (pedido de Dirección del 2026-12-02) · DL-165 D-9 (la autorización de los hábitos) · 08 §29 ·
08:406 · 08 §19.7 · RNF-SEC-006 · **Estado:** PROGRAMADA en `ux/registro-diario`, sin integrar · DIA-D1 a DIA-D8,
**a ratificar**. Si al integrar el número choca con otro paquete, se renumera.

**Qué pidió Dirección.** «Para la aplicación estaría muy bien que entre: tres datos diarios, si la persona lo quiere
cargar: pasos diarios, peso y horas de sueño. Si la persona quiere los carga diariamente, y cuando los carga le sirven.»

**Qué dice el legajo.** Nada en contra: es un dato declarado por la persona (SELF_REPORTED), de solo agregar (08 §29), y
quién lo ve lo decide la API con el PDP. No se edita el legajo.

**Lo programado.**
- **La tabla `registro_diario`** (migración 20261202120000): fecha civil, pasos, peso en kg y horas de sueño, cada uno
  optativo; solo se agrega; las versiones de una persona y una fecha van de a una; los rangos, la primera versión que
  declara algo y la fecha que no es futura (con la hora de la base, `momentoDeLaBase`) los exige la base.
- **La familia DIA:** API-DIA-01 (la persona lee sus últimos 14 días, con el «hoy» de la API y si comparte sus hábitos),
  API-DIA-02 (guarda o corrige un día, con la versión que vio) y API-DIA-03 (el profesional lee el período, si recibe sus
  hábitos). La exportación de la persona (UF-06) suma su registro diario, con todas las versiones.
- **APK:** la tarjeta «Hoy» en Inicio (después de Comidas) y «Tus últimos 14 días».
- Pruebas: dominio (TEST-DIA-D01 a D07), APK (`registro-diario-en-el-telefono.test.ts`), integración con PostgreSQL
  (`registro-diario.int-spec.ts` y el bloque DIA del contrato).

**Las decisiones, a ratificar.**
- **DIA-D1 · Sin consentimiento nuevo:** lo ven los profesionales que reciben los hábitos (DL-165 D-9), con la misma regla
  que API-HBT-05; sin la autorización, el 404 de lo inexistente. **Pero el texto aceptado no lo nombra:** la versión
  `habitos-compartidos-2026-11-propuesta` dice «una sola categoría de datos: tus hábitos» y que el profesional no ve «tus
  versiones anteriores». Antes de datos reales hace falta una versión sucesora del texto que nombre el registro diario
  (que, por 09 §31.2.6, no hereda aceptaciones), o que Dirección decida otra cosa.
- **DIA-D2 · El estado completo del día:** API-DIA-02 recibe los tres datos (cada uno o `null`) con la versión que se vio;
  la app manda lo que ve con el dato cambiado. Quitar un dato es una versión nueva sin él. Guardar lo mismo no agrega nada.
- **DIA-D3 · Hasta 30 días atrás, nunca el futuro.** La tabla de la app muestra 14.
- **DIA-D4 · El sueño de un día es el de la noche anterior** (la que termina esa mañana), en cuartos de hora.
- **DIA-D5 · El peso con hasta dos decimales**, de 20 a 400 kg; es el «peso declarado», distinto del de la toma: los g/kg
  de Nutrición siguen con la toma.
- **DIA-D6 · El profesional ve lo vigente de cada día**, sin la versión ni las correcciones, y todo el período pedido
  (hasta 366 días), también lo anterior a cuando empezó a recibir los hábitos.
- **DIA-D7 · La lectura propia pide el A3** (08:406), como «Mis hábitos».
- **DIA-D8 · La zona horaria es la de la demo** (America/Argentina/Buenos_Aires), como el resto de BE.

**Lo del profesional (programado en la misma rama).** Pasos, peso declarado y horas de sueño son series del catálogo de
los gráficos, en el grupo «Registro diario» de «Analizar» y de «Armá tu gráfico» en «Patrones»
(`series-disponibles-registro-diario.ts`): leen API-DIA-03 en tramos de 366 días, cada punto dice «Declarado por la
persona», un día sin dato no se dibuja (ni en cero ni en gris) y corta la línea, entran en el mismo tope de métricas y,
con otra área, llevan la frase de la coincidencia. Sin los hábitos compartidos, el grupo dice en una línea de qué
depende. El peso declarado comparte el eje con el de la toma en kg, con su marca de lo reportado. Pruebas: TEST-DIA-G01 a
G05 (dominio) y TEST-DIA-W01 a W05 (website). `metricId` admite el prefijo `registro-diario.` en las vistas y los
enfoques (openapi regenerado).
- **DIA-D9 · Sin metas ni referencias:** ninguna serie trae una cifra a alcanzar; la guardia de vocabulario del grupo
  prohíbe «meta», «recomendado», «ideal», «suficiente» y parecidas.
- **DIA-D10 · Por día, sin semanas:** las tres series van solo por día (lo vigente); agrupar por semana queda para
  después.

**Lo que queda.** Ratificar DIA-D1 a DIA-D10 y la versión del texto; verlo en pantalla (los tres anchos) con una persona
que comparta sus hábitos y con una que no.
