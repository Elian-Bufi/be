import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { momentoDeLaBase } from '../prisma/concurrencia';

type Tx = Prisma.TransactionClient;

/**
 * El acto `EVIDENCIA_VISUAL` de un alcance de Nutrición (08 §12.4; DL-125), para las reglas de API-MED-01 y 03. Va acá,
 * como `a3-del-titular.ts`, para que los medios lo usen sin depender del módulo de consentimientos.
 * - **El alcance** es el componente de Nutrición no finalizado del vínculo entre el titular y el profesional: hay uno solo
 *   a la vez (`alcance_de_vinculo_no_finalizado`).
 * - **Con bloqueo** (`bloquear: true`), el acto se toma en modo compartido, como el A3 en una escritura propia: una
 *   revocación en curso hace esperar a la subida y, al confirmarse, la deniega. El acto va después del A3 en el orden
 *   único de bloqueos (prisma/concurrencia.ts), y la revocación (API-EVI-04) solo bloquea ese acto.
 */

/** El alcance de Nutrición no finalizado entre un profesional y un asesorado, o `null`. */
export async function alcanceDeNutricion(tx: Tx, profesionalId: string, asesoradoId: string): Promise<string | null> {
  const [fila] = await tx.$queryRaw<{ id: string }[]>`
    SELECT av."id"::text AS "id"
      FROM "alcance_de_vinculo" av
      JOIN "vinculo" vi ON vi."id" = av."vinculo_id"
     WHERE vi."profesional_id" = ${profesionalId}::uuid AND vi."asesorado_id" = ${asesoradoId}::uuid
       AND av."alcance" = 'NUTRICION' AND av."estado" <> 'FINALIZADO'`;
  return fila?.id ?? null;
}

/**
 * Los alcances de Nutrición de los planes vigentes del asesorado: los de los profesionales que verían una foto de una comida
 * registrada hoy. Es el criterio de `IngestasService.planVigente` (versión efectiva y proceso abierto); si hubiera más de
 * uno, se devuelven todos, ordenados, y la subida exige el acto de cada uno.
 */
