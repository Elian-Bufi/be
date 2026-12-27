/**
 * DL-259 · Los alimentos del plan que chocan con lo que la persona tiene que evitar, cada uno con su lugar en el editor.
 * La comparación es del dominio (`lo-que-la-persona-evita.ts`); acá, solo recorrer el plan.
 */
import { avisosDelAlimento, type AvisoDelAlimento, type GrupoDeAlimento, type LoQueEvita, type MotivoParaEvitar } from '@be/domain';
import type { Estructura } from './comida-del-editor';

/** `null`: todavía no respondió esas preguntas. */
export type LecturaDeLoQueEvita = { readonly estado: 'leyendo' } | { readonly estado: 'falla' } | { readonly estado: 'lista'; readonly evita: readonly LoQueEvita[] | null; readonly faltan: readonly MotivoParaEvitar[] };

/** Un alimento, una sola vez, con cada lugar del plan donde está (`path`, como los problemas del plan). */
export interface AvisoDelPlan {
  readonly nombre: string;
  readonly avisos: readonly AvisoDelAlimento[];
  readonly lugares: readonly { readonly path: string; readonly donde: string }[];
}

export function avisosDelPlan(estructura: Estructura, nombreDe: (id: string) => string | undefined, grupoDe: (id: string) => GrupoDeAlimento | null, evita: readonly LoQueEvita[]): readonly AvisoDelPlan[] {
  if (evita.length === 0) return [];
  const porAlimento = new Map<string, { nombre: string; avisos: readonly AvisoDelAlimento[]; lugares: { path: string; donde: string }[] }>();
  estructura.forEach((d, i) =>
    d.meals.forEach((m, j) =>
      m.options.forEach((o, k) =>
        o.items.forEach((it, l) => {
          const name = nombreDe(it.catalogItemId);
          if (!name) return;
          const avisos = avisosDelAlimento({ name, group: grupoDe(it.catalogItemId) }, evita);
          if (avisos.length === 0) return;
          const uno = porAlimento.get(it.catalogItemId) ?? { nombre: name, avisos, lugares: [] };
          porAlimento.set(it.catalogItemId, uno);
          uno.lugares.push({
            path: `dayTypes[${i}].meals[${j}].options[${k}].items[${l}]`,
            donde: [estructura.length > 1 ? d.label.trim() || `Día tipo ${i + 1}` : '', m.label.trim() || `Comida ${j + 1}`, m.options.length > 1 ? `opción ${k + 1}` : ''].filter(Boolean).join(' · '),
          });
        }),
      ),
    ),
  );
  // Primero lo que lo tiene; dentro de cada grado, en el orden del plan.
  const salen = [...porAlimento.values()];
  return [...salen.filter((x) => x.avisos[0]!.grado === 'TIENE'), ...salen.filter((x) => x.avisos[0]!.grado !== 'TIENE')];
}
