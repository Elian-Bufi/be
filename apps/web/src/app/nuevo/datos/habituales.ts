'use client';

/**
 * Tus habituales: lo que tenés a mano para armar un plan. Todo sale de operaciones que ya existían (DL-109).
 * - **Ejercicios y alimentos** (API-HAB-01 y 02, API-HAN-01 y 02): una marca, que se pone y se saca.
 * - **Los repartos de macros** (API-HAN-06 a 08): se guardan con un nombre al fijar un objetivo.
 * - **Sesiones y comidas** (API-HAB-03 a 05, API-HAN-03 a 05): se guardan con un nombre desde el editor de un plan. Una que se
 *   quitó vuelve si se la guarda otra vez con el mismo nombre: así funciona «Deshacer».
 *
 * Nada se adelanta: la lista cambia recién cuando la API contesta que quedó.
 */
import { COPY_HABITUALES, todasLasPaginas, type ComidaEntrada, type ComidaHabitual, type EditarHabitualRequest, type EjercicioDeCatalogo, type ElementoDeCatalogo, type EstadoDeMarca, type RepartoHabitual, type SesionHabitual } from '@be/domain';
import { useCallback, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import type { EnElEstante, Estante } from './estante';
import { conUno, sinUno } from './listas';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

// ─── Las cinco listas ─────────────────────────────────────────────────────────────────────────

/** Una lista entera: cabe en un solo lugar del estante. */
const TODOS = 'todos';

interface Lista<V> {
  readonly estante: Estante<readonly V[], PorQueNo>;
  readonly leer: (token: string) => Promise<Resultado<{ readonly data: readonly V[] }>>;
  readonly claveDe: (v: V) => string;
}
/** Lo que se marca del catálogo. */
export interface ListaDeMarcas<V> extends Lista<V> {
  readonly marcar: (token: string, clave: string, state: EstadoDeMarca) => Promise<Resultado<unknown>>;
}
/** Lo que se guarda con un nombre. */
export interface Guardado {
  readonly presetId: string;
  readonly version: string;
  readonly name: string;
}
export interface ListaDeGuardados<V extends Guardado> extends Lista<V> {
  readonly editar: (token: string, presetId: string, cuerpo: EditarHabitualRequest) => Promise<Resultado<{ readonly data: V }>>;
  /** La guarda otra vez tal como era, con su nombre: es lo que trae de vuelta a una que se quitó. */
  readonly guardarDeNuevo: (token: string, v: V, intento: string) => Promise<Resultado<{ readonly data: V }>>;
}

export const EJERCICIOS: ListaDeMarcas<EjercicioDeCatalogo> = {
  estante: estanteDeLaApi(1),
  leer: (token) => api.listarEjerciciosHabituales(token),
  claveDe: (e) => e.exerciseId,
  marcar: (token, exerciseId, state) => api.marcarEjercicioHabitual(token, exerciseId, { state }),
};
export const ALIMENTOS: ListaDeMarcas<ElementoDeCatalogo> = {
  estante: estanteDeLaApi(1),
  leer: (token) => api.listarAlimentosHabituales(token),
  claveDe: (a) => a.catalogItemId,
  marcar: (token, catalogItemId, state) => api.marcarAlimentoHabitual(token, catalogItemId, { state }),
};
export const SESIONES: ListaDeGuardados<SesionHabitual> = {
  estante: estanteDeLaApi(1),
  leer: (token) => todasLasPaginas((f) => api.listarSesionesHabituales(token, f)),
  claveDe: (s) => s.presetId,
  editar: (token, presetId, cuerpo) => api.editarSesionHabitual(token, presetId, cuerpo),
  guardarDeNuevo: (token, s, intento) => api.guardarSesionHabitual(token, { name: s.name, structure: s.structure, copySuggestedLoads: s.copiedLoads }, intento),
};
export const COMIDAS: ListaDeGuardados<ComidaHabitual> = {
  estante: estanteDeLaApi(1),
  leer: (token) => todasLasPaginas((f) => api.listarComidasHabituales(token, f)),
  claveDe: (c) => c.presetId,
  editar: (token, presetId, cuerpo) => api.editarComidaHabitual(token, presetId, cuerpo),
  guardarDeNuevo: (token, c, intento) => api.guardarComidaHabitual(token, { name: c.name, structure: c.structure, copyQuantities: c.copiedQuantities }, intento),
};
export const REPARTOS: ListaDeGuardados<RepartoHabitual> = {
  estante: estanteDeLaApi(1),
  leer: (token) => api.listarRepartosHabituales(token),
  claveDe: (r) => r.presetId,
  editar: (token, presetId, cuerpo) => api.editarRepartoHabitual(token, presetId, cuerpo),
  guardarDeNuevo: (token, r, intento) => api.guardarRepartoHabitual(token, { name: r.name, distribution: r.distribution }, intento),
};
alSalirDeLaSesion(() => {
  for (const { estante } of [EJERCICIOS, ALIMENTOS, SESIONES, COMIDAS, REPARTOS]) estante.olvidar();
});

const loQueHay = <V>({ estante }: Lista<V>): readonly V[] => {
  const hay = estante.ver(TODOS);
  return hay?.tipo === 'lista' ? hay.valor : [];
};

/** Al entrar se vuelve a leer: también se marcan y se guardan desde los editores. */
function useLaLista<V>(cual: Lista<V>, token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(async () => {
    const r = await cual.leer(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [cual, token, sesionPerdida]);
  return useDelEstante<readonly V[], PorQueNo>(cual.estante, haceFalta ? TODOS : null, leer, 'de-nuevo');
}

/** Tus repartos, donde se escribe un objetivo. */
export const useLosRepartos = (token: string, sesionPerdida: SesionPerdida, haceFalta = true) => useLaLista(REPARTOS, token, sesionPerdida, haceFalta);

/** Lo que se está guardando ahora: ese botón espera, y los demás siguen andando. */
function useEnCurso() {
  const [enCurso, setEnCurso] = useState<ReadonlySet<string>>(() => new Set());
  const mientras = useCallback(async <R>(clave: string, hacer: () => Promise<R>): Promise<R> => {
    setEnCurso((x) => new Set(x).add(clave));
    try {
      return await hacer();
    } finally {
      setEnCurso((x) => new Set([...x].filter((c) => c !== clave)));
    }
  }, []);
  return { enCurso, mientras };
}

// ─── Lo que se marca ──────────────────────────────────────────────────────────────────────────

/** Lo que devuelve un cambio que no quedó; `null`, si se perdió la sesión (la página ya redirige). */
export interface NoSePudo {
  readonly noSePudo: string;
  /** Se mandó y no se sabe si quedó: al cerrar no se puede decir que se pierde. */
  readonly enDuda?: boolean;
}
export interface LoMarcado<V> {
  readonly lectura: EnElEstante<readonly V[], PorQueNo>;
  readonly releer: (deNuevo?: unknown) => void;
  readonly enCurso: ReadonlySet<string>;
  /** Dice en qué lugar estaba, para poder devolverlo ahí. */
  readonly quitar: (v: V) => Promise<{ readonly lugar: number } | NoSePudo | null>;
  readonly agregar: (v: V, lugar?: number) => Promise<{ readonly lugar: number } | NoSePudo | null>;
}

const YA_NO_ESTA_EN_EL_CATALOGO: ReadonlySet<string> = new Set(['EXERCISE_REFERENCE_INVALID', 'CATALOG_REFERENCE_INVALID', 'RESOURCE_NOT_FOUND']);
const porQueNoSeMarco = (r: Resultado<unknown>): string => (!r.ok && r.tipo === 'API' && YA_NO_ESTA_EN_EL_CATALOGO.has(r.codigo) ? COPY_HABITUALES.elementoNoDisponible : mensajeDeFallo(r));

export function useLoMarcado<V>(cual: ListaDeMarcas<V>, token: string, sesionPerdida: SesionPerdida): LoMarcado<V> {
  const { lectura, releer } = useLaLista(cual, token, sesionPerdida);
  const { enCurso, mientras } = useEnCurso();
  const cambiar = useCallback(
    (v: V, state: EstadoDeMarca, ponerEn: number) =>
      mientras(cual.claveDe(v), async () => {
        const clave = cual.claveDe(v);
        const dejar = cual.estante.paraDejar();
        const r = await cual.marcar(token, clave, state);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: porQueNoSeMarco(r) };
        const hay = loQueHay(cual);
        const estabaEn = hay.findIndex((x) => cual.claveDe(x) === clave);
        dejar(TODOS, state === 'MARKED' ? conUno(hay, v, ponerEn, cual.claveDe) : sinUno(hay, clave, cual.claveDe));
        return { lugar: state === 'MARKED' ? ponerEn : Math.max(0, estabaEn) };
      }),
    [cual, token, sesionPerdida, mientras],
  );
  const quitar = useCallback((v: V) => cambiar(v, 'REMOVED', 0), [cambiar]);
  const agregar = useCallback((v: V, lugar = 0) => cambiar(v, 'MARKED', lugar), [cambiar]);
  return { lectura, releer, enCurso, quitar, agregar };
}

// ─── Lo que se guarda con un nombre ───────────────────────────────────────────────────────────

export interface LoGuardado<V> {
  readonly lectura: EnElEstante<readonly V[], PorQueNo>;
  readonly releer: (deNuevo?: unknown) => void;
  readonly enCurso: ReadonlySet<string>;
  readonly renombrar: (v: V, name: string) => Promise<{ readonly quedo: V } | NoSePudo | null>;
  readonly quitar: (v: V) => Promise<{ readonly lugar: number } | NoSePudo | null>;
  readonly recuperar: (v: V, lugar: number) => Promise<{ readonly quedo: V } | NoSePudo | null>;
}

const esDeLaApi = (r: Resultado<unknown>, codigos: ReadonlySet<string>): boolean => !r.ok && r.tipo === 'API' && codigos.has(r.codigo);
const CAMBIO: ReadonlySet<string> = new Set(['VERSION_CONFLICT', 'RESOURCE_CONFLICT']);
const NO_ESTA: ReadonlySet<string> = new Set(['RESOURCE_NOT_FOUND']);
function porQueNoSeGuardo(r: Resultado<unknown>): string {
  if (esDeLaApi(r, new Set(['PRESET_NAME_TAKEN']))) return COPY_HABITUALES.nombreTomado;
  if (esDeLaApi(r, new Set(['EXERCISE_REFERENCE_INVALID', 'CATALOG_REFERENCE_INVALID']))) return 'Tiene algo que ya no está en el catálogo, y así no se puede volver a guardar.';
  if (esDeLaApi(r, CAMBIO)) return 'Cambió en otra pestaña. Fijate cómo quedó y probá de nuevo.';
  if (esDeLaApi(r, NO_ESTA)) return 'Ya no está entre tus habituales.';
  return mensajeDeFallo(r);
}

export function useLoGuardado<V extends Guardado>(cual: ListaDeGuardados<V>, token: string, sesionPerdida: SesionPerdida): LoGuardado<V> {
  const { lectura, releer } = useLaLista(cual, token, sesionPerdida);
  const { enCurso, mientras } = useEnCurso();
  const intento = useClaveDeIntento();
  /** Si cambió o se quitó en otra pestaña, primero se vuelve a leer la lista: lo que dice el aviso es lo que se ve. */
  const noQuedo = useCallback(
    async (r: Resultado<unknown>, dejar: (clave: string, valor: readonly V[]) => void): Promise<NoSePudo | null> => {
      if (sesionPerdida(r)) return null;
      if (esDeLaApi(r, CAMBIO) || esDeLaApi(r, NO_ESTA)) {
        const como = await cual.leer(token);
        if (sesionPerdida(como)) return null;
        if (como.ok) dejar(TODOS, como.datos.data);
      }
      return { noSePudo: porQueNoSeGuardo(r) };
    },
    [cual, token, sesionPerdida],
  );
  const renombrar = useCallback(
    (v: V, name: string) =>
      mientras(v.presetId, async () => {
        const dejar = cual.estante.paraDejar();
        const r = await cual.editar(token, v.presetId, { expectedVersion: v.version, name });
        if (!r.ok) return noQuedo(r, dejar);
        const quedo = r.datos.data;
        dejar(
          TODOS,
          loQueHay(cual).map((x) => (x.presetId === quedo.presetId ? quedo : x)),
        );
        return { quedo };
      }),
    [cual, token, mientras, noQuedo],
  );
  const quitar = useCallback(
    (v: V) =>
      mientras(v.presetId, async () => {
        const dejar = cual.estante.paraDejar();
        const r = await cual.editar(token, v.presetId, { expectedVersion: v.version, state: 'REMOVED' });
        if (!r.ok) return noQuedo(r, dejar);
        const hay = loQueHay(cual);
        const lugar = hay.findIndex((x) => x.presetId === v.presetId);
        dejar(TODOS, sinUno(hay, v.presetId, cual.claveDe));
        return { lugar: Math.max(0, lugar) };
      }),
    [cual, token, mientras, noQuedo],
  );
  const recuperar = useCallback(
    (v: V, lugar: number) =>
      mientras(v.presetId, async () => {
        const dejar = cual.estante.paraDejar();
        const r = await cual.guardarDeNuevo(token, v, intento.actual(`${v.presetId}|${v.version}`));
        intento.registrar(r);
        if (!r.ok) return noQuedo(r, dejar);
        const quedo = r.datos.data;
        dejar(TODOS, conUno(loQueHay(cual), quedo, lugar, cual.claveDe));
        return { quedo };
      }),
    [cual, token, mientras, noQuedo, intento],
  );
  return { lectura, releer, enCurso, renombrar, quitar, recuperar };
}

/** Guardar uno nuevo, o reemplazar el que tiene ese nombre. */
export function useGuardarUnReparto(token: string, sesionPerdida: SesionPerdida) {
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const guardar = async (name: string, distribution: RepartoHabitual['distribution'], pisa: RepartoHabitual | null): Promise<{ readonly quedo: RepartoHabitual } | NoSePudo | null> => {
    const cuerpo = { name, distribution, ...(pisa ? { replaces: pisa.presetId, expectedVersion: pisa.version } : {}) };
    const dejar = REPARTOS.estante.paraDejar();
    setEnviando(true);
    const r = await api.guardarRepartoHabitual(token, cuerpo, intento.actual(JSON.stringify(cuerpo)));
    intento.registrar(r);
    if (sesionPerdida(r)) return null;
    if (!r.ok) {
      // Si lo guardó o lo cambió en otra pestaña, la lista de acá está vieja: con la nueva se puede decir a cuál reemplaza.
      if (esDeLaApi(r, CAMBIO) || esDeLaApi(r, NO_ESTA) || esDeLaApi(r, new Set(['PRESET_NAME_TAKEN']))) {
        const como = await REPARTOS.leer(token);
        if (sesionPerdida(como)) return null;
        if (como.ok) dejar(TODOS, como.datos.data);
      }
      setEnviando(false);
      return { noSePudo: porQueNoSeGuardo(r), enDuda: esIncierto(r) };
    }
    const quedo = r.datos.data;
    dejar(TODOS, conUno(sinUno(loQueHay(REPARTOS), quedo.presetId, REPARTOS.claveDe), quedo, 0, REPARTOS.claveDe));
    setEnviando(false);
    return { quedo };
  };
  return { enviando, guardar };
}

/** Tus comidas habituales, para usar una o guardar otra. */
export const useLasComidasHabituales = (token: string, sesionPerdida: SesionPerdida) => useLaLista(COMIDAS, token, sesionPerdida);

/** Guardar una comida nueva, o reemplazar la que tiene ese nombre (API-HAN-04). */
export function useGuardarUnaComida(token: string, sesionPerdida: SesionPerdida) {
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const guardar = async (name: string, structure: ComidaEntrada, copyQuantities: boolean, pisa: ComidaHabitual | null): Promise<{ readonly quedo: ComidaHabitual } | NoSePudo | null> => {
    const cuerpo = { name, structure, copyQuantities, ...(pisa ? { replaces: pisa.presetId } : {}) };
    const dejar = COMIDAS.estante.paraDejar();
    setEnviando(true);
    try {
      const r = await api.guardarComidaHabitual(token, cuerpo, intento.actual(JSON.stringify(cuerpo)));
      intento.registrar(r);
      if (sesionPerdida(r)) return null;
      if (r.ok) {
        const quedo = r.datos.data;
        dejar(TODOS, conUno(sinUno(loQueHay(COMIDAS), quedo.presetId, COMIDAS.claveDe), quedo, 0, COMIDAS.claveDe));
        return { quedo };
      }
      // La lista de acá está vieja: con la nueva se puede decir a cuál reemplaza.
      if (esDeLaApi(r, CAMBIO) || esDeLaApi(r, NO_ESTA) || esDeLaApi(r, new Set(['PRESET_NAME_TAKEN']))) {
        const como = await COMIDAS.leer(token);
        if (sesionPerdida(como)) return null;
        if (como.ok) dejar(TODOS, como.datos.data);
      }
      return { noSePudo: porQueNoSeGuardo(r), enDuda: esIncierto(r) };
    } finally {
      setEnviando(false);
    }
  };
  return { enviando, guardar };
}
