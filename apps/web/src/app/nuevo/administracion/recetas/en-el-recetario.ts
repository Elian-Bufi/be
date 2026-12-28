'use client';

/**
 * El Recetario de BE, con el editor de recetas de siempre y la sesión de Administración: los alimentos son los verificados, y lo que se
 * guarda lo ven todos los profesionales de Nutrición.
 * - **No hay dos con el mismo nombre:** BE no la guarda y se dice.
 * - **Si otra persona la cambió mientras tanto,** no se la pisa: se dice, y al guardar de nuevo sale sobre la que hay.
 */
import { COPY_RECETARIO, COPY_RECETARIO_ADMINISTRADO as C, type AlimentoVerificado, type CalcularRecetaRequest, type CrearRecetaRequest, type Receta, type RecetaDeLaLista, type RecetaDelRecetarioAdministrada, type Resultado, type ResultadoAdministrativo } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { fuenteDeAdministracion, type FuenteDelEditor } from '../../../pro/recipes/fuente-del-editor';
import type { ImagenPendiente } from '../../../pro/recipes/cargar-la-imagen';
import { algoCambio } from '../../datos/administracion';
import { conLaDuda, esDeLaApi, insistir, useGuardar } from '../../datos/guardar';
import { loQueNoSeAcepto, useLaFotoDe, type DeQuienEsLaFoto } from '../../datos/recetas';
import type { DondeSeEscribe, Elegible, LoQueSeSabeDeUno } from '../../recetas/donde-se-escribe';
import { usePedir } from '../usar-pedir';

/** Se perdió la sesión: la página ya está yendo a la entrada. */
const PERDIDA: Resultado<never> = { ok: false, tipo: 'API', status: 401, codigo: 'SESSION_EXPIRED', issues: [] };
const seFue = (r: Resultado<unknown>): boolean => r === PERDIDA;

const sinReceta = () => null;
/** Le pide algo a la fuente de Administración con la sesión que haya en ese momento. */
function useLaFuente() {
  const pedir = usePedir();
  return useCallback(
    async <T>(hacer: (f: FuenteDelEditor) => Promise<Resultado<T>>): Promise<Resultado<T>> => ((await pedir((token) => hacer(fuenteDeAdministracion(apiAdministrativa, token, sinReceta)) as Promise<ResultadoAdministrativo<T>>)) as Resultado<T> | null) ?? PERDIDA,
    [pedir],
  );
}

/** La receta como la usa el editor: cuántos planes la ofrecen no lo dice Administración, y no se muestra. */
export const comoLaDelEditor = (r: Receta): RecetaDeLaLista => ({ ...r, usedInPlans: 0 });

/** Los que se encontraron en el buscador, para decir cuánto aporta cada uno mientras se escribe. */
const vistos = new Map<string, AlimentoVerificado>();
const delCatalogo = (id: string): LoQueSeSabeDeUno => {
  const a = vistos.get(id);
  return a && { ...a, retired: false, householdMeasures: [] };
};
const useAlimentos = () => delCatalogo;

const conEseNombre = (r: Resultado<unknown>): string | null => (!r.ok && r.tipo === 'API' && r.issues.some((i) => i.code === 'NAME_ALREADY_IN_RECIPE_BOOK') ? C.nombreRepetido : !r.ok && r.tipo === 'API' && r.issues.some((i) => i.code === 'OWN_FOOD_NOT_PROPOSABLE') ? COPY_RECETARIO.conAlimentoAMano : null);

/** La que hay ahora. Administración no tiene una lectura de a una: se la busca por su nombre. */
async function laDeAhora(pedir: ReturnType<typeof usePedir>, receta: Pick<Receta, 'recipeId' | 'name'>): Promise<RecetaDelRecetarioAdministrada | null> {
  const r = await pedir((token) => apiAdministrativa.recetario(token, { availability: 'ALL', q: receta.name.slice(0, 80), limit: 50 }));
  return r?.ok ? (r.datos.data.find((x) => x.recipeId === receta.recipeId) ?? null) : null;
}

