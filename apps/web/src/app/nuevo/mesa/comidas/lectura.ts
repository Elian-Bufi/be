/**
 * Lo que da el plan que se está armando, sin React (`test/nuevo-mesa-comidas-lectura.test.mjs`).
 *
 * El borrador pasa a la misma forma con la que se leen las plantillas (`plantillas/comidas/lectura.ts`), con la misma cuenta de BE. Lo
 * que cambia es que acá casi siempre falta algo: una comida todavía sin opciones, un alimento sin cantidad. Un plan a medias tiene que
 * servir igual, así que se suma lo que hay y se dice qué falta. Lo que falta nunca cuenta como cero.
 */
import { enumerarZonas, type ComposicionParaCalcular, type GrupoDeAlimento, type VersionDePlan } from '@be/domain';
import { fibraDeLaOpcion, itemsParaElTotal, nombreDeLaComida, nombreDelDiaTipo, totalDeLaOpcion, type Composiciones, type ItemParaElTotal } from '../../../pro/advisees/nutrition/rangos';
import { enEnteros, gruposDe, leerComida, leerDia, MACROS, nutrientesDe, queFaltaParaSumar, UNIDAD_DEL_NUTRIENTE, type AlimentosDelCatalogo, type ComidaLeida, type DiaLeido, type Nutriente, type OpcionLeida, type QueSeMira } from '../../plantillas/comidas/lectura';
import { estaAdaptada, porcionGuardada, type LoCitado } from './borrador';
import { laElegida, type Elegidas } from './elegidas';
import type { DeQueEs } from './cuidado';
import { nombreDeLaOpcion, type Dia, type Estructura } from './estructura';

/** Una opción, con lo que se ve de ella en la mesa. */
export interface OpcionDeLaMesa extends OpcionLeida {
  readonly adaptada: boolean;
  /** Cuánto pesa servida: «482 g», «350 g y 200 ml». `null` si a algo le falta la cantidad o va en unidades. */
  readonly peso: string | null;
  /** Todos los alimentos que lleva, no solo los del dibujo. */
  readonly lleva: readonly DeQueEs[];
  /** En gramos; `null` si no se sabe. */
  readonly fibra: number | null;
}
export interface ComidaDeLaMesa extends ComidaLeida {
  readonly opciones: readonly OpcionDeLaMesa[];
}
export interface DiaDeLaMesa extends DiaLeido {
  readonly comidas: readonly ComidaDeLaMesa[];
}

/** Los alimentos que hay que conocer para sacar las cuentas: los de cada opción y los que BE puso en las recetas. */
export function alimentosDelBorrador(e: Estructura, v: VersionDePlan | null): readonly string[] {
  const ids = new Set<string>();
  for (const o of e.flatMap((d) => d.meals.flatMap((m) => m.options))) {
    for (const it of o.items) ids.add(it.catalogItemId);
    if (o.recipeVersionId && o.items.length === 0) for (const it of porcionGuardada(v, o.optionId, o.recipeVersionId) ?? []) ids.add(it.catalogItemId);
  }
  return [...ids].sort();
}

export const composicionesDe = (ids: readonly string[], delCatalogo: AlimentosDelCatalogo): Composiciones =>
  new Map(
    ids.map((id): readonly [string, ComposicionParaCalcular | 'leyendo' | 'sin-composicion'] => {
      const a = delCatalogo(id);
      return [id, a === undefined ? 'leyendo' : a === null ? 'sin-composicion' : a.composition];
    }),
  );

function pesoDe(items: readonly ItemParaElTotal[] | null): string | null {
  if (!items || items.length === 0 || items.some((it) => !it.quantity || it.quantity.unit === 'unit' || !Number.isFinite(it.quantity.value))) return null;
  const en = (u: 'g' | 'ml'): string | null => {
    const suma = items.reduce((s, it) => (it.quantity!.unit === u ? s + it.quantity!.value : s), 0);
    return suma > 0 ? `${enEnteros(String(suma))}\u00a0${u}` : null;
  };
  return [en('g'), en('ml')].filter(Boolean).join(' y ') || null;
}

