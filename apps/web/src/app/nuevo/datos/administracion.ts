'use client';

/**
 * Lo que se lee en Administración. Cada cosa queda en su estante mientras dura esa sesión, que no es la del espacio profesional.
 * - **Al llegar a una página se vuelve a leer,** con lo anterior a la vista: la cola la mueve más de una persona a la vez.
 * - **Cuando algo cambia** (`algoCambio`), se vuelve a leer todo lo que está a la vista: la cuenta de la barra, la lista y lo abierto
 *   dicen siempre lo mismo.
 * - **Lo que espera se lee entero** (hasta 200 de cada cosa): se cuenta y se ordena. Lo resuelto, de a una hoja.
 */
import type { Alcance, CuentasPorAreaResponse, DetalleDeIncidenciaResponse, EntradaDelHistorialAdministrativo, EstadoDeIncidencia, EstadoDeSesionAdministrativaResponse, FichaDeProfesionalResponse, IncidenciaAdministrativa, PedidoParaSerProfesionalAdministrativo, ProfesionalDeLaLista, ResultadoAdministrativo, SituacionDeArea, CategoriaDeIncidencia } from '@be/domain';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { apiAdministrativa as api } from '../../../lib/api-administrativa';
import type { Cuantos, PedidoDeDatos } from '../administracion/cola';
import { usePedir } from '../administracion/usar-pedir';
import type { EnElEstante, Estante } from './estante';
import { leerHojas, type EnHojas, type Hoja, type LeerUnaHoja } from './hojas';
import { estanteDeLaApi, porQueNo, useDelEstante, useSigueAca, type PorQueNo } from './usar-estante';

const DE_A = 50;
/** Las hojas de lo que espera: hasta 200, para contarlo y ordenarlo. */
const LO_QUE_ESPERA = 4;

// ─── Lo que cambió ─────────────────────────────────────────────────────────────────────────────

let cambios = 0;
const oyentes = new Set<() => void>();
/** Después de guardar algo, o al volver a la pestaña: lo que está a la vista se vuelve a leer. */
export function algoCambio(): void {
  cambios += 1;
  for (const o of [...oyentes]) o();
}
const escuchar = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};
const useCambios = (): number => useSyncExternalStore(escuchar, () => cambios, () => 0);
/** Si algo cambió mientras viajaba la lectura, puede ser de antes: se lee otra vez. */
async function deAhora<R>(leer: () => Promise<R>): Promise<R> {
  for (;;) {
    const van = cambios;
    const r = await leer();
    if (van === cambios) return r;
  }
}

// ─── Cómo se lee ───────────────────────────────────────────────────────────────────────────────

const estantes: { readonly olvidar: () => void }[] = [];
const nuevoEstante = <V>(): Estante<V, PorQueNo> => {
  const estante = estanteDeLaApi<V>(2);
  estantes.push(estante);
  return estante;
};
alSalirDeLaSesion(() => estantes.forEach((e) => e.olvidar()), ['administracion']);

/** Una sola cosa, por su clave. Con `null` no se pide. */
function useUna<V>(estante: Estante<V, PorQueNo>, clave: string | null, una: (token: string, clave: string) => Promise<ResultadoAdministrativo<{ readonly data: V }>>) {
  const pedir = usePedir();
  const vuelta = useCambios();
  // `vuelta` no se usa adentro: que cambie es lo que hace volver a leer.
  const leer = useCallback(async () => {
    const r = await deAhora(() => pedir((token) => una(token, clave ?? '')));
    return r === null ? null : r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedir, una, clave, vuelta]);
  return useDelEstante(estante, clave, leer, 'de-nuevo');
}

export interface UnaLista<T> {
  readonly lectura: EnElEstante<EnHojas<T>, PorQueNo>;
  readonly releer: () => void;
  readonly verMas: () => void;
  readonly trayendo: 'no' | 'si' | 'falla';
}

