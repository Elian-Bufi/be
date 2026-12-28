/**
 * Los platos que se pueden traer a una comida, sin React (`test/nuevo-mesa-comidas-candidatos.test.mjs`): una receta, uno de otra comida
 * del plan o los de una comida habitual. Todos con la misma forma, para verlos y compararlos igual.
 *
 * **Los parecidos** son los que se pueden poner en lugar de otro sin que el día cambie mucho: casi las mismas calorías y un reparto
 * cercano. BE los ordena y dice en qué cambian; elige el profesional. Lo que lleva algo que la persona no puede o no come queda afuera,
 * y se cuenta.
 */
import { nombreNormalizadoDePlantilla, numero, tipoDeComidaPorElNombre, type ComidaHabitual, type GrupoDeAlimento, type TipoDeComidaDeReceta } from '@be/domain';
import { copiaDesdeOtraComida, opcionesDeLaHabitual } from '../../../pro/advisees/nutrition/opcion-de-otra-comida';
import { MACROS, type Nutriente } from '../../plantillas/comidas/lectura';
import type { UnaReceta } from '../../recetas/lectura';
import type { LoCitado } from './borrador';
import { queCuidar, queNoSeSabe, type DeQueEs, type LoQueSeCuida } from './cuidado';
import { laComida, type Estructura, type LugarDeLaComida, type Opcion } from './estructura';
import type { DiaDeLaMesa, OpcionDeLaMesa } from './lectura';
import { esElMismoPlato } from './plato';

/** Lo que pone un plato; `null`: no se sabe, y nunca es cero. */
export type Trae = Readonly<Record<Nutriente, number | null>>;

export interface Candidato {
  readonly clave: string;
  readonly nombre: string;
  /** De dónde sale: «Almuerzo, Descanso», «Tuya». */
  readonly de: string | null;
  /** Como entra al plan. */
  readonly opcion: Opcion;
  readonly trae: Trae;
  readonly lleva: readonly DeQueEs[];
  readonly grupos: readonly (GrupoDeAlimento | null)[];
  /** Para su foto. */
  readonly recipeId: string | null;
  /** Lo que el plan necesita saber para nombrarlo. */
  readonly cita: Partial<LoCitado>;
}

export type GrupoDe = (catalogItemId: string) => GrupoDeAlimento | null;

// ─── Una receta ──────────────────────────────────────────────────────────────────────────────

/** Si la receta dice que es para esa comida. */
export function esPara(r: { readonly receta: { readonly mealTypes: readonly TipoDeComidaDeReceta[] } }, comida: string): boolean {
  const tipo = tipoDeComidaPorElNombre(comida);
  return tipo !== null && r.receta.mealTypes.includes(tipo);
}
/** Si se sabe que es para otro momento del día. Sin saberlo, no: puede servir. */
export function esDeOtroMomento(tipos: readonly TipoDeComidaDeReceta[], comida: string): boolean {
  const tipo = tipoDeComidaPorElNombre(comida);
  return tipo !== null && tipos.length > 0 && !tipos.includes(tipo);
}

export function deUnaReceta({ receta: r, de }: UnaReceta, grupoDe: GrupoDe): Candidato {
  const { recipeId, recipeVersionId, versionNumber, name, servings, origin } = r;
  const { perServing } = r.calculation;
  const valor = (n: Nutriente): number | null => (perServing[n].value === null ? null : Number(perServing[n].value));
  return {
    clave: `receta-${recipeVersionId}`,
    nombre: name,
    de: de === 'TUYA' ? 'Tuya' : null,
    opcion: { label: name, items: [], recipeVersionId },
    trae: { energyKcal: valor('energyKcal'), proteinG: valor('proteinG'), carbohydrateG: valor('carbohydrateG'), fatG: valor('fatG') },
    lleva: r.ingredients.map((x) => ({ name: x.name, group: grupoDe(x.catalogItemId) })),
    grupos: [],
    recipeId,
    cita: { recetas: { [recipeVersionId]: { recipeId, recipeVersionId, versionNumber, name, servings, origin } } },
  };
}

// ─── Uno de otra comida ──────────────────────────────────────────────────────────────────────

export function loQueTrae(o: Pick<OpcionDeLaMesa, 'total'>): Trae {
  const valor = (n: Nutriente): number | null => (o.total[n].exacto === null ? null : Number(o.total[n].exacto));
  return { energyKcal: valor('energyKcal'), proteinG: valor('proteinG'), carbohydrateG: valor('carbohydrateG'), fatG: valor('fatG') };
}

/** De un plato, de qué comida es: para no proponer una cena en un desayuno. */
export const losDelMomento = (platos: readonly Candidato[], comida: string): readonly Candidato[] =>
  platos.filter((c) => {
    const suyo = tipoDeComidaPorElNombre(c.de?.split(',')[0] ?? '');
    return suyo === null || !esDeOtroMomento([suyo], comida);
  });

/**
 * Los platos de las demás comidas de todos los días, cada uno una vez: los días se arman copiando otro, y el mismo desayuno suele estar
 * en varios. Los que todavía no tienen nada no van.
 */
