'use client';

/**
 * El contexto de una persona: lo que respondió (API-CTX-01), sus hábitos (API-HBT-05 y 07), lo que se le pidió (API-FRM-04 y 05), las
 * notas propias (API-NPP-02) y las del equipo (API-DSH-04), lo que comparte de otras áreas (API-RES-04 y 06), su última toma
 * (API-CTX-02) y su chequeo semanal (API-CHS-01).
 * - **Cada parte se lee recién cuando se la mira,** y una vez: son datos de salud, y cada lectura queda registrada.
 * - **Se olvida al salir de la ficha** (`olvidarElContexto`) y al cerrar la sesión: lo de una persona no espera en la pestaña.
 * - Con «de nuevo», lo que había sigue a la vista mientras llega. Si dejó de estar, no.
 */
import {
  todasLasPaginas,
  type AreaConPlan,
  type ChequeoDeLaPersona,
  type CuerpoDelContexto,
  type DetalleDeSolicitudV2,
  type EntradaDeLineaDeTiempo,
  type FormularioEnElContexto,
  type HabitosCompartidosResponse,
  type HabitosParaElProfesionalResponse,
  type NotaPropia,
  type PlanCompartido,
  type PropuestaDeRespuesta,
  type ResumenesParaElProfesionalResponse,
  type SolicitudDeFormulario,
} from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { restarDias } from '../../pro/advisees/seguimiento/estado';
import { conCadaMotivoUnaVez } from '../personas/ficha/contexto/respuestas';
import type { ComoPedir, Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

/** Lo que se sabe de sus hábitos y, si los comparte con quien mira, cuáles son. */
export interface LoDeSusHabitos {
  readonly sabe: HabitosParaElProfesionalResponse['data'];
  readonly habitos: HabitosCompartidosResponse['data'] | null;
}
export interface LasNotasPropias {
  readonly notas: readonly NotaPropia[];
  /** Falso si quedaron más viejas afuera. */
  readonly completas: boolean;
}
export interface LasSolicitudes {
  readonly solicitudes: readonly SolicitudDeFormulario[];
  readonly completas: boolean;
}
export interface LasNotasDelEquipo {
  readonly notas: readonly EntradaDeLineaDeTiempo[];
  /** Cuántas hay en el año: pueden ser más que las leídas. */
  readonly total: number;
}

const respuestas = estanteDeLaApi<readonly FormularioEnElContexto[]>(1);
const habitos = estanteDeLaApi<LoDeSusHabitos>(1);
const cuerpo = estanteDeLaApi<CuerpoDelContexto>(1);
const propias = estanteDeLaApi<LasNotasPropias>(1);
const delEquipo = estanteDeLaApi<LasNotasDelEquipo>(1);
const solicitudes = estanteDeLaApi<LasSolicitudes>(1);
const detalles = estanteDeLaApi<DetalleDeSolicitudV2>(2);
const otras = estanteDeLaApi<ResumenesParaElProfesionalResponse['data']>(1);
/** `null`: se lo comparte, pero esa área todavía no tiene un plan. */
const planes = estanteDeLaApi<PlanCompartido | null>(1);
const semanal = estanteDeLaApi<ChequeoDeLaPersona>(1);

export function olvidarElContexto(): void {
  for (const e of [respuestas, habitos, cuerpo, propias, delEquipo, solicitudes, detalles, otras, planes, semanal]) e.olvidar();
}
alSalirDeLaSesion(olvidarElContexto);

export interface DeQuien {
  readonly token: string;
  readonly id: string;
  readonly sesionPerdida: SesionPerdida;
}

/** Lo que respondió la API, listo para el estante. `null`: se perdió la sesión y la página ya redirige. */
function terminada<D, V>(r: Resultado<D>, sesionPerdida: SesionPerdida, sacar: (datos: D) => V): Terminada<V, PorQueNo> | null {
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: sacar(r.datos) } : { tipo: 'falla', motivo: porQueNo(r) };
}

// ─── Lo que respondió ─────────────────────────────────────────────────────────────────────────

export function useLoQueRespondio({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await api.respuestasDelContexto(token, id), sesionPerdida, (d) => d.data.forms.map(conCadaMotivoUnaVez)), [token, id, sesionPerdida]);
  return useDelEstante(respuestas, id, leer);
}