export async function alcancesDeLosPlanesVigentes(tx: Tx, asesoradoId: string): Promise<string[]> {
  const filas = await tx.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT av."id"::text AS "id"
      FROM "plan_nutricional" p
      JOIN "proceso_operativo" pr ON pr."profesional_id" = p."profesional_id" AND pr."asesorado_id" = p."asesorado_id"
                                  AND pr."alcance" = 'NUTRICION' AND pr."estado" = 'ABIERTO'
      JOIN "vinculo" vi ON vi."profesional_id" = p."profesional_id" AND vi."asesorado_id" = p."asesorado_id"
      JOIN "alcance_de_vinculo" av ON av."vinculo_id" = vi."id" AND av."alcance" = 'NUTRICION' AND av."estado" <> 'FINALIZADO'
     WHERE p."asesorado_id" = ${asesoradoId}::uuid AND p."version_efectiva_id" IS NOT NULL
     ORDER BY 1`;
  return filas.map((f) => f.id);
}

/** Si el alcance tiene su acto `EVIDENCIA_VISUAL` vigente. */
export async function tieneEvidenciaVisualVigente(tx: Tx, alcanceDeVinculoId: string, opciones: { readonly bloquear?: boolean } = {}): Promise<boolean> {
  if (opciones.bloquear) {
    const filas = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"::text FROM "acto_registrable"
       WHERE "alcance_de_vinculo_id" = ${alcanceDeVinculoId}::uuid AND "tipo" = 'EVIDENCIA_VISUAL' AND "estado" = 'VIGENTE' FOR SHARE`;
    return filas.length > 0;
  }
  const [fila] = await tx.$queryRaw<{ vigente: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM "acto_registrable"
                    WHERE "alcance_de_vinculo_id" = ${alcanceDeVinculoId}::uuid AND "tipo" = 'EVIDENCIA_VISUAL' AND "estado" = 'VIGENTE') AS "vigente"`;
  return fila?.vigente === true;
}

/**
 * Los componentes de Nutrición de la persona con su acto vigente, y desde cuándo (DL-239: la pantalla de los permisos del
 * vínculo los lista como dados).
 */
export async function evidenciaVisualVigenteDeLaPersona(tx: Tx, asesoradoId: string): Promise<Map<string, { desde: string }>> {
  const filas = await tx.actoRegistrable.findMany({
    where: { identidadId: asesoradoId, tipo: 'EVIDENCIA_VISUAL', estado: 'VIGENTE', alcanceDeVinculoId: { not: null } },
    select: { alcanceDeVinculoId: true, momentoDeOcurrencia: true },
  });
  return new Map(filas.map((f) => [f.alcanceDeVinculoId as string, { desde: f.momentoDeOcurrencia.toISOString() }] as const));
}

/**
 * Registra el acto `EVIDENCIA_VISUAL` de un componente de Nutrición, con su texto y su hash (08 §12.2), su hecho y la
 * finalidad del alcance: lo que escribe API-EVI-02, y desde DL-239 también API-CMP-02, en su misma transacción. Quien llama
 * ya tomó el componente (FOR NO KEY UPDATE), comprobó el vínculo aceptado y su B2 vigente, y que no hay un acto vigente.
 */
export async function registrarEvidenciaVisual(
  tx: Tx,
  p: { readonly asesoradoId: string; readonly alcanceDeVinculoId: string; readonly finalidad: string; readonly version: { readonly id: string; readonly hash: string }; readonly procedencia: unknown; readonly ctx: ContextoDeSolicitud },
): Promise<{ id: string }> {
  const acto = await tx.actoRegistrable.create({
    data: {
      identidadId: p.asesoradoId,
      tipo: 'EVIDENCIA_VISUAL',
      versionDeTextoId: p.version.id,
      hashDelTexto: p.version.hash,
      // 08 §12.2: la finalidad del alcance B2 en el que se informa la categoría.
      finalidad: p.finalidad as Prisma.ActoRegistrableCreateInput['finalidad'],
      superficie: p.ctx.superficie,
      direccionIp: p.ctx.direccionIp,
      agenteDeUsuario: p.ctx.agenteDeUsuario,
      actorId: p.asesoradoId,
      autoriaId: p.asesoradoId,
      procedencia: p.procedencia as Prisma.InputJsonValue,
      momentoDeOcurrencia: p.ctx.momentoDeRecepcion,
      alcanceDeVinculoId: p.alcanceDeVinculoId,
    },
    select: { id: true },
  });
  await tx.eventoDeDominio.create({
    data: {
      tipo: 'ActoOtorgado',
      identidadId: p.asesoradoId,
      actorId: p.asesoradoId,
      autoriaId: p.asesoradoId,
      procedencia: p.procedencia as Prisma.InputJsonValue,
      momentoDeOcurrencia: p.ctx.momentoDeRecepcion,
      datos: { actoId: acto.id, tipo: 'EVIDENCIA_VISUAL', versionDeTexto: p.version.id, alcanceDeVinculoId: p.alcanceDeVinculoId },
    },
  });
  return acto;
}

/**
 * Revoca el acto vigente de un componente de Nutrición, como API-EVI-04 (DL-239: API-CMP-03 lo retira desde «Quién ve
 * qué»): con el acto tomado (FOR NO KEY UPDATE, el mismo orden que API-EVI-04), la hora de la base después de tomarlo y su
 * hecho. Corta en la operación siguiente las fotos nuevas para ese profesional y su acceso a las fotos (si la exigencia
 * está activa); no borra fotos ni registros. `null` si no había un acto vigente: retirar dos veces no escribe dos veces.
 */
export async function revocarEvidenciaVisual(
  tx: Tx,
  p: { readonly asesoradoId: string; readonly alcanceDeVinculoId: string; readonly procedencia: unknown; readonly fundamento: string },
): Promise<{ id: string; momento: Date } | null> {
  const [acto] = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"::text FROM "acto_registrable"
     WHERE "alcance_de_vinculo_id" = ${p.alcanceDeVinculoId}::uuid AND "identidad_id" = ${p.asesoradoId}::uuid
       AND "tipo" = 'EVIDENCIA_VISUAL' AND "estado" = 'VIGENTE' FOR NO KEY UPDATE`;
  if (!acto) return null;
  const momento = await momentoDeLaBase(tx);
  await tx.actoRegistrable.update({ where: { id: acto.id }, data: { estado: 'REVOCADO', momentoDeRevocacion: momento } });
  await tx.eventoDeDominio.create({
    data: {
      tipo: 'ActoRevocado',
      identidadId: p.asesoradoId,
      actorId: p.asesoradoId,
      autoriaId: p.asesoradoId,
      procedencia: p.procedencia as Prisma.InputJsonValue,
      momentoDeOcurrencia: momento,
      datos: { actoId: acto.id, tipo: 'EVIDENCIA_VISUAL', alcanceDeVinculoId: p.alcanceDeVinculoId, fundamento: p.fundamento },
    },
  });
  return { id: acto.id, momento };
}

/**
 * La versión de texto aplicable: la cabeza de la cadena de su tipo, como B2 (REG-06-12; DL-038). Hoy, la propuesta. Una
 * versión aprobada que la reemplace pasa a ser la aplicable, y un acto de la anterior sigue vigente hasta que se revoque.
 */
export async function versionDeEvidenciaVisual(tx: Tx): Promise<{ id: string; titulo: string; texto: string; hash: string; vigenteDesde: Date } | null> {
  const [v] = await tx.$queryRaw<{ id: string; titulo: string; texto: string; hash: string; vigenteDesde: Date }[]>`
    SELECT "id", "titulo", "texto", "hash", "vigente_desde" AS "vigenteDesde"
      FROM "version_de_texto" v
     WHERE v."tipo" = 'EVIDENCIA_VISUAL'
       AND NOT EXISTS (SELECT 1 FROM "version_de_texto" s WHERE s."reemplaza_a_id" = v."id")`;
  return v ?? null;
}
