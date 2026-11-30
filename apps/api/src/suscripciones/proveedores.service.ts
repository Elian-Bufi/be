import { Inject, Injectable, Logger } from '@nestjs/common';
import { CodigoDeError, type ConfiguracionDePagos } from '@be/domain';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { ErrorDeApi } from '../http/errores';
import { PrismaService } from '../prisma/prisma.service';
import { MercadoPago } from './mercado-pago';
import { ProveedorDePagosNoDisponible, type ProveedorDePagos } from './proveedor-de-pagos';
import { ProveedorSimulado } from './proveedor-simulado';

/** Los errores de los pagos (DL-206). El motivo real queda en la auditoría y en el registro técnico, nunca en la respuesta. */
export const erroresDePagos = {
  noDisponibles: () => new ErrorDeApi(503, CodigoDeError.PAYMENTS_NOT_AVAILABLE, 'Los pagos no están disponibles en este ambiente.', undefined, 'PAGOS_NO_CONFIGURADOS'),
  proveedorCaido: (motivo: string) =>
    new ErrorDeApi(503, CodigoDeError.DEPENDENCY_UNAVAILABLE, 'Mercado Pago no respondió. Probá de nuevo en un rato: no se cobró nada.', undefined, `PROVEEDOR_NO_DISPONIBLE:${motivo.slice(0, 80)}`),
  notificacionInvalida: (motivo: string) => new ErrorDeApi(401, CodigoDeError.PAYMENT_NOTIFICATION_INVALID, 'La notificación no se pudo verificar.', undefined, motivo),
  yaActiva: () => new ErrorDeApi(409, CodigoDeError.SUBSCRIPTION_ALREADY_ACTIVE, 'Ya tenés una suscripción activa. Para cambiar de plan, dala de baja y elegí otro.'),
  soloProfesionales: () => new ErrorDeApi(403, CodigoDeError.ACTION_FORBIDDEN, 'Las suscripciones son de los profesionales.', undefined, 'SIN_PERFIL_PROFESIONAL'),
  tarifaCambio: () => new ErrorDeApi(409, CodigoDeError.VERSION_CONFLICT, 'La tarifa cambió. Revisá el total y volvé a elegir.', undefined, 'TARIFA_NO_VIGENTE'),
};

/**
 * WP-SUSCRIPCIONES (DL-206) · qué proveedor de pagos usa este ambiente (SUS-D06, SUS-D07):
 * - con `MERCADOPAGO_ACCESS_TOKEN`, Mercado Pago (en prueba o en serio, según el ambiente);
 * - sin él y fuera de producción, el simulado;
 * - en producción sin credenciales, ninguno: las operaciones responden 503 PAYMENTS_NOT_AVAILABLE.
 * Una suscripción se sigue con el proveedor con que se creó: una simulada sigue con el simulado aunque después se carguen
 * las credenciales (fuera de producción).
 */
@Injectable()
export class ProveedoresDePagos {
  private readonly registro = new Logger('Pagos');
  readonly mercadoPago: MercadoPago | null;
  readonly simulado: ProveedorSimulado | null;
  readonly configuracion: ConfiguracionDePagos | null;

  constructor(
    prisma: PrismaService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {
    const p = entorno.pagos;
    this.mercadoPago = p.mercadoPago ? new MercadoPago({ accessToken: p.mercadoPago.accessToken, apiUrl: p.mercadoPago.apiUrl, presupuestoMs: p.presupuestoMs }) : null;
    this.simulado = entorno.appEnv === 'production' ? null : new ProveedorSimulado(prisma, p.urlDelWebsite);
    this.configuracion = p.proveedor === 'NO_DISPONIBLE' ? null : { mode: p.modo, provider: p.proveedor === 'MERCADO_PAGO' ? 'MERCADO_PAGO' : 'SIMULATED' };
  }

  /** El proveedor con que se crean las suscripciones nuevas. */
  actual(): ProveedorDePagos {
    const p = this.entorno.pagos.proveedor === 'MERCADO_PAGO' ? this.mercadoPago : this.entorno.pagos.proveedor === 'SIMULADO' ? this.simulado : null;
    if (!p) throw erroresDePagos.noDisponibles();
    return p;
  }

  /** El proveedor de una suscripción ya creada. */
  de(proveedor: 'MERCADO_PAGO' | 'SIMULADO'): ProveedorDePagos {
    const p = proveedor === 'MERCADO_PAGO' ? this.mercadoPago : this.simulado;
    if (!p) throw erroresDePagos.noDisponibles();
    return p;
  }

  /** Cómo cobra el ambiente, para la pantalla; sin pagos, 503. */
  config(): ConfiguracionDePagos {
    if (!this.configuracion) throw erroresDePagos.noDisponibles();
    return this.configuracion;
  }

  /** El correo del comprador de prueba (modo prueba con Mercado Pago), o `null`. */
  get compradorDePrueba(): string | null {
    return this.entorno.pagos.mercadoPago?.compradorDePrueba ?? null;
  }

  get urlDelWebsite(): string | null {
    return this.entorno.pagos.urlDelWebsite;
  }

  /**
   * Una llamada al proveedor: si no responde, 503 con el motivo en el registro técnico (sin la URL, el cuerpo ni el token:
   * 07 §41) y en la auditoría. Cualquier otro error sigue su camino.
   */
  async llamar<T>(operacion: string, requestId: string | null, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof ProveedorDePagosNoDisponible)) throw e;
      this.registro.warn(JSON.stringify({ evento: 'proveedor_de_pagos_no_disponible', operacion, motivo: e.motivo, requestId }));
      throw erroresDePagos.proveedorCaido(e.motivo);
    }
  }
}
