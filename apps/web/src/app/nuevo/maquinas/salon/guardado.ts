/**
 * Cómo se guarda el salón en BE, sin React ni la API (`test/salon.test.mjs`).
 * - Se guarda solo, un rato después del último cambio, y de a un envío por vez: lo que se cambia mientras viaja sale después.
 * - Nada se pierde en el camino: si no se pudo, lo armado sigue acá y se reintenta. Si no se sabe si quedó, primero se vuelve a mandar
 *   eso mismo, que no cambia nada si ya estaba; con otra cosa, BE vería un choque con uno mismo.
 * - Si otra persona guardó antes, no se pisa: se trae el suyo y se elige con cuál seguir. El que no se eligió queda a mano (`mia`), y volver a
 *   él es elegir de nuevo: nunca se guarda solo encima del otro.
 */
import { SalonParaGuardarSchema, type Salon, type SalonGuardado } from '@be/domain';

/** Lo que contesta BE al guardar. */
export type AlGuardar =
  | { readonly tipo: 'quedo'; readonly version: string; readonly savedAt: string }
  | { readonly tipo: 'otra-version' }
  | { readonly tipo: 'incierto' }
  /** `firme`: con lo mismo va a decir siempre que no. */
  | { readonly tipo: 'no'; readonly texto: string; readonly firme: boolean }
  | { readonly tipo: 'sin-sesion' };
export type AlLeer = { readonly tipo: 'lista'; readonly valor: SalonGuardado } | { readonly tipo: 'no' } | { readonly tipo: 'sin-sesion' };

export interface ConQue {
  readonly mandar: (version: string, plan: Salon) => Promise<AlGuardar>;
  readonly leer: () => Promise<AlLeer>;
  /** Hace algo dentro de un rato; devuelve cómo cancelarlo. */
  readonly esperar: (hacer: () => void, ms: number) => () => void;
}

export interface ComoVa {
  /** Lo último que se armó, esté guardado o no. `null`: todavía no hay salón. */
  readonly plan: Salon | null;
  readonly version: string;
  readonly savedAt: string | null;
  /**
   * `sin-armar`: no hay nada, y tampoco nada guardado. `no-entra`: lo último que se hizo no se puede guardar así, y reintentar no cambia nada;
   * se ve mientras dure, aunque lo de antes esté viajando o ya haya quedado.
   */
  readonly estado: 'sin-armar' | 'guardado' | 'pendiente' | 'guardando' | 'falla' | 'no-entra' | 'choque';
  readonly falla: string | null;
  /** La que guardó otra persona, mientras se elige. */
  readonly otra: SalonGuardado | null;
  /** Lo que se había armado acá, cuando se eligió ver el otro. Espera en la memoria a que se vuelva a él o se siga con el que se ve. */
  readonly mia: Salon | null;
}

/** Lo que se espera desde el último cambio: mover un equipo son muchos cambios seguidos. */
export const PAUSA_ANTES_DE_GUARDAR = 1200;
export const NO_SE_SABE_SI_QUEDO = 'Se cortó la conexión y no sabemos si quedó guardado. Lo que armaste sigue acá.';
const NO_SE_PUDO_LEER_LA_OTRA = 'Alguien guardó otra versión de este salón y no pudimos traerla. Lo que armaste sigue acá.';

