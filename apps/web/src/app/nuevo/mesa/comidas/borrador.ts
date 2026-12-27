/**
 * La versión que da la API, en la forma en que se edita y se vuelve a mandar, sin React. Es la misma lectura que hace el editor
 * anterior (`editor.tsx`): el mismo cambio tiene que terminar en el mismo pedido (`test/nuevo-mesa-comidas-guardado.test.mjs`).
 */
import {
  avisoDeLoQueNoDejaGuardar,
  estructuraNutricionalComoEntrada,
  loQueNoDejaGuardar,
  lugarDelProblema,
  PROBLEMA_DEL_EDITOR,
  ubicacionDelProblema,
  type RecetaDeOpcionDelProfesional,
  type VersionDePlan,
} from '@be/domain';
import { eleccionAlActivar, fechaQueResulta, type EleccionDeLaProxima } from '../../../../lib/cuando-la-revisas';
import type { CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import { adaptadaEnPantalla } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import { TEXTO_DE_LO_INCOMPLETO } from '../../../pro/advisees/revisar-el-plan';
import { AVISO_DE_LOS_TOPES, esUnTope, TEXTO_DE_LOS_TOPES, topesPasadosDeNutricion } from '../../../pro/advisees/topes-del-plan';
import { nombreDeLaOpcion, type Estructura, type LugarDeLaOpcion, type Opcion } from './estructura';

type OpcionGuardada = VersionDePlan['dayTypes'][number]['meals'][number]['options'][number];

/** Una opción de receta vuelve con su versión y con sus ítems, que se editan para la persona. */
export const aEntrada = (v: VersionDePlan): Estructura =>
  estructuraNutricionalComoEntrada(v).dayTypes.map((d, i) => ({
    ...d,
    meals: d.meals.map((m, j) => ({
      ...m,
      options: m.options.map((o, k) => {
        const receta = v.dayTypes[i]?.meals[j]?.options[k]?.recipe;
        return receta ? { ...o, recipeVersionId: receta.recipeVersionId } : o;
      }),
    })),
  }));

/** Lo que quedó guardado, en la forma en que se compara con lo que mandó esta pantalla. */
export const cuerpoGuardado = (v: VersionDePlan): CuerpoDelGuardado => ({ estructura: aEntrada(v), proximaRevision: v.nextReviewAt, objetivo: v.objectiveVersionId });

/** Lo elegido al activar, si sigue siendo lo del borrador. Si la fecha cambió en otra pestaña, manda la del borrador: es con la que se activa. */
export function laFechaQueRige(elegida: EleccionDeLaProxima, delBorrador: string | null, hoy: string): EleccionDeLaProxima {
  const fecha = fechaQueResulta(elegida, hoy);
  return fecha === undefined || fecha === (delBorrador || null) ? elegida : eleccionAlActivar(delBorrador);
}

// ─── Lo que la estructura no dice sola ───────────────────────────────────────────────────────

/** La receta de una opción, sin si está adaptada: eso es de cada opción y no de la receta. */
export type RecetaCitada = Omit<RecetaDeOpcionDelProfesional, 'adapted'>;

/**
 * Los nombres de los alimentos y las recetas que cita el plan, por su identificador. Se van sumando: una opción quitada y
 * recuperada con deshacer los sigue necesitando.
 */
export interface LoCitado {
  readonly nombres: Readonly<Record<string, string>>;
  readonly recetas: Readonly<Record<string, RecetaCitada>>;
}
export const NADA_CITADO: LoCitado = { nombres: {}, recetas: {} };

export function conLoCitadoPor(antes: LoCitado, v: Pick<VersionDePlan, 'dayTypes'>): LoCitado {
  const nombres: Record<string, string> = { ...antes.nombres };
  const recetas: Record<string, RecetaCitada> = { ...antes.recetas };
  for (const o of v.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options))) {
    for (const it of o.items) nombres[it.catalogItemId] = it.name;
    if (o.recipe) {
      const { adapted: _adaptada, ...receta } = o.recipe;
      recetas[receta.recipeVersionId] = receta;
    }
  }
  return { nombres, recetas };
}

