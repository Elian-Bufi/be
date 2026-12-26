/**
 * Las plantillas propias del profesional: verlas y guardarlas. Una rutina entra **en preparación**: la termina de guardar
 * el profesional desde BE. Las comidas no tienen preparación en BE, así que entran como plantilla o como versión nueva.
 *
 * Nunca se pisa lo que el profesional cambió en BE: se escribe sobre la versión que se leyó, y si ahí hay algo que desde
 * acá no se puede volver a escribir (kilos, aproximaciones), no se toca.
 */
import { ErrorDeBe } from './be.mjs';
import { comidasGuardadas, paraGuardarComidas, resolverComidas } from './comidas.mjs';
import { loGuardado, paraGuardar, problemasDe, resolver, seConservaEntera } from './rutina.mjs';

const POR_PAGINA = 50;
const PAGINAS_MAXIMAS = 10;
const NO_SE_PISA = 'Tiene cosas cargadas en BE que desde acá no se pueden conservar, como kilos, aproximaciones o series distintas entre sí. Para no borrarlas no la toqué: cambiala en BE, o guardá esto como una plantilla nueva.';
const YA_CAMBIO = 'Cambió en BE desde que se leyó, así que no se tocó. Miralo de nuevo con ver_mis_plantillas y rehacé el cambio sobre lo que hay ahora.';