export function useEnElRecetario(): DondeSeEscribe {
  const pedir = usePedir();
  const con = useLaFuente();
  const { guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const deAca = useMemo(
    () => ({
      alEmpezar: 'Apenas la guardes, la ven todos los profesionales de Nutrición.',
      siNoHay: 'Acá van solo los verificados: sumalo en Alimentos y volvé a buscarlo.',
      sesionPerdida: seFue,
      calcular: (pedido: CalcularRecetaRequest) => con((f) => f.calcular(pedido)),
      buscar: async (texto: string): Promise<Resultado<{ readonly data: readonly Elegible[] }>> => {
        const r = (await pedir((token) => apiAdministrativa.buscarVerificados(token, { q: texto.slice(0, 80), limit: 20 }))) as Resultado<{ data: AlimentoVerificado[] }> | null;
        if (r === null) return PERDIDA;
        if (!r.ok) return r;
        for (const a of r.datos.data) vistos.set(a.catalogItemId, a);
        return { ...r, datos: { data: r.datos.data.map((a) => ({ ...a, otroNombre: null, origen: null })) } };
      },
      useAlimentos,
    }),
    [con, pedir],
  );
  const { poner: ponerLaFoto } = useSuFotoEnElRecetario(null);
  const crear: DondeSeEscribe['crear'] = useCallback(
    (cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) =>
      guardar(async () => {
        const clave = intento.actual(JSON.stringify(cuerpo));
        const r = await insistir(() => con((f) => f.crear(cuerpo, clave)));
        intento.registrar(r);
        if (seFue(r)) return null;
        if (!r.ok) return conLaDuda(r, conEseNombre(r) ?? loQueNoSeAcepto(r, ingredientes) ?? mensajeDeFallo(r));
        algoCambio();
        return { receta: comoLaDelEditor(r.datos.data) };
      }),
    [con, guardar, intento],
  );
  const corregir: DondeSeEscribe['corregir'] = useCallback(
    (receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) =>
      guardar(async () => {
        const clave = intento.actual(JSON.stringify([receta.recipeId, receta.version, cuerpo]));
        const r = await insistir(() => con((f) => f.editar(receta.recipeId, { ...cuerpo, expectedVersion: receta.version }, clave)));
        intento.registrar(r);
        if (seFue(r)) return null;
        if (r.ok) {
          algoCambio();
          return { receta: comoLaDelEditor(r.datos.data) };
        }
        if (!esDeLaApi(r, 'VERSION_CONFLICT')) return { ...conLaDuda(r, conEseNombre(r) ?? loQueNoSeAcepto(r, ingredientes) ?? mensajeDeFallo(r)), ahora: receta };
        algoCambio();
        const hay = await laDeAhora(pedir, receta);
        if (!hay) return { noSePudo: 'Otra persona la cambió mientras la editabas. Lo que escribiste sigue acá: copiá lo que quieras conservar, cerrá y volvé a abrirla.', ahora: receta };
        return {
          noSePudo:
            hay.versionNumber === receta.versionNumber
              ? 'Mientras tanto cambió su foto, o si se ofrece. Guardá de nuevo: eso queda como está ahora.'
              : `Mientras tanto se guardó la versión ${hay.versionNumber} en otro lado. Lo que escribiste sigue acá: si guardás de nuevo, queda como la versión ${hay.versionNumber + 1}.`,
          ahora: comoLaDelEditor(hay),
        };
      }),
    [con, pedir, guardar, intento],
  );
  /** Al cerrar sin saber si quedó: si está, aparece en la lista. */
  const alIrse: DondeSeEscribe['alIrse'] = useCallback(() => {
    if (intento.quedoIncierto()) algoCambio();
    return undefined;
  }, [intento]);
  return { ...deAca, crear, corregir, alIrse, ponerLaFoto };
}

/** Ponerle, cambiarle o sacarle la foto a una del Recetario de BE. */
export function useSuFotoEnElRecetario(pendiente: ImagenPendiente | null) {
  const con = useLaFuente();
  const de: DeQuienEsLaFoto = {
    sesionPerdida: seFue,
    subir: ({ elegida, procedencia, autoria }, clave) => con((f) => f.subirImagen(elegida, { procedencia, autoria: autoria.trim() || null }, clave)),
    asociar: (receta, mediaId, expectedVersion, clave) => con((f) => f.asociarImagen(receta.recipeId, mediaId, expectedVersion, clave)),
    sacar: (receta, clave) => con((f) => f.retirarImagen!(receta.recipeId, receta.version, clave)),
    paraDejar: () => () => algoCambio(),
    volverALeer: async () => algoCambio(),
  };
  return useLaFotoDe(de, pendiente);
}