/** El mismo salón, aunque sus claves vengan en otro orden. */
export function esElMismo(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  const claves = Object.keys(a);
  return claves.length === Object.keys(b).length && claves.every((k) => Object.hasOwn(b, k) && esElMismo((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Algo que no está en BE: un cambio sin guardar, o lo de acá que espera mientras se ve el de otra persona. */
export const faltaGuardar = (va: ComoVa): boolean => (va.estado !== 'guardado' && va.estado !== 'sin-armar') || va.mia !== null;

/** Lo que se pregunta al irse de la pantalla: si hay algo sin guardar, y si se puede guardar desde ahí. Un choque y lo que no entra se resuelven antes. */
export const alSalir = (guardado: Guardado | null, va: ComoVa | null) => ({
  hay: va !== null && faltaGuardar(va),
  guardarDesdeAhi: guardado && va ? { sePuede: va.estado !== 'choque' && va.estado !== 'no-entra' && va.mia === null, ocupado: va.estado === 'guardando', guardar: guardado.guardarYa } : null,
});

/**
 * Un cambio que llega del dibujo. `vuelta` dice sobre cuál de los salones que se le dieron lo hicieron: si no es el último, no se guarda encima
 * del que se ve.
 */
export function recibir(guardado: Guardado, cambio: Readonly<Record<string, unknown>>, vuelta: number): void {
  const r = SalonParaGuardarSchema.safeParse(cambio.salon);
  if (cambio.vuelta === vuelta) return r.success ? guardado.cambio(r.data) : guardado.noEntra('Esto último no se puede guardar así. Deshacelo y el salón se guarda.');
  if (r.success) guardado.quedoAtras(r.data);
}

/** «v3» es más nueva que «v2»; «v0» es sin armar. */
const numeroDe = (version: string): number => Number(version.replace(/^\D+/, '')) || 0;

export interface Guardado {
  readonly ver: () => ComoVa;
  readonly oir: (f: () => void) => () => void;
  readonly cambio: (plan: Salon) => void;
  readonly noEntra: (texto: string) => void;
  /** El dibujo se abrió con lo último que se puede guardar: lo que no entraba ya no está. */
  readonly seAbrio: () => void;
  /** Guarda ya, sin la pausa. `true` si al terminar está todo guardado. */
  readonly guardarYa: () => Promise<boolean>;
  /** Pone el que guardó la otra persona. El de acá queda en `mia`. */
  readonly verLaOtra: () => Salon | null;
  readonly dejarLaMia: () => void;
  /** Vuelve al de acá, y a elegir entre los dos. Lo que se haya cambiado en el otro se guarda antes; si no se pudo, no se vuelve (`null`). */
  readonly volverALaMia: () => Promise<Salon | null>;
  /** Sigue con el que se ve: el de acá se deja ir. */
  readonly seguirConEsta: () => void;
  /** Un cambio que se hizo sobre un salón que ya no es el que se ve: no se manda encima del nuevo, queda en `mia`. */
  readonly quedoAtras: (plan: Salon) => void;
  /** Lo que se volvió a leer de BE. `true` si es más nuevo y no había nada propio sin guardar: pasa a ser el que se ve. */
  readonly traer: (valor: SalonGuardado) => boolean;
}

export function guardadoDelSalon(base: SalonGuardado, con: ConQue): Guardado {
  /** Cómo va el envío; lo que no entra se anota aparte, para que ninguna respuesta lo tape. */
  type Envio = Exclude<ComoVa['estado'], 'no-entra'>;
  const quieto = (plan: Salon | null): Envio => (plan ? 'guardado' : 'sin-armar');
  let va: Omit<ComoVa, 'estado'> & { readonly estado: Envio } = { plan: base.plan, version: base.version, savedAt: base.savedAt, estado: quieto(base.plan), falla: null, otra: null, mia: null };
  let noEntraPor: string | null = null;
  const comoVa = (): ComoVa => (noEntraPor === null || va.estado === 'choque' ? va : { ...va, estado: 'no-entra', falla: noEntraPor });
  let seVe = comoVa();
  /** El que BE tiene, por lo que se sabe. */
  let enBe = base.plan;
  let enDuda: Salon | null = null;
  let quitar: (() => void) | null = null;
  let viajando: Promise<void> | null = null;
  /** Alguien espera que termine: no se hace la pausa entre un envío y el que sigue. */
  let apuro = false;
  /** Lo propio que quedó a un lado, de a uno por choque. El último es `mia`: nada que se aparte tira lo que ya esperaba. */
  let aparte: readonly Salon[] = [];
  /** Lo último apartado todavía puede recibir un cambio que venía en camino del dibujo. */
  let reciente = false;
  const apartar = (plan: Salon): Salon => {
    aparte = [...(reciente ? aparte.slice(0, -1) : aparte), plan];
    reciente = true;
    return plan;
  };
  /** Saca el último; queda a mano el de antes, si había. */
  const sacar = (): Salon | null => {
    aparte = aparte.slice(0, -1);
    reciente = false;
    return aparte.at(-1) ?? null;
  };
  const oyen = new Set<() => void>();
  const poner = (mas: Partial<typeof va>) => {
    va = { ...va, ...mas };
    seVe = comoVa();
    for (const f of oyen) f();
  };
  const sucio = () => va.plan !== enBe;
  const alDia = () => va.estado === quieto(va.plan) && !sucio();
  const soltar = () => {
    quitar?.();
    quitar = null;
  };
  const enUnRato = () => {
    soltar();
    quitar = con.esperar(() => void mandar(), PAUSA_ANTES_DE_GUARDAR);
  };

  async function mandarTodo(): Promise<void> {
    poner({ estado: 'guardando', falla: null });
    while (sucio() && va.plan) {
      const este: Salon = enDuda ?? va.plan;
      let r = await con.mandar(va.version, este);
      if (r.tipo === 'incierto') r = await con.mandar(va.version, este);
      if (r.tipo === 'sin-sesion') return;
      if (r.tipo === 'incierto') {
        enDuda = este;
        return poner({ estado: 'falla', falla: NO_SE_SABE_SI_QUEDO });
      }
      if (r.tipo === 'quedo') {
        const eraLaDuda = enDuda !== null;
        enDuda = null;
        enBe = este;
        poner({ version: r.version, savedAt: r.savedAt });
        if (!sucio() || eraLaDuda || apuro) continue;
        poner({ estado: 'pendiente' });
        return enUnRato();
      }
      if (r.tipo === 'no') {
        // Lo que BE no acepta no quedó. Si mientras tanto cambió, sale lo que hay ahora.
        if (r.firme) enDuda = null;
        if (r.firme && este !== va.plan) continue;
        return poner({ estado: 'falla', falla: r.texto });
      }
      const otra = await con.leer();
      if (otra.tipo === 'sin-sesion') return;
      if (otra.tipo === 'no') return poner({ estado: 'falla', falla: NO_SE_PUDO_LEER_LA_OTRA });
      enDuda = null;
      if (otra.valor.plan && esElMismo(otra.valor.plan, este)) {
        enBe = este;
        poner({ version: otra.valor.version, savedAt: otra.valor.savedAt });
        continue;
      }
      return poner({ estado: 'choque', otra: otra.valor });
    }
    poner({ estado: quieto(va.plan) });
  }
  const mandar = (): Promise<void> => {
    soltar();
    viajando ??= mandarTodo().finally(() => {
      viajando = null;
    });
    return viajando;
  };

  return {
    ver: () => seVe,
    oir: (f) => {
      oyen.add(f);
      return () => void oyen.delete(f);
    },
    cambio: (plan) => {
      noEntraPor = null;
      // Con el choque sin resolver se puede seguir armando: se guarda cuando se elige.
      if (va.estado === 'choque' || va.estado === 'guardando') return poner({ plan });
      poner({ plan, estado: 'pendiente', falla: null });
      enUnRato();
    },
    noEntra: (texto) => {
      // Lo de antes sí se puede guardar: sigue su camino.
      noEntraPor = texto;
      poner({});
    },
    seAbrio: () => {
      if (noEntraPor === null) return;
      noEntraPor = null;
      poner({});
    },
    guardarYa: async () => {
      if (va.estado === 'choque') return false;
      if (sucio() || viajando) {
        apuro = true;
        await mandar().finally(() => {
          apuro = false;
        });
      } else if (va.estado !== quieto(va.plan)) poner({ estado: quieto(va.plan), falla: null });
      return noEntraPor === null && alDia();
    },
    verLaOtra: () => {
      if (!va.otra?.plan) return null;
      enBe = va.otra.plan;
      noEntraPor = null;
      reciente = false;
      poner({ plan: va.otra.plan, version: va.otra.version, savedAt: va.otra.savedAt, estado: 'guardado', falla: null, otra: null, mia: va.plan ? apartar(va.plan) : va.mia });
      return enBe;
    },
    dejarLaMia: () => {
      if (!va.otra) return;
      enBe = va.otra.plan;
      poner({ version: va.otra.version, savedAt: va.otra.savedAt, otra: null });
      void mandar();
    },
    volverALaMia: async () => {
      if (!va.mia || va.estado === 'choque') return null;
      if (sucio() || viajando) {
        apuro = true;
        await mandar().finally(() => {
          apuro = false;
        });
      }
      if (!va.mia || !alDia() || !va.plan) return null;
      noEntraPor = null;
      poner({ plan: va.mia, mia: sacar(), estado: 'choque', falla: null, otra: { version: va.version, savedAt: va.savedAt, plan: va.plan } });
      return va.plan;
    },
    seguirConEsta: () => poner({ mia: sacar() }),
    quedoAtras: (plan) => {
      if (va.estado !== 'choque') poner({ mia: apartar(plan) });
    },
    traer: (valor) => {
      if (!alDia() || viajando || noEntraPor !== null || numeroDe(valor.version) <= numeroDe(va.version)) return false;
      enBe = valor.plan;
      reciente = false;
      poner({ plan: valor.plan, version: valor.version, savedAt: valor.savedAt, estado: quieto(valor.plan) });
      return true;
    },
  };
}