export function crearPlantillas(be, catalogo) {
  async function todas(nombre, consulta = {}) {
    const filas = [];
    let cursor;
    for (let n = 0; n < PAGINAS_MAXIMAS; n++) {
      const { data, page } = await be.leer(nombre, { consulta: { limit: POR_PAGINA, ...consulta, cursor } });
      filas.push(...data);
      if (!page.hasMore) return filas;
      cursor = page.nextCursor;
    }
    return filas;
  }
  /** Una lista, o `null` si la cuenta no tiene esa área. */
  const siTieneElArea = (lista) => lista.catch((e) => (e instanceof ErrorDeBe && e.codigo === 'SIN_AREA' ? null : Promise.reject(e)));

  async function listar() {
    const [rutinas, borradores, comidas] = await Promise.all([
      siTieneElArea(todas('rutinas', { state: 'ACTIVE' })),
      siTieneElArea(todas('borradores')),
      siTieneElArea(todas('comidas', { state: 'ACTIVE' })),
    ]);
    return { rutinas, borradores, comidas };
  }

  async function rutinaDeBe(tipo, id) {
    const { data } = await be.leer(tipo === 'borrador' ? 'borrador' : 'rutina', { id });
    const porId = await catalogo.ejerciciosPorId();
    // En una preparación, `exercises` va por versión; en una plantilla también, y alcanza con el id para buscar su ficha.
    const fichaDe = (versionId) => {
      const e = data.exercises?.[versionId];
      return e ? { id: e.exerciseId, nombre: e.exerciseName } : undefined;
    };
    return { data, completa: seConservaEntera(data, porId, fichaDe), rutina: loGuardado(data, fichaDe) };
  }
  async function comidasDeBe(id) {
    const { data } = await be.leer('unasComidas', { id });
    const [alimentos, recetas] = await Promise.all([catalogo.alimentosPorId(), catalogo.recetasPorId()]);
    const { plan, completa } = comidasGuardadas(data, alimentos, recetas);
    return { data, completa, plan };
  }
  async function ver(tipo, id) {
    if (tipo !== 'comidas') {
      const { data, completa, rutina } = await rutinaDeBe(tipo, id);
      return { version: data.version, completa, contenido: rutina };
    }
    const { data, completa, plan } = await comidasDeBe(id);
    return { version: data.version, completa, contenido: plan };
  }

  async function armarRutina(rutina) {
    const lista = resolver(rutina, await catalogo.ejerciciosPorId());
    const problemas = problemasDe(lista);
    if (problemas.length > 0) throw new ErrorDeBe(`Hay que corregir esto:\n${problemas.map((p) => `- ${p}`).join('\n')}`);
    return lista;
  }

  /** El borrador donde se va a escribir: uno nuevo, el que ya había o el que se abre desde una plantilla. */
  async function dondeEscribir(reemplaza) {
    if (!reemplaza) {
      const { data } = await be.escribir('crearBorrador', { cuerpo: {} });
      return { ...data, recien: true };
    }
    const { data, completa } = await rutinaDeBe(reemplaza.tipo, reemplaza.id);
    if (data.version !== reemplaza.version) throw new ErrorDeBe(YA_CAMBIO);
    if (!completa) throw new ErrorDeBe(NO_SE_PISA);
    if (reemplaza.tipo === 'borrador') return data;
    const abierto = await be.escribir('abrirBorrador', { id: reemplaza.id, cuerpo: {} });
    if (abierto.estado === 200) throw new ErrorDeBe(`Esa plantilla ya tiene cambios en preparación en BE [borrador ${abierto.data.draftId}]. Miralos primero y seguí sobre ellos.`);
    return { ...abierto.data, recien: true };
  }

  async function guardarRutina(rutina, reemplaza) {
    const lista = await armarRutina(rutina);
    const donde = await dondeEscribir(reemplaza);
    // El nombre de una plantilla que ya existe se cambia en BE, no desde sus cambios en preparación.
    const deUnaExistente = donde.templateId !== null;
    const cuerpo = {
      expectedVersion: donde.version,
      ...paraGuardar(lista),
      ...(deUnaExistente ? {} : { name: lista.nombre, description: lista.descripcion ?? null }),
    };
    let guardado;
    try {
      ({ data: guardado } = await be.escribir('escribirBorrador', { id: donde.draftId, cuerpo }));
    } catch (e) {
      // Con una respuesta de BE se sabe que no entró nada: no se deja un borrador vacío. Sin respuesta, no se toca.
      if (donde.recien && e.codigo !== 'SIN_RESPUESTA') await be.escribir('descartarBorrador', { id: donde.draftId, cuerpo: { expectedVersion: donde.version } }).catch(() => {});
      throw e;
    }
    // Ya quedó guardado: si la revisión no contesta, se dice eso y no que falló.
    const revision = await be.escribir('revisarBorrador', { id: guardado.draftId, cuerpo: { expectedVersion: guardado.version } }).then(
      (r) => r.data,
      () => null,
    );
    return { lista, guardado, revision, deUnaExistente };
  }

  async function armarComidas(plan) {
    const conRecetas = plan.dias.some((d) => d.comidas.some((c) => c.opciones.some((o) => o.recetas?.length || o.adapta_receta)));
    const [alimentos, recetas] = await Promise.all([catalogo.alimentosPorId(), conRecetas ? catalogo.recetasPorId() : new Map()]);
    return resolverComidas(plan, alimentos, recetas);
  }
  async function guardarComidas(plan, reemplaza) {
    const lista = await armarComidas(plan);
    const cuerpo = { structure: paraGuardarComidas(lista), copyQuantities: true };
    if (!reemplaza) {
      const { data } = await be.escribir('crearComidas', { cuerpo: { name: plan.nombre, description: plan.descripcion ?? null, ...cuerpo } });
      return { lista, guardado: data };
    }
    const { data: actual } = await comidasDeBe(reemplaza.id);
    if (actual.version !== reemplaza.version) throw new ErrorDeBe(YA_CAMBIO);
    // Las versiones anteriores quedan en BE: acá no se pierde nada.
    const { data } = await be.escribir('nuevaVersionDeComidas', { id: reemplaza.id, cuerpo: { expectedVersion: reemplaza.version, ...cuerpo } });
    return { lista, guardado: data };
  }

  return { listar, ver, armarRutina, guardarRutina, armarComidas, guardarComidas };
}
