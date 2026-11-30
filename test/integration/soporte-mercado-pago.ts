/**
 * DL-206 (WP-SUSCRIPCIONES) · un Mercado Pago falso local para las pruebas de integración: ninguna prueba llama al real.
 * Responde `POST/GET/PUT /preapproval`, los cobros (`/authorized_payments`) y la cuenta (`/users/me`), con datos sintéticos.
 * Se le puede pedir que se caiga, que rechace (un 4xx), que no confirme una baja o que la cuenta no sea de prueba.
 */
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface PedidoAlFalso {
  readonly metodo: string;
  readonly ruta: string;
  readonly autorizacion: string | undefined;
  readonly claveDeIdempotencia: string | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly cuerpo: Record<string, any>;
  creado?: string;
}

export async function mercadoPagoFalso() {
  const pedidos: PedidoAlFalso[] = [];
  const suscripciones = new Map<string, Record<string, unknown>>();
  const porClave = new Map<string, string>();
  const cobros = new Map<string, Record<string, unknown>[]>();
  let caido = false;
  /** `null`: responde normal; un número: responde ese status (un 4xx) a las altas. */
  let rechazarAltas: number | null = null;
  /** Cómo responde a una baja: la cancela; responde 200 sin cancelarla; o un 4xx sin cancelarla. */
  let bajas: 'CANCELAR' | 'IGNORAR' | 'RECHAZAR' | 'RECHAZAR_Y_CANCELAR' = 'CANCELAR';
  let etiquetas: string[] = ['normal', 'test_user'];
  const leer = (req: IncomingMessage) =>
    new Promise<string>((ok) => {
      let t = '';
      req.on('data', (c) => (t += c));
      req.on('end', () => ok(t));
    });
  const servidor: Server = createServer(async (req, res) => {
    const texto = await leer(req);
    const cuerpo = texto ? JSON.parse(texto) : {};
    const url = new URL(req.url ?? '/', 'http://x');
    const clave = req.headers['x-idempotency-key'];
    const registro: PedidoAlFalso = { metodo: req.method ?? '', ruta: url.pathname, autorizacion: req.headers.authorization, claveDeIdempotencia: typeof clave === 'string' ? clave : undefined, cuerpo };
    pedidos.push(registro);
    const responder = (status: number, json: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(json));
    };
    if (caido) return responder(500, { message: 'internal' });
    if (req.method === 'GET' && url.pathname === '/users/me') return responder(200, { id: 123456, nickname: 'TESTUSER123', tags: etiquetas });
    if (req.method === 'POST' && url.pathname === '/preapproval') {
      if (rechazarAltas !== null) return responder(rechazarAltas, { message: 'rejected', status: rechazarAltas });
      // Como Mercado Pago con X-Idempotency-Key: la misma clave devuelve la misma suscripción.
      const ya = registro.claveDeIdempotencia ? porClave.get(registro.claveDeIdempotencia) : undefined;
      if (ya) {
        registro.creado = ya;
        return responder(201, suscripciones.get(ya));
      }
      const id = randomUUID().replace(/-/g, '');
      const s = { ...cuerpo, id, init_point: `https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=${id}` };
      suscripciones.set(id, s);
      if (registro.claveDeIdempotencia) porClave.set(registro.claveDeIdempotencia, id);
      registro.creado = id;
      return responder(201, s);
    }
    const m = /^\/preapproval\/([0-9a-f]+)$/.exec(url.pathname);
    if (m) {
      const s = suscripciones.get(m[1]!);
      if (!s) return responder(404, { message: 'not found' });
      if (req.method === 'PUT') {
        if (bajas === 'RECHAZAR') return responder(400, { message: 'cannot cancel' });
        if (bajas === 'RECHAZAR_Y_CANCELAR') {
          s.status = 'cancelled';
          return responder(400, { message: 'already cancelled' });
        }
        if (bajas === 'IGNORAR') return responder(200, s);
        Object.assign(s, cuerpo);
      }
      return responder(200, s);
    }
    if (url.pathname === '/authorized_payments/search') return responder(200, { paging: { total: 0 }, results: cobros.get(url.searchParams.get('preapproval_id') ?? '') ?? [] });
    return responder(404, { message: 'not found' });
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const puerto = (servidor.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${puerto}`,
    pedidos,
    suscripcion: (id: string) => suscripciones.get(id),
    autorizar(id: string) {
      const s = suscripciones.get(id)!;
      s.status = 'authorized';
      s.next_payment_date = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
      cobros.set(id, [{ id: Number(String(Date.now()).slice(-10)), preapproval_id: id, transaction_amount: (s.auto_recurring as { transaction_amount: number }).transaction_amount, status: 'processed', payment: { status: 'approved' }, debit_date: new Date().toISOString() }]);
    },
    caer(si = true) {
      caido = si;
    },
    rechazarAltas(status: number | null) {
      rechazarAltas = status;
    },
    bajas(modo: 'CANCELAR' | 'IGNORAR' | 'RECHAZAR' | 'RECHAZAR_Y_CANCELAR') {
      bajas = modo;
    },
    cuentaDePrueba(si: boolean) {
      etiquetas = si ? ['normal', 'test_user'] : ['normal'];
    },
    cerrar: () => new Promise<void>((ok) => servidor.close(() => ok())),
  };
}