function opcionGuardada(v: VersionDePlan | null, optionId: string | undefined): OpcionGuardada | null {
  if (!v || !optionId) return null;
  for (const d of v.dayTypes) for (const m of d.meals) for (const o of m.options) if (o.optionId === optionId) return o;
  return null;
}

/** La porción que armó BE para una opción de receta, si lo guardado es esa misma versión y sin adaptar. */
export function porcionGuardada(v: VersionDePlan | null, optionId: string | undefined, recipeVersionId: string): OpcionGuardada['items'] | null {
  const o = opcionGuardada(v, optionId);
  return o?.recipe?.recipeVersionId === recipeVersionId && !o.recipe.adapted ? o.items : null;
}

/** Si lo que lleva ya no es la porción de su receta. */
export const estaAdaptada = (o: Opcion, v: VersionDePlan | null): boolean => adaptadaEnPantalla(o, opcionGuardada(v, o.optionId));

// ─── Lo que no deja guardar ──────────────────────────────────────────────────────────────────

const PROBLEMA: Readonly<Record<string, string>> = {
  [PROBLEMA_DEL_EDITOR.faltaElNombre]: 'falta el nombre',
  [PROBLEMA_DEL_EDITOR.cantidadIlegible]: 'la cantidad no se entiende',
  CATALOG_REFERENCE_INVALID: 'ya no está disponible en el catálogo',
  PREPARATION_STATE_REQUIRED: 'falta decir si va crudo o cocido',
  EXCHANGE_MODE_NOT_AVAILABLE: 'los intercambios todavía no se pueden usar',
  DUPLICATE_NODE_ID: 'está repetido',
  DAY_TYPE_REQUIRED: 'le falta al menos un día',
  MEAL_REQUIRED: 'le falta al menos una comida',
  MEAL_OPTION_REQUIRED: 'le falta al menos una opción',
  OPTION_ITEM_REQUIRED: 'todavía no tiene alimentos',
  ...TEXTO_DE_LO_INCOMPLETO,
  ...TEXTO_DE_LOS_TOPES,
};

export interface Problema {
  readonly code: string;
  readonly path: string;
}
export const loQueNoDejaGuardarla = (e: Estructura): readonly Problema[] => [...loQueNoDejaGuardar(e), ...topesPasadosDeNutricion(e)];
export const avisoDeLosProblemas = (p: readonly Problema[]): string => (p.some((x) => esUnTope(x.code)) ? AVISO_DE_LOS_TOPES : avisoDeLoQueNoDejaGuardar(p as Parameters<typeof avisoDeLoQueNoDejaGuardar>[0]));

export interface ProblemaDicho {
  readonly clave: string;
  /** «Todos los días, Almuerzo, Tarta de verdura». */
  readonly donde: string;
  readonly que: string;
  /** Qué día hay que abrir para verlo. */
  readonly dia: number | null;
  /** La opción donde se corrige; `null` si no es de una. */
  readonly opcion: LugarDeLaOpcion | null;
}
/** Un problema con su lugar, dicho por los nombres de lo que se ve. */
export function decirElProblema(p: Problema, e: Estructura, nombres: LoCitado['nombres']): ProblemaDicho {
  const { dia, comida, opcion, item } = lugarDelProblema(p.path.replace(/^(changes|initialStructure)\./, ''));
  const o = dia !== null && comida !== null && opcion !== null ? e[dia]?.meals[comida]?.options[opcion] : undefined;
  const hasta = dia === null ? 'El plan' : comida === null ? `dayTypes[${dia}]` : `dayTypes[${dia}].meals[${comida}]`;
  const alimento = o && item !== null ? o.items[item] : undefined;
  return {
    clave: `${p.path}|${p.code}`,
    donde: [
      ...(dia === null ? [hasta] : ubicacionDelProblema(hasta, e).split(' → ')),
      ...(o ? [nombreDeLaOpcion(o, opcion!)] : []),
      ...(alimento ? [nombres[alimento.catalogItemId] ?? `alimento ${item! + 1}`] : []),
    ].join(', '),
    que: PROBLEMA[p.code] ?? 'no se pudo guardar así',
    dia,
    opcion: o ? { i: dia!, j: comida!, k: opcion! } : null,
  };
}
