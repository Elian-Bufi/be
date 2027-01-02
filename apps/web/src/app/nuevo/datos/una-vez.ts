/**
 * Que un corte de red no termine en dos iguales, sin React ni la API: se mandó a crear algo y no se sabe si quedó.
 *
 * La duda vive en la pestaña y no en la ventana: cerrarla, o cambiar algo antes de reintentar, no puede crear otro. El reintento
 * manda lo mismo que la primera vez, con la misma clave: BE no lo hace dos veces y contesta cuál es. Lo que se cambió mientras
 * tanto se corrige después.
 *
 * Con dos toques en el mismo instante pasa lo mismo: mientras algo viaja, mandarlo otra vez es esperar ese envío, con su clave. Cuando
 * volvió, crear otro igual es a propósito.
 */
export interface Alta<L> {
  readonly lo: L;
  readonly clave: string;
  /** Desde qué ventana se mandó. */
  readonly ventana: object;
}

export function altasSinRepetir<L>(nuevaClave: () => string, seLlamanIgual: (a: L, b: L) => boolean) {
  /** Por clave: con dos ventanas cortadas, aclarar una no borra la otra. */
  const dudas = new Map<string, Alta<L>>();
  /** Lo que está viajando, por clave. */
  const viajan = new Map<string, { readonly alta: Alta<L>; readonly respuesta: Promise<unknown> }>();
  const deLaVentana = (ventana: object): Alta<L> | undefined => [...dudas.values()].find((d) => d.ventana === ventana);
  return {
    /** Lo que quedó en duda en esa ventana o, sin decir cuál, en cualquiera. */
    enDuda: (ventana?: object): Alta<L> | null => (ventana ? deLaVentana(ventana) : [...dudas.values()].at(-1)) ?? null,
    estaEnDuda: (clave: string): boolean => dudas.has(clave),
    /**
     * Lo que hay que mandar: lo que está viajando, si se llama igual; lo que quedó en duda, si es de esta ventana o se llama igual; si no, lo nuevo. `yaSeVe`: lo que había
     * quedado en duda ya está a la vista. Entonces, en otra ventana, uno que se llama igual es otro.
     */
    paraMandar: (lo: L, ventana: object, yaSeVe: (enDuda: L) => boolean): Alta<L> => {
      const viaja = [...viajan.values()].find((v) => seLlamanIgual(v.alta.lo, lo));
      if (viaja) return viaja.alta;
      const duda = deLaVentana(ventana) ?? [...dudas.values()].find((d) => seLlamanIgual(d.lo, lo) && !yaSeVe(d.lo));
      return duda ? { ...duda, ventana } : { lo, clave: nuevaClave(), ventana };
    },
    /** Un envío por clave: si ya está viajando, es ese. */
    enviar: <T>(alta: Alta<L>, mandar: () => Promise<T>): Promise<T> => {
      const ya = viajan.get(alta.clave);
      if (ya) return ya.respuesta as Promise<T>;
      const respuesta = mandar().finally(() => viajan.delete(alta.clave));
      viajan.set(alta.clave, { alta, respuesta });
      return respuesta;
    },
    /** Después de cada respuesta: con una definitiva ya no hay duda. */
    registrar: (alta: Alta<L>, seSabe: boolean): void => {
      if (seSabe) dudas.delete(alta.clave);
      else dudas.set(alta.clave, alta);
    },
    /** Una sola o, sin decir cuál, todas. */
    olvidar: (clave?: string): void => {
      if (clave !== undefined) return void dudas.delete(clave);
      dudas.clear();
      // Lo que todavía viaja es de la sesión que se fue: a la que entra no le contesta.
      viajan.clear();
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

/** Manda esa alta, con su clave, y anota si quedó en duda. Después de un corte, un «no se pudo» del servicio no aclara nada: la clave se conserva. */
export function mandarEsaAlta<L, R>(
  altas: ReturnType<typeof altasSinRepetir<L>>,
  alta: Alta<L>,
  que: { readonly mandar: (alta: Alta<L>) => Promise<R>; readonly esIncierto: (r: R) => boolean; readonly noAclara: (r: R) => boolean },
  esperar?: (ms: number) => Promise<unknown>,
): Promise<{ readonly r: R; readonly enDuda: boolean }> {
  return altas.enviar(alta, async () => {
    let huboCorte = altas.estaEnDuda(alta.clave);
    const esCorte = (x: R): boolean => {
      const corte = que.esIncierto(x);
      huboCorte ||= corte;
      return corte;
    };
    const r = await insistirSi(() => que.mandar(alta), esCorte, esperar);
    const enDuda = esCorte(r) || (huboCorte && que.noAclara(r));
    altas.registrar(alta, !enDuda);
    return { r, enDuda };
  });
}

/**
 * Manda un alta y dice qué se mandó, que puede ser lo de antes: si quedó en duda, primero se aclara eso, con su clave. Si resulta que
 * aquello no había quedado, sale lo de ahora.
 */
export async function mandarElAlta<L, R>(
  altas: ReturnType<typeof altasSinRepetir<L>>,
  lo: L,
  ventana: object,
  que: { readonly mandar: (alta: Alta<L>) => Promise<R>; readonly yaSeVe: (enDuda: L) => boolean; readonly esElMismo: (a: L, b: L) => boolean; readonly salio: (r: R) => boolean; readonly esIncierto: (r: R) => boolean; readonly noAclara: (r: R) => boolean },
  esperar?: (ms: number) => Promise<unknown>,
): Promise<{ readonly r: R; readonly mando: L; readonly enDuda: boolean }> {
  for (;;) {
    const alta = altas.paraMandar(lo, ventana, que.yaSeVe);
    const { r, enDuda } = await mandarEsaAlta(altas, alta, que, esperar);
    if (enDuda || que.salio(r) || que.esElMismo(alta.lo, lo)) return { r, mando: alta.lo, enDuda };
  }
}
