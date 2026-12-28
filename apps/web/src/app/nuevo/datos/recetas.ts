'use client';

/**
 * Las recetas: el Recetario de BE entero y las tuyas, una tuya con la historia de sus versiones, y copiar una del Recetario. Todo
 * sale de operaciones que ya existían (API-RCT-01 y 02, API-REC-01 a 03); las favoritas las lleva `favoritas.ts`.
 * - **Se leen enteras,** de a páginas: el mapa las muestra todas, y se busca y se elige en el navegador. Son pocas (150 de BE): no
 *   hace falta preguntarle a la API por cada filtro.
 * - **Se vuelven a leer cada vez que se entra.** Lo de la vez anterior se ve en el acto y lo nuevo lo reemplaza: las fotos vienen
 *   con sus rutas firmadas, que duran un rato, y una lectura nueva las renueva.
 * - **Lo que se cortó a mitad se dice:** hay más de las que se ven.
 * - Nada se adelanta: la copia aparece recién cuando la API contesta que quedó.
 * - **Copiar no se repite.** Si se corta la conexión, se vuelve a mandar lo mismo con la misma clave: BE no hace dos copias y
 *   contesta cuál es. Si tampoco llega, se dice que no se sabe, y al cerrar se vuelven a leer las tuyas.
 */
import { COPY_RECETAS, todasLasPaginas, type CrearRecetaRequest, type DetalleDeRecetaResponse, type ListaDeRecetasResponse, type RecetaDeLaLista } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import type { Terminada } from './estante';
import { conLaDuda, esDeLaApi, insistir, SIN_SABER_SI_QUEDO, useGuardar } from './guardar';
import type { NoSePudo } from './habituales';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface LasRecetas {
  readonly recetas: readonly RecetaDeLaLista[];
  /** Falso si la lectura se cortó a mitad: hay más de las que se ven. */
  readonly completas: boolean;
}
/** Una tuya, con sus versiones, de la más vieja a la más nueva. */
export type RecetaEntera = DetalleDeRecetaResponse['data'];

const TODAS = 'todas';
const recetario = estanteDeLaApi<LasRecetas>(1);
const tuyas = estanteDeLaApi<LasRecetas>(1);
const enteras = estanteDeLaApi<RecetaEntera>(2);
alSalirDeLaSesion(() => {
  recetario.olvidar();
  tuyas.olvidar();
  enteras.olvidar();
});

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

type UnaPagina = (filtro: { cursor?: string; limit: string }) => Promise<Resultado<ListaDeRecetasResponse>>;

async function leerTodas(pedir: UnaPagina, sesionPerdida: SesionPerdida): Promise<Terminada<LasRecetas, PorQueNo> | null> {
  const r = await todasLasPaginas(pedir);
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: { recetas: r.datos.data, completas: r.datos.completa } } : { tipo: 'falla', motivo: porQueNo(r) };
}

/** Las del Recetario de BE: las ven todos los profesionales de Nutrición y no se editan. */
export function useElRecetario(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerTodas((f) => api.recetarioDeBe(token, f), sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<LasRecetas, PorQueNo>(recetario, haceFalta ? TODAS : null, leer, 'de-nuevo');
}

/** Las que creaste o copiaste. */
export function useTusRecetas(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerTodas((f) => api.listarRecetas(token, f), sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<LasRecetas, PorQueNo>(tuyas, haceFalta ? TODAS : null, leer, 'de-nuevo');
}

/** Una tuya con la historia de sus versiones. Con `recipeId` en `null` (no hay una tuya abierta), no pide nada. */
export function useLaRecetaEntera(token: string, recipeId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    if (recipeId === null) return null;
    const r = await api.consultarReceta(token, recipeId);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, recipeId, sesionPerdida]);
  return useDelEstante<RecetaEntera, PorQueNo>(enteras, recipeId, leer, 'de-nuevo');
}

// ─── Copiar una del Recetario ─────────────────────────────────────────────────────────────────