/** Un día del borrador, leído. `v` es lo último guardado: de ahí sale la porción de una receta que se guardó sin tocar. */
export function leerElDia(d: Dia, i: number, citado: LoCitado, composiciones: Composiciones, delCatalogo: AlimentosDelCatalogo, v: VersionDePlan | null): DiaDeLaMesa {
  const comidas = d.meals.map((m, j): ComidaDeLaMesa => {
    const opciones = m.options.map((o, k): OpcionDeLaMesa => {
      const receta = o.recipeVersionId ? (citado.recetas[o.recipeVersionId] ?? null) : null;
      const items = itemsParaElTotal(o, citado.nombres, (optionId, version) => porcionGuardada(v, optionId, version));
      const grupo = (id: string): GrupoDeAlimento | null => delCatalogo(id)?.foodGroup ?? null;
      const fibra = fibraDeLaOpcion(items, composiciones).exacto;
      return {
        clave: `d${i}-c${j}-o${k}`,
        nombre: nombreDeLaOpcion(o, k),
        alimentos: [],
        grupos: gruposDe((items ?? []).map((it) => ({ clave: it.catalogItemId, nombre: it.nombre, cantidad: it.quantity, grupo: grupo(it.catalogItemId) })), composiciones),
        total: totalDeLaOpcion(items, composiciones, receta?.name ?? null),
        receta: receta ? { recipeId: receta.recipeId, origin: receta.origin, nombre: receta.name } : null,
        adaptada: o.recipeVersionId !== undefined && estaAdaptada(o, v),
        peso: pesoDe(items),
        lleva: (items ?? []).map((it) => ({ name: it.nombre, group: grupo(it.catalogItemId) })),
        fibra: fibra === null ? null : Number(fibra),
      };
    });
    return { ...leerComida(`d${i}-c${j}`, nombreDeLaComida(m, j), m.prescriptionMode === 'EXCHANGE_PORTIONS', opciones), opciones };
  });
  return { ...leerDia(`d${i}`, nombreDelDiaTipo(d, i), comidas), comidas };
}

// ─── Lo que da el día, con lo que haya ───────────────────────────────────────────────────────

/** Lo que pone una comida de un nutriente: lo menos, lo más y lo de la opción con la que se dibuja. `null`: todavía nada que sumar. */
export interface Tramo {
  readonly menos: number;
  readonly mas: number;
  /** `null`: a la opción elegida le falta un dato, y las otras lo tienen. */
  readonly elegida: number | null;
}
export interface LoQueDa {
  readonly nutriente: Nutriente;
  readonly tramos: readonly (Tramo | null)[];
  /** Hasta cada comida, empezando en cero: lo menos, lo más y la línea. Lo que falta deja todo igual, y va marcado en `tramos`. */
  readonly menos: readonly number[];
  readonly mas: readonly number[];
  readonly linea: readonly number[];
  /** Si suma todas las comidas y todas sus opciones. */
  readonly entero: boolean;
  /** Si hay algo sumado. */
  readonly algo: boolean;
}
export const elTotal = (l: readonly number[]): number => l.at(-1) ?? 0;

const acumulado = (valores: readonly number[]): number[] => valores.reduce<number[]>((l, v) => [...l, l.at(-1)! + v], [0]);

export function loQueDa(dia: DiaDeLaMesa, i: number, elegidas: Elegidas, n: Nutriente): LoQueDa {
  const valor = (o: OpcionDeLaMesa | undefined): number | null => (o?.total[n].exacto == null ? null : Number(o.total[n].exacto));
  let entero = dia.comidas.length > 0;
  const tramos = dia.comidas.map((c, j): Tramo | null => {
    const valores = c.opciones.map(valor);
    const conDato = valores.filter((v) => v !== null);
    if (conDato.length === 0 || conDato.length < valores.length) entero = false;
    if (conDato.length === 0) return null;
    return { menos: Math.min(...conDato), mas: Math.max(...conDato), elegida: valor(c.opciones[laElegida(elegidas, { i, j })] ?? c.opciones[0]) };
  });
  return {
    nutriente: n,
    tramos,
    menos: acumulado(tramos.map((t) => t?.menos ?? 0)),
    mas: acumulado(tramos.map((t) => t?.mas ?? 0)),
    linea: acumulado(tramos.map((t) => t?.elegida ?? 0)),
    entero,
    algo: tramos.some((t) => t !== null),
  };
}

/** «1.397 a 2.374», o un solo número si da lo mismo. Sin la unidad. */
export function deCuantoACuanto(menos: number, mas: number): string {
  const [a, b] = [enEnteros(String(menos))!, enEnteros(String(mas))!];
  return a === b ? a : `${a}\u00a0a\u00a0${b}`;
}

/** Los gramos de fibra de un día, eligiendo lo que menos y lo que más tiene de cada comida; `null` si a algo le falta el dato. */
export function fibraDelDia(dia: DiaDeLaMesa): string | null {
  if (dia.comidas.length === 0 || dia.comidas.some((c) => c.opciones.length === 0 || c.opciones.some((o) => o.fibra === null))) return null;
  const suma = (f: (...v: number[]) => number): number => dia.comidas.reduce((s, c) => s + f(...c.opciones.map((o) => o.fibra!)), 0);
  return deCuantoACuanto(suma(Math.min), suma(Math.max));
}

// ─── Dicho ───────────────────────────────────────────────────────────────────────────────────

