import { cambioDesdeElProveedor } from '@be/domain';
import type { Prisma, SuscripcionProfesional } from '@prisma/client';
import { COBRO_EN_LA_BASE, ESTADO_EN_LA_API, ESTADO_EN_LA_BASE } from './mapeo';
import type { CobroEnElProveedor, SuscripcionEnElProveedor } from './proveedor-de-pagos';

type Tx = Prisma.TransactionClient;

/** Lo que el proveedor dijo de una suscripción y de sus cobros, ya consultado (fuera de la transacción). */
export interface LoQueDiceElProveedor {
  /** `null`: no se consultó la suscripción, o el proveedor no la tiene (no se cambia el estado). */
  readonly suscripcion: SuscripcionEnElProveedor | null;
  readonly cobros: readonly CobroEnElProveedor[];
  readonly momento: Date;
}

/** La suscripción, bloqueada para escribir. `null` si no existe. */
export async function bloquearSuscripcion(tx: Tx, id: string): Promise<SuscripcionProfesional | null> {
  const [fila] = await tx.$queryRaw<{ id: string }[]>`SELECT "id"::text AS "id" FROM "suscripcion_profesional" WHERE "id" = ${id}::uuid FOR NO KEY UPDATE`;
  return fila ? tx.suscripcionProfesional.findUnique({ where: { id } }) : null;
}

/**
 * WP-SUSCRIPCIONES (DL-206) · lo único que escribe lo que dice el proveedor, para la sincronización (API-SUS-04), las
 * notificaciones (API-SUS-06) y el pago simulado (API-SUS-08), con la suscripción bloqueada:
 * - **los cobros**, uno por id del proveedor: el que ya está se actualiza si cambió; nunca se duplica (SUS-D08);
 * - **el estado**, solo si es una transición permitida (`cambioDesdeElProveedor`): una notificación vieja que llega tarde
 *   no revive una baja. La versión avanza solo si cambia el estado;
 * - lo terminal no se toca (la base tampoco lo deja).
 * Repetirlo con lo mismo no cambia nada más que el momento de la última lectura.
 */
export async function aplicarLoQueDiceElProveedor(tx: Tx, suscripcionId: string, p: LoQueDiceElProveedor): Promise<{ readonly suscripcion: SuscripcionProfesional; readonly cambioElEstado: boolean }> {
  const actual = await bloquearSuscripcion(tx, suscripcionId);
  if (!actual) throw new Error(`BE: la suscripción ${suscripcionId} no existe`);
  for (const c of p.cobros) {
    if (c.suscripcionDelProveedor && c.suscripcionDelProveedor !== actual.idDelProveedor) continue;
    const clave = { proveedor_idDelProveedor: { proveedor: actual.proveedor, idDelProveedor: c.id } };
    const existente = await tx.cobroDeSuscripcion.findUnique({ where: clave });
    const estado = COBRO_EN_LA_BASE[c.estado];
    // Un id que el proveedor ya usó para otra suscripción no se toca desde esta (nunca pasa con un proveedor real).
    if (existente && existente.suscripcionId !== actual.id) continue;
    if (!existente) {
      await tx.cobroDeSuscripcion.create({ data: { suscripcionId: actual.id, proveedor: actual.proveedor, idDelProveedor: c.id, monto: c.monto, estado, momentoDelCobro: c.momento, momentoDeRegistro: p.momento, momentoDeActualizacion: p.momento } });
    } else if (existente.estado !== estado || existente.monto !== c.monto || (existente.momentoDelCobro?.getTime() ?? null) !== (c.momento?.getTime() ?? null)) {
      await tx.cobroDeSuscripcion.update({ where: clave, data: { estado, monto: c.monto, momentoDelCobro: c.momento, momentoDeActualizacion: p.momento } });
    }
  }
  if (actual.estado === 'CANCELADA' || actual.estado === 'VENCIDA') return { suscripcion: actual, cambioElEstado: false };
  const decision = cambioDesdeElProveedor(ESTADO_EN_LA_API[actual.estado], p.suscripcion?.estado ?? null);
  const data: Prisma.SuscripcionProfesionalUncheckedUpdateInput = { momentoDeActualizacion: p.momento };
  if (p.suscripcion) {
    data.momentoDeSincronizacion = p.momento;
    data.proximoCobro = p.suscripcion.proximoCobro;
    if (actual.estado === 'PENDIENTE' && p.suscripcion.enlaceDePago) data.enlaceDePago = p.suscripcion.enlaceDePago;
  }
  if (decision === 'APLICAR' && p.suscripcion?.estado) {
    const nuevo = ESTADO_EN_LA_BASE[p.suscripcion.estado];
    data.estado = nuevo;
    data.version = actual.version + 1;
    if (nuevo === 'ACTIVA' && !actual.momentoDeActivacion) data.momentoDeActivacion = p.momento;
    if (nuevo === 'CANCELADA') {
      data.momentoDeCancelacion = p.momento;
      data.canceladaPor = 'PROVEEDOR';
      data.proximoCobro = null;
    }
  }
  const suscripcion = await tx.suscripcionProfesional.update({ where: { id: actual.id }, data });
  return { suscripcion, cambioElEstado: decision === 'APLICAR' };
}
