/** Un plan de comidas dicho en castellano ↔ la estructura con la que BE guarda una plantilla de comidas. */
import { ErrorDeBe } from './be.mjs';
import { sinTildes } from './catalogo.mjs';

export const ESTADOS = { crudo: 'RAW', cocido: 'COOKED', 'tal como se compra': 'AS_PURCHASED' };
const DEL_ESTADO = Object.fromEntries(Object.entries(ESTADOS).map(([k, v]) => [v, k]));
const COCIDO = /\b(cocid[oa]s?|hervid[oa]s?|asad[oa]s?|al horno|a la plancha|al vapor|tostad[oa]s?|frit[oa]s?)\b/;
const CRUDO = /\bcrud[oa]s?\b/;
const MAXIMO_POR_OPCION = 40;
const redondo = (n) => Math.round(n * 10) / 10;

/** El estado que ya dice el nombre del alimento; sin pista, tal como se compra. */
export function estadoDe(nombre) {
  const n = sinTildes(nombre);
  return CRUDO.test(n) ? 'RAW' : COCIDO.test(n) ? 'COOKED' : 'AS_PURCHASED';
}

/** Cada opción con sus alimentos en gramos. Una receta entra como los ingredientes de esas porciones. */
export function resolverComidas(plan, alimentos, recetas) {
  const exigir = (mapa, id, que) => {
    const x = mapa.get(id);
    if (!x) throw new ErrorDeBe(`No hay ${que} con el id «${id}» en BE. Buscalo de nuevo para tener su id.`);
    return x;
  };
  const deReceta = ({ id, porciones }) => {
    const r = exigir(recetas, id, 'una receta');
    return r.ingredientes.map((i) => ({ alimento: exigir(alimentos, i.id, `el ingrediente «${i.nombre}»`), cantidad: (i.cantidad / r.porciones) * porciones, estado: i.estado ?? estadoDe(i.nombre), nota: null }));
  };
  return {
    ...plan,
    dias: plan.dias.map((d) => ({
      ...d,
      comidas: d.comidas.map((c) => ({
        ...c,
        opciones: c.opciones.map((o) => {
          const sueltos = (o.alimentos ?? []).map((a) => {
            const alimento = exigir(alimentos, a.id, 'un alimento');
            return { alimento, cantidad: a.cantidad, estado: a.estado ? ESTADOS[a.estado] : estadoDe(alimento.nombre), nota: a.nota ?? null };
          });
          // El mismo alimento dos veces, en el mismo estado, es uno solo: la persona ve una lista para preparar.
          const juntos = new Map();
          for (const x of [...(o.recetas ?? []).flatMap(deReceta), ...sueltos]) {
            const clave = `${x.alimento.id}|${x.estado}|${x.nota ?? ''}`;
            const previo = juntos.get(clave);
            juntos.set(clave, previo ? { ...previo, cantidad: previo.cantidad + x.cantidad } : x);
          }
          const items = [...juntos.values()].map((x) => ({ ...x, cantidad: Math.max(0.1, redondo(x.cantidad)) }));
          if (items.length > MAXIMO_POR_OPCION) throw new ErrorDeBe(`«${o.nombre}» junta ${items.length} alimentos y BE admite ${MAXIMO_POR_OPCION} por opción.`);
          return { nombre: o.nombre, items, deRecetas: (o.recetas ?? []).map((r) => recetas.get(r.id).nombre) };
        }),
      })),
    })),
  };
}

export const paraGuardarComidas = (plan) => ({
  dayTypes: plan.dias.map((d) => ({
    label: d.nombre,
    meals: d.comidas.map((c) => ({
      label: c.nombre,
      prescriptionMode: 'DISH_OPTIONS',
      options: c.opciones.map((o) => ({
        label: o.nombre,
        items: o.items.map((x) => ({
          catalogItemId: x.alimento.id,
          quantity: { value: x.cantidad, unit: x.alimento.unidad },
          preparationState: x.estado,
          ...(x.nota ? { note: x.nota } : {}),
        })),
      })),
    })),
  })),
});

/** Lo guardado en BE, con las palabras de acá. `completa` es `false` si algo no tiene lugar acá y reescribirla lo perdería. */
export function comidasGuardadas({ name, description, structure, items }, alimentos) {
  let completa = true;
  const dias = structure.dayTypes.map((d) => ({
    nombre: d.label,
    comidas: d.meals.map((m) => ({
      nombre: m.label,
      opciones: m.options.map((o) => ({
        nombre: o.label,
        alimentos: o.items.map((i) => {
          const a = alimentos.get(i.catalogItemId);
          if (!a || !i.quantity || i.quantity.unit !== a.unidad || !i.preparationState || i.householdMeasure) completa = false;
          return {
            id: i.catalogItemId,
            nombre: a?.nombre ?? items?.[i.catalogItemId]?.name ?? 'Un alimento que ya no está',
            ...(i.quantity ? { cantidad: i.quantity.value } : {}),
            ...(i.preparationState ? { estado: DEL_ESTADO[i.preparationState] } : {}),
            ...(i.note ? { nota: i.note } : {}),
          };
        }),
      })),
    })),
  }));
  return { plan: { nombre: name, ...(description ? { descripcion: description } : {}), dias }, completa };
}

/** Lo que aporta un día: lo menos y lo más que puede sumar, según qué opción se elija en cada comida. */
export function rangoDelDia(cuentasPorComida) {
  const rango = {};
  for (const clave of ['kcal', 'proteinas', 'carbohidratos', 'grasas']) {
    let min = 0;
    let max = 0;
    let incompleto = false;
    for (const cuentas of cuentasPorComida) {
      const valores = cuentas.map((c) => c[clave]).filter((v) => v !== null);
      if (valores.length < cuentas.length || cuentas.some((c) => c.incompletos.includes(clave))) incompleto = true;
      if (valores.length === 0) continue;
      min += Math.min(...valores);
      max += Math.max(...valores);
    }
    rango[clave] = { min, max, incompleto };
  }
  return rango;
}
