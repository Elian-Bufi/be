/**
 * Qué cambió de una versión del plan a la otra. La cuenta es la de «Antes de activar» y la de «Comparar con la anterior» de la versión
 * anterior (`comparar-versiones.ts`), y se le suma reconocer un plan escrito de nuevo. Sin React ni red.
 *
 * Las dos formas de preparar una versión para compararla estaban adentro de componentes de `/pro` (`nutrition/editor.tsx` y
 * `training/plan.tsx`), que traen el editor entero: van acá, iguales.
 */
import { ejercicioPlegadoDelEditor, estructuraConObjetivosComoEntrada, estructuraNutricionalComoEntrada, notacionDe, type PlanConObjetivos, type VersionDePlan } from '@be/domain';
import { compararEntrenamiento, compararNutricion, textoDeLosContadores, type CambiosFrenteALaVigente } from '../../../../pro/advisees/comparar-versiones';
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

/** Una parte del plan y las de adentro, por su identificador y por cómo se llama. */
interface Parte {
  readonly id: string;
  readonly nombre: string;
  readonly adentro: readonly Parte[];
}
const nada: readonly Parte[] = [];
const partesDeComidas = (v: VersionDePlan): Parte[] =>
  v.dayTypes.map((x) => ({ id: x.dayTypeId, nombre: x.label.trim(), adentro: x.meals.map((m) => ({ id: m.mealId, nombre: m.label.trim(), adentro: m.options.map((o, i) => ({ id: o.optionId, nombre: o.label?.trim() || `${i}`, adentro: nada })) })) }));
const partesDeEntrenamiento = (v: PlanConObjetivos): Parte[] => {
  const sesion = (s: PlanConObjetivos['blocks'][number]['sessions'][number]): Parte => ({
    id: s.sessionId,
    nombre: s.label.trim(),
    adentro: [...(s.exerciseGroups ?? []).map((g) => ({ id: g.groupId, nombre: g.label.trim(), adentro: nada })), ...s.prescriptions.map((p) => ({ id: p.prescriptionId, nombre: p.exerciseVersionId, adentro: nada }))],
  });
  return v.blocks.map((b) => ({ id: b.blockId, nombre: b.label.trim(), adentro: [...b.sessions.map(sesion), ...b.microcycles.map((m) => ({ id: m.microcycleId, nombre: m.label.trim(), adentro: m.sessions.map(sesion) }))] }));
};
const todosLosIds = (partes: readonly Parte[]): string[] => partes.flatMap((p) => [p.id, ...todosLosIds(p.adentro)]);

/**
 * Una versión escrita de nuevo trae otros identificadores, y la cuenta decía «+ Todos los días, − Todos los días». Las partes que no
 * tienen pareja y se llaman igual, en el mismo lugar, son la misma: así se lee qué cambió adentro. Con dos del mismo nombre van en orden,
 * si de los dos lados hay la misma cantidad; si no, no se elige.
 */
export function conLosMismosIds<T>(antes: T, deAntes: readonly Parte[], deDespues: readonly Parte[]): T {
  const [habia, hay] = [new Set(todosLosIds(deAntes)), new Set(todosLosIds(deDespues))];
  const va = new Map<string, string>();
  const emparejar = (a: readonly Parte[], b: readonly Parte[]): void => {
    const sinPareja = (lista: readonly Parte[], enLaOtra: ReadonlySet<string>, nombre: string) => lista.filter((x) => !enLaOtra.has(x.id) && x.nombre === nombre);
    for (const parte of a) {
      const [suyas, otras] = [sinPareja(a, hay, parte.nombre), sinPareja(b, habia, parte.nombre)];
      const par = hay.has(parte.id) ? b.find((x) => x.id === parte.id) : suyas.length === otras.length ? otras[suyas.indexOf(parte)] : undefined;
      if (!par) continue;
      if (par.id !== parte.id) va.set(parte.id, par.id);
      emparejar(parte.adentro, par.adentro);
    }
  };
  emparejar(deAntes, deDespues);
  // También adentro de los días de entrenamiento, que nombran sesiones por su identificador.
  return va.size === 0 ? antes : (JSON.parse(JSON.stringify(antes), (_clave, valor: unknown) => (typeof valor === 'string' ? (va.get(valor) ?? valor) : valor)) as T);
}

/** «2 modificados · 1 agregado»: lo que no hubo no se dice. */
export const contados = (c: CambiosFrenteALaVigente): string =>
  textoDeLosContadores(c)
    .split(' · ')
    .filter((x) => !x.startsWith('0 '))
    .join(' · ');

export function loQueCambio(dos: DosVersiones): CambiosFrenteALaVigente {
  if (dos.area === 'nutricion') return compararNutricion(deComidas(conLosMismosIds(dos.antes, partesDeComidas(dos.antes), partesDeComidas(dos.despues))), deComidas(dos.despues));
  const { despues } = dos;
  const antes = conLosMismosIds(dos.antes, partesDeEntrenamiento(dos.antes), partesDeEntrenamiento(despues));
  const nombres = new Map([...nombresDe(antes), ...nombresDe(despues)]);
  const notacion = notacionDe(despues.effortNotation);
  return compararEntrenamiento(estructuraConObjetivosComoEntrada(antes), estructuraConObjetivosComoEntrada(despues), {
    nombreDelEjercicio: (id) => nombres.get(id) ?? 'Un ejercicio',
    renglon: (p) => ejercicioPlegadoDelEditor(p, 0, notacion).resumen,
    agendas: { vigente: antes.agenda, borrador: despues.agenda },
    notaciones: { vigente: notacionDe(antes.effortNotation), borrador: notacion },
  });
}
