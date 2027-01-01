/**
 * Emparejar las opciones de cada comida, sin React (`test/nuevo-mesa-comidas-emparejar.test.mjs`): se achica o se agranda cada plato, de
 * a cuartos, para que dé parecido elija lo que elija. Se ve antes de aplicarlo, y es un solo paso para deshacer.
 * - **Todo el plato en la misma proporción:** no cambia qué lleva ni cuánto pesa una cosa contra la otra.
 * - **Lo que queda se puede servir:** los gramos van de a cinco, las medidas caseras de a cuartos y las unidades de a medias, también
 *   cuando la medida casera es la unidad: un huevo. Lo que da se cuenta con esas cantidades, y no con las justas; y cuánto cambió se dice por lo que quedó, no por lo que se buscaba.
 * - **Lo que no tiene todas sus cuentas queda como está,** y no entra en el promedio.
 * - **Hacia el objetivo, el cuarto de cada plato se elige mirando el día entero.** Redondeando cada uno por su lado, unos crecen y otros no:
 *   el día quedaba más disparejo que antes, o no cambiaba nada.
 */
import { cantidadDeLaMedida } from '@be/domain';
import type { Dia, Opcion } from './estructura';
import { enSuRegla, elTotal, type DiaDeLaMesa, type EnLaRegla, type LoQueDa } from './lectura';
import type { Nutriente } from '../../plantillas/comidas/lectura';

type Item = Opcion['items'][number];
export type HaciaDonde = 'objetivo' | 'promedio';

const [MENOS, MAS] = [0.5, 2.5];
const enPasosDe = (n: number, paso: number): number => Math.max(paso, Math.round(n / paso) * paso);
const sinRuido = (n: number): number => Math.round(n * 100) / 100;

/** Achicar nunca agranda, ni al revés: un cuarto de unidad no se puede servir por la mitad, y queda como está. */
const haciaAlla = (antes: number, despues: number, parte: number): number => (parte < 1 ? Math.min(antes, despues) : Math.max(antes, despues));

/** El alimento, con esa parte de lo que lleva. Con `1` vuelve como vino. */
export function enEsaParte(item: Item, parte: number): Item {
  const { quantity: q, householdMeasure: m } = item;
  if (!q || parte === 1) return item;
  if (m) {
    const casera = { ...m, count: sinRuido(haciaAlla(m.count, enPasosDe(m.count * parte, m.kind === 'UNIT' ? 0.5 : 0.25), parte)) };
    return { ...item, quantity: { ...q, value: cantidadDeLaMedida(casera) }, householdMeasure: casera };
  }
  const value = q.value * parte;
  return { ...item, quantity: { ...q, value: sinRuido(haciaAlla(q.value, q.unit === 'unit' ? enPasosDe(value, 0.5) : enPasosDe(value, value >= 20 ? 5 : 1), parte)) } };
}

export interface UnPlatoParejo {
  readonly j: number;
  readonly k: number;
  /** Qué parte de lo de ahora queda: 1 es igual. */
  readonly parte: number;
}
const lasKcal = (dia: DiaDeLaMesa, j: number): readonly (number | null)[] => (dia.comidas[j]?.opciones ?? []).map((o) => (o.total.energyKcal.exacto === null ? null : Number(o.total.energyKcal.exacto)));
const promedio = (l: readonly number[]): number => l.reduce((s, v) => s + v, 0) / l.length;
const conDato = (l: readonly (number | null)[]): number[] => l.filter((v): v is number => v !== null && v > 0);

/** Si hay algo para emparejar: una comida con más de una opción que se pueda contar. */
export const seEmpareja = (dia: DiaDeLaMesa): boolean => dia.comidas.some((_, j) => conDato(lasKcal(dia, j)).length > 1);

/** El objetivo se reparte entre las comidas como hoy pesa cada una: si a alguna no se le sabe nada, no se puede repartir. */
export const seReparteElObjetivo = (dia: DiaDeLaMesa, kcal: number | null): boolean => kcal !== null && kcal > 0 && dia.comidas.length > 0 && dia.comidas.every((_, j) => conDato(lasKcal(dia, j)).length > 0);

const entreTopes = (parte: number): number => Math.max(MENOS, Math.min(MAS, parte));

interface Plato {
  readonly k: number;
  readonly kcal: number;
  /** Las partes que puede tomar: el cuarto de abajo y el de arriba de la justa, o solo `1` si queda quieto. */
  readonly puede: readonly number[];
}
interface Reparto {
  readonly menos: number;
  readonly mas: number;
  /** Cuánto se apartan los platos de lo que le toca a su comida. */
  readonly lejos: number;
  readonly partes: readonly UnPlatoParejo[];
}

/** Las formas de redondear una comida que pueden convenir: para cada mínimo, la que da el máximo más bajo. */
function formasDe(j: number, platos: readonly Plato[], meta: number): readonly Reparto[] {
  const pisos = [...new Set(platos.flatMap((p) => p.puede.map((x) => x * p.kcal)))];
  return pisos.flatMap((piso): Reparto[] => {
    const partes = platos.map((p) => ({ j, k: p.k, kcal: p.kcal, parte: p.puede.find((x) => x * p.kcal >= piso) }));
    if (partes.some((p) => p.parte === undefined)) return [];
    const dan = partes.map((p) => p.parte! * p.kcal);
    return [{ menos: Math.min(...dan), mas: Math.max(...dan), lejos: dan.reduce((s, v) => s + Math.abs(v - meta), 0), partes: partes.map((p) => ({ j, k: p.k, parte: p.parte! })) }];
  });
}