/** Una lista de a hojas, por su clave: lo que se mira de ella (`RECEIVED`, `NUTRICION|PENDING_REVIEW|ana`). */
function useLista<T>(estante: Estante<EnHojas<T>, PorQueNo>, clave: string | null, una: (token: string, clave: string, cursor: string | undefined) => Promise<ResultadoAdministrativo<Hoja<T>>>, cual: (t: T) => string, hojas = 1): UnaLista<T> {
  const pedir = usePedir();
  const vuelta = useCambios();
  const sigueAca = useSigueAca();
  const [mas, setMas] = useState<{ readonly de: string | null; readonly como: 'si' | 'falla' } | null>(null);
  const unaHoja = useCallback<LeerUnaHoja<T, PorQueNo>>(
    async (cursor) => {
      const r = await pedir((token) => una(token, clave ?? '', cursor ?? undefined));
      return r === null ? null : r.ok ? { tipo: 'hoja', hoja: r.datos } : { tipo: 'falla', motivo: porQueNo(r) };
    },
    [pedir, una, clave],
  );
  const leer = useCallback(() => {
    const hay = clave === null ? undefined : estante.ver(clave);
    return deAhora(() => leerHojas(unaHoja, Math.max(hojas, hay?.tipo === 'lista' ? hay.valor.hojas : 0), cual));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estante, clave, unaHoja, hojas, cual, vuelta]);
  const { lectura, releer } = useDelEstante(estante, clave, leer, 'de-nuevo');
  const verMas = useCallback(async () => {
    const hay = clave === null ? undefined : estante.ver(clave);
    if (clave === null || hay?.tipo !== 'lista' || !hay.valor.siguiente) return;
    setMas({ de: clave, como: 'si' });
    const r = await leerHojas(unaHoja, 1, cual, hay.valor);
    if (r?.tipo === 'lista') estante.retocar(clave, (v) => (v === hay.valor ? r.valor : v));
    if (sigueAca()) setMas(r?.tipo === 'falla' ? { de: clave, como: 'falla' } : null);
  }, [estante, clave, unaHoja, cual, sigueAca]);
  const trayendo = mas && mas.de === clave ? mas.como : 'no';
  return useMemo(() => ({ lectura, releer: () => releer(true), verMas: () => void verMas(), trayendo }), [lectura, releer, verMas, trayendo]);
}

const conCursor = (cursor: string | undefined) => (cursor ? { cursor } : {});

// ─── Los pedidos de datos ──────────────────────────────────────────────────────────────────────

export type EstadoDelPedido = PedidoDeDatos['state'];
const datos = nuevoEstante<EnHojas<PedidoDeDatos>>();
const unosDatos = (token: string, estado: string, cursor?: string) => api.pedidosDeDerechos(token, { ...(estado ? { state: estado as EstadoDelPedido } : {}), limit: DE_A, ...conCursor(cursor) });
const cualDato = (p: PedidoDeDatos) => p.requestId;
/** `null`: todos. */
export const usePedidosDeDatos = (estado: EstadoDelPedido | null) => useLista(datos, estado ?? '', unosDatos, cualDato, estado === 'RECEIVED' ? LO_QUE_ESPERA : 1);

// ─── Las incidencias ───────────────────────────────────────────────────────────────────────────

const PENDIENTES: readonly EstadoDeIncidencia[] = ['OPEN', 'IN_PROGRESS'];
const incidencias = nuevoEstante<EnHojas<IncidenciaAdministrativa>>();
const unasIncidencias = (token: string, clave: string, cursor?: string) => {
  const [estados, categoria] = clave.split('|');
  return api.incidencias(token, { ...(estados ? { states: estados.split(',') as EstadoDeIncidencia[] } : {}), ...(categoria ? { category: categoria as CategoriaDeIncidencia } : {}), limit: DE_A, ...conCursor(cursor) });
};
const cualIncidencia = (i: IncidenciaAdministrativa) => i.incidentId;
/** Sin estados: todas. */
export const useIncidencias = (estados: readonly EstadoDeIncidencia[], categoria: CategoriaDeIncidencia | null) =>
  useLista(incidencias, `${estados.join(',')}|${categoria ?? ''}`, unasIncidencias, cualIncidencia, estados === PENDIENTES ? LO_QUE_ESPERA : 1);
export const LAS_PENDIENTES = PENDIENTES;

export type IncidenciaEntera = DetalleDeIncidenciaResponse['data'];
const enteras = nuevoEstante<IncidenciaEntera>();
const unaIncidencia = (token: string, id: string) => api.incidencia(token, id);
export const useIncidencia = (id: string | null) => useUna(enteras, id, unaIncidencia);

// ─── Los profesionales ─────────────────────────────────────────────────────────────────────────

const quierenSerlo = nuevoEstante<EnHojas<PedidoParaSerProfesionalAdministrativo>>();
const unosQueQuieren = (token: string, _clave: string, cursor?: string) => api.pedidosParaSerProfesional(token, { limit: DE_A, ...conCursor(cursor) });
const cualQuiere = (p: PedidoParaSerProfesionalAdministrativo) => p.requestId;
export const useQuienesQuierenSerlo = () => useLista(quierenSerlo, 'todos', unosQueQuieren, cualQuiere, LO_QUE_ESPERA);