/** Lo primero que se lee del día. `cuanto` va destacado; `null` si todavía no hay nada que sumar. */
export interface ElDiaDicho {
  readonly antes: string;
  readonly cuanto: string | null;
  readonly despues: string;
  /** Qué falta para que cuente todo; `null` si cuenta todo. */
  readonly falta: string | null;
}

export function elDiaDicho(dia: DiaDeLaMesa, mira: QueSeMira, da: readonly LoQueDa[], conOtraElegida: boolean): ElDiaDicho {
  const [n] = nutrientesDe(mira === 'macros' ? 'kcal' : mira);
  const suyo = da.find((x) => x.nutriente === n)!;
  if (!suyo.algo) {
    const leyendo = dia.comidas.some((c) => c.opciones.some((o) => o.total[n].faltan.some((f) => f.motivo === 'LEYENDO')));
    if (leyendo) return { antes: 'Leyendo lo que trae cada alimento…', cuanto: null, despues: '', falta: null };
    return { antes: dia.comidas.length === 0 ? 'Este día todavía no tiene comidas.' : 'Todavía no hay nada que sumar.', cuanto: null, despues: '', falta: loQueFalta(dia, n) };
  }
  const que = mira === 'kcal' || mira === 'macros' ? '' : ` de ${MACROS.find((m) => m.nutriente === n)!.nombre.toLowerCase()}`;
  const [menos, mas] = [elTotal(suyo.menos), elTotal(suyo.mas)];
  const linea = conOtraElegida ? ' La línea, con la que marcaste en cada comida.' : ' La línea, con la primera de cada comida.';
  return {
    antes: suyo.entero ? 'Elija lo que elija,' : 'Con lo que hay,',
    cuanto: `${enEnteros(String(menos)) === enEnteros(String(mas)) ? '' : 'de\u00a0'}${deCuantoACuanto(menos, mas)}`,
    despues: `\u00a0${UNIDAD_DEL_NUTRIENTE[n]}${que}.${linea}`,
    falta: suyo.entero ? null : loQueFalta(dia, n),
  };
}

/** «Falta cargar merienda y cena.», y si a una opción le falta un dato, cuál. */
function loQueFalta(dia: DiaDeLaMesa, n: Nutriente): string | null {
  const sinCargar = (c: ComidaDeLaMesa): boolean => c.opciones.every((o) => o.total[n].faltan.some((f) => f.motivo === 'SIN_ALIMENTOS'));
  const vacias = dia.comidas.filter(sinCargar).map((c) => c.nombre.toLowerCase());
  const deLasDemas = dia.comidas
    .filter((c) => !sinCargar(c))
    .flatMap((c) => c.opciones.flatMap((o) => o.total[n].faltan.map((f) => ({ ...f, nombre: f.nombre || o.nombre }))))
    .filter((f) => f.motivo !== 'LEYENDO');
  return [vacias.length > 0 ? `Falta cargar ${enumerarZonas(vacias)}.` : '', deLasDemas.length > 0 ? queFaltaParaSumar(deLasDemas) : ''].filter(Boolean).join(' ') || null;
}

/** El objetivo de un nutriente frente a lo que da el día, para dibujar los cuatro en la misma escala: 1 es el objetivo. */
export interface EnLaRegla {
  readonly desde: number;
  readonly hasta: number;
  /** Dónde va la marca del objetivo; `null` si no hay. */
  readonly objetivo: number | null;
}
/** Dónde cae el objetivo en la regla, de 0 a 1, cuando nada lo pasa por mucho. */
const LUGAR_DEL_OBJETIVO = 0.7;

/**
 * Cada nutriente en su regla. Con objetivo, la marca queda en el mismo lugar en las cuatro: se ve de un vistazo cuál llega, cuál no y
 * por cuánto. Sin objetivo, cada una va de cero a lo más que da.
 */
export function enSuRegla(da: readonly LoQueDa[], objetivo: Readonly<Record<Nutriente, number | null>> | null): readonly EnLaRegla[] {
  if (!objetivo) return da.map((x) => ({ desde: elTotal(x.menos) / Math.max(1, elTotal(x.mas) * 1.1), hasta: elTotal(x.mas) / Math.max(1, elTotal(x.mas) * 1.1), objetivo: null }));
  const veces = da.map((x) => {
    const meta = objetivo[x.nutriente] ?? 0;
    return meta > 0 ? { desde: elTotal(x.menos) / meta, hasta: elTotal(x.mas) / meta } : null;
  });
  const escala = Math.max(1 / LUGAR_DEL_OBJETIVO, ...veces.map((v) => (v?.hasta ?? 0) * 1.03));
  return veces.map((v) => (v ? { desde: v.desde / escala, hasta: v.hasta / escala, objetivo: 1 / escala } : { desde: 0, hasta: 0, objetivo: null }));
}
