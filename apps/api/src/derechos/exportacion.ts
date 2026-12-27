import { FORMATO_DE_LA_EXPORTACION, type DominioDeLaExportacion } from '@be/domain';
import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * UF-06 (DL-169; 08 §19; 09 v0.12 §15): el archivo de la exportación propia, armado al descargarlo, nunca guardado.
 * - **Solo lo del titular:** cada lectura filtra por su identidad (como persona: el asesorado de sus vínculos, planes,
 *   registros, medidas y formularios). De sus profesionales va la referencia mínima: su identificador y su nombre
 *   profesional; nunca su correo ni nada de otra persona.
 * - **Lo que ve la persona:** los planes, en sus versiones activadas (un borrador no le existe); las medidas, de las tomas
 *   registradas. Cada fila va como está en la base, sin la procedencia técnica (requestId, superficie).
 * - **Con su estado vigente** (revisión adversarial de la etapa 2; Ley 25.326, art. 4: la calidad del dato): cada registro,
 *   medida o respuesta va con sus correcciones, rectificaciones y su anulación, si las tiene. Sin esto, una comida anulada
 *   o una medida corregida salían como válidas, con el valor original.
 * - **Siempre** el perfil, los métodos de acceso, los actos aceptados, los vínculos con sus consentimientos, los
 *   formularios, los hábitos, las notas de coordinación sobre la persona (08 §9.15: no hay notas secretas; la persona las
 *   lee con API-CRD-01-PROPIA) y los datos de sus fotos (los metadatos de sus medios, no los bytes; desde DL-219, también
 *   cuál es su foto de perfil vigente); **por dominio**, lo de
 *   Nutrición, Entrenamiento y Antropometría que se pidió, con las revisiones que recibió (REV-A, completas).
 * - **Las notas propias de sus profesionales** (PG-16 de WP-PULIDO-GRANDES; PG-D11, aprobada por Dirección el 2026-11-14):
 *   la persona no las ve en la app, pero son datos sobre ella (derecho de acceso). Van siempre, con su autor (la referencia
 *   mínima), su ancla y si se archivaron. En Entrenamiento, **las notas que ella dejó en sus sesiones** para su profesional
 *   (PG-15).
 */