const profesionales = nuevoEstante<EnHojas<ProfesionalDeLaLista>>();
const unosProfesionales = (token: string, clave: string, cursor?: string) => {
  const [area, situacion, ...texto] = clave.split('|');
  const buscado = texto.join('|');
  return api.consultarProfesionales(token, { ...(buscado ? { text: buscado } : {}), ...(area ? { scope: area as Alcance } : {}), ...(situacion ? { situation: situacion as SituacionDeArea } : {}), limit: DE_A, ...conCursor(cursor) });
};
const cualProfesional = (p: ProfesionalDeLaLista) => p.professionalId;
export const useProfesionales = (area: Alcance | null, situacion: SituacionDeArea | null, buscado: string) =>
  useLista(profesionales, [area ?? '', situacion ?? '', buscado].join('|'), unosProfesionales, cualProfesional, situacion === 'PENDING_REVIEW' && !area && !buscado ? LO_QUE_ESPERA : 1);

export type Ficha = FichaDeProfesionalResponse['data'];
const fichas = nuevoEstante<Ficha>();
const unaFicha = (token: string, id: string) => api.fichaDeProfesional(token, id);
export const useFicha = (id: string | null) => useUna(fichas, id, unaFicha);
/** La que devolvió un cambio, sin esperar a leerla. Se pide antes de mandarlo. */
export const paraDejarLaFicha = () => fichas.paraDejar();

const historiales = nuevoEstante<EnHojas<EntradaDelHistorialAdministrativo>>();
const unHistorial = (token: string, clave: string, cursor?: string) => {
  const [id, area] = clave.split('|');
  return api.historialDeProfesional(token, id ?? '', { limit: 20, ...(area ? { scope: area as Alcance } : {}), ...conCursor(cursor) });
};
const cualHecho = (e: EntradaDelHistorialAdministrativo) => e.eventId;
export const useHistorial = (id: string, area: Alcance | null) => useLista(historiales, `${id}|${area ?? ''}`, unHistorial, cualHecho);

const cuentas = nuevoEstante<CuentasPorAreaResponse['data']>();
const lasCuentas = (token: string) => api.cuentasPorArea(token);
export const useCuentasPorArea = () => useUna(cuentas, 'todas', lasCuentas);

// ─── Tu acceso ─────────────────────────────────────────────────────────────────────────────────

const accesos = nuevoEstante<EstadoDeSesionAdministrativaResponse['data']>();
const tuAcceso = (token: string) => api.estadoDeLaSesion(token);
export const useTuAcceso = () => useUna(accesos, 'el-tuyo', tuAcceso);

// ─── Lo que espera del catálogo ────────────────────────────────────────────────────────────────

const alimentos = nuevoEstante<EnHojas<unknown>>();
const unosAlimentos = (token: string, _clave: string, cursor?: string): Promise<ResultadoAdministrativo<Hoja<unknown>>> => api.alimentosParaRevisar(token, { state: 'PENDING', limit: DE_A, ...conCursor(cursor) });
const recetas = nuevoEstante<EnHojas<unknown>>();
const unasRecetas = (token: string, _clave: string, cursor?: string): Promise<ResultadoAdministrativo<Hoja<unknown>>> => api.propuestasAlRecetario(token, { state: 'PENDING', limit: DE_A, ...conCursor(cursor) });
/** Solo se cuentan: alcanza con que cada una sea distinta. */
const cualquiera = (t: unknown) => JSON.stringify(t);

export const cuantasHay = <T>({ lectura }: Pick<UnaLista<T>, 'lectura'>): Cuantos | null => (lectura.tipo === 'lista' ? { n: lectura.valor.total ?? lectura.valor.filas.length, alMenos: lectura.valor.total === null && lectura.valor.siguiente !== null } : null);

/** Todo lo que espera, para la barra y para Hoy. Las dos miran lo mismo: se lee una sola vez. */
export function useLoQueEspera() {
  return {
    datos: usePedidosDeDatos('RECEIVED'),
    'quiere-serlo': useQuienesQuierenSerlo(),
    area: useProfesionales(null, 'PENDING_REVIEW', ''),
    incidencia: useIncidencias(PENDIENTES, null),
    alimentos: useLista(alimentos, 'sin-revisar', unosAlimentos, cualquiera, LO_QUE_ESPERA),
    recetas: useLista(recetas, 'propuestas', unasRecetas, cualquiera, LO_QUE_ESPERA),
  };
}
export type LoQueEsperaLeido = ReturnType<typeof useLoQueEspera>;
