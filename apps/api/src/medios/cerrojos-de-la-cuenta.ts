import type { Prisma } from '@prisma/client';
import { ErrorDeApi } from '../http/errores';

type Tx = Prisma.TransactionClient;

/**
 * Revisión de código de #363 y #365 · lo que se sube de una cuenta (API-MED-02) y el cierre de esa cuenta (API-ACC-P1-03)
 * se ordenan con un cerrojo por identidad y por finalidad: el de la foto de perfil (`bloquearFotoDePerfil`) y este, el de
 * los certificados.
 * - **El cierre** toma el cerrojo antes de suprimir lo de la cuenta: una subida que termina a la vez espera.
 * - **La subida** toma el mismo cerrojo y recién ahí mira el estado de la cuenta (`cuentaCerrada`). Si el cierre terminó
 *   antes, la cuenta ya está CERRADA y la subida se rechaza; si la subida llegó antes, el cierre la encuentra disponible y
 *   la suprime. En ningún orden queda disponible un archivo de una cuenta cerrada.
 * Son cerrojos consultivos, hasta el final de la transacción: no tocan la fila de la identidad ni chocan con nada más.
 */
export async function bloquearCertificados(tx: Tx, identidadId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`certificado-profesional|${identidadId.toLowerCase()}`}))`;
}

/** Si la cuenta está cerrada. Se lee después de tomar el cerrojo: con READ COMMITTED, ve un cierre que ya terminó. */
export async function cuentaCerrada(tx: Tx, identidadId: string): Promise<boolean> {
  const fila = await tx.identidad.findUnique({ where: { id: identidadId }, select: { estadoOperativoDeCuenta: true } });
  return !fila || fila.estadoOperativoDeCuenta === 'CERRADA';
}

/**
 * La subida de un medio de una cuenta cerrada: el mismo 404 que una ruta de un medio suprimido (la ruta firmada ya no sirve
 * para nada), y en la auditoría, por qué.
 */
export const subidaDeUnaCuentaCerrada = (): ErrorDeApi => new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, 'CUENTA_CERRADA');
