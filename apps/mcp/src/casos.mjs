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
import { loQueEvitaSegunElFormulario } from './lo-que-evita.mjs';

const LETRAS = 'CDFHJKMNPQRTVWXY34679';
const AREAS = { nutrition: 'Nutrición', training: 'Entrenamiento', anthropometry: 'Antropometría' };
const DIAS_DE_MEDIDAS = 90;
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

  /** Lo que tiene que evitar (DL-259). `null`: no respondió. `undefined`: no se pudo leer, y eso también se dice. */
  async function loQueEvita(codigo) {
    const { id, areas } = elCaso(codigo);
    if (!areas.includes('nutrition')) return undefined;
    try {
      return loQueEvitaSegunElFormulario((await be.leer('respuestas', { id })).data.forms);
    } catch {
      return undefined;
    }
  }

  /** `que`: «resumen», «rutina vigente» o «comidas vigentes». Un plan entero es largo: va solo cuando se lo pide. */
  async function ver(codigo, que = 'resumen') {
    const { id, areas, hoy, nombre } = elCaso(codigo);
    const nombres = [nombre];
    // Un área que la persona dejó de compartir no es un error: no se lee y se dice que falta.
    const pedir = async (lectura, pedido) => {
      try {
        const r = (await be.leer(lectura, pedido)).data;
        nombresEn(r, nombres);
        return r;
      } catch (e) {
        if (e instanceof ErrorDeBe && ['SIN_AREA', 'RESOURCE_NOT_FOUND'].includes(e.codigo)) return null;
        throw e;
      }
    };
    const periodo = (dias) => ({ periodStart: restarDias(hoy, dias - 1), periodEnd: hoy });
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
        areas.includes('anthropometry') ? pedir('evolucion', { id, consulta: periodo(DIAS_DE_MEDIDAS) }) : null,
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
    const texto = JSON.stringify(sale);
    const mal = loQueNoDebeSalir(texto, nombres, new Set([...ejercicios.keys(), ...alimentos.keys(), ...recetas.keys()]));
    if (mal.length > 0) throw new ErrorDeBe(`El filtro frenó este caso: quedaba ${mal.join(' y ')} en lo que iba a salir. No salió nada. Hay que verlo directamente en BE.`);
    return texto;
  }

  return { personas, codigoPara, elCaso, ver, loQueEvita, hayAbiertos: () => casos.size > 0 };
}
