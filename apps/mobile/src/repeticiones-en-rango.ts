/**
 * DL-231 (decisión de Dirección del 2026-12-07) · tildar una serie cuyas repeticiones del plan son un rango («8 a 12»).
 *
 * Antes, tildarla con las repeticiones vacías pedía escribir un número. La regla de lo que se acepta no cambia (la misma
 * `serieAlTildar`); cambia cómo se pregunta:
 * - **Se pregunta «¿Cuántas hiciste?»** en un diálogo chico y centrado: un botón grande por cada valor del rango si son
 *   10 o menos (un toque y queda registrada), o un campo numérico si son más. «Cancelar» la deja sin tildar.
 * - **«No preguntar más»** se guarda por cuenta en este teléfono. Desde entonces, tildar una serie con rango anota el
 *   número menor (el 8 de «8 a 12»), que se puede corregir tocándolo. Se avisa una sola vez. Se vuelve a preguntar desde
 *   Perfil → Ajustes.
 * - Con las repeticiones escritas en la fila, no se pregunta: ya se sabe cuántas hizo.
 *
 * Lo elegido en el diálogo es de la persona (`PERSON`); el número menor anotado sin preguntar sale del plan (`PLAN`), y una
 * serie tildada sin escribir nada sigue siendo «como el plan» (`AS_PLANNED`): nadie le atribuye a la persona un número que
 * no dijo.
 *
 * Es lógica pura: el almacenamiento se inyecta (`repeticiones-en-el-telefono.ts` pone AsyncStorage).
 */
import type { ObjetivoDeSerie } from '@be/domain';
import type { AlmacenDeTexto } from './descanso-automatico';
import type { FilaEscrita } from './series-de-la-sesion';

/** Con un rango de hasta tantos valores, un botón por valor; con más, un campo numérico. */
export const MAXIMO_DE_OPCIONES_DEL_RANGO = 10;

export interface RangoDeRepeticiones {
  readonly min: number;
  readonly max: number;
}

/** Los textos del diálogo y del aviso, literales de la decisión de Dirección. */
export const TEXTOS_DEL_RANGO = {
  pregunta: '¿Cuántas hiciste?',
  delPlan: (rango: RangoDeRepeticiones) => `El plan dice de ${rango.min} a ${rango.max} repeticiones.`,
  opcion: (n: number) => `${n} ${n === 1 ? 'repetición' : 'repeticiones'}`,
  otraCantidad: 'Otra cantidad',
  campo: 'Repeticiones que hiciste',
  anotar: 'Anotar',
  faltaElNumero: 'Escribí cuántas repeticiones hiciste.',
  cancelar: 'Cancelar',
  noPreguntarMas: 'No preguntar más',
  avisoNoPreguntarMas: 'Listo. Desde ahora, al tildar una serie con rango se anota el número menor (por ejemplo, 8 en «8 a 12»). Lo podés cambiar tocando el número.',
  entendido: 'Entendido',
  // Perfil → Ajustes.
  ajuste: 'Preguntar cuántas repeticiones hiciste',
  ajusteDetalle: 'Al tildar una serie con un rango, como «8 a 12». Apagado, se anota el número menor.',
} as const;

/**
 * El rango de una fila que se tilda, si hay que resolver cuántas hizo: las repeticiones vacías y el plan de esa serie con
 * un rango de números enteros. `null` si no hay nada que preguntar (escribió las repeticiones, o el plan dice un número).
 */
export function rangoParaPreguntar(fila: Pick<FilaEscrita, 'repeticiones'>, objetivo: Pick<ObjetivoDeSerie, 'repetitions'> | null): RangoDeRepeticiones | null {
  if (fila.repeticiones.trim() !== '') return null;
  const r = objetivo?.repetitions;
  if (!r || !('min' in r)) return null;
  if (!Number.isInteger(r.min) || !Number.isInteger(r.max) || r.min < 0 || r.max < r.min) return null;
  return { min: r.min, max: r.max };
}

/** Un botón por cada valor del rango, si son 10 o menos; si no, `null` (va el campo numérico). */
export function opcionesDelRango(rango: RangoDeRepeticiones): readonly number[] | null {
  const cuantas = rango.max - rango.min + 1;
  if (cuantas > MAXIMO_DE_OPCIONES_DEL_RANGO) return null;
  return Array.from({ length: cuantas }, (_, i) => rango.min + i);
}

/** Qué pasa al tildar una serie con rango: se pregunta, o (con «No preguntar más») se anota el menor. */
export type AlTildarConRango = { readonly tipo: 'preguntar'; readonly rango: RangoDeRepeticiones; readonly opciones: readonly number[] | null } | { readonly tipo: 'anotar-el-menor'; readonly repeticiones: number };

