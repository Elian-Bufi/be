/**
 * El catálogo de BE, leído entero una vez y guardado en la memoria un rato: son unas 15 páginas, y filtrar acá permite
 * preguntas que BE no contesta de una (qué se puede hacer con lo que hay, qué alimentos llegan a tanta proteína).
 * La búsqueda por texto la hace BE, que conoce los otros nombres y perdona los errores de tipeo.
 */
import { ErrorDeBe } from './be.mjs';

const VIGENCIA_MS = 15 * 60_000;
const POR_PAGINA = 50;
/** Un tope por si algo no termina: si se alcanza, se avisa y no se contesta con la mitad. */
const PAGINAS_MAXIMAS = 100;
const PAGINAS_DE_TEXTO = 4;
/** Lo que no hace falta decir que se tiene. */
const SIEMPRE_HAY = new Set(['BODYWEIGHT', 'MAT']);
const DE_DEMOSTRACION = 'BE_SYNTHETIC_SEED';

export const sinTildes = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const numeroODesconocido = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

export function ejercicioDe(fila) {
  const c = fila.classification ?? null;
  return {
    id: fila.exerciseId,
    versionId: fila.versionId,
    nombre: fila.name,
    propio: fila.loadedByProfessional === true,
    grupo: c?.muscleGroup ?? null,
    equipo: c?.equipment ?? [],
    patron: c?.movementPattern ?? null,
    articulaciones: c?.joints ?? null,
    zonas: fila.muscleZones ?? [],
  };
}

export function alimentoDe(fila) {
  const c = fila.composition;
  return {
    id: fila.catalogItemId,
    versionId: fila.versionId,
    nombre: fila.name,
    grupo: fila.foodGroup ?? null,
    nivel: fila.originLevel ?? 'UNVERIFIED',
    unidad: c.referenceAmount === '100ml' ? 'ml' : 'g',
    kcal: c.energyKcal,
    proteinas: c.proteinG,
    carbohidratos: c.carbohydrateG,
    grasas: c.fatG,
    fibra: c.fiberG ?? null,
    medidas: fila.householdMeasures ?? [],
  };
}

const NUTRIENTES = { kcal: 'energyKcal', proteinas: 'proteinG', carbohidratos: 'carbohydrateG', grasas: 'fatG', fibra: 'fiberG' };
/** Una cuenta de BE. `incompletos`: los datos a los que les falta algún ingrediente, para no mostrarlos como si fueran todo. */
export function cuentaDe(calculo) {
  const cuenta = { incompletos: [] };
  for (const [nombre, clave] of Object.entries(NUTRIENTES)) {
    const dato = calculo?.[clave];
    cuenta[nombre] = numeroODesconocido(dato?.value);
    if (cuenta[nombre] === null || (dato?.missing?.length ?? 0) > 0) cuenta.incompletos.push(nombre);
  }
  return cuenta;
}

const SIN_CUENTA = Object.freeze(cuentaDe(null));

export function recetaDe(fila) {
  return {
    id: fila.recipeId,
    versionId: fila.recipeVersionId,
    nombre: fila.name,
    descripcion: fila.description ?? null,
    porciones: fila.servings,
    tipos: fila.mealTypes ?? [],
    ingredientes: fila.ingredients.map((i) => ({ id: i.catalogItemId, nombre: i.name, cantidad: i.quantity.value, unidad: i.quantity.unit, estado: i.preparationState })),
    pasos: fila.steps ?? [],
    porPorcion: cuentaDe(fila.calculation?.perServing),
  };
}

export function filtrarEjercicios(ejercicios, { grupo, musculo, equipoDisponible, equipoAEvitar, patron, articulaciones } = {}) {
  const hay = equipoDisponible ? new Set([...equipoDisponible, ...SIEMPRE_HAY]) : null;
  const evitar = new Set(equipoAEvitar ?? []);
  let sinEquipo = 0;
  let sinMusculos = 0;
  const lista = ejercicios.filter((e) => {
    if (grupo && e.grupo !== grupo) return false;
    if (patron && e.patron !== patron) return false;
    if (articulaciones && e.articulaciones !== articulaciones) return false;
    if (hay || evitar.size > 0) {
      if (e.equipo.length === 0) {
        sinEquipo++;
        return false;
      }
      if (hay && !e.equipo.every((x) => hay.has(x))) return false;
      if (e.equipo.some((x) => evitar.has(x))) return false;
    }
    if (musculo) {
      if (e.zonas.length === 0) {
        sinMusculos++;
        return false;
      }
      if (!e.zonas.some((z) => z.zoneId === musculo)) return false;
    }
    return true;
  });
  // Con un músculo elegido, primero los que lo trabajan como principal; dentro de cada grupo queda el orden que traían.
  if (musculo) {
    const secundario = (e) => (e.zonas.some((z) => z.zoneId === musculo && z.role === 'PRIMARY') ? 0 : 1);
    lista.sort((a, b) => secundario(a) - secundario(b));
  }
  return { lista, sinEquipo, sinMusculos };
}

