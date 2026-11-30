import { Inject, Injectable, Logger } from '@nestjs/common';
import { CodigoDeError, type ConfiguracionDePagos } from '@be/domain';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { ErrorDeApi } from '../http/errores';
import { PrismaService } from '../prisma/prisma.service';
import { MercadoPago } from './mercado-pago';
import { ProveedorDePagosNoDisponible, ProveedorDePagosRechazo, type ProveedorDePagos } from './proveedor-de-pagos';
import { ProveedorSimulado } from './proveedor-simulado';

/** Las operaciones que dan de baja: si el proveedor falla, la suscripción sigue y puede cobrar (B5). */
const BAJAS = new Set(['API-SUS-05', 'API-SUS-12']);

/** Los errores de los pagos (DL-206). El motivo real queda en la auditoría y en el registro técnico, nunca en la respuesta. */
export const erroresDePagos = {
  noDisponibles: () => new ErrorDeApi(503, CodigoDeError.PAYMENTS_NOT_AVAILABLE, 'Los pagos no están disponibles en este ambiente.', undefined, 'PAGOS_NO_CONFIGURADOS'),
  /** SUS-D23: fuera de producción, una cuenta de Mercado Pago que no se confirmó como de prueba no cobra nada. */
  cuentaSinConfirmar: () =>
    new ErrorDeApi(503, CodigoDeError.PAYMENTS_NOT_AVAILABLE, 'Los pagos no están disponibles en este ambiente: la cuenta de Mercado Pago no se confirmó como de prueba.', undefined, 'CUENTA_DE_PRUEBA_SIN_CONFIRMAR'),
  proveedorCaido: (motivo: string, baja = false) =>
    new ErrorDeApi(
      503,
      CodigoDeError.DEPENDENCY_UNAVAILABLE,
      baja ? 'Mercado Pago no respondió y la baja no se hizo: la suscripción sigue. Probá de nuevo en un rato.' : 'Mercado Pago no respondió. Probá de nuevo en un rato: no se cobró nada.',
      undefined,
      `PROVEEDOR_NO_DISPONIBLE:${motivo.slice(0, 80)}`,
    ),
  /** B5: un 4xx del proveedor. No es una caída: es la configuración (el Access Token, el comprador). */
  proveedorRechazo: (motivo: string, baja = false) =>
    new ErrorDeApi(
      503,
      CodigoDeError.PAYMENT_PROVIDER_REJECTED,
      baja ? 'Mercado Pago no aceptó la baja: la suscripción sigue.' : 'Mercado Pago no aceptó el pedido: no se creó ningún pago.',
      undefined,
      `PROVEEDOR_RECHAZO:${motivo.slice(0, 80)}`,
    ),
  notificacionInvalida: (motivo: string) => new ErrorDeApi(401, CodigoDeError.PAYMENT_NOTIFICATION_INVALID, 'La notificación no se pudo verificar.', undefined, motivo),
  yaActiva: () => new ErrorDeApi(409, CodigoDeError.SUBSCRIPTION_ALREADY_ACTIVE, 'Ya tenés una suscripción activa. Para cambiar de plan, dala de baja y elegí otro.'),
  /** M2: la pendiente que se quería reemplazar o descartar ya se pagó (BE se lo preguntó al proveedor antes). */
  yaPagada: () => new ErrorDeApi(409, CodigoDeError.SUBSCRIPTION_ALREADY_ACTIVE, 'Ese pago ya se hizo: la suscripción está activa.', undefined, 'PENDIENTE_YA_PAGADA'),
  soloProfesionales: () => new ErrorDeApi(403, CodigoDeError.ACTION_FORBIDDEN, 'Las suscripciones son de los profesionales.', undefined, 'SIN_PERFIL_PROFESIONAL'),
  tarifaCambio: () => new ErrorDeApi(409, CodigoDeError.VERSION_CONFLICT, 'La tarifa cambió. Revisá el total y volvé a elegir.', undefined, 'TARIFA_NO_VIGENTE'),
};

/** Cuánto se espera para volver a preguntarle a Mercado Pago por una cuenta que no se confirmó como de prueba. */
const REVISAR_LA_CUENTA_CADA_MS = 60_000;

/**
 * WP-SUSCRIPCIONES (DL-206) · qué proveedor de pagos usa este ambiente (SUS-D06, SUS-D07, SUS-D23):
 * - con `MERCADOPAGO_ACCESS_TOKEN`, Mercado Pago (en prueba o en serio, según el ambiente). **Fuera de producción falla
 *   cerrado:** el token tiene que ser de una cuenta de prueba (un token «TEST-…» o una cuenta con la etiqueta de usuario de
 *   prueba en `GET /users/me`); si no se confirma, no hay pagos (503) y la pantalla nunca dice «no se cobra dinero real»
 *   de una cuenta que cobra de verdad;
 * - sin él y fuera de producción, el simulado;
 * - en producción sin credenciales, ninguno: las operaciones responden 503 PAYMENTS_NOT_AVAILABLE.
 * Una suscripción se sigue con el proveedor con que se creó: una simulada se puede consultar y dar de baja aunque después se
 * carguen las credenciales (fuera de producción); su página de pago, en cambio, ya no existe (M1).
 */
@Injectable()
export class ProveedoresDePagos {
  private readonly registro = new Logger('Pagos');
  readonly mercadoPago: MercadoPago | null;
  readonly simulado: ProveedorSimulado | null;
  private readonly configuracion: ConfiguracionDePagos | null;
  /** Lo que se sabe de la cuenta de Mercado Pago en prueba: confirmada, para siempre; si no, hasta cuándo no se vuelve a preguntar. */
  private cuenta: { readonly confirmada: boolean; readonly hasta: number } | null = null;
  /** Reloj reemplazable en pruebas. */
  ahora: () => number = Date.now;

