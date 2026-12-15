// WP-ENTORNO-DEL-TUTOR (DL-184) · el plan con recetas del Recetario de BE (pedido de Elián, 15/12: «no sé por qué inventaste
// recetas teniendo el recetario»). Lo que se decide sin la API, para poder probarlo solo: qué receta va en cada opción, si
// una receta sirve para una persona ovolactovegetariana y contra qué versión del plan va cada comida registrada.
//
// La elección, siempre la misma con los mismos datos:
// - por la clasificación de la receta para esa comida (DL-238): desayuno y merienda, «Desayuno o merienda»; almuerzo y
//   cena, «Almuerzo o cena»; la colación, «Snack» (y, si no alcanzan, «Desayuno o merienda»);
// - la de energía más cercana a la opción que reemplaza (una porción de la receta, como la arma el servidor);
// - sin repetir recetas dentro de una misma comida; mientras haya otras, tampoco el tipo de plato en la comida (tres
//   empanadas no son tres opciones) ni la receta en el mismo día tipo;
// - a igual distancia, por el nombre y después por el identificador.

/** Los tipos de comida de una receta que sirven para cada comida del plan, por orden de preferencia. */
export const TIPOS_DE_LA_COMIDA = {
  Desayuno: [['BREAKFAST_OR_SNACK_MEAL']],
  Merienda: [['BREAKFAST_OR_SNACK_MEAL']],
  Colación: [['SNACK'], ['BREAKFAST_OR_SNACK_MEAL']],
  Almuerzo: [['LUNCH_OR_DINNER']],
  Cena: [['LUNCH_OR_DINNER']],
};

/** Lo que una persona ovolactovegetariana no come: carne, pollo, pescado ni caldo (las mismas palabras que TEST-TUT-14). */
const NO_VEGETARIANO = /pollo|carne|vacun|cerdo|merluza|atún|atun|pescado|caldo|jamón|jamon|anchoa|panceta|chorizo|salmón|salmon|langostino/i;

/**
 * Si una receta sirve para una persona ovolactovegetariana: ningún ingrediente del grupo de las carnes o los pescados
 * (`grupos`: el grupo de cada alimento del catálogo, de API-ALI-04) y ninguna palabra de la lista en sus ingredientes o en
 * sus pasos. Un ingrediente sin grupo conocido se juzga por su nombre.
 */
export function esOvolactovegetariana(receta, grupos) {
  for (const i of receta.ingredients ?? []) {
    const g = grupos.get(i.catalogItemId);
    if (g === 'MEAT' || g === 'FISH') return false;
  }
  const texto = [...(receta.ingredients ?? []).map((i) => i.name ?? ''), ...(receta.steps ?? []), receta.name].join(' ');
  return !NO_VEGETARIANO.test(texto);
}

/** Las kilocalorías de una porción de la receta (el cálculo de la API trae un decimal en texto), o null. */
export function kcalDeLaPorcion(receta) {
  const v = receta.calculation?.perServing?.energyKcal?.value;
  const n = v === null || v === undefined ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}

const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * El tipo de plato, por la primera palabra del nombre, sin tildes ni plural: «Empanadas de carne» y «Empanadas de humita»
 * son empanadas; «Sándwich…» y «Sándwiches…», sándwich. Tres empanadas como las tres opciones de una cena no son tres
 * opciones (recorrido del 15/12).
 */
export function tipoDePlato(nombre) {
  const palabra = nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-zñ]+/).find(Boolean) ?? '';
  return palabra.replace(/(?<=[^aeiou])es$/, '').replace(/s$/, '');
}

/**
 * Una receta para cada opción del plan.
 * `dias`: [{ label, meals: [{ label, options: [{ kcal }] }] }] (la energía de cada opción que se reemplaza, o null).
 * `recetas`: [{ id, nombre, tipos, kcal }] (las que sirven para la persona).
 * Devuelve la misma forma con `{ id, nombre, kcal }` en cada opción. Si una comida no tiene recetas suficientes, lo dice.
 */
export function elegirRecetas(dias, recetas) {
  const validas = recetas.filter((r) => Number.isFinite(r.kcal));
  return dias.map((d) => {
    const enElDia = new Set();
    return {
      label: d.label,
      meals: d.meals.map((m) => {
        const niveles = TIPOS_DE_LA_COMIDA[m.label];
        if (!niveles) throw new Error(`La comida «${m.label}» no tiene tipos de receta asignados (TIPOS_DE_LA_COMIDA).`);
        // Las del primer nivel; si no alcanzan para todas las opciones, se suman las del siguiente.
        let candidatas = [];
        for (const tipos of niveles) {
          if (candidatas.length >= m.options.length) break;
          const ya = new Set(candidatas.map((r) => r.id));
          candidatas = [...candidatas, ...validas.filter((r) => !ya.has(r.id) && r.tipos.some((t) => tipos.includes(t)))];
        }
        if (candidatas.length < m.options.length) throw new Error(`«${d.label} · ${m.label}»: hay ${candidatas.length} recetas para ${m.options.length} opciones.`);
        const conocidas = m.options.map((o) => o.kcal).filter((k) => Number.isFinite(k));
        const media = conocidas.length ? conocidas.reduce((s, k) => s + k, 0) / conocidas.length : null;
        const enLaComida = new Set();
        const platosDeLaComida = new Set();
        return {
          label: m.label,
          options: m.options.map((o) => {
            const objetivo = Number.isFinite(o.kcal) ? o.kcal : media;
            const distancia = (r) => (objetivo === null ? 0 : Math.abs(r.kcal - objetivo));
            const libres = candidatas.filter((r) => !enLaComida.has(r.id));
            // Primero, un plato de otro tipo que los de esta comida; después, una receta que el día no tenga todavía; después,
            // la energía; a igual distancia, el nombre.
            const orden = (a, b) =>
              Number(platosDeLaComida.has(tipoDePlato(a.nombre))) - Number(platosDeLaComida.has(tipoDePlato(b.nombre))) ||
              Number(enElDia.has(a.id)) - Number(enElDia.has(b.id)) ||
              distancia(a) - distancia(b) ||
              porNombre(a, b);
            const [elegida] = libres.sort(orden);
            enLaComida.add(elegida.id);
            platosDeLaComida.add(tipoDePlato(elegida.nombre));
            enElDia.add(elegida.id);
            return { id: elegida.id, nombre: elegida.nombre, kcal: elegida.kcal };
          }),
        };
      }),
    };
  });
}

/** Si todas las opciones de un contenido de plan nacen de una receta (y hay alguna). */
export function todasConReceta(contenido) {
  const opciones = (contenido?.dayTypes ?? []).flatMap((d) => d.meals.flatMap((m) => m.options));
  return opciones.length > 0 && opciones.every((o) => typeof o.recipeVersionId === 'string');
}

/**
 * La versión del plan contra la que va una comida registrada: la de la historia, salvo que después se haya activado otra
 * (`posteriores`: [{ id, desde: Date }], en orden); entonces, la última activada antes de que ocurriera.
 */
export function versionDeLaComida(ocurrio, deLaHistoria, posteriores) {
  let id = deLaHistoria;
  for (const v of posteriores) if (v.desde.getTime() <= new Date(ocurrio).getTime()) id = v.id;
  return id;
}