/** Las tuyas como están ahora en BE, y quedan a la vista. Si no se puede, queda la lista que había. */
async function volverALeerLasTuyas(token: string): Promise<void> {
  const dejar = tuyas.paraDejar();
  const r = await todasLasPaginas((f) => api.listarRecetas(token, f));
  if (r.ok) dejar(TODAS, { recetas: r.datos.data, completas: r.datos.completa });
}

export function useCopiarDelRecetario(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  /** Devuelve la copia, que ya está entre las tuyas. */
  const copiar = useCallback(
    (recipeId: string) =>
      guardar(async (): Promise<{ readonly copia: RecetaDeLaLista } | NoSePudo | null> => {
        const clave = intento.actual(recipeId);
        const dejar = tuyas.paraDejar();
        const r = await insistir(() => api.copiarRecetaDelRecetario(token, recipeId, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esIncierto(r) ? SIN_SABER_SI_QUEDO : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_RECETAS.soloNutricion : mensajeDeFallo(r) };
        // Recién hecha no está en ningún plan.
        const copia: RecetaDeLaLista = { ...r.datos.data, usedInPlans: 0 };
        const hay = tuyas.ver(TODAS);
        if (hay?.tipo === 'lista') dejar(TODAS, { ...hay.valor, recetas: [copia, ...hay.valor.recetas.filter((x) => x.recipeId !== copia.recipeId)] });
        else void volverALeerLasTuyas(token);
        return { copia };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  /** Al cerrar sin saber si quedó: si está, aparece entre las tuyas. */
  const alIrse = useCallback(() => (intento.quedoIncierto() ? void volverALeerLasTuyas(token) : undefined), [token, intento]);
  return { guardando, copiar, alIrse };
}

// ─── Una nueva, de un plato del plan ─────────────────────────────────────────────────────────

/** Los alimentos que BE no aceptó, por su lugar en la receta: `ingredients[2].catalogItemVersionId`. */
const losQueNoVan = (r: Resultado<unknown>): readonly number[] => (!r.ok && r.tipo === 'API' ? [...new Set(r.issues.flatMap((x) => (/^ingredients\[(\d+)\]/.exec(x.path ?? '') ? [Number(/\d+/.exec(x.path!)![0])] : [])))] : []);

/**
 * Crea una tuya con los alimentos de un plato (API-REC-01). Una receta cita la versión de cada alimento: se leen en el momento.
 * `armar` recibe esas versiones y devuelve el cuerpo, o por qué no se puede.
 */
export function useGuardarComoReceta(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const crear = useCallback(
    (ids: readonly string[], armar: (versiones: ReadonlyMap<string, string>) => CrearRecetaRequest | NoSePudo, nombrar: (lugares: readonly number[]) => string) =>
      guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | NoSePudo | null> => {
        const leidos = await api.consultarAlimentos(token, [...new Set(ids)]);
        if (sesionPerdida(leidos)) return null;
        if (!leidos.ok) return { noSePudo: mensajeDeFallo(leidos) };
        const cuerpo = armar(new Map(leidos.datos.data.map((a) => [a.catalogItemId, a.versionId])));
        if ('noSePudo' in cuerpo) return cuerpo;
        const clave = intento.actual(JSON.stringify(cuerpo));
        const dejar = tuyas.paraDejar();
        const r = await insistir(() => api.crearReceta(token, cuerpo, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) {
          const lugares = losQueNoVan(r);
          return conLaDuda(r, esIncierto(r) ? SIN_SABER_SI_QUEDO : lugares.length > 0 ? nombrar(lugares) : mensajeDeFallo(r));
        }
        const receta: RecetaDeLaLista = { ...r.datos.data, usedInPlans: 0 };
        const hay = tuyas.ver(TODAS);
        if (hay?.tipo === 'lista') dejar(TODAS, { ...hay.valor, recetas: [receta, ...hay.valor.recetas.filter((x) => x.recipeId !== receta.recipeId)] });
        else void volverALeerLasTuyas(token);
        return { receta };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  /** Al cerrar sin saber si quedó: si está, aparece entre las tuyas. */
  const alIrse = useCallback(() => (intento.quedoIncierto() ? void volverALeerLasTuyas(token) : undefined), [token, intento]);
  return { guardando, crear, alIrse };
}
