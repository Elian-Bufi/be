// WP-ENTORNO-DEL-TUTOR (DL-184) · el plan con recetas del Recetario de BE (pedido de Elián, 15/12: «no sé por qué inventaste
// recetas teniendo el recetario»). Lo que se decide sin la API, para poder probarlo solo: qué receta va en cada opción, si
// una receta sirve para una persona ovolactovegetariana y contra qué versión del plan va cada comida registrada.
//
// La elección, siempre la misma con los mismos datos:
// - por la clasificación de la receta para esa comida (DL-238): desayuno y merienda, «Desayuno o merienda»; almuerzo y
//   cena, «Almuerzo o cena»; la colación, «Snack» (y, si no alcanzan, «Desayuno o merienda»);
// - la más cercana a la opción que reemplaza en energía y en proteína (la que le falta), con la porción adaptada que más se
//   acerque (DL-228: de 0,75 a 1,5 porciones, de a cuartos); después, las porciones del día se corrigen para que la
//   energía quede como la anterior y, sin perder eso, falte la menor proteína posible;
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

/** Un dato de una porción de la receta (el cálculo de la API trae un decimal en texto), o null. */
const deLaPorcion = (receta, campo) => {
  const v = receta.calculation?.perServing?.[campo]?.value;
  const n = v === null || v === undefined ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};
/** Las kilocalorías de una porción de la receta, o null. */
export const kcalDeLaPorcion = (receta) => deLaPorcion(receta, 'energyKcal');
/** Los gramos de proteína de una porción de la receta, o null. */
export const proteinaDeLaPorcion = (receta) => deLaPorcion(receta, 'proteinG');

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
 * `dias`: [{ label, meals: [{ label, options: [{ kcal, proteina }] }] }] (la energía y la proteína de cada opción que se
 * reemplaza, o null).
 * `recetas`: [{ id, nombre, tipos, kcal, proteina }] (las que sirven para la persona; `kcal` y `proteina`, de una porción).
 * Devuelve la misma forma con `{ id, nombre, kcal, proteina, porciones }` en cada opción. Si una comida no tiene recetas
 * suficientes, lo dice.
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
        const media = (k) => {
          const v = m.options.map((o) => o[k]).filter((x) => Number.isFinite(x));
          return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
        };
        const [mediaKcal, mediaProteina] = [media('kcal'), media('proteina')];
        const enLaComida = new Set();
        const platosDeLaComida = new Set();
        return {
          label: m.label,
          options: m.options.map((o) => {
            const objetivo = { kcal: Number.isFinite(o.kcal) ? o.kcal : mediaKcal, proteina: Number.isFinite(o.proteina) ? o.proteina : mediaProteina };
            const libres = candidatas.filter((r) => !enLaComida.has(r.id));
            // Primero, un plato de otro tipo que los de esta comida; después, una receta que el día no tenga todavía; después,
            // la distancia (energía y proteína que falta, con la porción adaptada que más se acerca); a igual distancia, la
            // que menos se aparta de una porción, y el nombre.
            const conPorcion = new Map(libres.map((r) => [r.id, mejorPorcion(r, objetivo)]));
            const orden = (a, b) =>
              Number(platosDeLaComida.has(tipoDePlato(a.nombre))) - Number(platosDeLaComida.has(tipoDePlato(b.nombre))) ||
              Number(enElDia.has(a.id)) - Number(enElDia.has(b.id)) ||
              conPorcion.get(a.id).distancia - conPorcion.get(b.id).distancia ||
              Math.abs(conPorcion.get(a.id).porciones - 1) - Math.abs(conPorcion.get(b.id).porciones - 1) ||
              porNombre(a, b);
            const [elegida] = libres.sort(orden);
            enLaComida.add(elegida.id);
            platosDeLaComida.add(tipoDePlato(elegida.nombre));
            enElDia.add(elegida.id);
            return { id: elegida.id, nombre: elegida.nombre, kcal: elegida.kcal, proteina: proteinaDe(elegida), porciones: conPorcion.get(elegida.id).porciones };
          }),
        };
      }),
    };
    return ajustarElDia(elegido, { kcal: energiaDelDia(d), proteina: proteinaDelDia(d) });
  });
}

// ─── La porción adaptada (DL-228) ────────────────────────────────────────────────────────────────────────────────
// Una porción de la receta casi nunca es la energía de la opción que reemplaza: con una sola, a Tomás y a Facundo el día
// les quedaba entre un 16 y un 19 % abajo (15/12), y eso una nutricionista lo ve enseguida. Cada opción lleva entonces de
// 0,75 a 1,5 porciones, de a cuartos. Y la proteína (crítica de PCE, 15/12): con solo la energía, el día perdía entre un
// 17 y un 32 % de proteína, y Tomás y Facundo hacen fuerza. La distancia de una receta a la opción es la diferencia de
// energía más la proteína que le falta (a 8 kcal por gramo, el doble de lo que aporta); después, las porciones del día se
// corrigen: primero, que la energía quede a menos del 2 % de la anterior; después, sin salir de ese margen, que falte la
// menor proteína posible.

/** Las porciones de una opción de receta: de 0,75 a 1,5, de a cuartos. */
export const PORCIONES = [0.75, 1, 1.25, 1.5];
/** Hasta dónde se corrige la energía del día, y lo máximo que se admite (la comprobación lo mira). */
export const MARGEN_DEL_DIA = 0.02;
export const MAXIMO_DEL_DIA = 0.05;
/** Lo máximo que puede caer la proteína del día frente a la versión anterior (la comprobación lo mira). */
export const CAIDA_MAXIMA_DE_PROTEINA = 0.1;
/**
 * Cuánto pesa en la distancia cada gramo de proteína que falta, en kcal: el doble de lo que aporta (4 kcal). Con 4, a
 * Facundo le faltaba un 16 % de proteína; con 8, un 9 % (15/12).
 */
