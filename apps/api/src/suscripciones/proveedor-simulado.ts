import { estadoDeCobroDelProveedor, estadoDeSuscripcionDelProveedor, sumarMeses } from '@be/domain';
import type { CobroSimulado, Prisma, SuscripcionSimulada } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import type { CobroEnElProveedor, PedidoDeSuscripcion, ProveedorDePagos, SuscripcionEnElProveedor } from './proveedor-de-pagos';

/**
 * WP-SUSCRIPCIONES (DL-206; SUS-D06) · el proveedor simulado: hace de Mercado Pago cuando el ambiente no tiene credenciales
 * (local, la CI, los recorridos y el ambiente test hasta que Dirección cargue las de prueba). Nunca en producción.
 * - Guarda lo suyo aparte (`suscripcion_simulada`, `cobro_simulado`), como si fuera la base de Mercado Pago: BE lo consulta
 *   igual que al real y no le cree a nada más.
 * - El enlace de pago lleva a la página del website que hace de checkout (`/pago-de-prueba`), con un id aleatorio de 128
 *   bits: el enlace es la autorización, como el `init_point`.
 * - Aprobar autoriza la suscripción y registra un cobro aprobado; rechazar registra un cobro rechazado y la deja pendiente.
 *   Después avisa a BE como lo haría Mercado Pago (las mismas notificaciones), y BE vuelve a consultar.
 */
export const RUTA_DEL_PAGO_SIMULADO = '/pago-de-prueba';

const idNuevo = (prefijo: string) => `${prefijo}${randomBytes(16).toString('hex')}`;
/** Los ids simulados: «sim» o «simc» y 32 cifras hexadecimales. */
export const esIdSimulado = (id: string): boolean => /^simc?[0-9a-f]{32}$/.test(id);

export type DecisionSimulada = 'APPROVE' | 'REJECT';

export interface ResultadoDeLaDecisionSimulada {
  readonly suscripcion: SuscripcionSimulada;
  /** Lo que avisaría Mercado Pago: el tópico y el recurso de cada notificación. */
  readonly notificaciones: readonly { readonly tema: 'subscription_preapproval' | 'subscription_authorized_payment'; readonly recurso: string }[];
}

export class ProveedorSimulado implements ProveedorDePagos {
  readonly nombre = 'SIMULADO' as const;
  /** Reloj reemplazable en pruebas. */
  ahora: () => Date = () => new Date();

  constructor(
    private readonly prisma: PrismaService,
    /** El origen del website, para el enlace; sin él, relativo (el website lo completa con el suyo). */
    private readonly urlDelWebsite: string | null,
  ) {}

  enlaceDe(id: string): string {
    return `${this.urlDelWebsite ?? ''}${RUTA_DEL_PAGO_SIMULADO}?id=${id}`;
  }

  /**
   * Como Mercado Pago con el `X-Idempotency-Key` (B2): la misma alta (la misma referencia, que sale de la misma clave)
   * devuelve la misma suscripción simulada, no otra.
   */
  async crearSuscripcion(p: PedidoDeSuscripcion): Promise<SuscripcionEnElProveedor> {
    const ya = await this.prisma.suscripcionSimulada.findUnique({ where: { referencia: p.referencia } });
    if (ya) return this.comoSuscripcion(ya);
    try {
      const fila = await this.prisma.suscripcionSimulada.create({
        data: { id: idNuevo('sim'), referencia: p.referencia, motivo: p.motivo, monto: p.monto, mesesPorCobro: p.mesesPorCobro, estado: 'pending', urlDeRetorno: p.urlDeRetorno },
      });
      return this.comoSuscripcion(fila);
    } catch (e) {
      // Dos altas iguales a la vez: la segunda devuelve la que creó la primera (la referencia es única).
      const otra = await this.prisma.suscripcionSimulada.findUnique({ where: { referencia: p.referencia } });
      if (otra) return this.comoSuscripcion(otra);
      throw e;
    }
  }

  async consultarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null> {
    if (!esIdSimulado(id)) return null;
    const fila = await this.prisma.suscripcionSimulada.findUnique({ where: { id } });
    return fila ? this.comoSuscripcion(fila) : null;
  }

