'use client';

/**
 * Lo que la pantalla de Plantillas lee de la API, con lo que esta pestaña recuerda mientras dura la sesión (`estante.ts`).
 * Todo sale de operaciones que ya existían: la versión nueva no cambia la API.
 * - **Las de BE** (API-TPB-01) vienen enteras y todas juntas.
 * - **Las tuyas** vienen como lista; el detalle con sus ejercicios, de a una (API-TPL-03). Se piden cuando la tapa está por
 *   verse, de a cuatro a la vez.
 * - **Los músculos y la foto de cada ejercicio** salen de su ficha visual (API-EJE-05), de a 50; qué movimiento es, del
 *   catálogo con su clasificación (DL-197), entero y una sola vez.
 * Al cerrar la sesión, o si entra otra cuenta en la misma pestaña, se olvida todo.
 */
import type {
  FichaVisualDeEjercicio,
  PatronDeMovimiento,
  PlantillaDeBeApi,
  PlantillaDeEntrenamiento,
  PreparacionDePlantilla,
  ResumenDePlantillaDeEntrenamiento,
  ResumenDePreparacionDePlantilla,
  VersionDePlantillaDeEntrenamiento,
} from '@be/domain';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { crearEstante, crearEstantePorLotes } from './estante';
import { porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export type { PorQueNo, SesionPerdida } from './usar-estante';

const lasDeBe = crearEstante<readonly PlantillaDeBeApi[], PorQueNo>(1);
const detalles = crearEstante<PlantillaDeEntrenamiento, PorQueNo>(4);
const abiertas = crearEstante<PlantillaDeEntrenamiento, PorQueNo>(2);
const preparaciones = crearEstante<PreparacionDePlantilla, PorQueNo>(2);
const versiones = crearEstante<readonly VersionDePlantillaDeEntrenamiento[], PorQueNo>(1);
const fichas = crearEstantePorLotes<FichaVisualDeEjercicio, PorQueNo>(50);
const movimientos = crearEstante<ReadonlyMap<string, PatronDeMovimiento | null>, PorQueNo>(1);
alSalirDeLaSesion(() => {
  lasDeBe.olvidar();
  detalles.olvidar();
  abiertas.olvidar();
  preparaciones.olvidar();
  versiones.olvidar();
  fichas.olvidar();
  movimientos.olvidar();
});

const TODAS = 'todas';
/** Las Plantillas de BE que se pueden usar hoy. */
export function useLasDeBe(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.plantillasDeBe(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly PlantillaDeBeApi[], PorQueNo>(lasDeBe, TODAS, leer);
}

/** El detalle de una plantilla, tal como está en esa versión: si cambia algo (el nombre, sus ejercicios), es otra lectura. */
const claveDelDetalle = (p: Pick<ResumenDePlantillaDeEntrenamiento, 'templateId' | 'version'>): string => `${p.templateId}|${p.version}`;

/** El detalle de una plantilla tuya. Con `plantilla` en `null` (todavía no está por verse), no pide nada. */
export function useDetalleDeLaPlantilla(token: string, plantilla: Pick<ResumenDePlantillaDeEntrenamiento, 'templateId' | 'version'> | null, sesionPerdida: SesionPerdida) {
  const templateId = plantilla?.templateId ?? null;
  const leer = useCallback(async () => {
    const r = await api.consultarPlantillaDeEntrenamiento(token, templateId ?? '');
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    abiertas.dejar(r.datos.data.templateId, r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [templateId, token, sesionPerdida]);
  return useDelEstante<PlantillaDeEntrenamiento, PorQueNo>(detalles, plantilla ? claveDelDetalle(plantilla) : null, leer);
}

/** Deja el detalle que devolvió un cambio (el nombre, retirarla): no hace falta volver a pedirlo. */
export function dejarElDetalle(p: PlantillaDeEntrenamiento): void {
  detalles.dejar(claveDelDetalle(p), p);
  abiertas.dejar(p.templateId, p);
}

/**
 * La plantilla que se abrió, por su identidad. Si ya se había leído, se ve enseguida; al abrirla se vuelve a pedir igual:
 * pudo cambiar en el editor o en otra pestaña.
 */
export function usePlantillaAbierta(token: string, templateId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.consultarPlantillaDeEntrenamiento(token, templateId);
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    detalles.dejar(claveDelDetalle(r.datos.data), r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [templateId, token, sesionPerdida]);
  const abierta = useDelEstante<PlantillaDeEntrenamiento, PorQueNo>(abiertas, templateId, leer);
  const { releer } = abierta;
  useEffect(() => releer(true), [releer]);
  return abierta;
}

/** Lo que lleva una que quedó sin terminar (API-TPL-09), para su tapa. Con `null`, no pide nada. */
export function useDetalleDeLaPreparacion(token: string, preparacion: Pick<ResumenDePreparacionDePlantilla, 'draftId' | 'version'> | null, sesionPerdida: SesionPerdida) {
  const draftId = preparacion?.draftId ?? null;
  const leer = useCallback(async () => {
    const r = await api.consultarPreparacionDePlantilla(token, draftId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [draftId, token, sesionPerdida]);
  return useDelEstante<PreparacionDePlantilla, PorQueNo>(preparaciones, preparacion ? `${preparacion.draftId}|${preparacion.version}` : null, leer);
}

/** Las versiones de una tuya (API-TPL-14), de la más nueva a la primera. Se vuelven a leer cada vez: cada plan nuevo las cambia. */
export function useLasVersiones(token: string, templateId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.versionesDePlantillaDeEntrenamiento(token, templateId);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [templateId, token, sesionPerdida]);
  const leidas = useDelEstante<readonly VersionDePlantillaDeEntrenamiento[], PorQueNo>(versiones, templateId, leer);
  const { releer } = leidas;
  useEffect(() => releer(true), [releer]);
  return leidas;
}

export interface LosEjercicios {
  /** Si ya llegó la respuesta de todos, con o sin ficha. */
  readonly estado: 'cargando' | 'lista' | 'falla';
  readonly motivo: PorQueNo | null;
  readonly ficha: (exerciseId: string | null) => FichaVisualDeEjercicio | null;
  /** Las zonas de cada uno, para las cuentas. */
  readonly zonas: ReadonlyMap<string, readonly ZonaDelEjercicio[]>;
  readonly releer: () => void;
}

/** Las fichas de unos ejercicios: su foto y sus músculos. */
export function useLosEjercicios(token: string, ids: readonly string[], sesionPerdida: SesionPerdida): LosEjercicios {
  const clave = ids.join(',');
  const vuelta = useSyncExternalStore(fichas.suscribir, fichas.vuelta, () => 0);
  const releer = useCallback(() => {
    if (!clave) return;
    fichas.pedir(clave.split(','), async (lote) => {
      const r = await api.fichasVisualesDeEjercicios(token, lote);
      if (sesionPerdida(r)) return null;
      return r.ok ? { tipo: 'lista', valor: new Map(r.datos.data.map((f) => [f.exerciseId, f])) } : { tipo: 'falla', motivo: porQueNo(r) };
    });
  }, [clave, token, sesionPerdida]);
  useEffect(releer, [releer]);
  return useMemo(() => {
    // `vuelta` cambia con cada respuesta del estante: por eso está entre lo que obliga a volver a mirar.
    void vuelta;
    const lista = clave ? clave.split(',') : [];
    const leidas = lista.map((id) => fichas.ver(id));
    const falla = leidas.find((l) => l?.tipo === 'falla');
    const zonas = new Map<string, readonly ZonaDelEjercicio[]>();
    for (const [i, l] of leidas.entries()) if (l?.tipo === 'lista' && l.valor) zonas.set(lista[i], l.valor.muscleZones);
    return {
      estado: falla ? 'falla' : leidas.every((l) => l?.tipo === 'lista') ? 'lista' : 'cargando',
      motivo: falla?.tipo === 'falla' ? falla.motivo : null,
      ficha: (id) => {
        const l = id ? fichas.ver(id) : undefined;
        return l?.tipo === 'lista' ? l.valor : null;
      },
      zonas,
      releer,
    };
  }, [clave, vuelta, releer]);
}

/** Qué movimiento es cada ejercicio del catálogo (empuje, tracción…). `null`: está, y todavía no se clasificó. */
export function useLosMovimientos(token: string, sesionPerdida: SesionPerdida, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const todos = new Map<string, PatronDeMovimiento | null>();
    let cursor: string | null = null;
    do {
      const r: Awaited<ReturnType<typeof api.paginaDelCatalogoDeEjercicios>> = await api.paginaDelCatalogoDeEjercicios(token, cursor);
      if (sesionPerdida(r)) return null;
      if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
      for (const e of r.datos.data) todos.set(e.exerciseId, e.classification?.movementPattern ?? null);
      cursor = r.datos.page.nextCursor;
    } while (cursor);
    return { tipo: 'lista', valor: todos } as const;
  }, [token, sesionPerdida]);
  return useDelEstante<ReadonlyMap<string, PatronDeMovimiento | null>, PorQueNo>(movimientos, haceFalta ? TODAS : null, leer);
}
