/**
 * Los casos: una persona vista a través del filtro, con un código al azar en lugar del nombre (DL-257).
 *
 * El código no es un hash: un hash de un nombre se adivina probando nombres. Es azar, y lo que lo une con la persona vive en
 * la memoria de este proceso, en la máquina del profesional: no se escribe en ningún archivo y se pierde al cerrar.
 */
import { randomInt } from 'node:crypto';
import { ErrorDeBe } from './be.mjs';
import { paraEvitar } from './evitar.mjs';
import { entrenamientoDe, loQueNoDebeSalir, medidasDe, nutricionDe, planDeComidas, planDeEntrenamiento, SEMANAS } from './filtro.mjs';
import { loQueEvitaSegunElFormulario, loQueFaltaResponder } from './lo-que-evita.mjs';
import { AREAS_DE_REVISION, cuerpoDelBorrador, datosDeEntrenamiento, datosDeMedidas, datosDeNutricion, DIAS_DE_LAS_MEDIDAS, revisarHallazgos } from './revision.mjs';

const LETRAS = 'CDFHJKMNPQRTVWXY34679';
const AREAS = { nutrition: 'Nutrición', training: 'Entrenamiento', anthropometry: 'Antropometría' };
const PAGINAS_MAXIMAS = 20;
const restarDias = (fecha, n) => new Date(Date.parse(`${fecha}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** Todos los nombres de personas que trae una respuesta de BE, estén donde estén. */
function nombresEn(x, lista = []) {
  if (Array.isArray(x)) x.forEach((y) => nombresEn(y, lista));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) k === 'displayName' ? lista.push(v) : nombresEn(v, lista);
  return lista;
}

export function crearCasos(be, catalogo, azar = randomInt) {
  const casos = new Map();
  /** Los datos que se mostraron para cada revisión: lo que se deje se controla contra eso mismo. */
  const mostrados = new Map();
  /** La versión del borrador que dejó este conector. Uno que escribió o tocó el profesional no se pisa. */
  const dejados = new Map();

  /** Quiénes son, para mostrárselo **al profesional**: nada de esto va en la respuesta de una herramienta. */
  async function personas() {
    const porId = new Map();
    let hoy;
    let cursor;
    for (let n = 0; n < PAGINAS_MAXIMAS; n++) {
      const { data, page } = await be.leer('seguimientos', { consulta: { limit: 50, cursor } });
      hoy = data.today;
      for (const f of data.items) {
        const p = porId.get(f.advisee.identityId) ?? { id: f.advisee.identityId, nombre: f.advisee.displayName, areas: [] };
        p.areas.push(f.domain);
        porId.set(p.id, p);
      }
      if (!page?.hasMore) break;
      cursor = page.nextCursor;
    }
    const vistos = new Map();
    const lista = [...porId.values()].map((p) => {
      const rotulo = `${p.nombre} · ${p.areas.map((a) => AREAS[a] ?? a).join(', ')}`;
      const n = (vistos.get(rotulo) ?? 0) + 1;
      vistos.set(rotulo, n);
      return { ...p, rotulo: n === 1 ? rotulo : `${rotulo} (${n})` };
    });
    return { hoy, lista };
  }

  function codigoPara(persona, hoy) {
    for (const [codigo, c] of casos) {
      if (c.id === persona.id) {
        casos.set(codigo, { ...persona, hoy });
        return codigo;
      }
    }
    let codigo;
    do codigo = Array.from({ length: 4 }, () => LETRAS[azar(LETRAS.length)]).join('');
    while (casos.has(codigo));
    casos.set(codigo, { ...persona, hoy });
    return codigo;
  }
  const elCaso = (codigo) => {
    const c = casos.get(codigo);
    if (!c) throw new ErrorDeBe('Ese caso no está abierto: los códigos duran lo que dura la conversación. Pedí elegir_caso.');
    return c;
  };

  /** Lo que tiene que evitar (DL-259) y cuál de las dos preguntas falta. `undefined`: no se pudo leer, y eso también se dice. */
  async function loQueEvita(codigo) {
    const { id, areas } = elCaso(codigo);
    if (!areas.includes('nutrition')) return undefined;
    try {
      const { forms } = (await be.leer('respuestas', { id })).data;
      return { evita: loQueEvitaSegunElFormulario(forms), faltan: loQueFaltaResponder(forms) };
    } catch {
      return undefined;
    }
  }

  /** Un área que la persona dejó de compartir no es un error: no se lee y se dice que falta. */
  const lector = (nombres) => async (lectura, pedido) => {
    try {
      const r = (await be.leer(lectura, pedido)).data;
      nombresEn(r, nombres);
      return r;
    } catch (e) {
      if (e instanceof ErrorDeBe && ['SIN_AREA', 'RESOURCE_NOT_FOUND'].includes(e.codigo)) return null;
      throw e;
    }
  };
  const periodoHasta = (hoy) => (dias) => ({ periodStart: restarDias(hoy, dias - 1), periodEnd: hoy });
  const quePaseLaRed = (texto, nombres, ids) => {
    const mal = loQueNoDebeSalir(texto, nombres, ids);
    if (mal.length > 0) throw new ErrorDeBe(`El filtro frenó este caso: quedaba ${mal.join(' y ')} en lo que iba a salir. No salió nada. Hay que verlo directamente en BE.`);
    return texto;
  };

  /** `que`: «resumen», «rutina vigente» o «comidas vigentes». Un plan entero es largo: va solo cuando se lo pide. */
  async function ver(codigo, que = 'resumen') {
    const { id, areas, hoy, nombre } = elCaso(codigo);
    const nombres = [nombre];
    const pedir = lector(nombres);
    const periodo = periodoHasta(hoy);
    const planVigente = async (lista, uno) => {
      const v = (await pedir(lista, { id, consulta: { limit: 50 } }))?.find((p) => p.isEffective);
      return v ? pedir(uno, { id: v.planId }) : null;
    };
    const [ejercicios, alimentos] = await Promise.all([
      areas.includes('training') ? catalogo.ejerciciosPorId() : new Map(),
      areas.includes('nutrition') ? catalogo.alimentosPorId() : new Map(),
    ]);
    const evita = que !== 'rutina vigente' && areas.includes('nutrition') ? { para_evitar: paraEvitar(await loQueEvita(codigo)) } : {};
    const recetas = que === 'comidas vigentes' && areas.includes('nutrition') ? await catalogo.recetasPorId() : new Map();
    let sale;
    if (que === 'resumen') {
      const [entreno, nutri, evolucion] = await Promise.all([
        areas.includes('training') ? pedir('contextoDeEntrenamiento', { id, consulta: periodo(SEMANAS * 7) }) : null,
        areas.includes('nutrition') ? pedir('contextoDeNutricion', { id, consulta: periodo(SEMANAS * 7) }) : null,
        areas.includes('anthropometry') ? pedir('evolucion', { id, consulta: periodo(DIAS_DE_LAS_MEDIDAS) }) : null,
      ]);
      sale = {
        caso: codigo,
        periodo: `Las últimas ${SEMANAS} semanas: la 1 es la más vieja y la ${SEMANAS}, la de ahora`,
        ...(entreno ? { entrenamiento: entrenamientoDe(entreno, ejercicios) } : {}),
        ...(nutri ? { nutricion: nutricionDe(nutri, alimentos) } : {}),
        ...evita,
        ...(evolucion ? { medidas: medidasDe(evolucion) } : {}),
      };
    } else {
      const esRutina = que === 'rutina vigente';
      const plan = !areas.includes(esRutina ? 'training' : 'nutrition')
        ? null
        : await (esRutina ? planVigente('planesDeEntrenamiento', 'planDeEntrenamiento') : planVigente('planesDeNutricion', 'planDeNutricion'));
      if (!plan) throw new ErrorDeBe('Este caso no tiene un plan vigente de esa área, o no la comparte con la cuenta del conector.');
      sale = { caso: codigo, ...evita, ...(esRutina ? planDeEntrenamiento(plan, ejercicios) : planDeComidas(plan, alimentos, recetas)) };
    }
    return quePaseLaRed(JSON.stringify(sale), nombres, new Set([...ejercicios.keys(), ...alimentos.keys(), ...recetas.keys()]));
  }

  // ─── La revisión en borrador (DL-267) ──────────────────────────────────────

  const claveDe = (caso, area) => `${elCaso(caso).id} ${area}`;
  function areaDelCaso(caso, area) {
    if (!elCaso(caso).areas.includes(AREAS_DE_REVISION[area].codigo)) throw new ErrorDeBe(`Este caso no comparte ${AREAS_DE_REVISION[area].nombre} con la cuenta del conector.`);
    return AREAS_DE_REVISION[area];
  }

  /** Los datos numerados de un área, en renglones. */
  async function datosParaRevisar(caso, area) {
    areaDelCaso(caso, area);
    const { id, areas, hoy, nombre } = elCaso(caso);
    const nombres = [nombre];
    const pedir = lector(nombres);
    const periodo = periodoHasta(hoy);
    const deSeisSemanas = { id, consulta: periodo(SEMANAS * 7) };
    const evolucion = areas.includes('anthropometry') ? pedir('evolucion', { id, consulta: periodo(DIAS_DE_LAS_MEDIDAS) }) : null;
    let datos;
    if (area === 'entrenamiento') {
      const [ejercicios, entreno, previsto] = await Promise.all([catalogo.ejerciciosPorId(), pedir('contextoDeEntrenamiento', deSeisSemanas), pedir('previsto', deSeisSemanas)]);
      datos = entreno && datosDeEntrenamiento(entrenamientoDe(entreno, ejercicios, { vezPorVez: true }), previsto?.result ?? null, hoy);
    } else {
      const comido = async (metric) => (await pedir('comidoPorDia', { id, consulta: { ...deSeisSemanas.consulta, metric, grain: 'DAY' } }))?.result ?? null;
      const [alimentos, nutri, kcal, proteinas, carbohidratos, grasas] = await Promise.all([catalogo.alimentosPorId(), pedir('contextoDeNutricion', deSeisSemanas), ...['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'].map(comido)]);
      datos = nutri && datosDeNutricion(nutricionDe(nutri, alimentos), { kcal, proteinas, carbohidratos, grasas }, deSeisSemanas.consulta.periodStart, hoy);
    }
    if (!datos) throw new ErrorDeBe('No se pudieron leer los datos de esta área: la persona pudo dejar de compartirla.');
    const medidas = await evolucion;
    if (medidas) datos.push(...datosDeMedidas(medidasDe(medidas)));
    const texto = quePaseLaRed(datos.map((d) => `${d.codigo} · ${d.texto}${d.grafico ? '' : ' [sin gráfico]'}`).join('\n'), nombres, new Set());
    mostrados.set(claveDe(caso, area), datos);
    return texto;
  }

  /** Lo que se dejaría en BE, sin dejarlo: los problemas de cada hallazgo o el informe listo. */
  function revisar(caso, area, hallazgos) {
    areaDelCaso(caso, area);
    const datos = mostrados.get(claveDe(caso, area));
    if (!datos) throw new ErrorDeBe('Primero pedí los datos con preparar_revision: cada hallazgo tiene que citar los suyos.');
    return { ...revisarHallazgos(hallazgos, datos, elCaso(caso).hoy), datos };
  }
  const YA_HAY = 'En BE ya hay un borrador de esta revisión que no dejó este conector, o que cambió después. No lo toqué: el profesional puede seguirlo o descartarlo ahí.';
  /** La versión sobre la que se puede escribir: 0 si no hay borrador. Si hay uno ajeno, no se sigue. */
  async function versionParaDejar(caso, area) {
    const { leerBorrador } = areaDelCaso(caso, area);
    if (!(await be.leer('hayRevisiones')).data.enabled) throw new ErrorDeBe('Esta cuenta no tiene prendida en BE la revisión con hallazgos.');
    const version = (await be.leer(leerBorrador, { id: elCaso(caso).id })).data?.version ?? 0;
    if (version > 0 && dejados.get(claveDe(caso, area)) !== version) throw new ErrorDeBe(YA_HAY);
    return version;
  }
  async function dejar(caso, area, findings) {
    const { id, hoy } = elCaso(caso);
    const version = await versionParaDejar(caso, area);
    try {
      const { data } = await be.escribirDeCaso(areaDelCaso(caso, area).dejar, { id, cuerpo: cuerpoDelBorrador(findings, hoy, version) });
      dejados.set(claveDe(caso, area), data.version);
    } catch (e) {
      if (e instanceof ErrorDeBe && e.codigo === 'VERSION_CONFLICT') throw new ErrorDeBe(YA_HAY);
      if (e instanceof ErrorDeBe && e.codigo === 'SIN_RESPUESTA') throw new ErrorDeBe('BE no contestó y no sé si el borrador quedó. El profesional lo puede ver en la revisión de esa persona.');
      throw e;
    }
  }

  return { personas, codigoPara, elCaso, ver, loQueEvita, datosParaRevisar, revisar, versionParaDejar, dejar, hayAbiertos: () => casos.size > 0 };
}