export function deLasOtrasComidas(e: Estructura, dias: readonly DiaDeLaMesa[], en: LugarDeLaComida): readonly Candidato[] {
  const vistos: { readonly opcion: Opcion; candidato: Candidato; donde: string; mas: number }[] = [];
  dias.forEach((d, i) =>
    d.comidas.forEach((c, j) => {
      if (i === en.i && j === en.j) return;
      c.opciones.forEach((leida, k) => {
        const o = e[i]?.meals[j]?.options[k];
        if (!o || (o.items.length === 0 && !o.recipeVersionId)) return;
        const igual = vistos.find((x) => esElMismoPlato(x.opcion, o));
        if (igual) {
          igual.mas += 1;
          return;
        }
        vistos.push({
          opcion: o,
          donde: dias.length > 1 ? `${c.nombre}, ${d.nombre}` : c.nombre,
          mas: 0,
          candidato: { clave: `otra-${i}-${j}-${k}`, nombre: leida.nombre, de: null, opcion: copiaDesdeOtraComida(o, k), trae: loQueTrae(leida), lleva: leida.lleva, grupos: leida.grupos, recipeId: leida.receta?.recipeId ?? null, cita: {} },
        });
      });
    }),
  );
  return vistos.map(({ candidato, donde, mas }) => ({ ...candidato, de: mas === 0 ? donde : `${donde} y ${numero(mas)} más` }));
}

/** Si la comida ya lo tiene, con el mismo nombre y lo mismo adentro. */
export const yaEsta = (e: Estructura, en: LugarDeLaComida, o: Opcion): boolean =>
  (laComida(e, en)?.options ?? []).some((x) => (o.recipeVersionId && o.items.length === 0 ? x.recipeVersionId === o.recipeVersionId : esElMismoPlato(x, o)));

// ─── Una comida habitual ─────────────────────────────────────────────────────────────────────

export interface LoQueEntra {
  readonly platos: readonly Opcion[];
  readonly nombres: Readonly<Record<string, string>>;
  /** Cuántos alimentos ya no están en el catálogo: no pasan. BE no dice cuáles eran. */
  readonly retirados: number;
  /** Los platos que por eso se quedaron sin nada, y tampoco entran. */
  readonly sinNada: number;
  /** Los platos que no entran, porque la comida llega a su tope. */
  readonly quedanAfuera: number;
}
/** Un nombre que no dice qué es: «Opción 2». */
const SIN_NOMBRE_PROPIO = /^(opción \d+)?$/i;

/**
 * Qué entra de una comida habitual en una comida del plan, con lugar para `libres` platos. Cada plato con su nombre, que es el que lee
 * la persona; el de la habitual, solo si no tiene uno.
 */
export function deUnaHabitual(h: Pick<ComidaHabitual, 'name' | 'structure' | 'items'>, libres: number): LoQueEntra {
  // Un alimento retirado no viene en `items`.
  const sigue = (id: string): boolean => h.items[id]?.available === true;
  const conAlgo = h.structure.options.filter((o) => o.items.length > 0);
  // Guardada sin cantidades, la medida casera que haya quedado no dice nada.
  const sinMedidaSuelta = ({ householdMeasure, ...it }: Opcion['items'][number]) => (it.quantity && householdMeasure ? { ...it, householdMeasure } : it);
  const conLoQueHay = { name: h.name, structure: { options: conAlgo.map((o) => ({ ...o, items: o.items.filter((it) => sigue(it.catalogItemId)).map(sinMedidaSuelta) })).filter((o) => o.items.length > 0) } };
  const { opciones, quedanAfuera } = opcionesDeLaHabitual(conLoQueHay, libres);
  const suyos = conLoQueHay.structure.options.map((o) => o.label.trim());
  return {
    platos: opciones.map((o, k) => (SIN_NOMBRE_PROPIO.test(suyos[k] ?? '') ? o : { ...o, label: suyos[k]! })),
    nombres: Object.fromEntries(Object.entries(h.items).map(([id, x]) => [id, x.name])),
    retirados: new Set(conAlgo.flatMap((o) => o.items.map((it) => it.catalogItemId)).filter((id) => !sigue(id))).size,
    sinNada: conAlgo.length - conLoQueHay.structure.options.length,
    quedanAfuera,
  };
}

/** «un alimento ya no está en el catálogo, y una opción queda afuera»; `null`: está todo. */
export function loQueYaNoEsta({ retirados, sinNada }: Pick<LoQueEntra, 'retirados' | 'sinNada'>): string | null {
  if (retirados === 0) return null;
  const cuales = retirados === 1 ? 'un alimento ya no está en el catálogo' : `${numero(retirados)} alimentos ya no están en el catálogo`;
  return sinNada === 0 ? cuales : `${cuales}, y ${sinNada === 1 ? 'una opción queda' : `${numero(sinNada)} opciones quedan`} afuera`;
}

// ─── Los parecidos ───────────────────────────────────────────────────────────────────────────

