import { Prisma } from '@prisma/client';
import { CON_MARCA, SIN_MARCA, sinMarcas } from '../http/busqueda';

type Tx = Prisma.TransactionClient;

/**
 * ABM del Recetario de BE (pedido de Dirección del 2026-12-01) · piezas sin Nest que comparten la API (RCT-01, 02, 06 a 10)
 * y el comando de fotos en lote.
 */

/**
 * Si una receta del Recetario de BE se ofrece: la última fila de `disponibilidad_de_receta_del_recetario` (por adición); sin
 * ninguna, se ofrece. `recetaId` es la columna o el valor de la receta en la consulta que lo usa. Devuelve el texto del
 * estado: 'DISPONIBLE' o 'DADA_DE_BAJA'.
 */
export const ESTADO_VIGENTE_EN_EL_RECETARIO = (recetaId: Prisma.Sql): Prisma.Sql =>
  Prisma.sql`COALESCE((SELECT d."estado"::text FROM "disponibilidad_de_receta_del_recetario" d WHERE d."receta_id" = ${recetaId} ORDER BY d."numero" DESC LIMIT 1), 'DISPONIBLE')`;

/** Si la receta del recetario está dada de baja: no se ofrece ni se copia (API-RCT-01 y 02). */
export async function estaDadaDeBaja(tx: Tx, recetaId: string): Promise<boolean> {
  const ultima = await tx.disponibilidadDeRecetaDelRecetario.findFirst({ where: { recetaId }, orderBy: { numero: 'desc' }, select: { estado: true } });
  return ultima?.estado === 'DADA_DE_BAJA';
}

/**
 * DL-224 · un rótulo o un nombre como se comparan: sin tildes, en minúsculas y con un solo espacio entre palabras, sin
 * espacios al principio ni al final. Es la misma comparación que DL-212 usa para que dos recetas disponibles del recetario
 * no se llamen igual, así que un rótulo coincide a lo sumo con una.
 */
// Solo los espacios ASCII (auditoría del 4/12): `\s` y `trim()` de JS también toman el espacio duro y otros de Unicode,
// que `[[:space:]]` y `btrim` de la base no; con conjuntos distintos, «Hoy» mostraba una foto que API-MED-03 negaba.
export const rotuloComparable = (texto: string): string => sinMarcas(texto).replace(/[ \t\n\r\f\v]+/g, ' ').replace(/^ +| +$/g, '');

/**
 * La misma comparación en la base, sobre una columna o una expresión de texto: los mismos espacios ASCII que
 * `rotuloComparable` (no `[[:space:]]`, que depende de la configuración regional), y `btrim` quita los del borde.
 */
export const COMPARABLE_EN_LA_BASE = (texto: Prisma.Sql): Prisma.Sql => Prisma.sql`btrim(regexp_replace(lower(translate(${texto}, ${CON_MARCA}, ${SIN_MARCA})), '[ \\t\\n\\r\\f\\v]+', ' ', 'g'))`;

/**
 * DL-224 · de cada receta **disponible** del Recetario de BE que tiene una foto vigente: su nombre vigente ya comparable,
 * la receta y el medio de esa foto. La foto vigente es la última asociación, si asocia un medio disponible y procesado
 * (como `imagenesVigentes`). `recetaId` es la columna de la receta en la consulta que lo usa. Las recetas de un
 * profesional nunca entran: solo las del recetario, cuya foto no es un dato de nadie (REC-D10).
 */
const FOTOS_DEL_RECETARIO_POR_NOMBRE = Prisma.sql`
  SELECT ${COMPARABLE_EN_LA_BASE(Prisma.raw('v."nombre"'))} AS "rotulo", rr."receta_id"::text AS "recetaId", a."medio_id"::text AS "medioId", rr."clave_de_semilla" AS "clave"
    FROM "receta_del_recetario" rr
    JOIN "version_de_receta" v ON v."receta_id" = rr."receta_id" AND NOT EXISTS (SELECT 1 FROM "version_de_receta" s WHERE s."predecesora_id" = v."id")
    JOIN LATERAL (SELECT x."cambio"::text AS "cambio", x."medio_id" FROM "asociacion_de_imagen_de_receta" x WHERE x."receta_id" = rr."receta_id" ORDER BY x."numero" DESC LIMIT 1) a ON a."cambio" = 'ASOCIAR'
    JOIN "medio" m ON m."id" = a."medio_id" AND m."estado" = 'DISPONIBLE' AND m."procedencia_de_imagen" IS NOT NULL AND m."ancho_procesado" IS NOT NULL AND m."alto_procesado" IS NOT NULL
   WHERE ${ESTADO_VIGENTE_EN_EL_RECETARIO(Prisma.raw('rr."receta_id"'))} = 'DISPONIBLE'`;

