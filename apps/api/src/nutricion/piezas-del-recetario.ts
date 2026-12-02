import { Prisma } from '@prisma/client';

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
 * La foto de una receta del recetario: una fila más en su historia de imágenes (la vigente es la de mayor número). La usan
 * API-RCT-09 y el comando de fotos en lote; la base exige que el medio sea DISPONIBLE y de referencia.
 */
export async function asociarImagen(tx: Tx, recetaId: string, medioId: string, autorId: string, procedencia: object): Promise<void> {
  const ultimo = await tx.asociacionDeImagenDeReceta.findFirst({ where: { recetaId }, orderBy: { numero: 'desc' }, select: { numero: true } });
  await tx.asociacionDeImagenDeReceta.create({
    data: { recetaId, numero: (ultimo?.numero ?? 0) + 1, cambio: 'ASOCIAR', medioId, autorId, procedencia: procedencia as unknown as Prisma.InputJsonValue },
  });
}
