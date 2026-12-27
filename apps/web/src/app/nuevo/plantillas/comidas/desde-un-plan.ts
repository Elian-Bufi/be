/**
 * «Desde el plan de alguien», para las comidas: qué pasa de su plan a una plantilla tuya, sin React
 * (`test/nuevo-comidas.test.mjs`).
 *
 * Los alimentos y su preparación pasan siempre; las cantidades, solo si se pide: son de cada persona (DL-108 D-2). Una receta
 * pasa como receta (DL-258): con su porción de siempre o, si se piden las cantidades, como quedó en ese plan. Los nombres de
 * los días, las comidas y las opciones y las notas pueden nombrarla: se ven de a uno y ninguno viene marcado.
 */
import { enumerarZonas, estructuraNutricionalComoEntrada, loQueViajaALaPlantillaNutricional, notasDeLaEstructuraNutricional, numero, type EstructuraDePlanEntrada, type VersionDePlan } from '@be/domain';
import type { TextoDelPlan } from '../../piezas/lo-que-escribiste';
import { sinLosQueNoVan } from '../textos-de-un-plan';

const LOS_TEXTOS = { nombres: loQueViajaALaPlantillaNutricional, notas: notasDeLaEstructuraNutricional } as const;

/** El nombre del alimento de una nota, por su lugar: «Nota de Avena, en «Desayuno»» se entiende; «del ítem 2», no. */
function delAlimento(plan: Pick<VersionDePlan, 'dayTypes'>, lugar: string): string | null {
  const [, i, j, k, l] = /^dayTypes\[(\d+)\]\.meals\[(\d+)\]\.options\[(\d+)\]\.items\[(\d+)\]/.exec(lugar) ?? [];
  const comida = plan.dayTypes[Number(i)]?.meals[Number(j)];
  const alimento = comida?.options[Number(k)]?.items[Number(l)];
  return comida && alimento ? `Nota de ${alimento.name}, en «${comida.label}»` : null;
}

/** Sin las cantidades, una receta pasa sin nada de lo que se le agregó: la nota de un alimento suyo no se ofrece, porque no llega. */
export function textosDelPlanDeComidas(plan: VersionDePlan, conCantidades: boolean): TextoDelPlan[] {
  const entera = estructuraNutricionalComoEntrada(plan);
  const e = conCantidades ? entera : { dayTypes: entera.dayTypes.map((d) => ({ ...d, meals: d.meals.map((m) => ({ ...m, options: m.options.map((o) => (o.recipeVersionId ? { ...o, items: [] } : o)) })) })) };
  return [
    ...LOS_TEXTOS.nombres(e).map((x) => ({ lugar: x.lugar, rotulo: x.rotulo, texto: x.texto, queda: x.generico, medida: false })),
    ...LOS_TEXTOS.notas(e).map((n) => ({ lugar: n.lugar, rotulo: delAlimento(plan, n.lugar) ?? n.rotulo, texto: n.texto, queda: null, medida: false })),
  ];
}

export interface RecetaDelPlan {
  readonly nombre: string;
  /** Se le cambió algo para esa persona, en alguna de las opciones que la llevan. */
  readonly adaptada: boolean;
}
/** Las recetas de su plan, cada una una vez: pasan a la plantilla como recetas (DL-258). */
export function recetasDelPlan(plan: Pick<VersionDePlan, 'dayTypes'>): RecetaDelPlan[] {
  const porId = new Map<string, RecetaDelPlan>();
  for (const { recipe: r } of plan.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options))) {
    if (r) porId.set(r.recipeId, { nombre: r.name, adaptada: r.adapted || (porId.get(r.recipeId)?.adaptada ?? false) });
  }
  return [...porId.values()];
}

/** Cómo pasan las recetas, antes de guardar: cuáles son y con qué cantidades. */
export function comoPasanLasRecetas(recetas: readonly RecetaDelPlan[], conCantidades: boolean): { readonly titulo: string; readonly detalle: string } | null {
  if (recetas.length === 0) return null;
  const una = recetas.length === 1;
  const lista = recetas.map((r) => `«${r.nombre}»`);
  const cuales = una ? '' : `: ${enumerarZonas(lista.length > 4 ? [...lista.slice(0, 3), `${numero(lista.length - 3)} más`] : lista)}`;
  const adaptada = recetas.some((r) => r.adaptada);
  const cantidades = conCantidades
    ? adaptada
      ? ` Con las cantidades de su plan, como ${una ? 'la' : 'las'} adaptaste para esa persona.`
      : ''
    : ` Con su porción de siempre${adaptada ? ': lo que cambiaste para esa persona no pasa' : ', aunque no copies las cantidades'}.`;
  return {
    titulo: una ? `${lista[0]} pasa como receta.` : `Pasan ${numero(recetas.length)} recetas${cuales}.`,
    detalle: `${una ? 'Con su foto y sus pasos.' : 'Cada una con su foto y sus pasos.'}${cantidades}`,
  };
}

/** Los días, las comidas y las opciones de su plan, con los textos que se eligió llevar y sin el resto. */
export const estructuraParaLaPlantilla = (plan: VersionDePlan, seLlevan: ReadonlySet<string>): EstructuraDePlanEntrada => sinLosQueNoVan(estructuraNutricionalComoEntrada(plan), seLlevan, LOS_TEXTOS);
