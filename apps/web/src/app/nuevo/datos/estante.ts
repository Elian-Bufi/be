/**
 * Un estante: lo que esta pestaña ya leyó, por clave, mientras dura la sesión. Sin React ni red, con su prueba
 * (`test/nuevo-plantillas.test.mjs`).
 *
 * La lista de plantillas dibuja cada una con su detalle, que la API da de a uno, y con los músculos de sus ejercicios. Sin
 * esto, cada vuelta a la lista pediría todo de nuevo, y todo a la vez.
 * - **Lo que ya está no se pide otra vez,** y dos que piden lo mismo esperan la misma lectura.
 * - **De a pocas a la vez:** las demás esperan su turno, en el orden en que se pidieron.
 * - **Lo que pudo cambiar se vuelve a leer,** con lo anterior a la vista mientras llega (`de-nuevo`) o sin mostrarlo
 *   (`de-cero`): lo de una persona nunca se ve viejo, ni un instante.
 * - **Una falla no queda para siempre:** se puede volver a pedir. Si lo que falla es volver a leer, sigue lo que se tenía, y dice
 *   que es de antes (`sinActualizar`); salvo que diga que eso ya no está, o que no es para esta cuenta (`definitiva`).
 * - **Lo que se supo por otro lado se suma a lo que hay** (`retocar`), sin volver a leer todo.
 * - **Al olvidar** (se cerró la sesión, entró otra cuenta), una respuesta que llega tarde no vuelve a llenar el estante, y el
 *   resultado de un cambio que había empezado antes tampoco.
 * - Una lectura que devuelve `null` (se perdió la sesión) no deja nada: la página ya redirige.
 */
export type EnElEstante<V, F> =
  | { readonly tipo: 'cargando' }
  /** `sinActualizar`: es de antes, porque al volver a leerlo falló. */
  | { readonly tipo: 'lista'; readonly valor: V; readonly sinActualizar?: F }
  | { readonly tipo: 'falla'; readonly motivo: F };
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

/** `si-falta`: lo que ya se leyó alcanza. `de-nuevo`: se vuelve a leer con lo anterior a la vista. `de-cero`: sin mostrarlo. */
export type ComoPedir = 'si-falta' | 'de-nuevo' | 'de-cero';