const KCAL_POR_GRAMO_DE_PROTEINA = 8;

const proteinaDe = (x) => (Number.isFinite(x.proteina) ? x.proteina : 0);

/**
 * Lo que se aparta una receta en `porciones` de la opción que reemplaza, en kcal: la diferencia de energía y la proteína
 * que le falta (a `KCAL_POR_GRAMO_DE_PROTEINA`; la que sobra no cuenta). Sin objetivo de energía, cero.
 */
export function distanciaALaOpcion(receta, porciones, objetivo) {
  if (!Number.isFinite(objetivo?.kcal)) return 0;
  const falta = Number.isFinite(objetivo.proteina) ? Math.max(0, objetivo.proteina - proteinaDe(receta) * porciones) : 0;
  return Math.abs(receta.kcal * porciones - objetivo.kcal) + KCAL_POR_GRAMO_DE_PROTEINA * falta;
}

/** Las porciones que más acercan una receta a la opción (`distanciaALaOpcion`); a igual distancia, las más cercanas a una. */
export function mejorPorcion(receta, objetivo) {
  if (!Number.isFinite(objetivo?.kcal) || !(receta.kcal > 0)) return { porciones: 1, distancia: 0 };
  const [porciones] = [...PORCIONES].sort((a, b) => distanciaALaOpcion(receta, a, objetivo) - distanciaALaOpcion(receta, b, objetivo) || Math.abs(a - 1) - Math.abs(b - 1));
  return { porciones, distancia: distanciaALaOpcion(receta, porciones, objetivo) };
}

/**
 * Lo de un día tipo «según la opción que elija»: por comida, el promedio de sus opciones (`campo` por `porciones`, una si
 * no dice), sumado. Las opciones sin ese dato no cuentan.
 */
function totalDelDia(dia, campo) {
  return dia.meals.reduce((s, m) => {
    const conocidas = m.options.filter((o) => Number.isFinite(o[campo]));
    return s + (conocidas.length ? conocidas.reduce((x, o) => x + o[campo] * (o.porciones ?? 1), 0) / conocidas.length : 0);
  }, 0);
}
export const energiaDelDia = (dia) => totalDelDia(dia, 'kcal');
export const proteinaDelDia = (dia) => totalDelDia(dia, 'proteina');

/**
 * Corrige las porciones de un día, de a un cuarto (una opción, o dos a la vez: una sube y otra baja), mientras algún paso
 * mejore, en este orden: que la energía quede a menos de `MARGEN_DEL_DIA` de `objetivo.kcal`; sin salir de ahí, que falte
 * la menor proteína posible frente a `objetivo.proteina`; y, a igualdad, porciones lo más cerca posible de una. A igual
 * mejora, el primer paso en el orden del plan.
 */
export function ajustarElDia(dia, objetivo) {
  if (!(objetivo?.kcal > 0)) return dia;
  const d = { ...dia, meals: dia.meals.map((m) => ({ ...m, options: m.options.map((o) => ({ ...o })) })) };
  const opciones = d.meals.flatMap((m) => m.options.filter((o) => Number.isFinite(o.kcal)).map((o) => ({ o, n: m.options.filter((x) => Number.isFinite(x.kcal)).length })));
  const conProteina = Number.isFinite(objetivo.proteina) && objetivo.proteina > 0;
  // Lo que se mira, en orden: la energía fuera del margen, la proteína que falta y, a igualdad, cuánto se apartan las
  // porciones de una (adaptar solo lo necesario).
  const costo = (e, p, desvio) => [Math.max(0, Math.abs(e - objetivo.kcal) - objetivo.kcal * MARGEN_DEL_DIA), conProteina ? Math.max(0, objetivo.proteina - p) : 0, desvio];
  const mejora = (a, b) => (a[0] < b[0] - 1e-9 ? true : a[0] > b[0] + 1e-9 ? false : a[1] < b[1] - 1e-9 ? true : a[1] > b[1] + 1e-9 ? false : a[2] < b[2] - 1e-9);
  const enRango = (p) => p >= PORCIONES[0] - 1e-9 && p <= PORCIONES.at(-1) + 1e-9;
  for (let vuelta = 0; vuelta < 400; vuelta++) {
    const [e, p] = [energiaDelDia(d), proteinaDelDia(d)];
    const desvio = opciones.reduce((s, x) => s + Math.abs(x.o.porciones - 1), 0);
    const ahora = costo(e, p, desvio);
    let mejor = null;
    const probar = (cambios) => {
      if (!cambios.every(([x, paso]) => enRango(x.o.porciones + paso))) return;
      const de = cambios.reduce((s, [x, paso]) => s + (x.o.kcal * paso) / x.n, 0);
      const dp = cambios.reduce((s, [x, paso]) => s + (proteinaDe(x.o) * paso) / x.n, 0);
      const dd = cambios.reduce((s, [x, paso]) => s + Math.abs(x.o.porciones + paso - 1) - Math.abs(x.o.porciones - 1), 0);
      const c = costo(e + de, p + dp, desvio + dd);
      if (mejora(c, mejor?.c ?? ahora)) mejor = { cambios, c };
    };
    for (const x of opciones) for (const paso of [0.25, -0.25]) probar([[x, paso]]);
    for (const x of opciones) for (const y of opciones) if (x !== y) probar([[x, 0.25], [y, -0.25]]);
    if (!mejor) break;
    for (const [x, paso] of mejor.cambios) x.o.porciones += paso;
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