export function alTildarConRango(rango: RangoDeRepeticiones, preguntar: boolean): AlTildarConRango {
  return preguntar ? { tipo: 'preguntar', rango, opciones: opcionesDelRango(rango) } : { tipo: 'anotar-el-menor', repeticiones: rango.min };
}

// ─── La preferencia, por cuenta en este teléfono ────────────────────────────────────────────────

export interface PreferenciaDelRango {
  /** Si se pregunta «¿Cuántas hiciste?» al tildar una serie con rango. */
  readonly preguntar: boolean;
  /** Si ya se mostró el aviso de «No preguntar más»: va una sola vez. */
  readonly avisoMostrado: boolean;
}

/** De fábrica, se pregunta. */
export const PREFERENCIA_DE_FABRICA: PreferenciaDelRango = { preguntar: true, avisoMostrado: false };

export const claveDeLaPreferencia = (cuenta: string): string => `be:repeticiones-en-rango:${cuenta}`;

/** Lo guardado, si tiene la forma; lo que falte o no sirva, de fábrica. */
export function preferenciaDe(texto: string | null): PreferenciaDelRango {
  if (!texto) return PREFERENCIA_DE_FABRICA;
  try {
    const p = JSON.parse(texto) as Partial<Record<keyof PreferenciaDelRango, unknown>>;
    return {
      preguntar: typeof p.preguntar === 'boolean' ? p.preguntar : PREFERENCIA_DE_FABRICA.preguntar,
      avisoMostrado: typeof p.avisoMostrado === 'boolean' ? p.avisoMostrado : PREFERENCIA_DE_FABRICA.avisoMostrado,
    };
  } catch {
    return PREFERENCIA_DE_FABRICA;
  }
}

export interface PreferenciasDelRango {
  /** La de la cuenta, si ya se leyó; `null` mientras no. Mientras no se sepa, se pregunta. */
  actual(cuenta: string): PreferenciaDelRango | null;
  leer(cuenta: string): Promise<PreferenciaDelRango>;
  /** «No preguntar más». Devuelve si hay que mostrar el aviso (la primera vez de esa cuenta). */
  noPreguntarMas(cuenta: string): Promise<{ readonly mostrarAviso: boolean }>;
  /** Desde Perfil: volver a preguntar, o dejar de hacerlo. */
  cambiar(cuenta: string, preguntar: boolean): Promise<boolean>;
  suscribir(alCambiar: () => void): () => void;
}

export function crearPreferenciasDelRango(almacen: AlmacenDeTexto): PreferenciasDelRango {
  const leidas = new Map<string, PreferenciaDelRango>();
  const oyentes = new Set<() => void>();
  const fijar = (cuenta: string, p: PreferenciaDelRango) => {
    leidas.set(cuenta, p);
    for (const o of oyentes) o();
  };
  /** Guarda en el teléfono; si no se puede, la preferencia vale igual mientras la app siga abierta. */
  const guardar = async (cuenta: string, p: PreferenciaDelRango): Promise<boolean> => {
    fijar(cuenta, p);
    try {
      await almacen.setItem(claveDeLaPreferencia(cuenta), JSON.stringify(p));
      return true;
    } catch {
      return false;
    }
  };
  /** Lo guardado de la cuenta, leído una vez; mientras se lee, quien llega espera la misma lectura. */
  const leyendo = new Map<string, Promise<PreferenciaDelRango>>();
  const leer = (cuenta: string): Promise<PreferenciaDelRango> => {
    const ya = leidas.get(cuenta);
    if (ya) return Promise.resolve(ya);
    const enCurso = leyendo.get(cuenta);
    if (enCurso) return enCurso;
    const lectura = (async () => {
      let p = PREFERENCIA_DE_FABRICA;
      try {
        p = preferenciaDe(await almacen.getItem(claveDeLaPreferencia(cuenta)));
      } catch {
        p = PREFERENCIA_DE_FABRICA;
      }
      // Un cambio hecho mientras se leía no se pisa.
      const mientras = leidas.get(cuenta);
      if (mientras) return mientras;
      fijar(cuenta, p);
      return p;
    })().finally(() => leyendo.delete(cuenta));
    leyendo.set(cuenta, lectura);
    return lectura;
  };
  return {
    actual: (cuenta) => leidas.get(cuenta) ?? null,
    leer,
    // Revisión del PR 378: los cambios esperan lo guardado, así no pisan si el aviso ya se mostró.
    async noPreguntarMas(cuenta) {
      const antes = await leer(cuenta);
      await guardar(cuenta, { preguntar: false, avisoMostrado: true });
      return { mostrarAviso: !antes.avisoMostrado };
    },
    async cambiar(cuenta, preguntar) {
      const antes = await leer(cuenta);
      return guardar(cuenta, { ...antes, preguntar });
    },
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => {
        oyentes.delete(alCambiar);
      };
    },
  };
}
