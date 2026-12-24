/**
 * «Desde el plan de alguien», para las comidas: qué pasa de su plan a una plantilla tuya, sin React
 * (`test/nuevo-comidas.test.mjs`).
 *
 * Los alimentos y su preparación pasan siempre; las cantidades, solo si se pide: son de cada persona (DL-108 D-2). Los
 * nombres de los días, las comidas y las opciones y las notas pueden nombrarla: se ven de a uno y ninguno viene marcado.
 */
import { estructuraNutricionalComoEntrada, loQueViajaALaPlantillaNutricional, notasDeLaEstructuraNutricional, type EstructuraDePlanEntrada, type VersionDePlan } from '@be/domain';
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

export function textosDelPlanDeComidas(plan: VersionDePlan): TextoDelPlan[] {
  const e = estructuraNutricionalComoEntrada(plan);
  return [
    ...LOS_TEXTOS.nombres(e).map((x) => ({ lugar: x.lugar, rotulo: x.rotulo, texto: x.texto, queda: x.generico, medida: false })),
    ...LOS_TEXTOS.notas(e).map((n) => ({ lugar: n.lugar, rotulo: delAlimento(plan, n.lugar) ?? n.rotulo, texto: n.texto, queda: null, medida: false })),
  ];
}

/** Las recetas de su plan, cada una una vez: una plantilla todavía no las guarda y pasan con sus alimentos sueltos (DL-119, DL-132). */
export const recetasDelPlan = (plan: Pick<VersionDePlan, 'dayTypes'>): string[] => [...new Set(plan.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => (o.recipe ? [o.recipe.name] : [])))))];

/** Los días, las comidas y las opciones de su plan, con los textos que se eligió llevar y sin el resto. */
export const estructuraParaLaPlantilla = (plan: VersionDePlan, seLlevan: ReadonlySet<string>): EstructuraDePlanEntrada => sinLosQueNoVan(estructuraNutricionalComoEntrada(plan), seLlevan, LOS_TEXTOS);
