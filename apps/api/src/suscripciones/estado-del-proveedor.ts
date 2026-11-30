import { cambioDesdeElProveedor, pagadaHastaDe } from '@be/domain';
import type { Prisma, SuscripcionProfesional } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { COBRO_EN_LA_BASE, ESTADO_EN_LA_API, ESTADO_EN_LA_BASE } from './mapeo';
import { ProveedorDePagosNoDisponible, ProveedorDePagosRechazo, type CobroEnElProveedor, type ProveedorDePagos, type SuscripcionEnElProveedor } from './proveedor-de-pagos';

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
 * notificaciones (API-SUS-06), el pago simulado (API-SUS-08) y lo que se consulta antes de reemplazar o descartar una
 * pendiente (API-SUS-03 y 05), con la suscripción bloqueada:
 * - **los cobros**, uno por id del proveedor: el que ya está se actualiza si cambió; nunca se duplica (SUS-D08). Uno
 *   aprobado corre `pagadaHasta` (SUS-D21), nunca hacia atrás;
 * - **el estado**, solo si es una transición permitida (`cambioDesdeElProveedor`): una notificación vieja que llega tarde
 *   no revive una baja. La versión avanza solo si cambia el estado;
 * - **lo terminal no revive** (la base tampoco lo deja), pero si el proveedor la tiene activa o pausada, se anota para
 *   Administración (SUS-D22) y se devuelve `cancelarEnElProveedor`: quien llama le vuelve a pedir la baja, fuera de la
 *   transacción (`cancelarLaQueSigueAlla`). Si después el proveedor dice que está cancelada, se anota la confirmación.
 * Repetirlo con lo mismo no cambia nada más que el momento de la última lectura.
 */
export async function aplicarLoQueDiceElProveedor(
  tx: Tx,
  suscripcionId: string,
  p: LoQueDiceElProveedor,
): Promise<{ readonly suscripcion: SuscripcionProfesional; readonly cambioElEstado: boolean; readonly cancelarEnElProveedor: boolean }> {
  const actual = await bloquearSuscripcion(tx, suscripcionId);
  if (!actual) throw new Error(`BE: la suscripción ${suscripcionId} no existe`);
  let pagadaHasta = actual.pagadaHasta;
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
    if (c.estado === 'APPROVED') {
      const hasta = pagadaHastaDe(c.momento ?? existente?.momentoDeRegistro ?? p.momento, actual.mesesPorCobro);
      if (!pagadaHasta || hasta > pagadaHasta) pagadaHasta = hasta;
    }
  }
  const cambioDePagada = pagadaHasta !== null && pagadaHasta.getTime() !== (actual.pagadaHasta?.getTime() ?? null);
  const informado = p.suscripcion?.estado ?? null;

  if (actual.estado === 'CANCELADA' || actual.estado === 'VENCIDA') {
    // SUS-D22: terminada en BE pero activa o pausada allá: se anota (una vez) y se le vuelve a pedir la baja.
    const sigueAlla = informado === 'ACTIVE' || informado === 'PAUSED';
    const data: Prisma.SuscripcionProfesionalUncheckedUpdateInput = {};
    if (cambioDePagada) data.pagadaHasta = pagadaHasta;
    if (sigueAlla && !actual.activaEnElProveedorDesde) data.activaEnElProveedorDesde = p.momento;
    if ((informado === 'CANCELLED' || informado === 'EXPIRED') && actual.activaEnElProveedorDesde && !actual.bajaConfirmadaEnElProveedor) data.bajaConfirmadaEnElProveedor = p.momento;
    if (Object.keys(data).length === 0) return { suscripcion: actual, cambioElEstado: false, cancelarEnElProveedor: sigueAlla };
    if (p.suscripcion) data.momentoDeSincronizacion = p.momento;
    data.momentoDeActualizacion = p.momento;
    const suscripcion = await tx.suscripcionProfesional.update({ where: { id: actual.id }, data });
    return { suscripcion, cambioElEstado: false, cancelarEnElProveedor: sigueAlla };
  }

  const decision = cambioDesdeElProveedor(ESTADO_EN_LA_API[actual.estado], informado);
  const data: Prisma.SuscripcionProfesionalUncheckedUpdateInput = { momentoDeActualizacion: p.momento };
  if (cambioDePagada) data.pagadaHasta = pagadaHasta;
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
  return { suscripcion, cambioElEstado: decision === 'APLICAR', cancelarEnElProveedor: false };
}

/**
 * M4 · la baja en el proveedor, confirmada. Pide la baja y exige que la respuesta diga cancelada; si no lo dice, vuelve a
 * consultar. Un 4xx también se consulta antes de fallar: si allá ya está cancelada (o terminada), la baja vale. Lo que no se
 * confirma no se da por hecho: `ProveedorDePagosNoDisponible` (503) y BE no cambia nada. `null`: el proveedor no la tiene
 * (no queda nada que cancelar allá).
 */
export async function cancelarConfirmado(proveedor: ProveedorDePagos, id: string): Promise<SuscripcionEnElProveedor | null> {
  const terminada = (s: SuscripcionEnElProveedor | null) => s === null || s.estado === 'CANCELLED' || s.estado === 'EXPIRED';
  let respuesta: SuscripcionEnElProveedor | null;
  try {
    respuesta = await proveedor.cancelarSuscripcion(id);
  } catch (e) {
    if (!(e instanceof ProveedorDePagosRechazo)) throw e;
    const ahora = await proveedor.consultarSuscripcion(id);
    if (terminada(ahora)) return ahora;
    throw e;
  }
  if (terminada(respuesta)) return respuesta;
  const ahora = await proveedor.consultarSuscripcion(id);
  if (terminada(ahora)) return ahora;
  throw new ProveedorDePagosNoDisponible('cancelar: sin confirmar');
}

/**
 * SUS-D22 · le vuelve a pedir la baja al proveedor de una suscripción que en BE ya terminó y allá sigue activa o pausada
 * (una pendiente reemplazada que se pagó igual, o una baja que no llegó). Si el proveedor la confirma, se anota para
 * Administración. Nunca falla hacia afuera: si no responde, la próxima notificación o sincronización lo vuelve a intentar.
 */
export async function cancelarLaQueSigueAlla(prisma: PrismaService, proveedor: ProveedorDePagos, suscripcionId: string, idDelProveedor: string): Promise<boolean> {
  let confirmada: boolean;
  try {
    await cancelarConfirmado(proveedor, idDelProveedor);
    confirmada = true;
  } catch {
    confirmada = false;
  }
  if (!confirmada) return false;
  await prisma.$transaction(async (tx) => {
    const actual = await bloquearSuscripcion(tx, suscripcionId);
    if (!actual || !actual.activaEnElProveedorDesde || actual.bajaConfirmadaEnElProveedor) return;
    const momento = new Date();
    await tx.suscripcionProfesional.update({ where: { id: suscripcionId }, data: { bajaConfirmadaEnElProveedor: momento, momentoDeActualizacion: momento } });
  });
  return true;
}