const KCAL_POR_GRAMO = { proteinG: 4, carbohydrateG: 4, fatG: 9 } as const;
/** Hasta cuánto se pueden correr las calorías: un quinto, y nunca menos de esto (en una colación, un quinto no es nada). */
const PARTE_DE_LAS_CALORIAS = 0.2;
const CALORIAS_AL_MENOS = 60;
/** Hasta cuánto puede cambiar el reparto, en la parte de las calorías que pasa de un macronutriente a otro. */
const PARTE_DEL_REPARTO = 0.6;
export const SE_OFRECEN = 9;

export interface Parecido {
  readonly candidato: Candidato;
  /** Lo que cambia al ponerlo: positivo es más. */
  readonly cambia: Readonly<Record<Nutriente, number>>;
}

function comparar(antes: Trae, c: Candidato): (Parecido & { readonly lejos: number }) | null {
  const cambia: Record<Nutriente, number> = { energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 };
  for (const n of ['energyKcal', 'proteinG', 'carbohydrateG', 'fatG'] as const) {
    const [a, b] = [antes[n], c.trae[n]];
    if (a === null || b === null) return null;
    cambia[n] = b - a;
  }
  const kcal = Math.max(1, antes.energyKcal!);
  if (Math.abs(cambia.energyKcal) > Math.max(CALORIAS_AL_MENOS, kcal * PARTE_DE_LAS_CALORIAS)) return null;
  const reparto = MACROS.reduce((s, m) => s + Math.abs(cambia[m.nutriente]) * KCAL_POR_GRAMO[m.nutriente], 0) / kcal;
  if (reparto > PARTE_DEL_REPARTO) return null;
  return { candidato: c, cambia, lejos: Math.abs(cambia.energyKcal) / kcal + reparto };
}

export interface LosParecidos {
  readonly parecidos: readonly Parecido[];
  /** Los que se parecían y llevan algo que no puede o no come. */
  readonly noVan: number;
  /** Los que se parecían y no se sabe si llevan algo de eso. */
  readonly sinSaber: number;
}
/** Los que se acercan, sin mirar qué llevan. */
export const losCercanos = (antes: Trae, candidatos: readonly Candidato[]): readonly Candidato[] => candidatos.filter((c) => comparar(antes, c) !== null);

/** Los que más se parecen, del más cercano al más lejano. `antes` tiene que traer los cuatro datos. */
export function losParecidos(antes: Trae, candidatos: readonly Candidato[], cuidar: LoQueSeCuida): LosParecidos {
  const cerca = candidatos
    .map((c) => comparar(antes, c))
    .filter((x) => x !== null)
    .sort((a, b) => a.lejos - b.lejos);
  // Una receta del plan y la misma del Recetario son un solo plato; lo mismo, dos con el mismo nombre. Primero se separan las que no
  // van: una ensalada con pollo no tapa a la que se llama igual y lleva garbanzos.
  const vistos = new Set<string>();
  const unaVez = (l: typeof cerca) =>
    l.filter(({ candidato: c }) => {
      const clave = nombreNormalizadoDePlantilla(c.nombre);
      return vistos.has(clave) ? false : vistos.add(clave) !== null;
    });
  const lleva = ({ candidato: c }: (typeof cerca)[number]) => (queCuidar(c.lleva, cuidar) !== null ? 'algo' : queNoSeSabe(c.lleva, cuidar) !== null ? 'no-se-sabe' : 'nada');
  const van = unaVez(cerca.filter((x) => lleva(x) === 'nada'));
  const noVan = unaVez(cerca.filter((x) => lleva(x) === 'algo')).length;
  return { parecidos: van.slice(0, SE_OFRECEN).map(({ candidato, cambia }) => ({ candidato, cambia })), noVan, sinSaber: unaVez(cerca.filter((x) => lleva(x) === 'no-se-sabe')).length };
}

/** Desde cuánto se nombra: menos que esto no se nota en el plato. */
const SE_NOMBRA = { energyKcal: 10, proteinG: 3, carbohydrateG: 3, fatG: 3 } as const;

/** «35 kcal más, 6 g menos de grasas»: las calorías y los dos macronutrientes que más cambian. */
export function enQueCambia(cambia: Parecido['cambia']): string {
  const masOMenos = (v: number): string => (v > 0 ? 'más' : 'menos');
  const redondo = (v: number): number => Math.round(Math.abs(v));
  const macros = MACROS.filter((m) => redondo(cambia[m.nutriente]) >= SE_NOMBRA[m.nutriente])
    .sort((a, b) => Math.abs(cambia[b.nutriente]) * KCAL_POR_GRAMO[b.nutriente] - Math.abs(cambia[a.nutriente]) * KCAL_POR_GRAMO[a.nutriente])
    .slice(0, 2)
    .map((m) => `${redondo(cambia[m.nutriente])}\u00a0g ${masOMenos(cambia[m.nutriente])} de ${m.nombre.toLowerCase()}`);
  const kcal = redondo(cambia.energyKcal) >= SE_NOMBRA.energyKcal ? [`${numero(redondo(cambia.energyKcal), 0)}\u00a0kcal ${masOMenos(cambia.energyKcal)}`] : [];
  const dichos = [...kcal, ...macros];
  return dichos.length === 0 ? 'Da casi lo mismo' : dichos.join(', ');
}
