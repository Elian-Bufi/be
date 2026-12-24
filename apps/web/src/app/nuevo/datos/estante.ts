/**
 * Un estante: lo que esta pestaña ya leyó, por clave, mientras dura la sesión. Sin React ni red, con su prueba
 * (`test/nuevo-plantillas.test.mjs`).
 *
 * La lista de plantillas dibuja cada una con su detalle, que la API da de a uno, y con los músculos de sus ejercicios. Sin
 * esto, cada vuelta a la lista pediría todo de nuevo, y todo a la vez.
 * - **Lo que ya está no se pide otra vez,** y dos que piden lo mismo esperan la misma lectura.
 * - **De a pocas a la vez:** las demás esperan su turno, en el orden en que se pidieron.
 * - **Una falla no queda para siempre:** se puede volver a pedir, y lo que ya se había leído sigue a la vista mientras tanto.
 * - **Al olvidar** (se cerró la sesión, entró otra cuenta), una respuesta que llega tarde no vuelve a llenar el estante.
 * - Una lectura que devuelve `null` (se perdió la sesión) no deja nada: la página ya redirige.
 */
export type EnElEstante<V, F> = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly valor: V } | { readonly tipo: 'falla'; readonly motivo: F };
export type Terminada<V, F> = Exclude<EnElEstante<V, F>, { tipo: 'cargando' }>;

/** Lo que comparten los dos estantes: ver, avisar y olvidar. */
interface Mirable<V, F> {
  /** Lo que hay de una clave, sin pedir nada. */
  readonly ver: (clave: string) => EnElEstante<V, F> | undefined;
  readonly olvidar: () => void;
  readonly suscribir: (oyente: () => void) => () => void;
  /** Cambia cada vez que cambia algo del estante: para `useSyncExternalStore`. */
  readonly vuelta: () => number;
}

export interface Estante<V, F> extends Mirable<V, F> {
  /** Lo pide si no está o si falló; con `deNuevo`, aunque ya esté. */
  readonly pedir: (clave: string, leer: () => Promise<Terminada<V, F> | null>, deNuevo?: boolean) => void;
  /** Deja algo que ya se sabe (lo que devolvió un cambio), sin pedirlo. Una lectura anterior que llega después no lo pisa. */
  readonly dejar: (clave: string, valor: V) => void;
}

function oyentesDelEstante() {
  let vuelta = 0;
  const oyentes = new Set<() => void>();
  return {
    vuelta: () => vuelta,
    avisar: () => {
      vuelta += 1;
      for (const o of [...oyentes]) o();
    },
    suscribir: (oyente: () => void) => {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
  };
}

export function crearEstante<V, F>(aLaVez: number): Estante<V, F> {
  const { vuelta, avisar, suscribir } = oyentesDelEstante();
  const guardado = new Map<string, EnElEstante<V, F>>();
  const enCurso = new Set<string>();
  const pisadas = new Set<string>();
  let turno: { readonly clave: string; readonly leer: () => Promise<Terminada<V, F> | null> }[] = [];
  // Cada vez que se olvida todo empieza otra época: lo pedido en una anterior ya no cuenta.
  let epoca = 0;
  const seguir = () => {
    while (enCurso.size < aLaVez && turno.length > 0) {
      const { clave, leer } = turno.shift()!;
      const deEsta = epoca;
      enCurso.add(clave);
      void leer()
        .catch(() => null)
        .then((r) => {
          if (deEsta !== epoca) return;
          enCurso.delete(clave);
          const antes = guardado.get(clave);
          if (pisadas.delete(clave)) {
            // Mientras viajaba se dejó algo más nuevo: queda eso.
          } else if (r === null) {
            if (antes?.tipo === 'cargando') guardado.delete(clave);
          } else if (r.tipo === 'lista' || antes?.tipo !== 'lista') {
            // Si falla volver a leer algo que ya se tenía, sigue lo que se tenía.
            guardado.set(clave, r);
          }
          avisar();
          seguir();
        });
    }
  };
  return {
    ver: (clave) => guardado.get(clave),
    pedir: (clave, leer, deNuevo = false) => {
      if (enCurso.has(clave) || turno.some((t) => t.clave === clave)) return;
      const hay = guardado.get(clave);
      if (hay?.tipo === 'lista' && !deNuevo) return;
      turno.push({ clave, leer });
      if (hay?.tipo !== 'lista') {
        guardado.set(clave, { tipo: 'cargando' });
        avisar();
      }
      seguir();
    },
    dejar: (clave, valor) => {
      if (enCurso.has(clave)) pisadas.add(clave);
      turno = turno.filter((t) => t.clave !== clave);
      guardado.set(clave, { tipo: 'lista', valor });
      avisar();
    },
    olvidar: () => {
      epoca += 1;
      guardado.clear();
      enCurso.clear();
      pisadas.clear();
      turno = [];
      avisar();
    },
    suscribir,
    vuelta,
  };
}

/** Una lectura de varias claves juntas: lo que no viene en la respuesta no está para quien mira. */
export type LeerUnLote<V, F> = (claves: readonly string[]) => Promise<Terminada<ReadonlyMap<string, V>, F> | null>;

export interface EstantePorLotes<V, F> extends Mirable<V | null, F> {
  /** Pide las que faltan. Las que se piden casi juntas, desde distintos lugares de la pantalla, van en el mismo lote. */
  readonly pedir: (claves: readonly string[], leer: LeerUnLote<V, F>) => void;
}

/**
 * El mismo estante, para lo que la API da de a varios (las fichas de los ejercicios, de a 50). `null` quiere decir que la API
 * respondió y ese no vino: no es una falla ni una espera. `esperar` junta los pedidos de una misma pasada de la pantalla.
 */
export function crearEstantePorLotes<V, F>(porLote: number, esperar: (hacer: () => void) => void = (hacer) => void setTimeout(hacer, 16)): EstantePorLotes<V, F> {
  const { vuelta, avisar, suscribir } = oyentesDelEstante();
  const guardado = new Map<string, EnElEstante<V | null, F>>();
  let juntando = new Set<string>();
  let epoca = 0;
  const mandar = (leer: LeerUnLote<V, F>) => {
    const claves = [...juntando];
    juntando = new Set();
    for (let i = 0; i < claves.length; i += porLote) {
      const lote = claves.slice(i, i + porLote);
      const deEsta = epoca;
      void leer(lote)
        .catch(() => null)
        .then((r) => {
          if (deEsta !== epoca) return;
          for (const clave of lote) {
            if (r === null) guardado.delete(clave);
            else guardado.set(clave, r.tipo === 'lista' ? { tipo: 'lista', valor: r.valor.get(clave) ?? null } : r);
          }
          avisar();
        });
    }
  };
  return {
    ver: (clave) => guardado.get(clave),
    pedir: (claves, leer) => {
      const faltan = claves.filter((c) => {
        const hay = guardado.get(c);
        return !hay || hay.tipo === 'falla';
      });
      if (faltan.length === 0) return;
      const yaEsperaba = juntando.size > 0;
      const deEsta = epoca;
      for (const c of faltan) {
        juntando.add(c);
        guardado.set(c, { tipo: 'cargando' });
      }
      avisar();
      if (!yaEsperaba) esperar(() => (deEsta === epoca ? mandar(leer) : undefined));
    },
    olvidar: () => {
      epoca += 1;
      guardado.clear();
      juntando = new Set();
      avisar();
    },
    suscribir,
    vuelta,
  };
}
