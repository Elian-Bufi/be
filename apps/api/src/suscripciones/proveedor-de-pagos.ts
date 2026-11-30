import type { EstadoDeCobro, EstadoDeSuscripcion } from '@be/domain';

/**
 * WP-SUSCRIPCIONES (DL-206) · lo que BE necesita de un proveedor de pagos, sea Mercado Pago o el simulado (SUS-D06). BE
 * no le cree a una notificación: siempre vuelve a consultar acá. Cada método devuelve lo que el proveedor dice, ya leído;
 * nunca inventa un dato que el proveedor no dio.
 */

/** Una suscripción como la tiene el proveedor (un `preapproval` de Mercado Pago). */
export interface SuscripcionEnElProveedor {
  readonly id: string;
  /** El estado en palabras de BE, o `null` si el proveedor dijo algo que BE no entiende (no se aplica). */
  readonly estado: EstadoDeSuscripcion | null;
  /** La referencia de BE (`external_reference`): el id de la suscripción en BE. */
  readonly referencia: string | null;
  /** El enlace para pagar (`init_point`). */
  readonly enlaceDePago: string | null;
  readonly proximoCobro: Date | null;
}

/** Un cobro de una suscripción (un `authorized_payment` de Mercado Pago). */
export interface CobroEnElProveedor {
  readonly id: string;
  /** El id de la suscripción en el proveedor (`preapproval_id`). */
  readonly suscripcionDelProveedor: string | null;
  /** En pesos enteros. */
  readonly monto: number;
  readonly estado: EstadoDeCobro;
  readonly momento: Date | null;
}

export interface PedidoDeSuscripcion {
  /** El id de la suscripción en BE: va como `external_reference`. */
  readonly referencia: string;
  /**
   * B2: el `X-Idempotency-Key` del alta, determinístico (UUID v5 del profesional, la Idempotency-Key del cliente y el
   * pedido): reintentar la misma alta devuelve la misma suscripción del proveedor, no otra.
   */
  readonly claveDeIdempotencia: string;
  /** Lo que ve el comprador (`reason`). */
  readonly motivo: string;
  /** En pesos enteros. */
  readonly monto: number;
  /** Cada cuántos meses se cobra (1, 3, 6 o 12). */
  readonly mesesPorCobro: number;
  /** `payer_email`: el comprador de prueba en modo prueba, o el correo del profesional. */
  readonly correoDelPagador: string | null;
  /** `back_url`: a dónde vuelve el comprador al terminar. */
  readonly urlDeRetorno: string | null;
}

export interface ProveedorDePagos {
  readonly nombre: 'MERCADO_PAGO' | 'SIMULADO';
  crearSuscripcion(p: PedidoDeSuscripcion): Promise<SuscripcionEnElProveedor>;
  /** `null`: el proveedor no la tiene. */
  consultarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null>;
  /** `null`: el proveedor no la tiene (ya no hay nada que cancelar allá). */
  cancelarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null>;
  /** `null`: el proveedor no lo tiene. */
  consultarCobro(id: string): Promise<CobroEnElProveedor | null>;
  cobrosDeLaSuscripcion(id: string): Promise<readonly CobroEnElProveedor[]>;
}

/**
 * El proveedor no respondió, respondió con un error o algo que no se puede leer: para quien pregunta es lo mismo. El
 * motivo va al registro técnico y a la auditoría, nunca a la respuesta (ni el cuerpo del proveedor, que puede traer datos).
 */
export class ProveedorDePagosNoDisponible extends Error {
  constructor(readonly motivo: string) {
    super(`proveedor de pagos no disponible: ${motivo}`);
  }
}

/**
 * B5 · el proveedor respondió que no (un 4xx que no es 404: el Access Token no vale, el comprador no es aceptado). No es una
 * caída y reintentar no lo arregla: es la configuración. Como el anterior, el cuerpo del proveedor nunca sale.
 */
export class ProveedorDePagosRechazo extends Error {
  constructor(
    readonly operacion: string,
    readonly status: number,
  ) {
    super(`el proveedor de pagos rechazó ${operacion}: status ${status}`);
  }

  get motivo(): string {
    return `${this.operacion}: status ${this.status}`;
  }
}
