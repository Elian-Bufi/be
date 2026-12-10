/**
 * Crítica de Elián del 2026-12-10 · la foto de la receta en cada tarjeta de opción del Plan activo, la misma que muestra
 * el editor (`imagenes-de-las-recetas.ts`): las propias, con las rutas firmadas en lote de la lista propia; las del
 * Recetario de BE, que no están en esa lista, de la lectura de cada receta (API-REC-03, una vez cada una, con sus rutas
 * firmadas), como hace el editor para «Hay una versión N». Nunca un acceso por miniatura.
 */
import type { Receta } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { api, type Resultado } from '../../../../lib/api';
import { imagenDeLaCabecera, useImagenesDeLasRecetas } from './imagenes-de-las-recetas';

/** Una receta que cita una opción del Plan activo: de quién es (`OWN`, Mis recetas; `BE_RECIPE_BOOK`, el Recetario de BE). */
export interface RecetaDelPlanActivo {
  readonly recipeId: string;
  readonly origin: 'OWN' | 'BE_RECIPE_BOOK';
}

/** Las recetas (sin repetir) que citan las opciones de los días tipo de una versión activada. */
export function recetasDelPlanActivo(dias: readonly { readonly meals: readonly { readonly options: readonly { readonly recipe?: RecetaDelPlanActivo | undefined }[] }[] }[]): RecetaDelPlanActivo[] {
  const porId = new Map<string, RecetaDelPlanActivo>();
  for (const d of dias) for (const m of d.meals) for (const o of m.options) if (o.recipe && !porId.has(o.recipe.recipeId)) porId.set(o.recipe.recipeId, { recipeId: o.recipe.recipeId, origin: o.recipe.origin });
  return [...porId.values()];
}

/** La foto (su medio y sus rutas) de cada receta del Plan activo. Sin foto, `null`: la tarjeta no muestra nada en su lugar. */
export function useFotosDeLasRecetasDelPlan(
  token: string,
  sesionPerdida: (r: Resultado<unknown>) => boolean,
  recetas: readonly RecetaDelPlanActivo[],
): (recipeId: string) => ReturnType<typeof imagenDeLaCabecera> {
  const propias = useImagenesDeLasRecetas(token, sesionPerdida, recetas.some((r) => r.origin === 'OWN'));
  const [deBe, setDeBe] = useState<ReadonlyMap<string, Receta | 'falla'>>(() => new Map());
  const pedidas = useRef(new Set<string>());
  const delRecetario = recetas.filter((r) => r.origin === 'BE_RECIPE_BOOK').map((r) => r.recipeId).join(',');
  useEffect(() => {
    let vigente = true;
    for (const id of delRecetario ? delRecetario.split(',') : []) {
      if (pedidas.current.has(id)) continue;
      pedidas.current.add(id);
      void api.consultarReceta(token, id).then((r) => {
        if (!vigente || sesionPerdida(r)) return;
        setDeBe((m) => new Map(m).set(id, r.ok ? r.datos.data : 'falla'));
      });
    }
    return () => {
      vigente = false;
    };
  }, [delRecetario, token, sesionPerdida]);
  return (recipeId) => {
    const leida = deBe.get(recipeId);
    return imagenDeLaCabecera(propias.de(recipeId) ?? (typeof leida === 'object' ? leida : null), false);
  };
}