  async cancelarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null> {
    if (!esIdSimulado(id)) return null;
    const fila = await this.prisma.suscripcionSimulada.findUnique({ where: { id } });
    if (!fila) return null;
    const cancelada = fila.estado === 'cancelled' ? fila : await this.prisma.suscripcionSimulada.update({ where: { id }, data: { estado: 'cancelled', proximoCobro: null, momentoDeActualizacion: this.ahora() } });
    return this.comoSuscripcion(cancelada);
  }

  async consultarCobro(id: string): Promise<CobroEnElProveedor | null> {
    if (!esIdSimulado(id)) return null;
    const fila = await this.prisma.cobroSimulado.findUnique({ where: { id } });
    return fila ? this.comoCobro(fila) : null;
  }

  async cobrosDeLaSuscripcion(id: string): Promise<readonly CobroEnElProveedor[]> {
    if (!esIdSimulado(id)) return [];
    const filas = await this.prisma.cobroSimulado.findMany({ where: { suscripcionId: id }, orderBy: { momentoDelCobro: 'asc' } });
    return filas.map((f) => this.comoCobro(f));
  }

  /** API-SUS-07: lo que vería el comprador. */
  async leer(id: string): Promise<(SuscripcionSimulada & { cobros: CobroSimulado[] }) | null> {
    if (!esIdSimulado(id)) return null;
    return this.prisma.suscripcionSimulada.findUnique({ where: { id }, include: { cobros: { orderBy: { momentoDelCobro: 'desc' }, take: 1 } } });
  }

  /**
   * API-SUS-08: aprobar o rechazar. Una cancelada no se decide (`null`). Aprobar una ya autorizada no la cobra otra vez:
   * devuelve lo mismo, sin avisos nuevos.
   */
  async decidir(id: string, decision: DecisionSimulada): Promise<ResultadoDeLaDecisionSimulada | 'CANCELADA' | null> {
    if (!esIdSimulado(id)) return null;
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const [fila] = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "suscripcion_simulada" WHERE "id" = ${id} FOR UPDATE`;
      if (!fila) return null;
      const actual = await tx.suscripcionSimulada.findUniqueOrThrow({ where: { id } });
      if (actual.estado === 'cancelled') return 'CANCELADA' as const;
      if (decision === 'APPROVE' && actual.estado === 'authorized') return { suscripcion: actual, notificaciones: [] };
      const ahora = this.ahora();
      const cobro = await tx.cobroSimulado.create({ data: { id: idNuevo('simc'), suscripcionId: id, monto: actual.monto, estado: decision === 'APPROVE' ? 'approved' : 'rejected', momentoDelCobro: ahora } });
      const suscripcion =
        decision === 'APPROVE'
          ? await tx.suscripcionSimulada.update({ where: { id }, data: { estado: 'authorized', proximoCobro: mesesDespues(ahora, actual.mesesPorCobro), momentoDeActualizacion: ahora } })
          : actual;
      return {
        suscripcion,
        notificaciones: [
          ...(decision === 'APPROVE' ? [{ tema: 'subscription_preapproval' as const, recurso: id }] : []),
          { tema: 'subscription_authorized_payment' as const, recurso: cobro.id },
        ],
      };
    });
  }

  private comoSuscripcion(f: SuscripcionSimulada): SuscripcionEnElProveedor {
    return { id: f.id, estado: estadoDeSuscripcionDelProveedor(f.estado), referencia: f.referencia, enlaceDePago: this.enlaceDe(f.id), proximoCobro: f.proximoCobro };
  }

  private comoCobro(f: CobroSimulado): CobroEnElProveedor {
    return { id: f.id, suscripcionDelProveedor: f.suscripcionId, monto: f.monto, estado: estadoDeCobroDelProveedor(f.estado, null), momento: f.momentoDelCobro };
  }
}

/** El mismo día, tantos meses después (el 31 que no existe, el último del mes): `sumarMeses` del dominio. */
export const mesesDespues = sumarMeses;