/** `haceFalta`, falso: todavía no se mira, y no se pide. */
export function useSusHabitos({ token, id, sesionPerdida }: DeQuien, haceFalta = true) {
  const leer = useCallback(async (): Promise<Terminada<LoDeSusHabitos, PorQueNo> | null> => {
    const sabe = await api.habitosParaElProfesional(token, id);
    if (sesionPerdida(sabe)) return null;
    if (!sabe.ok) return { tipo: 'falla', motivo: porQueNo(sabe) };
    if (!sabe.datos.data.receives) return { tipo: 'lista', valor: { sabe: sabe.datos.data, habitos: null } };
    const suyos = await api.habitosDeLaPersona(token, id);
    // Los dejó de compartir entre una lectura y la otra: ya no están.
    if (!suyos.ok && suyos.tipo === 'API' && suyos.status === 404) return { tipo: 'lista', valor: { sabe: { ...sabe.datos.data, receives: false, sharedSince: null }, habitos: null } };
    return terminada(suyos, sesionPerdida, (d) => ({ sabe: sabe.datos.data, habitos: d.data }));
  }, [token, id, sesionPerdida]);
  return useDelEstante(habitos, haceFalta ? id : null, leer);
}

// ─── Lo que se le pidió ───────────────────────────────────────────────────────────────────────

export function useSolicitudes({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await todasLasPaginas((f) => api.listarSolicitudesDeFormulario(token, id, f)), sesionPerdida, (d) => ({ solicitudes: d.data, completas: d.completa })), [token, id, sesionPerdida]);
  return useDelEstante(solicitudes, id, leer);
}

/** Un pedido con su respuesta o con lo que se cargó y espera que lo confirme. */
export function useUnaSolicitud({ token, sesionPerdida }: Pick<DeQuien, 'token' | 'sesionPerdida'>, solicitudId: string | null, como: ComoPedir = 'de-nuevo') {
  const leer = useCallback(async () => terminada(await api.consultarVistaDeSolicitud(token, solicitudId ?? ''), sesionPerdida, (d) => d.data), [token, solicitudId, sesionPerdida]);
  return useDelEstante(detalles, solicitudId, leer, como);
}
/** Lo que se acaba de cargar, o `null` si se retiró: lo dice la respuesta, no hace falta volver a leerlo. */
export const dejarLoCargado = (solicitudId: string, cargado: PropuestaDeRespuesta | null, desenlace: DetalleDeSolicitudV2['lastProposalOutcome'] = null): void =>
  detalles.retocar(solicitudId, (d) => ({ ...d, proposal: cargado, lastProposalOutcome: desenlace }));

// ─── El chequeo semanal ───────────────────────────────────────────────────────────────────────

export function useElChequeo({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await api.chequeoSemanalDeLaPersona(token, id), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return useDelEstante(semanal, id, leer);
}
/** Lo que quedó después de encenderlo, cambiarle el día o apagarlo: lo dice la respuesta. */
export const dejarElChequeo = (personaId: string, chequeo: ChequeoDeLaPersona): void => semanal.retocar(personaId, () => chequeo);

// ─── Las notas ────────────────────────────────────────────────────────────────────────────────

export function useNotasPropias({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await api.notasPropias(token, id), sesionPerdida, (d) => ({ notas: d.data, completas: !d.page.hasMore })), [token, id, sesionPerdida]);
  return useDelEstante(propias, id, leer);
}
/** Una que se guardó o se archivó queda en su lugar sin volver a leerlas todas. */
export const dejarLaNota = (personaId: string, nota: NotaPropia): void =>
  propias.retocar(personaId, (v) => ({ ...v, notas: v.notas.some((n) => n.noteId === nota.noteId) ? v.notas.map((n) => (n.noteId === nota.noteId ? nota : n)) : [nota, ...v.notas] }));

const UN_ANIO = 365;
const CUANTAS_NOTAS = 50;
export const NOTA_DE_COORDINACION = 'COORDINATION_NOTE_RECORDED';

/** Las del último año, las más nuevas primero: las que escribió quien mira y las que le escribieron. */
export function useNotasDelEquipo({ token, id, sesionPerdida }: DeQuien, hoy: string) {
  const leer = useCallback(
    async () => terminada(await api.lineaDeTiempo(token, id, { periodStart: restarDias(hoy, UN_ANIO), periodEnd: hoy, type: NOTA_DE_COORDINACION, counts: 'matching', limit: String(CUANTAS_NOTAS) }), sesionPerdida, (d) => ({ notas: d.data.entries, total: d.data.totalMatching })),
    [token, id, sesionPerdida, hoy],
  );
  return useDelEstante(delEquipo, id, leer);
}

// ─── Lo que comparte de otras áreas, y el cuerpo ──────────────────────────────────────────────

export function useOtrasAreas({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await api.resumenesCompartidos(token, id), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return useDelEstante(otras, id, leer);
}

export function usePlanCompartido({ token, id, sesionPerdida }: DeQuien, area: AreaConPlan | null) {
  const leer = useCallback(async () => terminada(await api.planCompartido(token, id, area ?? 'NUTRICION'), sesionPerdida, (d) => d.data), [token, id, area, sesionPerdida]);
  return useDelEstante<PlanCompartido | null, PorQueNo>(planes, area ? `${id}|${area}` : null, leer);
}

export function useSuCuerpo({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => terminada(await api.cuerpoDelContexto(token, id), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return useDelEstante(cuerpo, id, leer);
}
