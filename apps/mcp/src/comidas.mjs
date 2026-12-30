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

/** Los alimentos de unas porciones de una receta, sin redondear. */
const deLaReceta = (r, porciones) => r.ingredientes.map((i) => ({ id: i.id, nombre: i.nombre, cantidad: (i.cantidad / r.porciones) * porciones, estado: i.estado ?? estadoDe(i.nombre) }));

/**
 * Cada opción con sus alimentos en gramos y, si nace de una receta, la que cita (DL-258). BE guarda una receta por opción:
 * con más de una, entran todas como sus ingredientes. `tal_cual` es una porción sin cambios: la arma BE.
 */
export function resolverComidas(plan, alimentos, recetas) {
  const exigir = (mapa, id, que) => {
    const x = mapa.get(id);
    if (!x) throw new ErrorDeBe(`No hay ${que} con el id «${id}» en BE. Buscalo de nuevo para tener su id.`);
    return x;
  };
  const deReceta = ({ id, porciones }) =>
    deLaReceta(exigir(recetas, id, 'una receta'), porciones).map((i) => ({ alimento: exigir(alimentos, i.id, `el ingrediente «${i.nombre}»`), cantidad: i.cantidad, estado: i.estado, nota: null }));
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
          const citada = o.adapta_receta ? exigir(recetas, o.adapta_receta, 'una receta') : o.recetas?.length === 1 ? recetas.get(o.recetas[0].id) : null;
          return {
            nombre: o.nombre,
            items,
            receta: citada && { versionId: citada.versionId, nombre: citada.nombre, tal_cual: !o.adapta_receta && o.recetas[0].porciones === 1 && sueltos.length === 0 },
            sinCitar: citada ? [] : (o.recetas ?? []).map((r) => recetas.get(r.id).nombre),
          };
        }),
      })),
    })),
  };
}

/** Lo que le falta a un plan para no estar a medias, dicho por su nombre. */
export function loQueFalta(plan) {
  const varios = plan.dias.length > 1;
  return plan.dias.flatMap((d) => {
    if (d.comidas.length === 0) return [`«${d.nombre}» no tiene comidas`];
    return d.comidas.flatMap((c) => {
      const comida = `«${c.nombre}»${varios ? ` de «${d.nombre}»` : ''}`;
      if (c.opciones.length === 0) return [`${comida} no tiene opciones`];
      return c.opciones.filter((o) => !o.alimentos?.length && !o.recetas?.length).map((o) => `«${o.nombre}», en ${comida}, no tiene alimentos`);
    });
  });
}

export const paraGuardarComidas = (plan) => ({
  dayTypes: plan.dias.map((d) => ({
    label: d.nombre,
    meals: d.comidas.map((c) => ({
      label: c.nombre,
      prescriptionMode: 'DISH_OPTIONS',
      options: c.opciones.map((o) => ({
        label: o.nombre,
        ...(o.receta ? { recipeVersionId: o.receta.versionId } : {}),
        items: (o.receta?.tal_cual ? [] : o.items).map((x) => ({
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
export function comidasGuardadas({ name, description, structure, items }, alimentos, recetas) {
  let completa = true;
  const porVersion = new Map([...recetas.values()].map((r) => [r.versionId, r]));
  const firma = (x) => `${x.id}|${x.estado}|${redondo(x.cantidad)}`;
  /** Cómo se dice acá la receta de una opción. Una propia o de otra versión no está en el Recetario: van sus alimentos. */
  const laReceta = (o) => {
    const citada = o.recipeVersionId ?? o.recipe?.recipeVersionId;
    if (!citada) return {};
    const r = porVersion.get(citada);
    if (!r) {
      completa = false;
      return {};
    }
    const hay = o.items.map((i) => (i.note ? null : firma({ id: i.catalogItemId, estado: i.preparationState, cantidad: i.quantity?.value ?? 0 }))).sort();
    const porcion = deLaReceta(r, 1).map(firma).sort();
    return hay.length === porcion.length && hay.every((x, n) => x === porcion[n]) ? { recetas: [{ id: r.id, nombre: r.nombre, porciones: 1 }] } : { adapta_receta: r.id };
  };
  const dias = structure.dayTypes.map((d) => ({
    nombre: d.label,
    comidas: d.meals.map((m) => ({
      nombre: m.label,
      opciones: m.options.map((o) => {
        const receta = laReceta(o);
        if (receta.recetas) return { nombre: o.label, ...receta };
        const alimentosDe = o.items.map((i) => {
          const a = alimentos.get(i.catalogItemId);
          if (!a || !i.quantity || i.quantity.unit !== a.unidad || !i.preparationState || i.householdMeasure) completa = false;
          return {
            id: i.catalogItemId,
            nombre: a?.nombre ?? items?.[i.catalogItemId]?.name ?? 'Un alimento que ya no está',
            ...(i.quantity ? { cantidad: i.quantity.value } : {}),
            ...(i.preparationState ? { estado: DEL_ESTADO[i.preparationState] } : {}),
            ...(i.note ? { nota: i.note } : {}),
          };
        });
        return { nombre: o.label, ...receta, alimentos: alimentosDe };
      }),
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
    let hay = false;
    for (const cuentas of cuentasPorComida) {
      const valores = cuentas.map((c) => c[clave]).filter((v) => v !== null);
      if (cuentas.length === 0 || valores.length < cuentas.length || cuentas.some((c) => c.incompletos.includes(clave))) incompleto = true;
      if (valores.length === 0) continue;
      hay = true;
      min += Math.min(...valores);
      max += Math.max(...valores);
    }
    // Sin ningún dato no es cero: no se sabe.
    rango[clave] = hay ? { min, max, incompleto } : { min: null, max: null, incompleto: true };
  }
  return rango;
}
