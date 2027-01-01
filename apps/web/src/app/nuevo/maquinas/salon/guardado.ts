/**
 * Cómo se guarda el salón en BE, sin React ni la API (`test/salon.test.mjs`).
 * - Se guarda solo, un rato después del último cambio, y de a un envío por vez: lo que se cambia mientras viaja sale después.
 * - Nada se pierde en el camino: si no se pudo, lo armado sigue acá y se reintenta. Si no se sabe si quedó, primero se vuelve a mandar
 *   eso mismo, que no cambia nada si ya estaba; con otra cosa, BE vería un choque con uno mismo.
 * - Si otra persona guardó antes, no se pisa: se trae el suyo y se elige con cuál seguir.
 */
import type { Salon, SalonGuardado } from '@be/domain';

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
  /** `no-entra`: lo que se hizo no se puede guardar así, y reintentar no cambia nada. */
  readonly estado: 'guardado' | 'pendiente' | 'guardando' | 'falla' | 'no-entra' | 'choque';
  readonly falla: string | null;
  /** La que guardó otra persona, mientras se elige. */
  readonly otra: SalonGuardado | null;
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

/** «v3» es más nueva que «v2»; «v0» es sin armar. */
const numeroDe = (version: string): number => Number(version.replace(/^\D+/, '')) || 0;

export interface Guardado {
  readonly ver: () => ComoVa;
  readonly oir: (f: () => void) => () => void;
  readonly cambio: (plan: Salon) => void;
  readonly noEntra: (texto: string) => void;
  /** Guarda ya, sin la pausa. `true` si al terminar está todo guardado. */
  readonly guardarYa: () => Promise<boolean>;
  readonly verLaOtra: () => Salon | null;
  readonly dejarLaMia: () => void;
  /** Lo que se volvió a leer de BE. `true` si es más nuevo y no había nada propio sin guardar: pasa a ser el que se ve. */
  readonly traer: (valor: SalonGuardado) => boolean;
}

export function guardadoDelSalon(base: SalonGuardado, con: ConQue): Guardado {
  let va: ComoVa = { plan: base.plan, version: base.version, savedAt: base.savedAt, estado: 'guardado', falla: null, otra: null };
  /** El que BE tiene, por lo que se sabe. */
  let enBe = base.plan;
  let enDuda: Salon | null = null;
  let quitar: (() => void) | null = null;
  let viajando: Promise<void> | null = null;
  /** Alguien espera que termine: no se hace la pausa entre un envío y el que sigue. */
  let apuro = false;
  const oyen = new Set<() => void>();
  const poner = (mas: Partial<ComoVa>) => {
    va = { ...va, ...mas };
    for (const f of oyen) f();
  };
  const sucio = () => va.plan !== enBe;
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
        // Si BE no acepta lo que estaba en duda, no quedó: sale lo que hay ahora.
        if (r.firme && enDuda && enDuda !== va.plan) {
          enDuda = null;
          continue;
        }
        if (r.firme) enDuda = null;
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
    poner({ estado: 'guardado' });
  }
  const mandar = (): Promise<void> => {
    soltar();
    viajando ??= mandarTodo().finally(() => {
      viajando = null;
    });
    return viajando;
  };

  return {
    ver: () => va,
    oir: (f) => {
      oyen.add(f);
      return () => void oyen.delete(f);
    },
    cambio: (plan) => {
      // Con el choque sin resolver se puede seguir armando: se guarda cuando se elige.
      if (va.estado === 'choque' || va.estado === 'guardando') return poner({ plan });
      poner({ plan, estado: 'pendiente', falla: null });
      enUnRato();
    },
    noEntra: (texto) => {
      soltar();
      poner({ estado: 'no-entra', falla: texto });
    },
    guardarYa: async () => {
      if (va.estado === 'choque' || va.estado === 'no-entra') return false;
      if (sucio() || viajando) {
        apuro = true;
        await mandar().finally(() => {
          apuro = false;
        });
      } else if (va.estado !== 'guardado') poner({ estado: 'guardado', falla: null });
      return va.estado === 'guardado' && !sucio();
    },
    verLaOtra: () => {
      if (!va.otra?.plan) return null;
      enBe = va.otra.plan;
      poner({ plan: va.otra.plan, version: va.otra.version, savedAt: va.otra.savedAt, estado: 'guardado', falla: null, otra: null });
      return enBe;
    },
    dejarLaMia: () => {
      if (!va.otra) return;
      enBe = va.otra.plan;
      poner({ version: va.otra.version, savedAt: va.otra.savedAt, otra: null });
      void mandar();
    },
    traer: (valor) => {
      if (sucio() || viajando || va.estado !== 'guardado' || numeroDe(valor.version) <= numeroDe(va.version)) return false;
      enBe = valor.plan;
      poner({ plan: valor.plan, version: valor.version, savedAt: valor.savedAt });
      return true;
    },
  };
}
