'use client';

/**
 * El Recetario de BE, con el editor de recetas de siempre y la sesión de Administración: los alimentos son los verificados, y lo que se
 * guarda lo ven todos los profesionales de Nutrición.
 * - **No hay dos con el mismo nombre:** BE no la guarda y se dice.
 * - **Si otra persona la cambió mientras tanto,** no se la pisa: se dice, y al guardar de nuevo sale sobre la que hay.
 */
import { COPY_RECETARIO, COPY_RECETARIO_ADMINISTRADO as C, type AlimentoVerificado, type CalcularRecetaRequest, type CrearRecetaRequest, type Receta, type RecetaDeLaLista, type RecetaDelRecetarioAdministrada, type Resultado, type ResultadoAdministrativo } from '@be/domain';
import { useCallback, useMemo, useRef } from 'react';
import { alSalirDeLaSesion } from '../../../../lib/al-salir-de-la-sesion';
import { nuevaClaveDeIdempotencia } from '../../../../lib/api';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto, mensajeDeFallo } from '../../../../lib/intento';
import { fuenteDeAdministracion, type FuenteDelEditor } from '../../../pro/recipes/fuente-del-editor';
import type { ImagenPendiente } from '../../../pro/recipes/cargar-la-imagen';
import { algoCambio } from '../../datos/administracion';
import { conLaDuda, esDeLaApi, noAclara, SIN_SABER_SI_QUEDO, useGuardar } from '../../datos/guardar';
import { loQueNoSeAcepto, useLaFotoDe, type DeQuienEsLaFoto } from '../../datos/recetas';
import { altasSinRepetir, enviosSinRepetir, mandarElAlta } from '../../datos/una-vez';
import type { DondeSeEscribe, Elegible, LoQueSeSabeDeUno } from '../../recetas/donde-se-escribe';
import { SIN_SABER } from '../usar-mandar';
import { usePedir } from '../usar-pedir';

/** Se perdió la sesión: la página ya está yendo a la entrada. */
const PERDIDA: Resultado<never> = { ok: false, tipo: 'API', status: 401, codigo: 'SESSION_EXPIRED', issues: [] };
const seFue = (r: Resultado<unknown>): boolean => r === PERDIDA;

/** La que se mandó a crear y no se sabe si quedó: reintentar manda esa, aunque en el medio se haya cambiado algo. */
const nuevas = altasSinRepetir<CrearRecetaRequest>(nuevaClaveDeIdempotencia, (a, b) => a.name === b.name);
const cambios = enviosSinRepetir<Resultado<unknown>>(nuevaClaveDeIdempotencia, { esIncierto, noAclara });
alSalirDeLaSesion(() => {
  nuevas.olvidar();
  cambios.olvidar();
});
const iguales = (a: CrearRecetaRequest, b: CrearRecetaRequest): boolean => JSON.stringify(a) === JSON.stringify(b);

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
export async function laDeAhora(pedir: ReturnType<typeof usePedir>, receta: Pick<Receta, 'recipeId' | 'name'>): Promise<RecetaDelRecetarioAdministrada | null> {
  const r = await pedir((token) => apiAdministrativa.recetario(token, { availability: 'ALL', q: receta.name.slice(0, 80), limit: 50 }));
  return r?.ok ? (r.datos.data.find((x) => x.recipeId === receta.recipeId) ?? null) : null;
}

export function useEnElRecetario(): DondeSeEscribe {
  const pedir = usePedir();
  const con = useLaFuente();
  const { guardar } = useGuardar();
  const ventana = useRef({});
  /** Lo último que se mandó a corregir y no se sabe si quedó. */
  const dudosa = useRef(false);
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
  const corregirla = useCallback(
    async (receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) => {
        const { r, enDuda } = await cambios.mandar(JSON.stringify([receta.recipeId, receta.version, cuerpo]), (clave) => con((f) => f.editar(receta.recipeId, { ...cuerpo, expectedVersion: receta.version }, clave)));
        dudosa.current = enDuda;
        if (seFue(r)) return null;
        if (enDuda) return { noSePudo: SIN_SABER, enDuda, ahora: receta };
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
      },
    [con, pedir],
  );
  const corregir: DondeSeEscribe['corregir'] = useCallback((receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) => guardar(() => corregirla(receta, cuerpo, ingredientes)), [guardar, corregirla]);
  const crear: DondeSeEscribe['crear'] = useCallback(
    (cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) =>
      guardar(async () => {
        const { r, mando, enDuda } = await mandarElAlta(nuevas, cuerpo, ventana.current, {
          mandar: (alta) => con((f) => f.crear(alta.lo, alta.clave)),
          // En el Recetario no hay dos con el mismo nombre: una que se llama igual es la que quedó en duda.
          yaSeVe: () => false,
          esElMismo: iguales,
          salio: (x) => x.ok,
          esIncierto,
          noAclara,
        });
        if (seFue(r)) return null;
        if (!r.ok) return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : (conEseNombre(r) ?? loQueNoSeAcepto(r, ingredientes) ?? mensajeDeFallo(r)), enDuda };
        algoCambio();
        const receta = comoLaDelEditor(r.datos.data);
        // Había quedado la de antes del corte: lo que se cambió después se guarda encima.
        return iguales(mando, cuerpo) ? { receta } : corregirla(receta, cuerpo, ingredientes);
      }),
    [con, guardar, corregirla],
  );
  /** Al cerrar sin saber si quedó: si está, aparece en la lista. */
  const alIrse: DondeSeEscribe['alIrse'] = useCallback(() => {
    if (nuevas.enDuda() || dudosa.current) algoCambio();
    return undefined;
  }, []);
  return { ...deAca, crear, corregir, alIrse, ponerLaFoto };
}

/** Ponerle, cambiarle o sacarle la foto a una del Recetario de BE. */
export function useSuFotoEnElRecetario(pendiente: ImagenPendiente | null, alChocar?: () => Promise<void>) {
  const con = useLaFuente();
  const de: DeQuienEsLaFoto = {
    sesionPerdida: seFue,
    subir: ({ elegida, procedencia, autoria }, clave) => con((f) => f.subirImagen(elegida, { procedencia, autoria: autoria.trim() || null }, clave)),
    asociar: (receta, mediaId, expectedVersion, clave) => con((f) => f.asociarImagen(receta.recipeId, mediaId, expectedVersion, clave)),
    sacar: (receta, clave) => con((f) => f.retirarImagen!(receta.recipeId, receta.version, clave)),
    paraDejar: () => () => algoCambio(),
    volverALeer: async () => {
      await alChocar?.();
      algoCambio();
    },
  };
  return useLaFotoDe(de, pendiente);
}
