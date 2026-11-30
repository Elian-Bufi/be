import { estadoDeCobroDelProveedor, estadoDeSuscripcionDelProveedor } from '@be/domain';
import { AGENTE_DE_BE, textoDelProveedor } from '../integraciones/proveedor-http';
import { ProveedorDePagosNoDisponible, ProveedorDePagosRechazo, type CobroEnElProveedor, type PedidoDeSuscripcion, type ProveedorDePagos, type SuscripcionEnElProveedor } from './proveedor-de-pagos';

/**
 * WP-SUSCRIPCIONES (DL-206) · Mercado Pago, «suscripciones sin plan asociado con pago pendiente» (developers.mercadopago.com):
 * - **Crear:** `POST /preapproval` con `reason`, `external_reference` (el id de BE), `payer_email`, `auto_recurring`
 *   (`frequency` 1 o 12, `frequency_type: months`, `transaction_amount`, `currency_id: ARS`), `back_url` y `status:
 *   pending`. Responde el `id` y el `init_point`, el enlace donde el comprador elige cómo pagar.
 * - **Consultar:** `GET /preapproval/{id}`; **cancelar:** `PUT /preapproval/{id}` con `status: cancelled` (supuesto: la
 *   página en inglés dice `canceled`; la API devuelve `cancelled`; BE lee las dos).
 * - **Los cobros:** `GET /authorized_payments/{id}` y `GET /authorized_payments/search?preapproval_id={id}`.
 * - **Un 4xx** (que no es 404) es un «no» del proveedor (`ProveedorDePagosRechazo`); un 5xx, un 429 o la red, una caída.
 * - **La cuenta:** `GET /users/me`, para confirmar que el token es de una cuenta de prueba (SUS-D23).
 * Mismo patrón que los proveedores de WP-08 y el correo: presupuesto de tiempo, sin seguir redirecciones, la respuesta
 * leída con tope y sin reintentos dentro del pedido. El Access Token va solo en `Authorization`; nunca se registra, y del
 * proveedor se registra solo el status, nunca el cuerpo.
 */

/** Ninguna respuesta de estas operaciones pesa más que esto. */
const TAMANO_MAXIMO = 512 * 1024;

export interface ConfiguracionDeMercadoPago {
  readonly accessToken: string;
  readonly apiUrl: string;
  readonly presupuestoMs: number;
}

/** El cuerpo de `POST /preapproval` (puro, para probar la forma sin red). */
export function cuerpoDeLaSuscripcion(p: PedidoDeSuscripcion): Record<string, unknown> {
  return {
    reason: p.motivo,
    external_reference: p.referencia,
    ...(p.correoDelPagador ? { payer_email: p.correoDelPagador } : {}),
    auto_recurring: { frequency: p.mesesPorCobro, frequency_type: 'months', transaction_amount: p.monto, currency_id: 'ARS' },
    ...(p.urlDeRetorno ? { back_url: p.urlDeRetorno } : {}),
    status: 'pending',
  };
}

const fechaDe = (v: unknown): Date | null => {
  if (typeof v !== 'string' || v.length > 60) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const idDe = (v: unknown): string | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  const t = textoDelProveedor(v, 200);
  return t && /^[A-Za-z0-9_-]+$/.test(t) ? t : null;
};

/** Un enlace del proveedor: solo https (o http local en las pruebas), sin espacios. */
const enlaceDe = (v: unknown): string | null => {
  if (typeof v !== 'string' || v.length > 2000 || /\s/.test(v)) return null;
  return /^https:\/\//.test(v) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(v) ? v : null;
};

/** Un `preapproval` como lo usa BE. Sin `id`, no es una suscripción: `null`. */
export function leerSuscripcion(json: unknown): SuscripcionEnElProveedor | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  const id = idDe(o.id);
  if (!id) return null;
  return {
    id,
    estado: estadoDeSuscripcionDelProveedor(o.status),
    referencia: textoDelProveedor(o.external_reference, 200),
    enlaceDePago: enlaceDe(o.init_point),
    proximoCobro: fechaDe(o.next_payment_date),
  };
}

/** Un `authorized_payment` como lo usa BE. Sin `id`, `null`. El monto se redondea al peso (BE cobra pesos enteros). */
export function leerCobro(json: unknown): CobroEnElProveedor | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  const id = idDe(o.id);
  if (!id) return null;
  const pago = o.payment && typeof o.payment === 'object' ? (o.payment as Record<string, unknown>) : null;
  const monto = Number(o.transaction_amount);
  return {
    id,
    suscripcionDelProveedor: idDe(o.preapproval_id),
    monto: Number.isFinite(monto) && monto >= 0 ? Math.round(monto) : 0,
    estado: estadoDeCobroDelProveedor(pago?.status, o.status),
    momento: fechaDe(o.debit_date) ?? fechaDe(o.date_created),
  };
}

export class MercadoPago implements ProveedorDePagos {
  readonly nombre = 'MERCADO_PAGO' as const;
  /** fetch de la plataforma (reemplazable en pruebas). */
  hacerFetch: typeof fetch = (...args) => fetch(...args);

  constructor(private readonly c: ConfiguracionDeMercadoPago) {}

  async crearSuscripcion(p: PedidoDeSuscripcion): Promise<SuscripcionEnElProveedor> {
    const r = await this.pedir('POST', '/preapproval', cuerpoDeLaSuscripcion(p), p.claveDeIdempotencia);
    rechazoSiCorresponde('crear', r.status);
    const s = r.status === 200 || r.status === 201 ? leerSuscripcion(r.json) : null;
    if (!s) throw new ProveedorDePagosNoDisponible(`crear: status ${r.status}`);
    // Lo que volvió tiene que ser esta alta: con la misma clave, Mercado Pago devuelve la misma suscripción.
    if (s.referencia !== null && s.referencia !== p.referencia) throw new ProveedorDePagosNoDisponible('crear: otra referencia');
    return s;
  }

