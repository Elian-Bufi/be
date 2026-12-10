-- DL-239 (revisión del PR 396): la propuesta 2 de «Compartir mis hábitos con mis profesionales». Migración de solo
-- agregar: siembra una versión de texto y no toca ninguna fila.
-- La pantalla de los permisos del vínculo ofrece los hábitos siempre y dice que incluyen el registro diario y que valen para
-- lo que se cargue después. «La mostrada es la aceptada» (08 §12.2): la 2 es la 1 con solo esos dos párrafos agregados (y
-- la versión en el título), y sucede a la 1 con `reemplaza_a_id`. La 1 queda como historia y no hereda aceptaciones
-- (09 §31.2.6). Una propuesta, pendiente de validación jurídica (PENDING_APPROVAL).
-- Generada desde @be/domain: `node scripts/generar-sql-catalogo-de-textos.cjs --ids habitos-compartidos-2026-12-propuesta-2`.
-- Catálogo de textos versionados (08 §12.2; DEUDA_LEGAJO DL-028). Generado desde @be/domain.
INSERT INTO "version_de_texto" ("id", "tipo", "titulo", "finalidad", "texto", "hash", "vigente_desde", "reemplaza_a_id") VALUES ('habitos-compartidos-2026-12-propuesta-2', 'HABITOS_COMPARTIDOS', $be_texto$Compartir mis hábitos con mis profesionales$be_texto$, 'COMPARTIR_HABITOS_CON_PROFESIONALES', $be_texto$Compartir mis hábitos con mis profesionales — versión propuesta 2026-12

Texto de demostración para el trabajo final BE. No es un texto legal ni se aplica a datos reales.

Texto propuesto, pendiente de validación jurídica.

Esta autorización es sobre una sola categoría de datos: tus hábitos. Son las respuestas de la parte «Tus hábitos»: a qué hora te levantás y te acostás, cuántas horas dormís, cómo es tu día en movimiento, el ejercicio o el deporte de tu semana y cómo viene tu semana en estrés. No incluye tu salud (medicación, condiciones o embarazo) ni el resto de tus formularios.

También incluye tu registro diario: los pasos, el peso y las horas de sueño que cargás día a día.

Vale también para lo que cargues más adelante: si todavía no cargaste nada, cuando lo hagas lo ven los profesionales que elegiste, sin que tengas que autorizarlo de nuevo.

Qué cambia: sin esta autorización, cada profesional ve solo lo que le respondiste a él, en su formulario. Con ella, los profesionales que elijas ven tus hábitos vigentes, aunque se los hayas contado a otro profesional o en «Mis hábitos». Ven la versión vigente, con su fecha y como declarada por vos. No ven de qué formulario salió ni tus versiones anteriores.

Quiénes los ven: solo los profesionales que elijas en la lista, mientras su vínculo con vos esté vigente y su acceso esté autorizado. Si un vínculo se pausa o termina, ese profesional deja de verlos. Un profesional que empiece a acompañarte después no los ve: BE te pregunta antes, y si no respondés, no los ve.

Cada vez que un profesional los abre, queda registrado.

Podés cambiar la lista o retirar esta autorización cuando quieras, desde «Mis hábitos». Al retirarla, ninguno de tus profesionales los ve desde ese momento. No se borra nada: tus hábitos siguen en tu app, y lo que cada profesional tiene de su propio formulario sigue siendo suyo. Retirarla no deshace lo que un profesional ya vio. Cerrar tu cuenta también la retira.

Aceptar esta versión no acepta versiones futuras.$be_texto$, '57da05c3a1c56a50cd92e59c1ddb266eabbea6583a9ed69daa046bde5cf7b1ac', '2026-12-10T00:00:00.000Z', 'habitos-compartidos-2026-11-propuesta');