/**
 * DL-224 · la foto de referencia de las opciones del plan que no nacieron de una receta: la de la receta disponible del
 * Recetario de BE que se llama como la opción (con `rotuloComparable`). Una sola consulta para todos los rótulos; la
 * respuesta va por rótulo comparable. Si dos recetas llegaran a coincidir (DL-212 no lo deja entre disponibles), gana la
 * de la semilla de código menor, y después la de identidad menor: siempre la misma.
 */
export async function fotosDelRecetarioPorRotulo(tx: Tx, rotulos: Iterable<string>): Promise<Map<string, { readonly recetaId: string; readonly mediaId: string }>> {
  const comparables = [...new Set([...rotulos].map(rotuloComparable).filter((r) => r.length > 0))];
  if (comparables.length === 0) return new Map();
  const filas = await tx.$queryRaw<{ rotulo: string; recetaId: string; medioId: string }[]>`
    SELECT DISTINCT ON (c."rotulo") c."rotulo", c."recetaId", c."medioId"
      FROM (${FOTOS_DEL_RECETARIO_POR_NOMBRE}) c
     WHERE c."rotulo" = ANY(${comparables}::text[])
     ORDER BY c."rotulo", c."clave" NULLS LAST, c."recetaId"`;
  return new Map(filas.map((f) => [f.rotulo, { recetaId: f.recetaId, mediaId: f.medioId }]));
}

/**
 * DL-224 · para API-MED-03: los profesionales de los planes nutricionales activados (vigentes o históricos) del asesorado
 * con una opción sin receta cuyo rótulo coincide con el nombre de una receta disponible del Recetario de BE cuya foto
 * vigente es este medio, del plan activado más reciente al más viejo. Es lo mismo que «Hoy» y el registro le muestran
 * (`fotosDelRecetarioPorRotulo`), dicho desde el medio. Quien decide prueba cada uno con el PDP (auditoría del 4/12: con
 * un solo plan al azar, uno viejo de un profesional sin acceso negaba la foto que el plan vigente sí permite).
 *
 * Primero se filtra por el medio (las recetas cuya última asociación es este medio) y después se calculan sus nombres;
 * las instantáneas se limitan a los planes del asesorado antes de recorrer el JSON.
 */
export async function planesQueNombranLaFotoDelRecetario(tx: Tx, asesoradoId: string, medioId: string): Promise<readonly string[]> {
  const filas = await tx.$queryRaw<{ profesionalId: string }[]>`
    WITH "recetas" AS (
      SELECT a."receta_id" FROM "asociacion_de_imagen_de_receta" a
       WHERE a."medio_id" = ${medioId}::uuid
         AND a."numero" = (SELECT max(x."numero") FROM "asociacion_de_imagen_de_receta" x WHERE x."receta_id" = a."receta_id")
    ),
    "nombres" AS (SELECT c."rotulo" FROM (${FOTOS_DEL_RECETARIO_POR_NOMBRE}) c WHERE c."medioId" = ${medioId} AND c."recetaId"::uuid IN (SELECT "receta_id" FROM "recetas")),
    "planes" AS (
      SELECT p."profesional_id", v."momento_de_activacion", i."contenido"
        FROM "plan_nutricional" p
        JOIN "version_de_plan_nutricional" v ON v."plan_id" = p."id" AND v."estado" = 'ACTIVADA'
        JOIN "instantanea_de_plan_nutricional" i ON i."version_de_plan_id" = v."id"
       WHERE p."asesorado_id" = ${asesoradoId}::uuid AND EXISTS (SELECT 1 FROM "nombres")
    )
    SELECT q."profesional_id"::text AS "profesionalId"
      FROM "planes" q
      CROSS JOIN LATERAL jsonb_path_query(q."contenido", '$.dayTypes[*].meals[*].options[*] ? (!(exists(@.recipe)) || @.recipe == null).label') AS o("rotulo")
     WHERE ${COMPARABLE_EN_LA_BASE(Prisma.raw(`(o."rotulo" #>> '{}')`))} IN (SELECT "rotulo" FROM "nombres")
     GROUP BY q."profesional_id"
     ORDER BY max(q."momento_de_activacion") DESC NULLS LAST, q."profesional_id"`;
  return filas.map((f) => f.profesionalId);
}

/**
 * La foto de una receta del recetario: una fila más en su historia de imágenes (la vigente es la de mayor número). La usan
 * API-RCT-09 y el comando de fotos en lote; la base exige que el medio sea DISPONIBLE y de referencia.
 */
export async function asociarImagen(tx: Tx, recetaId: string, medioId: string, autorId: string, procedencia: object): Promise<void> {
  const ultimo = await tx.asociacionDeImagenDeReceta.findFirst({ where: { recetaId }, orderBy: { numero: 'desc' }, select: { numero: true } });
  await tx.asociacionDeImagenDeReceta.create({
    data: { recetaId, numero: (ultimo?.numero ?? 0) + 1, cambio: 'ASOCIAR', medioId, autorId, procedencia: procedencia as unknown as Prisma.InputJsonValue },
  });
}