/** El redondeo que deja el día más cerca del objetivo en el peor de los casos; entre los que dan casi lo mismo, el que menos mueve el peso de cada comida. */
function alObjetivoDelDia(comidas: readonly (readonly Reparto[])[], objetivo: number): readonly UnPlatoParejo[] {
  // De a diez calorías: los que dan casi lo mismo son uno solo, y no crecen sin fin.
  const enDieces = (n: number): number => Math.round(n / 10);
  let van: readonly Reparto[] = [{ menos: 0, mas: 0, lejos: 0, partes: [] }];
  for (const formas of comidas) {
    const juntos = new Map<string, Reparto>();
    for (const v of van) {
      for (const f of formas) {
        const suma = { menos: v.menos + f.menos, mas: v.mas + f.mas, lejos: v.lejos + f.lejos, partes: [...v.partes, ...f.partes] };
        const clave = `${enDieces(suma.menos)}-${enDieces(suma.mas)}`;
        const otro = juntos.get(clave);
        if (!otro || suma.lejos < otro.lejos) juntos.set(clave, suma);
      }
    }
    van = [...juntos.values()];
  }
  const peor = (r: Reparto): number => enDieces(Math.max(Math.abs(objetivo - r.menos), Math.abs(r.mas - objetivo)));
  return van.reduce((a, b) => (peor(b) < peor(a) || (peor(b) === peor(a) && b.lejos < a.lejos) ? b : a)).partes;
}

/** A qué parte de lo de ahora va cada plato. Los que `quietos` deja como están también cuentan en el promedio de su comida. */
export function lasPartes(dia: DiaDeLaMesa, hacia: HaciaDonde, objetivo: number | null, quietos: ReadonlySet<string>): readonly UnPlatoParejo[] {
  const medias = dia.comidas.map((_, j) => {
    const l = conDato(lasKcal(dia, j));
    return l.length > 0 ? promedio(l) : 0;
  });
  const delDia = medias.reduce((s, v) => s + v, 0);
  if (hacia === 'objetivo' && seReparteElObjetivo(dia, objetivo)) {
    const formas = dia.comidas.map((_, j) => {
      const meta = (objetivo! * medias[j]!) / delDia;
      const platos = lasKcal(dia, j).flatMap((kcal, k): Plato[] => {
        if (kcal === null || kcal <= 0) return [];
        const justa = entreTopes(meta / kcal) * 4;
        return [{ k, kcal, puede: quietos.has(`${j}-${k}`) ? [1] : [...new Set([Math.floor(justa + 1e-9) / 4, Math.ceil(justa - 1e-9) / 4])] }];
      });
      return formasDe(j, platos, meta);
    });
    return alObjetivoDelDia(formas, objetivo!);
  }
  return dia.comidas.flatMap((_, j) => {
    const meta = medias[j]!;
    return lasKcal(dia, j).flatMap((kcal, k) => {
      if (kcal === null || kcal <= 0) return [];
      const parte = quietos.has(`${j}-${k}`) ? 1 : entreTopes(Math.round((meta / kcal) * 4) / 4);
      return [{ j, k, parte }];
    });
  });
}

/** El día con cada plato en su parte. `items` son los de cada opción: los de una receta sin tocar los sabe el borrador. */
export function elDiaParejo(d: Dia, partes: readonly UnPlatoParejo[], items: (o: Opcion) => Opcion['items'] | null): Dia {
  const de = new Map(partes.filter((p) => p.parte !== 1).map((p) => [`${p.j}-${p.k}`, p.parte]));
  return {
    ...d,
    meals: d.meals.map((m, j) => ({
      ...m,
      options: m.options.map((o, k) => {
        const [parte, suyos] = [de.get(`${j}-${k}`), items(o)];
        return parte === undefined || !suyos ? o : { ...o, items: suyos.map((it) => enEsaParte(it, parte)) };
      }),
    })),
  };
}

const CUARTO: Readonly<Record<number, string>> = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' };
/** «¾», «1½», «2». */
export const enCuartos = (n: number): string => `${Math.floor(n) || ''}${CUARTO[n - Math.floor(n)] ?? ''}`;
/** «a la mitad», «a ¾ de ahora», «al doble», «a 1½ de ahora». */
export const queParte = (parte: number): string => (parte === 0.5 ? 'a la mitad' : parte === 2 ? 'al doble' : `a ${enCuartos(parte)} de lo de ahora`);

/** Cuánto cambió un plato, por las calorías que quedaron. `null`: quedó igual. */
export function cuantoCambio(antes: string | null, ahora: string | null): string | null {
  const [a, b] = [Number(antes), Number(ahora)];
  if (antes === null || ahora === null || !(a > 0) || a === b) return null;
  const parte = Math.round((b / a) * 4) / 4;
  return parte === 1 ? 'cambia apenas' : queParte(parte);
}

/** Lo que da y lo que daba, en la misma regla. */
export function enLaMismaRegla(ahora: readonly LoQueDa[], antes: readonly LoQueDa[], objetivo: Readonly<Record<Nutriente, number | null>> | null): readonly { readonly ahora: EnLaRegla; readonly antes: EnLaRegla }[] {
  if (objetivo) {
    const juntas = enSuRegla([...ahora, ...antes], objetivo);
    return ahora.map((_, n) => ({ ahora: juntas[n]!, antes: juntas[n + ahora.length]! }));
  }
  return ahora.map((x, n) => {
    const tope = Math.max(1, elTotal(x.mas), elTotal(antes[n]!.mas)) * 1.1;
    const va = (d: LoQueDa): EnLaRegla => ({ desde: elTotal(d.menos) / tope, hasta: elTotal(d.mas) / tope, objetivo: null });
    return { ahora: va(x), antes: va(antes[n]!) };
  });
}
