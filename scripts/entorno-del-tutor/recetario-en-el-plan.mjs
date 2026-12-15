// WP-ENTORNO-DEL-TUTOR (DL-184) · el plan con recetas del Recetario de BE (pedido de Elián, 15/12: «no sé por qué inventaste
// recetas teniendo el recetario»). Lo que se decide sin la API, para poder probarlo solo: qué receta va en cada opción, si
// una receta sirve para una persona ovolactovegetariana y contra qué versión del plan va cada comida registrada.
//
// La elección, siempre la misma con los mismos datos:
// - por la clasificación de la receta para esa comida (DL-238): desayuno y merienda, «Desayuno o merienda»; almuerzo y
//   cena, «Almuerzo o cena»; la colación, «Snack» (y, si no alcanzan, «Desayuno o merienda»);
// - la de energía más cercana a la opción que reemplaza, con la porción adaptada que más se acerque (DL-228: de 0,75 a
//   1,5 porciones, de a cuartos); después, las porciones se corrigen para que la energía del día quede como la anterior;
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
 * Devuelve la misma forma con `{ id, nombre, kcal, porciones }` en cada opción (`kcal`, la de una porción). Si una comida
 * no tiene recetas suficientes, lo dice.
 */
export function elegirRecetas(dias, recetas) {
  const validas = recetas.filter((r) => Number.isFinite(r.kcal));
  return dias.map((d) => {
    const enElDia = new Set();
    const elegido = {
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
            // La distancia con la porción adaptada que más se acerca (DL-228); a igual distancia, la que menos se aparta de
            // una porción.
            const distancia = (r) => (objetivo === null ? 0 : Math.abs(r.kcal * mejorPorcion(r.kcal, objetivo) - objetivo));
            const libres = candidatas.filter((r) => !enLaComida.has(r.id));
            // Primero, un plato de otro tipo que los de esta comida; después, una receta que el día no tenga todavía; después,
            // la energía; a igual distancia, el nombre.
            const orden = (a, b) =>
              Number(platosDeLaComida.has(tipoDePlato(a.nombre))) - Number(platosDeLaComida.has(tipoDePlato(b.nombre))) ||
              Number(enElDia.has(a.id)) - Number(enElDia.has(b.id)) ||
              distancia(a) - distancia(b) ||
              Math.abs(mejorPorcion(a.kcal, objetivo) - 1) - Math.abs(mejorPorcion(b.kcal, objetivo) - 1) ||
              porNombre(a, b);
            const [elegida] = libres.sort(orden);
            enLaComida.add(elegida.id);
            platosDeLaComida.add(tipoDePlato(elegida.nombre));
            enElDia.add(elegida.id);
            return { id: elegida.id, nombre: elegida.nombre, kcal: elegida.kcal, porciones: mejorPorcion(elegida.kcal, objetivo) };
          }),
        };
      }),
    };
    return ajustarElDia(elegido, energiaDelDia(d));
  });
}

// ─── La porción adaptada (DL-228) ────────────────────────────────────────────────────────────────────────────────
// Una porción de la receta casi nunca es la energía de la opción que reemplaza: con una sola, a Tomás y a Facundo el día
// les quedaba entre un 16 y un 19 % abajo (15/12), y eso una nutricionista lo ve enseguida. Cada opción lleva entonces de
// 0,75 a 1,5 porciones, de a cuartos: la que más se acerca a la opción que reemplaza y, después, las que hagan falta para
// que la energía del día quede a menos del 2 % de la anterior (nunca más del 5 %).

/** Las porciones de una opción de receta: de 0,75 a 1,5, de a cuartos. */
export const PORCIONES = [0.75, 1, 1.25, 1.5];
/** Hasta dónde se corrige la energía del día, y lo máximo que se admite (la comprobación lo mira). */
export const MARGEN_DEL_DIA = 0.02;
export const MAXIMO_DEL_DIA = 0.05;

/** Las porciones que más acercan una receta a la energía de la opción; a igual distancia, las más cercanas a una. */
export function mejorPorcion(kcal, objetivo) {
  if (objetivo === null || !Number.isFinite(objetivo) || !(kcal > 0)) return 1;
  return [...PORCIONES].sort((a, b) => Math.abs(kcal * a - objetivo) - Math.abs(kcal * b - objetivo) || Math.abs(a - 1) - Math.abs(b - 1))[0];
}

/**
 * La energía de un día tipo «según la opción que elija»: por comida, el promedio de sus opciones (`kcal` por `porciones`,
 * una si no dice), sumado. Las opciones sin energía conocida no cuentan.
 */
export function energiaDelDia(dia) {
  return dia.meals.reduce((s, m) => {
    const conocidas = m.options.filter((o) => Number.isFinite(o.kcal));
    return s + (conocidas.length ? conocidas.reduce((x, o) => x + o.kcal * (o.porciones ?? 1), 0) / conocidas.length : 0);
  }, 0);
}

/**
 * Corrige las porciones de un día hasta que su energía quede a menos de `MARGEN_DEL_DIA` de `objetivo`: de a un cuarto
 * por vez, el paso que más acerca (a igualdad, el primero en el orden del plan), mientras alguno acerque.
 */
export function ajustarElDia(dia, objetivo) {
  if (!(objetivo > 0)) return dia;
  const d = { ...dia, meals: dia.meals.map((m) => ({ ...m, options: m.options.map((o) => ({ ...o })) })) };
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const actual = energiaDelDia(d);
    if (Math.abs(actual - objetivo) <= objetivo * MARGEN_DEL_DIA) break;
    let mejor = null;
    for (const m of d.meals) {
      for (const o of m.options) {
        if (!Number.isFinite(o.kcal)) continue;
        for (const paso of [0.25, -0.25]) {
          const p = o.porciones + paso;
          if (p < PORCIONES[0] || p > PORCIONES.at(-1)) continue;
          const queda = Math.abs(actual + (o.kcal * paso) / m.options.length - objetivo);
          if (queda < Math.abs(actual - objetivo) && (!mejor || queda < mejor.queda)) mejor = { o, p, queda };
        }
      }
    }
    if (!mejor) break;
    mejor.o.porciones = mejor.p;
  }
  return d;
}

/**
 * La cantidad de un ingrediente de la porción, en `porciones`: los gramos y mililitros, enteros (de a medio por debajo de
 * diez); las unidades, de a cuartos. Nunca cero.
 */
export function cantidadEnPorciones(cantidad, porciones) {
  const v = cantidad.value * porciones;
  if (cantidad.unit === 'unit') return { value: Math.max(0.25, Math.round(v * 4) / 4), unit: cantidad.unit };
  return { value: v < 10 ? Math.max(0.5, Math.round(v * 2) / 2) : Math.round(v), unit: cantidad.unit };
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
