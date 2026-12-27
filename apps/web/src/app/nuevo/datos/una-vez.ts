/**
 * Que un corte de red no termine en dos iguales, sin React ni la API: se mandó a crear algo y no se sabe si quedó.
 *
 * La duda vive en la pestaña y no en la ventana: cerrarla, o cambiar algo antes de reintentar, no puede crear otro. El reintento
 * manda lo mismo que la primera vez, con la misma clave: BE no lo hace dos veces y contesta cuál es. Lo que se cambió mientras
 * tanto se corrige después.
 */
export interface Alta<L> {
  readonly lo: L;
  readonly clave: string;
  /** Desde qué ventana se mandó. */
  readonly ventana: object;
}

export function altasSinRepetir<L>(nuevaClave: () => string, seLlamanIgual: (a: L, b: L) => boolean) {
  let duda: Alta<L> | null = null;
  return {
    enDuda: (): Alta<L> | null => duda,
    /**
     * Lo que hay que mandar: lo que quedó en duda, si es de esta ventana o se llama igual; si no, lo nuevo. `yaSeVe`: lo que había
     * quedado en duda ya está a la vista. Entonces, en otra ventana, uno que se llama igual es otro.
     */
    paraMandar: (lo: L, ventana: object, yaSeVe: (enDuda: L) => boolean): Alta<L> =>
      duda && (duda.ventana === ventana || (seLlamanIgual(duda.lo, lo) && !yaSeVe(duda.lo))) ? { ...duda, ventana } : { lo, clave: nuevaClave(), ventana },
    /** Después de cada respuesta: con una definitiva ya no hay duda. */
    registrar: (alta: Alta<L>, seSabe: boolean): void => {
      duda = seSabe ? null : alta;
    },
    olvidar: (): void => {
      duda = null;
    },
  };
}

const PARA_INSISTIR = 500;

/** Manda y, si la respuesta no llegó, vuelve a mandar lo mismo una sola vez (09:253-262). */
export async function insistirSi<R>(
  mandar: () => Promise<R>,
  esIncierto: (r: R) => boolean,
  esperar: (ms: number) => Promise<unknown> = (ms) => new Promise((listo) => setTimeout(listo, ms)),
): Promise<R> {
  const r = await mandar();
  if (!esIncierto(r)) return r;
  await esperar(PARA_INSISTIR);
  return mandar();
}

/**
 * Una clave por cada cosa que se manda, mientras no se sepa si llegó. Después de un corte, un «no se pudo» del servicio o un límite de
 * intentos no aclaran nada: lo primero puede haber quedado, y mandarlo con otra clave dejaría dos. La clave se suelta recién con una
 * respuesta que habla de lo que se mandó.
 */
export function enviosSinRepetir<R>(nuevaClave: () => string, que: { readonly esIncierto: (r: R) => boolean; readonly noAclara: (r: R) => boolean }, esperar?: (ms: number) => Promise<unknown>) {
  const enDuda = new Map<string, string>();
  return {
    mandar: async <T extends R>(cual: string, pedir: (clave: string) => Promise<T>): Promise<{ readonly r: T; readonly enDuda: boolean }> => {
      const clave = enDuda.get(cual) ?? nuevaClave();
      let huboCorte = enDuda.has(cual);
      const esCorte = (x: T): boolean => {
        const corte = que.esIncierto(x);
        huboCorte ||= corte;
        return corte;
      };
      const r = await insistirSi(() => pedir(clave), esCorte, esperar);
      const sigue = esCorte(r) || (huboCorte && que.noAclara(r));
      if (sigue) enDuda.set(cual, clave);
      else enDuda.delete(cual);
      return { r, enDuda: sigue };
    },
    hayDuda: (cual: string): boolean => enDuda.has(cual),
    olvidar: (): void => enDuda.clear(),
  };
}
