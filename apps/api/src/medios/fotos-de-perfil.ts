import type { Prisma } from '@prisma/client';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { AlmacenDeMedios } from './almacen-de-medios';

type Tx = Prisma.TransactionClient;

/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil, en la base. Es un medio de finalidad FOTO_DE_PERFIL:
 * una DISPONIBLE por propietario (índice único parcial) y siempre aportada por la persona (CHECK). Estas funciones son de
 * quien ya abrió la transacción: la lectura de las visibles, la de Administración y la supresión.
 */

/** Una foto de perfil disponible: su medio, de quién es y cuándo se subió. */
export interface FilaDeFotoDePerfil {
  readonly mediaId: string;
  readonly identityId: string;
  readonly subida: Date;
}

/** La categoría del registro de supresiones (08 §18) de una foto de perfil. */
export const CATEGORIA_DE_SUPRESION = 'FOTO_DE_PERFIL';

/**
 * Las fotos de perfil de `ids` que `lectorId` puede ver (DL-219):
 * - la propia, siempre;
 * - la de una persona con la que tiene un **vínculo activo** como profesional: algún área ACEPTADA, ni en pausa ni
 *   terminada (la regla del teléfono de DL-208, más estricta que la del nombre de DL-040, que también vale en pausa);
 * - la de un profesional con el que tiene un vínculo activo como persona;
 * - en los dos casos, de una cuenta OPERATIVA (una suspendida no se muestra; una cerrada ya no tiene foto).
 * Lo demás no está: una identidad sin foto y una cuya foto no le corresponde ver no se distinguen.
 */
export async function fotosVisiblesPara(tx: Tx, lectorId: string, ids: readonly string[]): Promise<FilaDeFotoDePerfil[]> {
  if (ids.length === 0) return [];
  return tx.$queryRaw<FilaDeFotoDePerfil[]>`
    SELECT m."id"::text AS "mediaId", m."propietario_id"::text AS "identityId", m."momento_de_subida" AS "subida"
      FROM "medio" m
      JOIN "identidad" i ON i."id" = m."propietario_id"
     WHERE m."propietario_id" = ANY(${[...ids]}::uuid[])
       AND m."finalidad" = 'FOTO_DE_PERFIL' AND m."estado" = 'DISPONIBLE'
       AND (
         m."propietario_id" = ${lectorId}::uuid
         OR (i."estado_operativo_de_cuenta" = 'OPERATIVA' AND EXISTS (
               SELECT 1 FROM "vinculo" v JOIN "alcance_de_vinculo" a ON a."vinculo_id" = v."id"
                WHERE a."estado" = 'ACEPTADO'
                  AND ((v."profesional_id" = ${lectorId}::uuid AND v."asesorado_id" = m."propietario_id")
                    OR (v."asesorado_id" = ${lectorId}::uuid AND v."profesional_id" = m."propietario_id"))))
       )
     ORDER BY m."propietario_id"`;
}

/**
 * Las fotos de perfil de `ids` que ve Administración (DL-219): la de quien es profesional (tiene su perfil profesional) o
 * pidió serlo (un pedido para ser profesional, en cualquier estado). La de una persona que no es ni pidió ser profesional,
 * no.
 */
export async function fotosParaAdministracion(tx: Tx, ids: readonly string[]): Promise<FilaDeFotoDePerfil[]> {
  if (ids.length === 0) return [];
  return tx.$queryRaw<FilaDeFotoDePerfil[]>`
    SELECT m."id"::text AS "mediaId", m."propietario_id"::text AS "identityId", m."momento_de_subida" AS "subida"
      FROM "medio" m
     WHERE m."propietario_id" = ANY(${[...ids]}::uuid[])
       AND m."finalidad" = 'FOTO_DE_PERFIL' AND m."estado" = 'DISPONIBLE'
       AND (EXISTS (SELECT 1 FROM "perfil_profesional" pp WHERE pp."identidad_id" = m."propietario_id")
         OR EXISTS (SELECT 1 FROM "pedido_para_ser_profesional" p WHERE p."identidad_id" = m."propietario_id"))
     ORDER BY m."propietario_id"`;
}

/**
 * El cerrojo de la foto de perfil de una identidad, hasta el final de la transacción: dos subidas que terminan a la vez, o
 * una subida y un «Quitar», se ordenan. Es un cerrojo consultivo: no toca la fila de la identidad ni choca con nada más.
 */
export async function bloquearFotoDePerfil(tx: Tx, identidadId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`foto-de-perfil|${identidadId.toLowerCase()}`}))`;
}

/**
 * Suprime la foto de perfil disponible de `identidadId` (si hay), salvo `salvo`: se asienta en el registro de supresiones
 * (08 §18), el medio pasa a SUPRIMIDO con su momento y su motivo, y se borran sus bytes y sus variantes (08:451). Quien
 * llama ya tomó el cerrojo (`bloquearFotoDePerfil`). Devuelve el medio suprimido, o `null`.
 */
export async function suprimirFotoDePerfil(
  tx: Tx,
  almacen: AlmacenDeMedios,
  identidadId: string,
  como: { readonly motivo: 'REEMPLAZADA' | 'PEDIDO_DEL_TITULAR' | 'CIERRE_DE_CUENTA'; readonly fundamento: string; readonly ejecutor: string },
  salvo: string | null = null,
): Promise<string | null> {
  const filas = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"::text AS "id" FROM "medio"
     WHERE "propietario_id" = ${identidadId}::uuid AND "finalidad" = 'FOTO_DE_PERFIL' AND "estado" = 'DISPONIBLE'
       AND (${salvo}::uuid IS NULL OR "id" <> ${salvo}::uuid)
     FOR NO KEY UPDATE`;
  const fila = filas[0];
  if (!fila) return null;
  const momento = await momentoDeLaBase(tx);
  await tx.registroDeSupresion.create({
    data: { categoria: CATEGORIA_DE_SUPRESION, sujetoId: identidadId, fundamento: como.fundamento, ejecutor: como.ejecutor, momentoDeOcurrencia: momento },
  });
  await tx.medio.update({ where: { id: fila.id }, data: { estado: 'SUPRIMIDO', momentoDeSupresion: momento, motivoDeSupresion: como.motivo } });
  await almacen.suprimir(tx, fila.id);
  return fila.id;
}