export async function armarExportacion(tx: Tx, titularId: string, dominios: readonly DominioDeLaExportacion[], generadoEn: Date): Promise<Record<string, unknown>> {
  const filas = async (consulta: Promise<{ fila: unknown }[]>): Promise<unknown[]> => (await consulta).map((x) => x.fila);
  const [identidad] = await filas(tx.$queryRaw`SELECT to_jsonb(i) - 'procedencia' AS "fila" FROM "identidad" i WHERE i."id" = ${titularId}::uuid`);
  const archivo: Record<string, unknown> = {
    formato: FORMATO_DE_LA_EXPORTACION,
    generadoEn: generadoEn.toISOString(),
    dominios,
    titular: identidad ?? null,
    perfil: await filas(tx.$queryRaw`
      SELECT to_jsonb(v) - 'procedencia' AS "fila" FROM "version_de_perfil_propio" v
        JOIN "perfil_propio" p ON p."id" = v."perfil_propio_id"
       WHERE p."identidad_id" = ${titularId}::uuid ORDER BY v."momento_de_registro"`),
    metodosDeAcceso: await filas(tx.$queryRaw`
      SELECT jsonb_build_object('tipo', m."tipo", 'correo', COALESCE(m."correo", CASE WHEN m."tipo" = 'LOCAL' THEN m."referencia" END),
                                'desde', m."momento_de_registro") AS "fila"
        FROM "metodo_de_acceso" m WHERE m."identidad_id" = ${titularId}::uuid ORDER BY m."momento_de_registro"`),
    actos: await filas(tx.$queryRaw`
      SELECT to_jsonb(a) - 'procedencia' AS "fila" FROM "acto_registrable" a
       WHERE a."identidad_id" = ${titularId}::uuid ORDER BY a."momento_de_registro"`),
    vinculos: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'vinculo', to_jsonb(av) - 'procedencia',
               'profesional', jsonb_build_object('identidad', vi."profesional_id", 'nombreProfesional', pp."nombre_visible"),
               'consentimientos', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object(
                          'consentimiento', to_jsonb(c) - 'procedencia',
                          'versiones', COALESCE((SELECT jsonb_agg(to_jsonb(vc) - 'procedencia' ORDER BY vc."momento_de_registro")
                                                   FROM "version_de_consentimiento" vc WHERE vc."consentimiento_id" = c."id"), '[]'::jsonb)))
                   FROM "consentimiento" c WHERE c."alcance_de_vinculo_id" = av."id"), '[]'::jsonb)) AS "fila"
        FROM "alcance_de_vinculo" av
        JOIN "vinculo" vi ON vi."id" = av."vinculo_id"
        LEFT JOIN "perfil_profesional" pp ON pp."identidad_id" = vi."profesional_id"
       WHERE vi."asesorado_id" = ${titularId}::uuid ORDER BY av."momento_de_registro"`),
    formularios: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'respuesta', to_jsonb(r) - 'procedencia',
               'rectificaciones', COALESCE((SELECT jsonb_agg(to_jsonb(x) - 'procedencia' ORDER BY x."momento_de_registro")
                                              FROM "rectificacion_de_respuesta_de_formulario" x WHERE x."respuesta_id" = r."id"), '[]'::jsonb)) AS "fila"
        FROM "respuesta_de_formulario" r
       WHERE r."asesorado_id" = ${titularId}::uuid ORDER BY r."momento_de_registro"`),
    habitos: await filas(tx.$queryRaw`
      SELECT to_jsonb(h) - 'procedencia' AS "fila" FROM "habitos_de_la_persona" h
       WHERE h."asesorado_id" = ${titularId}::uuid ORDER BY h."momento_de_registro"`),
    // DL-261: lo que contó en el chequeo semanal, con a quién le llegó y todas sus versiones.
    chequeosSemanales: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'respuesta', to_jsonb(r) - 'procedencia',
               'profesional', jsonb_build_object('identidad', c."profesional_id", 'nombreProfesional', pp."nombre_visible")) AS "fila"
        FROM "respuesta_de_chequeo_semanal" r
        JOIN "chequeo_semanal" c ON c."id" = r."chequeo_id"
        LEFT JOIN "perfil_profesional" pp ON pp."identidad_id" = c."profesional_id"
       WHERE c."asesorado_id" = ${titularId}::uuid ORDER BY r."fecha", r."version"`),
    // DL-265: lo que anotó que hizo fuera del plan, con todas sus versiones, también lo que quitó.
    otrasActividades: await filas(tx.$queryRaw`
      SELECT to_jsonb(o) - 'procedencia' AS "fila" FROM "otra_actividad" o
       WHERE o."asesorado_id" = ${titularId}::uuid ORDER BY o."fecha", o."actividad_id", o."version"`),
    // DL-209: el registro diario (pasos, peso y sueño), con todas sus versiones: es de ella.
    registroDiario: await filas(tx.$queryRaw`
      SELECT to_jsonb(d) - 'procedencia' AS "fila" FROM "registro_diario" d
       WHERE d."asesorado_id" = ${titularId}::uuid ORDER BY d."fecha", d."version"`),
    // DL-262: sus claves de conexión, sin la huella: qué creó, cuándo, hasta cuándo valen y si las quitó.
    clavesDeConexion: await filas(tx.$queryRaw`
      SELECT to_jsonb(k) - 'huella' AS "fila" FROM "clave_de_conexion" k
       WHERE k."identidad_id" = ${titularId}::uuid ORDER BY k."momento_de_registro"`),
    // DL-210: sus pedidos para ser profesional, con cómo terminó cada uno (sin quién lo resolvió: es de otra persona).
    // DL-218: con su certificado, si lo lleva: qué es, cuánto pesa, cuándo se subió y si se suprimió (los datos, como los de
    // sus fotos; el archivo lo ve en su cuenta mientras está guardado).
    pedidosParaSerProfesional: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'pedido', to_jsonb(p) - 'procedencia',
               'resolucion', CASE WHEN r."pedido_id" IS NULL THEN NULL
                                  ELSE jsonb_build_object('tipo', r."tipo", 'motivo', r."motivo", 'momento', r."momento_de_ocurrencia") END,
               'certificado', CASE WHEN m."id" IS NULL THEN NULL
                                   ELSE jsonb_build_object('medio', m."id", 'tipo', m."tipo_procesado", 'bytes', m."bytes_procesados", 'estado', m."estado",
                                                           'subido', m."momento_de_subida", 'suprimido', m."momento_de_supresion") END) AS "fila"
        FROM "pedido_para_ser_profesional" p
        LEFT JOIN "resolucion_de_pedido_para_ser_profesional" r ON r."pedido_id" = p."id"
        LEFT JOIN "medio" m ON m."id" = p."certificado_medio_id"
       WHERE p."identidad_id" = ${titularId}::uuid ORDER BY p."momento_de_ocurrencia"`),
    notasDeCoordinacion: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'nota', to_jsonb(n) - 'procedencia',
               'autor', jsonb_build_object('identidad', n."autor_id", 'nombreProfesional', pp."nombre_visible")) AS "fila"
        FROM "nota_de_coordinacion" n
        LEFT JOIN "perfil_profesional" pp ON pp."identidad_id" = n."autor_id"
       WHERE n."asesorado_id" = ${titularId}::uuid ORDER BY n."momento_de_registro"`),
    // Imágenes en WebP (2026-12-02): un medio de antes que pasó de JPEG a WebP va con su recodificación (lo que estaba
    // guardado, lo que quedó y dónde quedó el original), sin quién la corrió; los demás, con `recodificacion: null`. Si se
    // deshizo, `reversion` dice cuándo (sin quién); si no, null.
    medios: await filas(tx.$queryRaw`
      SELECT (to_jsonb(m) - 'procedencia')
             || jsonb_build_object('recodificacion', (SELECT to_jsonb(r) - 'procedencia' - 'operador' FROM "recodificacion_de_medio" r WHERE r."medio_id" = m."id"),
                                   'reversion', (SELECT to_jsonb(v) - 'procedencia' - 'operador' FROM "reversion_de_recodificacion" v WHERE v."medio_id" = m."id")) AS "fila"
        FROM "medio" m
       WHERE m."propietario_id" = ${titularId}::uuid ORDER BY m."momento_de_registro"`),
    // DL-219: la foto de perfil vigente (su medio, que también está en `medios` con sus datos; los de las anteriores,
    // suprimidas, quedan ahí) o `null`. Como toda foto, sin los bytes.
    fotoDePerfil:
      (
        await filas(tx.$queryRaw`
          SELECT jsonb_build_object('medio', m."id", 'tipo', m."tipo_procesado", 'ancho', m."ancho_procesado", 'alto', m."alto_procesado",
                                    'bytes', m."bytes_procesados", 'desde', m."momento_de_subida") AS "fila"
            FROM "medio" m
           WHERE m."propietario_id" = ${titularId}::uuid AND m."finalidad" = 'FOTO_DE_PERFIL' AND m."estado" = 'DISPONIBLE'`)
      )[0] ?? null,
    notasPropiasDeSusProfesionales: await filas(tx.$queryRaw`
      SELECT jsonb_build_object(
               'nota', to_jsonb(n) - 'procedencia',
               'autor', jsonb_build_object('identidad', n."profesional_id", 'nombreProfesional', pp."nombre_visible"),
               'ejercicio', (SELECT v."nombre" FROM "version_de_ejercicio" v
                              WHERE v."ejercicio_id" = n."ejercicio_id"
                                AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id") LIMIT 1),
               'archivada', a."nota_id" IS NOT NULL,
               'archivo', to_jsonb(a) - 'procedencia') AS "fila"
        FROM "nota_propia" n
        LEFT JOIN "archivo_de_nota_propia" a ON a."nota_id" = n."id"
        LEFT JOIN "perfil_profesional" pp ON pp."identidad_id" = n."profesional_id"
       WHERE n."asesorado_id" = ${titularId}::uuid ORDER BY n."momento_de_registro"`),
  };
  if (dominios.includes('NUTRITION')) {
    archivo.nutricion = {
      planes: await filas(tx.$queryRaw`
        SELECT to_jsonb(v) - 'procedencia' AS "fila" FROM "version_de_plan_nutricional" v
          JOIN "plan_nutricional" p ON p."id" = v."plan_id"
         WHERE p."asesorado_id" = ${titularId}::uuid AND v."estado" = 'ACTIVADA' ORDER BY v."momento_de_registro"`),
      registros: await filas(tx.$queryRaw`
        SELECT jsonb_build_object(
                 'registro', to_jsonb(x) - 'procedencia',
                 'anulado', a."ingesta_id" IS NOT NULL,
                 'anulacion', to_jsonb(a) - 'procedencia',
                 'correcciones', COALESCE((SELECT jsonb_agg(to_jsonb(c) - 'procedencia' ORDER BY c."momento_de_registro")
                                             FROM "correccion_de_ingesta" c WHERE c."ingesta_id" = x."id"), '[]'::jsonb),
                 'rectificacionesDeCantidades', COALESCE((SELECT jsonb_agg(to_jsonb(q) - 'procedencia' ORDER BY q."momento_de_registro")
                                                            FROM "rectificacion_de_cantidades" q WHERE q."ingesta_id" = x."id"), '[]'::jsonb)) AS "fila"
          FROM "ingesta_nutricional" x
          LEFT JOIN "anulacion_de_ingesta" a ON a."ingesta_id" = x."id"
         WHERE x."asesorado_id" = ${titularId}::uuid ORDER BY x."momento_de_registro"`),
      revisiones: await filas(tx.$queryRaw`
        SELECT to_jsonb(v) - 'procedencia' AS "fila" FROM "revision_nutricional" v
          JOIN "proceso_operativo" p ON p."id" = v."proceso_id"
         WHERE p."asesorado_id" = ${titularId}::uuid ORDER BY v."momento_de_registro"`),
    };
  }
  if (dominios.includes('TRAINING')) {
    archivo.entrenamiento = {
      // DL-196 (EE-D05): las anotaciones privadas del profesional son suyas: no salen en lo que se le entrega a la persona.
      planes: await filas(tx.$queryRaw`
        SELECT (to_jsonb(v) - 'procedencia') #- '{contenido,planning,privateNotes}' AS "fila" FROM "version_de_plan_de_entrenamiento" v
          JOIN "plan_de_entrenamiento" p ON p."id" = v."plan_id"
         WHERE p."asesorado_id" = ${titularId}::uuid AND v."estado" = 'ACTIVADA' ORDER BY v."momento_de_registro"`),
      registros: await filas(tx.$queryRaw`
        SELECT jsonb_build_object(
                 'registro', to_jsonb(x) - 'procedencia',
                 'correcciones', COALESCE((SELECT jsonb_agg(to_jsonb(c) - 'procedencia' ORDER BY c."momento_de_registro")
                                             FROM "correccion_de_ejecucion_de_entrenamiento" c WHERE c."ejecucion_id" = x."id"), '[]'::jsonb)) AS "fila"
          FROM "ejecucion_de_entrenamiento" x
         WHERE x."asesorado_id" = ${titularId}::uuid ORDER BY x."momento_de_registro"`),
      revisiones: await filas(tx.$queryRaw`
        SELECT to_jsonb(v) - 'procedencia' AS "fila" FROM "revision_de_entrenamiento" v
          JOIN "proceso_operativo" p ON p."id" = v."proceso_id"
         WHERE p."asesorado_id" = ${titularId}::uuid ORDER BY v."momento_de_registro"`),
      notasParaSuProfesional: await filas(tx.$queryRaw`
        SELECT to_jsonb(n) - 'procedencia' AS "fila" FROM "nota_de_ejecucion" n
         WHERE n."asesorado_id" = ${titularId}::uuid ORDER BY n."momento_de_registro"`),
      // DL-198 (ET2-07): el esfuerzo de cada sesión que respondió al terminar.
      esfuerzosDeLaSesion: await filas(tx.$queryRaw`
        SELECT to_jsonb(e) - 'procedencia' AS "fila" FROM "esfuerzo_de_sesion_de_entrenamiento" e
         WHERE e."asesorado_id" = ${titularId}::uuid ORDER BY e."momento_de_registro"`),
    };
  }
  if (dominios.includes('ANTHROPOMETRY')) {
    archivo.antropometria = {
      medidas: await filas(tx.$queryRaw`
        SELECT jsonb_build_object('toma', to_jsonb(e) - 'procedencia', 'mediciones', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object(
                          'medicion', to_jsonb(m) - 'procedencia',
                          'anulada', an."medicion_id" IS NOT NULL,
                          'anulacion', to_jsonb(an) - 'procedencia',
                          'correcciones', COALESCE((SELECT jsonb_agg(to_jsonb(c) - 'procedencia' ORDER BY c."momento_de_registro")
                                                      FROM "correccion_de_medicion" c WHERE c."medicion_id" = m."id"), '[]'::jsonb))
                          ORDER BY m."momento_de_registro")
                   FROM "medicion_antropometrica" m
                   LEFT JOIN "anulacion_de_medicion" an ON an."medicion_id" = m."id"
                  WHERE m."evaluacion_id" = e."id"), '[]'::jsonb)) AS "fila"
          FROM "evaluacion_antropometrica" e
         WHERE e."asesorado_id" = ${titularId}::uuid AND e."estado" = 'REGISTRADA' ORDER BY e."momento_de_registro"`),
    };
  }
  return archivo;
}