  async consultarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null> {
    const r = await this.pedir('GET', `/preapproval/${encodeURIComponent(id)}`);
    if (r.status === 404) return null;
    rechazoSiCorresponde('consultar', r.status);
    const s = r.status === 200 ? leerSuscripcion(r.json) : null;
    if (!s) throw new ProveedorDePagosNoDisponible(`consultar: status ${r.status}`);
    return s;
  }

  async cancelarSuscripcion(id: string): Promise<SuscripcionEnElProveedor | null> {
    const r = await this.pedir('PUT', `/preapproval/${encodeURIComponent(id)}`, { status: 'cancelled' });
    if (r.status === 404) return null;
    rechazoSiCorresponde('cancelar', r.status);
    const s = r.status === 200 ? leerSuscripcion(r.json) : null;
    if (!s) throw new ProveedorDePagosNoDisponible(`cancelar: status ${r.status}`);
    return s;
  }

  async consultarCobro(id: string): Promise<CobroEnElProveedor | null> {
    const r = await this.pedir('GET', `/authorized_payments/${encodeURIComponent(id)}`);
    if (r.status === 404) return null;
    rechazoSiCorresponde('cobro', r.status);
    const c = r.status === 200 ? leerCobro(r.json) : null;
    if (!c) throw new ProveedorDePagosNoDisponible(`cobro: status ${r.status}`);
    return c;
  }

  async cobrosDeLaSuscripcion(id: string): Promise<readonly CobroEnElProveedor[]> {
    const r = await this.pedir('GET', `/authorized_payments/search?preapproval_id=${encodeURIComponent(id)}&limit=50`);
    if (r.status === 404) return [];
    rechazoSiCorresponde('cobros', r.status);
    const resultados = r.status === 200 && r.json && typeof r.json === 'object' ? (r.json as { results?: unknown }).results : null;
    if (!Array.isArray(resultados)) throw new ProveedorDePagosNoDisponible(`cobros: status ${r.status}`);
    return resultados.map(leerCobro).filter((c): c is CobroEnElProveedor => c !== null && (c.suscripcionDelProveedor === null || c.suscripcionDelProveedor === id));
  }

  /**
   * SUS-D23 (seguridad del dinero): si el Access Token es de una cuenta de prueba. `GET /users/me` devuelve la cuenta del
   * token y sus `tags`; un usuario de prueba lleva `test_user` (supuesto del paquete: la documentación de Mercado Libre lo
   * muestra así, y Mercado Pago comparte esas cuentas). Cualquier otra respuesta: `false`, y los pagos quedan apagados.
   */
  async esCuentaDePrueba(): Promise<boolean> {
    const r = await this.pedir('GET', '/users/me');
    if (r.status !== 200 || !r.json || typeof r.json !== 'object') return false;
    const etiquetas = (r.json as { tags?: unknown }).tags;
    return Array.isArray(etiquetas) && etiquetas.some((e) => e === 'test_user');
  }

  /** Un pedido a la API, con su presupuesto. Un 5xx, un 429, una redirección o la red caída: no disponible. */
  private async pedir(metodo: 'GET' | 'POST' | 'PUT', ruta: string, cuerpo?: unknown, claveDeIdempotencia?: string): Promise<{ status: number; json: unknown }> {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), this.c.presupuestoMs);
    try {
      const r = await this.hacerFetch(`${this.c.apiUrl}${ruta}`, {
        method: metodo,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.c.accessToken}`,
          'User-Agent': AGENTE_DE_BE,
          ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
          // Mercado Pago acepta X-Idempotency-Key en sus escrituras: reintentar la misma alta no crea otra.
          ...(claveDeIdempotencia ? { 'X-Idempotency-Key': claveDeIdempotencia } : {}),
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: controlador.signal,
        redirect: 'manual',
      });
      if (r.status >= 500 || r.status === 429 || (r.status >= 300 && r.status < 400) || r.type === 'opaqueredirect') {
        await r.body?.cancel().catch(() => undefined);
        throw new ProveedorDePagosNoDisponible(`status ${r.status}`);
      }
      const texto = await leerConTope(r);
      let json: unknown = null;
      try {
        json = texto ? JSON.parse(texto) : null;
      } catch {
        json = null;
      }
      return { status: r.status, json };
    } catch (e) {
      if (e instanceof ProveedorDePagosNoDisponible) throw e;
      throw new ProveedorDePagosNoDisponible(e instanceof Error ? e.name.slice(0, 60) : 'desconocido');
    } finally {
      clearTimeout(temporizador);
    }
  }
}

/** B5: un 4xx que no es 404 es un «no» del proveedor (la configuración), no una caída. */
function rechazoSiCorresponde(operacion: string, status: number): void {
  if (status >= 400 && status < 500 && status !== 404) throw new ProveedorDePagosRechazo(operacion, status);
}

async function leerConTope(r: Response): Promise<string> {
  if (!r.body) return '';
  const lector = r.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > TAMANO_MAXIMO) {
      await lector.cancel().catch(() => undefined);
      throw new ProveedorDePagosNoDisponible('respuesta demasiado grande');
    }
    partes.push(value);
  }
  return Buffer.concat(partes).toString('utf8');
}
