/**
 * Qué cambió de una versión del plan a la otra. La cuenta es la de «Antes de activar» y la de «Comparar con la anterior» de la versión
 * anterior (`comparar-versiones.ts`): un solo criterio. Sin React ni red.
 *
 * Las dos formas de preparar una versión para compararla estaban adentro de componentes de `/pro` (`nutrition/editor.tsx` y
 * `training/plan.tsx`), que traen el editor entero: van acá, iguales.
 */
import { ejercicioPlegadoDelEditor, estructuraConObjetivosComoEntrada, estructuraNutricionalComoEntrada, notacionDe, type PlanConObjetivos, type VersionDePlan } from '@be/domain';
import { compararEntrenamiento, compararNutricion, type CambiosFrenteALaVigente } from '../../../../pro/advisees/comparar-versiones';
import type { DosVersiones } from '../../../datos/revisiones';

/** Una opción que nació de una receta lleva cuál: dos con lo mismo adentro y otra receta no son la misma. */
const deComidas = (v: VersionDePlan) =>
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
const nombresDe = (v: PlanConObjetivos): (readonly [string, string])[] =>
  v.blocks.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]).flatMap((s) => s.prescriptions.map((p) => [p.exerciseVersionId, p.exerciseName] as const));

export function loQueCambio(dos: DosVersiones): CambiosFrenteALaVigente {
  if (dos.area === 'nutricion') return compararNutricion(deComidas(dos.antes), deComidas(dos.despues));
  const { antes, despues } = dos;
  const nombres = new Map([...nombresDe(antes), ...nombresDe(despues)]);
  const notacion = notacionDe(despues.effortNotation);
  return compararEntrenamiento(estructuraConObjetivosComoEntrada(antes), estructuraConObjetivosComoEntrada(despues), {
    nombreDelEjercicio: (id) => nombres.get(id) ?? 'Un ejercicio',
    renglon: (p) => ejercicioPlegadoDelEditor(p, 0, notacion).resumen,
    agendas: { vigente: antes.agenda, borrador: despues.agenda },
    notaciones: { vigente: notacionDe(antes.effortNotation), borrador: notacion },
  });
}