export interface Estante<V, F> extends Mirable<V, F> {
  /** Si no está o si falló, se pide siempre; `como` dice qué hacer con lo que ya está. */
  readonly pedir: (clave: string, leer: () => Promise<Terminada<V, F> | null>, como?: ComoPedir) => void;
  /**
   * Para dejar algo que se va a saber (lo que devuelva un cambio), sin pedirlo: se toma antes de empezar y se llama al
   * terminar. Una lectura anterior que llega después no lo pisa; si en el medio se olvidó todo, no deja nada.
   */
  readonly paraDejar: () => (clave: string, valor: V) => void;
  /** Cambia lo que ya está, si está. Una lectura en camino sigue valiendo: cuando llega, manda ella. */
  readonly retocar: (clave: string, como: (valor: V) => V) => void;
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

/** `definitiva`: la falla que dice que lo que se tenía ya no vale. */
export function crearEstante<V, F>(aLaVez: number, definitiva: (motivo: F) => boolean = () => false): Estante<V, F> {
  const { vuelta, avisar, suscribir } = oyentesDelEstante();
  type Pedido = { readonly clave: string; readonly leer: () => Promise<Terminada<V, F> | null> };
  const guardado = new Map<string, EnElEstante<V, F>>();
  /** El pedido que vale para cada clave, hasta que llega. Si mientras viaja se deja algo más nuevo, ninguno. */
  const vale = new Map<string, Pedido>();
  let turno: Pedido[] = [];
  let viajando = 0;
  // Cada vez que se olvida todo empieza otra época: lo pedido en una anterior ya no cuenta.
  let epoca = 0;
  const llego = (pedido: Pedido, r: Terminada<V, F> | null) => {
    if (vale.get(pedido.clave) !== pedido) return;
    vale.delete(pedido.clave);
    const antes = guardado.get(pedido.clave);
    if (r === null) {
      if (antes?.tipo === 'cargando') guardado.delete(pedido.clave);
    } else if (r.tipo === 'lista' || antes?.tipo !== 'lista' || definitiva(r.motivo)) guardado.set(pedido.clave, r);
    else guardado.set(pedido.clave, { ...antes, sinActualizar: r.motivo });
    avisar();
  };
  const seguir = () => {
    while (viajando < aLaVez && turno.length > 0) {
      const pedido = turno.shift()!;
      const deEsta = epoca;
      viajando += 1;
      void pedido
        .leer()
        .catch(() => null)
        .then((r) => {
          if (deEsta !== epoca) return;
          viajando -= 1;
          llego(pedido, r);
          seguir();
        });
    }
  };
  return {
    ver: (clave) => guardado.get(clave),
    pedir: (clave, leer, como = 'si-falta') => {
      const hay = guardado.get(clave);
      if (hay?.tipo === 'lista' && como === 'si-falta') return;
      if (!vale.has(clave)) {
        const pedido = { clave, leer };
        vale.set(clave, pedido);
        turno.push(pedido);
      }
      if (hay?.tipo !== 'cargando' && (hay?.tipo !== 'lista' || como === 'de-cero')) {
        guardado.set(clave, { tipo: 'cargando' });
        avisar();
      }
      seguir();
    },
    paraDejar: () => {
      const deEsta = epoca;
      return (clave, valor) => {
        if (deEsta !== epoca) return;
        vale.delete(clave);
        turno = turno.filter((t) => t.clave !== clave);
        guardado.set(clave, { tipo: 'lista', valor });
        avisar();
      };
    },
    retocar: (clave, como) => {
      const hay = guardado.get(clave);
      if (hay?.tipo !== 'lista') return;
      const valor = como(hay.valor);
      if (valor === hay.valor) return;
      guardado.set(clave, { ...hay, valor });
      avisar();
    },
    olvidar: () => {
      epoca += 1;
      guardado.clear();
      vale.clear();
      turno = [];
      viajando = 0;
      avisar();
    },
    suscribir,
    vuelta,
  };
}

/** Una lectura de varias claves juntas: lo que no viene en la respuesta no está para quien mira. */
export type LeerUnLote<V, F> = (claves: readonly string[]) => Promise<Terminada<ReadonlyMap<string, V>, F> | null>;

export interface EstantePorLotes<V, F> extends Mirable<V | null, F> {
  /**
   * Pide las que faltan. Las que se piden casi juntas, desde distintos lugares de la pantalla, van en el mismo lote. Con
   * `deNuevo`, también las que ya están: siguen a la vista mientras llega la respuesta y, si falla, quedan como estaban.
   */
  readonly pedir: (claves: readonly string[], leer: LeerUnLote<V, F>, deNuevo?: boolean) => void;
  /** Para guardar una que devolvió un cambio, sin volver a leerla. Se pide antes de mandarlo, como en el otro estante. */
  readonly paraDejar: () => (clave: string, valor: V) => void;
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
      /** Las que se dejaron mientras tanto ya no esperan esta respuesta: es más vieja. */
      const esperan = new Map(lote.map((clave) => [clave, guardado.get(clave)]));
      void leer(lote)
        .catch(() => null)
        .then((r) => {
          if (deEsta !== epoca) return;
          for (const clave of lote) {
            if (guardado.get(clave) !== esperan.get(clave)) continue;
            const estaba = guardado.get(clave)?.tipo === 'lista';
            if (r === null) {
              if (!estaba) guardado.delete(clave);
            } else if (r.tipo === 'lista') guardado.set(clave, { tipo: 'lista', valor: r.valor.get(clave) ?? null });
            else if (!estaba) guardado.set(clave, r);
          }
          avisar();
        });
    }
  };
  return {
    ver: (clave) => guardado.get(clave),
    pedir: (claves, leer, deNuevo = false) => {
      const faltan = claves.filter((c) => {
        const hay = guardado.get(c);
        return !hay || hay.tipo === 'falla' || (deNuevo && hay.tipo === 'lista');
      });
      if (faltan.length === 0) return;
      const yaEsperaba = juntando.size > 0;
      const deEsta = epoca;
      for (const c of faltan) {
        juntando.add(c);
        if (guardado.get(c)?.tipo !== 'lista') guardado.set(c, { tipo: 'cargando' });
      }
      avisar();
      if (!yaEsperaba) esperar(() => (deEsta === epoca ? mandar(leer) : undefined));
    },
    paraDejar: () => {
      const deEsta = epoca;
      return (clave, valor) => {
        if (deEsta !== epoca) return;
        juntando.delete(clave);
        guardado.set(clave, { tipo: 'lista', valor });
        avisar();
      };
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
