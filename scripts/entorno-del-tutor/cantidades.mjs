// Las cantidades de cada ingesta de la muestra, aparte de cargar.mjs (que corre al importarse) para poder probarlas solas.
import { ALIMENTO } from './catalogo.mjs';

/**
 * Las cantidades de una ingesta. Las informadas (REPORTED) salen de la historia, que las calcula sobre los alimentos de la
 * opción del plan generado (`delPlan`, pares [alimento, gramos]). Si la opción guardada tiene esos mismos alimentos en el
 * mismo orden, van una por una. Si no (la opción nació de una receta del Recetario de BE, REQ-TUT-34, y el servidor armó
 * sus ítems con los ingredientes de la receta), se aplica a cada ítem guardado la misma proporción con la que la persona
 * se apartó del plan en esa comida. Nunca queda un ítem sin valor: la API lo tomaría como un dato roto.
 */
export function cantidadesDe(consumo, opcion, delPlan = null) {
  if (consumo.status === 'UNCONFIRMED') return { status: 'UNCONFIRMED', items: [] };
  if (consumo.status === 'PLAN_PORTIONS') return { status: 'PLAN_PORTIONS', items: opcion.items.map((it) => ({ itemId: it.itemId, quantity: it.quantity, notEaten: false })) };
  const mismosAlimentos = Array.isArray(delPlan) && delPlan.length === opcion.items.length && delPlan.every(([clave], i) => ALIMENTO[clave]?.id === opcion.items[i].catalogItemId);
  const proporcion = mismosAlimentos || !Array.isArray(delPlan) ? null : consumo.items.reduce((s, g) => s + g, 0) / delPlan.reduce((s, [, g]) => s + g, 0);
  const items = opcion.items.map((it, i) => {
    if (!it.quantity) throw new Error(`La opción «${opcion.label}» tiene un ítem sin cantidad: no se puede informar lo comido.`);
    const value = proporcion === null ? (mismosAlimentos || consumo.items.length === opcion.items.length ? consumo.items[i] : undefined) : escalada(it.quantity, proporcion);
    if (!(typeof value === 'number' && Number.isFinite(value) && value > 0)) throw new Error(`La opción «${opcion.label}»: el ítem ${i + 1} quedaría sin cantidad informada (la opción guardada no coincide con la del plan).`);
    return { itemId: it.itemId, quantity: { value, unit: it.quantity.unit }, notEaten: false };
  });
  return { status: 'REPORTED', items };
}
/**
 * Una cantidad del plan por la proporción. Unidades, de a media (al menos media). Gramos y mililitros, de a 5; por debajo
 * de 10, de a una décima (al menos una décima): con un mínimo de 5 g, la sal, la pimienta o el ajo de una receta salían
 * multiplicados aunque la persona comiera menos (verificación del 14/12: 0,3 g de pimienta pasaban a 5 g).
 */
export function escalada(cantidad, proporcion) {
  const v = cantidad.value * proporcion;
  if (cantidad.unit === 'unit') return Math.max(0.5, Math.round(v * 2) / 2);
  if (v < 10) return Math.max(0.1, Math.round(v * 10) / 10);
  return Math.round(v / 5) * 5;
}