const ORDENES = {
  'más proteínas': (a) => -a.proteinas,
  'más proteínas por caloría': (a) => (a.kcal > 0 ? -a.proteinas / a.kcal : 0),
  'menos calorías': (a) => a.kcal,
  'más calorías': (a) => -a.kcal,
  'más fibra': (a) => (a.fibra === null ? 1 : -a.fibra),
};
export const ORDENES_DE_ALIMENTOS = Object.keys(ORDENES);

/**
 * Lo que tiene leche o huevo aunque BE lo guarde en otro grupo: la manteca está en «Aceites y grasas»; el chocolate con
 * leche, en «Azúcares y dulces». Se reconoce por el nombre, así que no alcanza para una alergia: eso se avisa siempre.
 */
const DE_ORIGEN_VEGETAL = /\b(leche|bebida|manteca|crema|yogur|queso) (de|a base de) (coco|almendras?|soja|mani|avena|arroz|cacao|caju|castanas?)\b/g;
const POR_EL_NOMBRE = {
  DAIRY: /\b(manteca|leche|lacte[oa]s?|quesos?|yogur|crema|ricota|muzzarella|helado|suero|caseina|flan)\b/,
  EGGS: /\b(huevos?|mayonesa|omelette|merengue)\b/,
};
/** `true` si el alimento es de alguno de esos grupos, por cómo lo guarda BE o por lo que dice su nombre. */
export function esDeAlgunGrupo(grupos, grupo, nombre) {
  if (grupos.has(grupo)) return true;
  const limpio = sinTildes(nombre).replace(DE_ORIGEN_VEGETAL, '');
  return [...grupos].some((g) => POR_EL_NOMBRE[g]?.test(limpio));
}

const enRango = (valor, minimo, maximo) => (minimo === undefined || valor >= minimo) && (maximo === undefined || valor <= maximo);

export function filtrarAlimentos(alimentos, f = {}) {
  const sinGrupos = new Set(f.sinGrupos ?? []);
  const lista = alimentos.filter(
    (a) =>
      (f.incluirSinVerificar || a.nivel !== 'UNVERIFIED') &&
      (sinGrupos.size === 0 || (a.grupo !== null && !esDeAlgunGrupo(sinGrupos, a.grupo, a.nombre))) &&
      (!f.grupo || a.grupo === f.grupo) &&
      enRango(a.proteinas, f.proteinasMinimas) &&
      enRango(a.kcal, f.kcalMinimas, f.kcalMaximas) &&
      enRango(a.carbohidratos, undefined, f.carbohidratosMaximos) &&
      enRango(a.grasas, undefined, f.grasasMaximas),
  );
  const clave = f.orden ? ORDENES[f.orden] : null;
  if (clave) lista.sort((a, b) => clave(a) - clave(b) || a.nombre.localeCompare(b.nombre, 'es'));
  return lista;
}

/** `grupoDe(id)`: el grupo de un alimento, o `null` si BE no lo tiene cargado. */
export function filtrarRecetas(recetas, f = {}, grupoDe = () => null) {
  const con = (f.conAlimentos ?? []).map(sinTildes);
  const sin = (f.sinAlimentos ?? []).map(sinTildes);
  const sinGrupos = new Set(f.sinGrupos ?? []);
  let sinSaber = 0;
  const lista = recetas.filter((r) => {
    if (f.tipo && !r.tipos.includes(f.tipo)) return false;
    const { kcal, proteinas } = r.porPorcion;
    if (f.proteinasMinimas !== undefined && !(proteinas !== null && proteinas >= f.proteinasMinimas)) return false;
    if ((f.kcalMinimas !== undefined || f.kcalMaximas !== undefined) && !(kcal !== null && enRango(kcal, f.kcalMinimas, f.kcalMaximas))) return false;
    const nombres = r.ingredientes.map((i) => sinTildes(i.nombre));
    if (!con.every((c) => nombres.some((n) => n.includes(c)))) return false;
    if (sin.some((s) => nombres.some((n) => n.includes(s)))) return false;
    if (sinGrupos.size > 0) {
      const grupos = r.ingredientes.map((i) => grupoDe(i.id));
      if (r.ingredientes.some((i, n) => esDeAlgunGrupo(sinGrupos, grupos[n], i.nombre))) return false;
      if (grupos.includes(null)) {
        sinSaber++;
        return false;
      }
    }
    return true;
  });
  return { lista, sinSaber };
}

