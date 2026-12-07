/**
 * Las fichas visuales de los ejercicios en memoria, sin React ni la API: lo leído, los pedidos en camino y cómo se juntan.
 * La usa `fichas-de-ejercicios.ts` con la API real; la prueba `fichas-en-memoria.test.ts` (DL-226).
 * - **Por cuenta y por ejercicio**: cada ejercicio se pide una vez mientras dura el proceso. Los pedidos de un mismo
 *   momento (las tarjetas de Hoy que se montan juntas) salen en uno, de a 50 como mucho (el tope de API-EJE-05).
 * - **Una falla no se recuerda**: la próxima vez que se pida, se vuelve a pedir. DL-226: la tarjeta que quedó con el ícono
 *   de la pesa por una falla la vuelve a pedir al volver la app al primer plano o al tirar para actualizar
 *   (`puedeReintentarLasFichas`), nunca en una ráfaga.
 */
import type { FichaVisualDeEjercicio, Resultado } from '@be/domain';

/** El tope de API-EJE-05: hasta 50 ejercicios por pedido. */
export const POR_PEDIDO = 50;

/**
 * DL-226: entre dos intentos de la misma tarjeta pasan al menos 15 s. Volver al primer plano varias veces seguidas (un
 * permiso, la cortina de avisos) o tirar dos veces no son varios pedidos.
 */
export const ESPERA_ENTRE_REINTENTOS_MS = 15_000;

type Ficha = FichaVisualDeEjercicio;
type Pedir = (token: string, ids: readonly string[]) => Promise<Resultado<{ readonly data: readonly Ficha[] }>>;

const SIN_RED: Resultado<unknown> = { ok: false, tipo: 'RED' };
const normal = (id: string) => id.toLowerCase();

/**
 * Si una tarjeta cuyas fichas fallaron puede volver a pedirlas ahora: solo después de una falla y con la espera
 * cumplida desde el último intento. Sin un intento anterior (`null`), sí.
 */
export function puedeReintentarLasFichas(fallaron: boolean, ultimoIntentoMs: number | null, ahoraMs: number): boolean {
  if (!fallaron) return false;
  return ultimoIntentoMs === null || ahoraMs - ultimoIntentoMs >= ESPERA_ENTRE_REINTENTOS_MS || ahoraMs < ultimoIntentoMs;
}

export function crearFichasEnMemoria(deps: { readonly pedir: Pedir; readonly juntar?: (salir: () => void) => void }) {
  // Lo que se pide en el mismo momento (los efectos de una misma pantalla) sale junto.
  const juntar = deps.juntar ?? ((salir: () => void) => void Promise.resolve().then(salir));
  /** Por cuenta: lo leído de cada ejercicio (`null`: el ejercicio no le llegó, no lo ve o no existe). */
  const leidas = new Map<string, Map<string, Ficha | null>>();
  /** Por cuenta y ejercicio: el pedido que lo trae, y cómo avisar cuando llega. */
  const enCamino = new Map<string, Promise<Resultado<unknown>>>();
  const avisos = new Map<string, (r: Resultado<unknown>) => void>();
  /** Lo pedido en este momento, que todavía no salió: se junta y sale en un solo pedido. */
  const porSalir = new Map<string, Set<string>>();

  const clave = (token: string, id: string) => `${token}|${id}`;

  function delToken(token: string): Map<string, Ficha | null> {
    let m = leidas.get(token);
    if (!m) {
      // Una cuenta nueva: lo de otra cuenta no se mezcla (al salir, el token cambia).
      leidas.clear();
      m = new Map();
      leidas.set(token, m);
    }
    return m;
  }

  /** Saca lo juntado de una cuenta, de a 50, y deja cada ejercicio con su pedido. */
  function salir(token: string): void {
    const ids = [...(porSalir.get(token) ?? [])];
    porSalir.delete(token);
    for (let i = 0; i < ids.length; i += POR_PEDIDO) {
      const tanda = ids.slice(i, i + POR_PEDIDO);
      void Promise.resolve()
        .then(() => deps.pedir(token, tanda))
        .then((r): Resultado<unknown> => {
          // Si mientras tanto cambió la cuenta, lo que llega tarde no se guarda.
          const m = leidas.get(token);
          if (r.ok && m) {
            for (const f of r.datos.data) m.set(normal(f.exerciseId), f);
            for (const id of tanda) if (!m.has(id)) m.set(id, null);
          }
          return r;
        })
        .catch(() => SIN_RED)
        .then((r) => {
          for (const id of tanda) {
            const k = clave(token, id);
            enCamino.delete(k);
            avisos.get(k)?.(r);
            avisos.delete(k);
          }
        });
    }
  }

  return {
    /** Pide lo que falta de estos ejercicios y espera lo que ya se está pidiendo. Devuelve los resultados de los pedidos. */
    asegurar(token: string, ids: readonly string[]): Promise<Resultado<unknown>[]> {
      const m = delToken(token);
      const esperas: Promise<Resultado<unknown>>[] = [];
      for (const id of new Set(ids.map(normal))) {
        if (m.has(id)) continue;
        const k = clave(token, id);
        const ya = enCamino.get(k);
        if (ya) {
          esperas.push(ya);
          continue;
        }
        const p = new Promise<Resultado<unknown>>((res) => avisos.set(k, res));
        enCamino.set(k, p);
        esperas.push(p);
        let juntos = porSalir.get(token);
        if (!juntos) {
          juntos = new Set();
          porSalir.set(token, juntos);
          juntar(() => salir(token));
        }
        juntos.add(id);
      }
      return Promise.all(esperas);
    },

    /** Lo leído de estos ejercicios, si ya está todo; si no, `null`. */
    leidasDe(token: string, ids: readonly string[]): ReadonlyMap<string, Ficha> | null {
      const m = leidas.get(token);
      if (!m) return ids.length === 0 ? new Map() : null;
      const fichas = new Map<string, Ficha>();
      for (const id of ids) {
        const n = normal(id);
        if (!m.has(n)) return null;
        const f = m.get(n);
        if (f) fichas.set(id, f);
      }
      return fichas;
    },

    /** Para las pruebas o al cerrar la sesión: olvida todo lo leído. */
    olvidar(): void {
      leidas.clear();
      enCamino.clear();
      avisos.clear();
      porSalir.clear();
    },
  };
}

export type FichasEnMemoria = ReturnType<typeof crearFichasEnMemoria>;
