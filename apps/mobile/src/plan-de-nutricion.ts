/**
 * Nutrición → Plan, con la maqueta aprobada (2026-12-04): la lógica pura, sin React (`plan-de-nutricion.test.ts`).
 *
 * - **La estructura es la del plan vigente** (API-NUT-14), como siempre: la instantánea, nunca un borrador (REG-06-105).
 *   La foto, los macros de las porciones y la receta de cada opción salen de «Hoy con opciones» (API-ING-01) para el tipo
 *   de día que se mira, y se suman a esa estructura por la identidad de la opción, solo si las dos lecturas son de la misma
 *   versión del plan. Si ING-01 no llegó o es de otra versión, la opción va sin foto ni macros: nada se inventa.
 * - **De quién es el plan:** el profesional de Nutrición de los vínculos (la misma lectura de Perfil). Si no hay uno solo,
 *   el renglón no lo nombra.
 */

/** Una opción del plan tal como la trae API-NUT-14. */
interface OpcionDeNut14 {
  readonly optionId: string;
  readonly label: string;
  readonly order: number;
  readonly items: readonly {
    readonly itemId: string;
    readonly name: string;
    readonly quantity: { readonly value: number; readonly unit: 'g' | 'ml' | 'unit' } | null;
    readonly preparationState: 'RAW' | 'COOKED' | 'AS_PURCHASED' | null;
    readonly note: string | null;
  }[];
}

/** Lo que API-ING-01 agrega a una opción. */
interface OpcionDeIng01<N> {
  readonly optionId: string;
  readonly image: { readonly mediaId: string } | null;
  readonly planned: N;
  readonly recipe: { readonly name: string; readonly steps: readonly string[] } | null;
}

export interface OpcionDelPlan<N> {
  readonly optionId: string;
  readonly label: string;
  readonly items: OpcionDeNut14['items'];
  /** La foto de la receta: el medio, `null` si no tiene, o `undefined` si no se sabe (ING-01 no llegó). */
  readonly imagen: string | null | undefined;
  /** Los macros de las porciones del plan, o `null` si no se saben. */
  readonly macros: N | null;
  /** Los pasos de la receta de la que nació la opción, o `null` si se armó a mano o no se sabe. */
  readonly pasos: readonly string[] | null;
}

/**
 * Las opciones de una comida del plan, con lo que suma ING-01 si es de la misma versión. `hoyConOpciones` es la lectura de
 * ING-01 para ese tipo de día, o `null`.
 */
export function opcionesDelPlan<N>(
  comida: { readonly mealId: string; readonly options: readonly OpcionDeNut14[] },
  plan: { readonly planId: string; readonly version: string },
  hoyConOpciones: { readonly plan: { readonly planId: string; readonly version: string } | null; readonly meals: readonly { readonly mealId: string; readonly options: readonly OpcionDeIng01<N>[] }[] } | null,
): OpcionDelPlan<N>[] {
  const mismaVersion = hoyConOpciones?.plan?.planId === plan.planId && hoyConOpciones.plan.version === plan.version;
  const deIng01 = mismaVersion ? (hoyConOpciones.meals.find((m) => m.mealId === comida.mealId)?.options ?? []) : [];
  return [...comida.options]
    .sort((a, b) => a.order - b.order)
    .map((o) => {
      const extra = deIng01.find((x) => x.optionId === o.optionId);
      return {
        optionId: o.optionId,
        label: o.label,
        items: o.items,
        imagen: extra ? (extra.image?.mediaId ?? null) : undefined,
        macros: extra ? extra.planned : null,
        pasos: extra?.recipe ? extra.recipe.steps : null,
      };
    });
}

/** El nombre del profesional de Nutrición, si hay uno solo con un vínculo que no terminó. */
export function autorDelPlan(vinculos: readonly { readonly relationshipState: string; readonly scope: { readonly code: string }; readonly professional: { readonly identityId: string; readonly displayName: string } }[] | null): string | null {
  if (!vinculos) return null;
  const deNutricion = vinculos.filter((v) => v.scope.code === 'NUTRICION' && v.relationshipState !== 'FINALIZADO');
  const personas = new Set(deNutricion.map((v) => v.professional.identityId));
  return personas.size === 1 ? deNutricion[0]!.professional.displayName : null;
}