export function sumarCuentas(cuentas) {
  const total = { incompletos: [] };
  for (const nombre of Object.keys(NUTRIENTES)) {
    const conocidos = cuentas.map((c) => c[nombre]).filter((v) => v !== null);
    total[nombre] = conocidos.length > 0 ? conocidos.reduce((a, b) => a + b, 0) : null;
    if (cuentas.some((c) => c.incompletos.includes(nombre))) total.incompletos.push(nombre);
  }
  return total;
}
const porVeces = (cuenta, veces) =>
  Object.fromEntries(Object.entries(cuenta).map(([k, v]) => [k, typeof v === 'number' ? v * veces : v]));

export function crearCatalogo(be, { ahora = Date.now } = {}) {
  const guardado = new Map();
  /** Lo guardado si sigue vigente; si no, se lee. Un error no se guarda, y dos pedidos juntos leen una sola vez. */
  function recordar(clave, leer) {
    const previo = guardado.get(clave);
    if (previo && ahora() - previo.cuando < VIGENCIA_MS) return previo.valor;
    const valor = leer();
    guardado.set(clave, { cuando: ahora(), valor });
    valor.catch(() => {
      if (guardado.get(clave)?.valor === valor) guardado.delete(clave);
    });
    return valor;
  }

  async function paginas(pedirPagina, tope = PAGINAS_MAXIMAS) {
    const filas = [];
    let cursor;
    for (let n = 0; n < tope; n++) {
      const { data, page } = await pedirPagina(cursor);
      filas.push(...data);
      if (!page.hasMore) return { filas, completa: true };
      cursor = page.nextCursor;
    }
    return { filas, completa: false };
  }
  async function entero(pedirPagina) {
    const { filas, completa } = await paginas(pedirPagina);
    if (!completa) throw new ErrorDeBe('El catálogo de BE no se pudo leer entero, así que no contesto con una parte.');
    return filas;
  }
  const deEjercicios = (q) => (cursor) =>
    be.leer('buscarEjercicios', { cuerpo: { q, withClassification: true, limit: POR_PAGINA, ...(cursor ? { cursor } : {}) } });
  const deAlimentos = (q) => (cursor) => be.leer('buscarAlimentos', { cuerpo: { q, limit: POR_PAGINA, ...(cursor ? { cursor } : {}) } });
  const deRecetas = (q) => (cursor) => be.leer('recetario', { consulta: { limit: POR_PAGINA, q, cursor } });
  /** Con texto se piden unas pocas páginas: BE ya trae primero lo que más se parece. */
  const conTexto = async (pedirPagina) => (await paginas(pedirPagina, PAGINAS_DE_TEXTO)).filas;
  const vigentes = (filas) => filas.filter((f) => f.available !== false && f.provenance !== DE_DEMOSTRACION);

  const ejercicios = () => recordar('ejercicios', async () => vigentes(await entero(deEjercicios(''))).map(ejercicioDe));
  const alimentos = () => recordar('alimentos', async () => vigentes(await entero(deAlimentos(''))).map(alimentoDe));
  const recetas = () => recordar('recetas', async () => (await entero(deRecetas(undefined))).map(recetaDe));
  const plantillas = () => recordar('plantillas', async () => (await be.leer('plantillasDeBe')).data);

  async function buscarEjercicios({ texto, ...filtros }) {
    const base = texto ? vigentes(await conTexto(deEjercicios(texto))).map(ejercicioDe) : await ejercicios();
    return filtrarEjercicios(base, filtros);
  }
  async function buscarAlimentos({ texto, ...filtros }) {
    return filtrarAlimentos(texto ? vigentes(await conTexto(deAlimentos(texto))).map(alimentoDe) : await alimentos(), filtros);
  }
  async function buscarRecetas({ texto, ...filtros }) {
    const base = texto ? (await conTexto(deRecetas(texto))).map(recetaDe) : await recetas();
    if (!filtros.sinGrupos?.length) return filtrarRecetas(base, filtros);
    const grupos = new Map((await alimentos()).map((a) => [a.id, a.grupo]));
    return filtrarRecetas(base, filtros, (id) => grupos.get(id) ?? null);
  }
  async function verReceta(id) {
    const receta = (await recetas()).find((r) => r.id === id);
    if (!receta) throw new ErrorDeBe('Esa receta no está en el Recetario de BE. Buscala de nuevo para tener su id.');
    return receta;
  }

  /** Lo que suman unos alimentos, con la cuenta de BE. */
  async function cuentaDeAlimentos(items) {
    const { data } = await be.leer('calcular', {
      cuerpo: {
        servings: 1,
        ingredients: items.map(({ alimento, cantidad, estado }) => ({
          catalogItemId: alimento.id,
          catalogItemVersionId: alimento.versionId,
          quantity: { value: cantidad, unit: alimento.unidad },
          preparationState: estado ?? 'AS_PURCHASED',
        })),
      },
    });
    return cuentaDe((data.calculation ?? data).total);
  }

  /** Cada comida se calcula en BE, con la misma cuenta que usa para una receta; acá solo se suman los resultados. */
  async function calcular(comidas) {
    const [porAlimento, porReceta] = await Promise.all([
      comidas.some((c) => c.alimentos?.length) ? alimentos().then((l) => new Map(l.map((a) => [a.id, a]))) : new Map(),
      comidas.some((c) => c.recetas?.length) ? recetas().then((l) => new Map(l.map((r) => [r.id, r]))) : new Map(),
    ]);
    const exigir = (mapa, id, que) => {
      const x = mapa.get(id);
      if (!x) throw new ErrorDeBe(`No hay ${que} con el id «${id}» en BE. Buscalo de nuevo para tener su id.`);
      return x;
    };
    // Primero se resuelven todos los ids: si uno no existe, no se le pide ninguna cuenta a BE.
    const resueltas = comidas.map((c) => ({
      nombre: c.nombre,
      alimentos: (c.alimentos ?? []).map((a) => ({ cantidad: a.cantidad, alimento: exigir(porAlimento, a.id, 'un alimento') })),
      recetas: (c.recetas ?? []).map((r) => ({ porciones: r.porciones, receta: exigir(porReceta, r.id, 'una receta') })),
    }));
    const calculadas = [];
    for (const c of resueltas) {
      const cuentas = c.recetas.map((r) => porVeces(r.receta.porPorcion, r.porciones));
      if (c.alimentos.length > 0) cuentas.push(await cuentaDeAlimentos(c.alimentos));
      calculadas.push({ ...c, cuenta: sumarCuentas(cuentas) });
    }
    return { comidas: calculadas, total: sumarCuentas(calculadas.map((c) => c.cuenta)) };
  }

  /** La cuenta de cada opción de un plan ya resuelto. Las opciones iguales se calculan una sola vez, de a cuatro. */
  async function calcularOpciones(plan) {
    const claveDe = (o) => o.items.map((x) => `${x.alimento.id}:${x.cantidad}`).sort().join('|');
    const pendientes = new Map(plan.dias.flatMap((d) => d.comidas.flatMap((c) => c.opciones.map((o) => [claveDe(o), o]))));
    const cuentas = new Map();
    const cola = [...pendientes];
    const trabajar = async () => {
      // Una opción a medias, todavía sin alimentos, no tiene cuenta: ni se pide ni vale cero.
      for (let x = cola.shift(); x; x = cola.shift()) cuentas.set(x[0], x[1].items.length > 0 ? await cuentaDeAlimentos(x[1].items) : SIN_CUENTA);
    };
    await Promise.all(Array.from({ length: 4 }, trabajar));
    return (opcion) => cuentas.get(claveDe(opcion));
  }

  const porId = async (lista) => new Map((await lista).map((x) => [x.id, x]));
  return {
    buscarEjercicios,
    buscarAlimentos,
    buscarRecetas,
    verReceta,
    plantillas,
    calcular,
    calcularOpciones,
    ejerciciosPorId: () => porId(ejercicios()),
    alimentosPorId: () => porId(alimentos()),
    recetasPorId: () => porId(recetas()),
  };
}