  constructor(
    prisma: PrismaService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {
    const p = entorno.pagos;
    this.mercadoPago = p.mercadoPago ? new MercadoPago({ accessToken: p.mercadoPago.accessToken, apiUrl: p.mercadoPago.apiUrl, presupuestoMs: p.presupuestoMs }) : null;
    this.simulado = entorno.appEnv === 'production' ? null : new ProveedorSimulado(prisma, p.urlDelWebsite);
    this.configuracion = p.proveedor === 'NO_DISPONIBLE' ? null : { mode: p.modo, provider: p.proveedor === 'MERCADO_PAGO' ? 'MERCADO_PAGO' : 'SIMULATED' };
  }

  /** M1: el simulado, solo si es el proveedor de este ambiente. Con credenciales cargadas, su página de pago no existe. */
  get simuladoActivo(): ProveedorSimulado | null {
    return this.entorno.pagos.proveedor === 'SIMULADO' ? this.simulado : null;
  }

  /**
   * SUS-D23: si la cuenta con que se cobra está confirmada para este modo. Solo hace falta con Mercado Pago en prueba: un
   * token «TEST-…» es de prueba por definición; otro se confirma con `GET /users/me`. Lo que no se confirma (o no responde)
   * deja los pagos apagados y se vuelve a preguntar al rato.
   */
  async cuentaConfirmada(): Promise<boolean> {
    const p = this.entorno.pagos;
    if (p.proveedor !== 'MERCADO_PAGO' || p.modo !== 'TEST' || !this.mercadoPago) return true;
    if (p.mercadoPago?.accessToken.startsWith('TEST-')) return true;
    const ahora = this.ahora();
    if (this.cuenta && (this.cuenta.confirmada || this.cuenta.hasta > ahora)) return this.cuenta.confirmada;
    let confirmada = false;
    try {
      confirmada = await this.mercadoPago.esCuentaDePrueba();
    } catch (e) {
      this.registro.warn(JSON.stringify({ evento: 'cuenta_de_mercado_pago_sin_respuesta', motivo: e instanceof ProveedorDePagosNoDisponible ? e.motivo : 'error' }));
    }
    this.cuenta = { confirmada, hasta: ahora + REVISAR_LA_CUENTA_CADA_MS };
    if (!confirmada) this.registro.warn(JSON.stringify({ evento: 'cuenta_de_mercado_pago_sin_confirmar_como_de_prueba' }));
    return confirmada;
  }

  /** El proveedor con que se crean las suscripciones nuevas; sin pagos o sin la cuenta confirmada, 503. */
  async actual(): Promise<ProveedorDePagos> {
    const p = this.entorno.pagos.proveedor === 'MERCADO_PAGO' ? this.mercadoPago : this.entorno.pagos.proveedor === 'SIMULADO' ? this.simulado : null;
    if (!p) throw erroresDePagos.noDisponibles();
    if (!(await this.cuentaConfirmada())) throw erroresDePagos.cuentaSinConfirmar();
    return p;
  }

  /** El proveedor de una suscripción ya creada: consultarla y darla de baja siempre se puede (la baja nunca cobra). */
  de(proveedor: 'MERCADO_PAGO' | 'SIMULADO'): ProveedorDePagos {
    const p = proveedor === 'MERCADO_PAGO' ? this.mercadoPago : this.simulado;
    if (!p) throw erroresDePagos.noDisponibles();
    return p;
  }

  /** Cómo cobra el ambiente, para la pantalla del profesional; sin pagos (o sin la cuenta confirmada), 503. */
  async config(): Promise<ConfiguracionDePagos> {
    if (!this.configuracion) throw erroresDePagos.noDisponibles();
    if (!(await this.cuentaConfirmada())) throw erroresDePagos.cuentaSinConfirmar();
    return this.configuracion;
  }

  /** B6: lo mismo, para Comercial: `null` si el ambiente no tiene pagos. Nunca dice «prueba» ni «simulado» si no lo es. */
  async configParaComercial(): Promise<ConfiguracionDePagos | null> {
    if (!this.configuracion) return null;
    return (await this.cuentaConfirmada()) ? this.configuracion : null;
  }

  /** El correo del comprador de prueba (modo prueba con Mercado Pago), o `null`. */
  get compradorDePrueba(): string | null {
    return this.entorno.pagos.mercadoPago?.compradorDePrueba ?? null;
  }

  get modo(): 'TEST' | 'LIVE' {
    return this.entorno.pagos.modo;
  }

  get urlDelWebsite(): string | null {
    return this.entorno.pagos.urlDelWebsite;
  }

  /**
   * Una llamada al proveedor: si no responde, 503 DEPENDENCY_UNAVAILABLE; si responde que no (un 4xx), 503
   * PAYMENT_PROVIDER_REJECTED. El motivo va al registro técnico (sin la URL, el cuerpo ni el token: 07 §41) y a la auditoría.
   * En una baja, el texto dice que la suscripción sigue (B5). Cualquier otro error sigue su camino.
   */
  async llamar<T>(operacion: string, requestId: string | null, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      const baja = BAJAS.has(operacion);
      if (e instanceof ProveedorDePagosRechazo) {
        this.registro.warn(JSON.stringify({ evento: 'proveedor_de_pagos_rechazo', operacion, motivo: e.motivo, requestId }));
        throw erroresDePagos.proveedorRechazo(e.motivo, baja);
      }
      if (!(e instanceof ProveedorDePagosNoDisponible)) throw e;
      this.registro.warn(JSON.stringify({ evento: 'proveedor_de_pagos_no_disponible', operacion, motivo: e.motivo, requestId }));
      throw erroresDePagos.proveedorCaido(e.motivo, baja);
    }
  }
}
