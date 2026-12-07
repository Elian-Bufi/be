import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export type Planificacion = 'NUTRICION' | 'ENTRENAMIENTO';

/**
 * DL-232 D-2 (a ratificar) · Un borrador que sigue siendo la copia exacta de la versión vigente no es un pendiente.
 *
 * «Ajustar el plan» (la tarjeta de la ficha) y «Nueva versión del plan» crean la versión nueva desde la vigente apenas se
 * tocan (ED-16). Si el profesional mira y se va sin cambiar nada, el borrador queda: el tablero decía «Plan en borrador»
 * y la ficha «Seguir el borrador» por algo que nadie empezó (crítica externa del 2026-12-07). La regla es de lectura: el
 * borrador sigue existiendo (es el único del plan, y «Ajustar» lo vuelve a abrir en lugar de crear otro), pero no se
 * cuenta como trabajo pendiente mientras no tenga un cambio. Tampoco frena (revisión del PR 377): lo que necesita el lugar
 * del borrador (una versión nueva, una plantilla, aplicar AJUSTAR o SUSTITUIR) lo descarta, en crearVersionBorrador.
 *
 * Es «copia sin tocar» solo si todo coincide con la versión efectiva de la que nació:
 * - sucede a la efectiva de hoy (`predecesora_id`), y no la creó una revisión (Ajustar o Sustituir: eso sí es una tarea
 *   que dejó la revisión) ni una plantilla;
 * - no tiene una próxima revisión propia y apunta al mismo objetivo;
 * - el contenido es el mismo (JSONB, sin importar el orden de las claves): en Entrenamiento, el de la instantánea que
 *   copió; en Nutrición, el de la versión, y también sus rangos indicados.
 * Ante la duda (falta la efectiva, la instantánea o un dato) la condición da `false`: el borrador sigue siendo un pendiente,
 * como antes. Usa los alias `v` (el borrador), `p` (su plan) y `e` (la versión efectiva del plan).
 */
export function copiaSinTocar(alcance: Planificacion): Prisma.Sql {
  const comun = Prisma.sql`v."predecesora_id" IS NOT NULL
    AND v."predecesora_id" = p."version_efectiva_id"
    AND v."revision_de_origen_id" IS NULL
    AND v."origen_de_plantilla" IS NULL
    AND v."proxima_revision" IS NULL
    AND v."version_de_objetivo_id" = e."version_de_objetivo_id"`;
  if (alcance === 'NUTRICION') {
    return Prisma.sql`COALESCE((${comun}
      AND v."contenido" = e."contenido"
      AND (SELECT r."contenido" FROM "rangos_de_plan_nutricional" r WHERE r."version_de_plan_id" = v."id")
          IS NOT DISTINCT FROM (SELECT r."contenido" FROM "rangos_de_plan_nutricional" r WHERE r."version_de_plan_id" = e."id")), false)`;
  }
  return Prisma.sql`COALESCE((${comun}
    AND v."contenido" = COALESCE((SELECT i."contenido" -> 'contenido' FROM "instantanea_de_plan_de_entrenamiento" i WHERE i."version_de_plan_id" = e."id"), e."contenido")), false)`;
}

/** Las tablas del plan y de sus versiones por alcance de planificación: identificadores fijos, nunca datos del pedido. */
const TABLAS: Readonly<Record<Planificacion, { readonly plan: Prisma.Sql; readonly version: Prisma.Sql }>> = {
  NUTRICION: { plan: Prisma.raw('"plan_nutricional"'), version: Prisma.raw('"version_de_plan_nutricional"') },
  ENTRENAMIENTO: { plan: Prisma.raw('"plan_de_entrenamiento"'), version: Prisma.raw('"version_de_plan_de_entrenamiento"') },
};

/** Si una versión en borrador es una copia sin tocar de la efectiva (la regla de arriba), para un borrador ya leído. */
export async function esCopiaSinTocar(tx: Tx, alcance: Planificacion, versionId: string): Promise<boolean> {
  const t = TABLAS[alcance];
  const filas = await tx.$queryRaw<{ sinTocar: boolean }[]>`
    SELECT ${copiaSinTocar(alcance)} AS "sinTocar"
      FROM ${t.version} v
      JOIN ${t.plan} p ON p."id" = v."plan_id"
      LEFT JOIN ${t.version} e ON e."id" = p."version_efectiva_id"
     WHERE v."id" = ${versionId}::uuid
       AND v."estado" = 'BORRADOR'`;
  return filas[0]?.sinTocar === true;
}
