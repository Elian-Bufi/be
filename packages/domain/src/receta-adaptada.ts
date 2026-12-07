/**
 * DL-228 · La opción de receta adaptada para la persona (pedido de Dirección del 2026-12-06: «los presets tienen sentido
 * cuando se pueden modificar para adaptarlos para la persona… obvio sin modificar el preset original»).
 *
 * Una opción que nace de una versión de receta lleva, como siempre, los ingredientes de **una porción** (DL-119). Desde
 * DL-228 esos ítems se editan como los de cualquier opción: la cantidad, la unidad, el estado, la nota, quitar uno o sumar
 * otro. La receta y su versión no cambian nunca (`VersionDeReceta` es de solo agregar).
 *
 * La opción está **adaptada** cuando lo que lleva ya no es esa porción: otro alimento, otra cantidad o unidad, otro estado de
 * preparación o una nota. El orden no cuenta (lo que se come es lo mismo) y la medida casera tampoco (es una forma de
 * escribir la misma cantidad). La API lo calcula al guardar y lo guarda en el contenido; el editor hace la misma cuenta para
 * decirlo antes de que vuelva el guardado.
 */

/** Lo que se mira de un ítem para saber si cambió frente a la porción. */
export interface ItemFrenteALaPorcion {
  readonly catalogItemId: string;
  readonly quantity: { readonly value: number; readonly unit: string } | null;
  readonly preparationState: string | null;
  readonly note?: string | null | undefined;
}

const firmaDelItem = (it: ItemFrenteALaPorcion): string =>
  JSON.stringify([it.catalogItemId, it.quantity ? it.quantity.value : null, it.quantity ? it.quantity.unit : null, it.preparationState ?? null, it.note ? it.note : null]);

/** Si los ítems de una opción de receta ya no son la porción de su versión (sin mirar el orden). */
export function opcionAdaptada(items: readonly ItemFrenteALaPorcion[], porcion: readonly ItemFrenteALaPorcion[]): boolean {
  if (items.length !== porcion.length) return true;
  const a = items.map(firmaDelItem).sort();
  const b = porcion.map(firmaDelItem).sort();
  return a.some((x, n) => x !== b[n]);
}
