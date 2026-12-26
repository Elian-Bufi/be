'use client';

/**
 * Lo que se le pide a una persona desde su ficha: ver sus hábitos (API-HBT-06), ver su plan de otra área (API-RES-05) y un formulario
 * (API-FRM-03), que también se puede cargar con ella en la charla (API-FRI-06 y 07).
 * - **Un pedido le llega como novedad a su app:** repetirlo por un corte la molestaría dos veces. La clave de cada uno vive acá y no en
 *   la ventana: cerrarla y volver a pedir lo mismo no manda otro (`lib/clave-de-intento.ts`).
 * - Lo que respondió nunca se dice acá: si lo compartió, se ve; si no, sigue como estaba.
 */
import {
  COPY_FORMULARIOS,
  todasLasPaginas,
  type Alcance,
  type AreaConPlan,
  type CrearSolicitudDeFormularioRequest,
  type Plantilla,
  type ProblemaDeRespuestaV2,
  type PropuestaDeRespuesta,
  type RespuestaDeCampoV2Entrada,
  type VersionDePlantillaV2,
} from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClaveDeIntento } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { conLaDuda, esDeLaApi, insistir, QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { problemasDeLaApi } from '../../pro/advisees/forms/formulario-de-inicio';
import { dejarLoCargado, type DeQuien } from './contexto';
import { estanteDeLaApi, porQueNo, useDelEstante } from './usar-estante';

const otroIntento = () => new ClaveDeIntento(nuevaClaveDeIdempotencia);
const intentos = { habitos: otroIntento(), plan: otroIntento(), formulario: otroIntento(), elDeHabitos: otroIntento(), carga: otroIntento(), retiro: otroIntento() };
/** Los formularios que hay y sus preguntas: no son de nadie, se leen una vez por sesión. */
const catalogo = estanteDeLaApi<readonly Plantilla[]>(1);
const definiciones = estanteDeLaApi<VersionDePlantillaV2>(2);
alSalirDeLaSesion(() => {
  for (const i of Object.values(intentos)) i.descartar();
  catalogo.olvidar();
  definiciones.olvidar();
});

/** Manda con la clave de ese intento y la guarda solo si no se sabe si quedó. */
async function conSuClave<T>(intento: ClaveDeIntento, que: readonly unknown[], mandar: (clave: string) => Promise<Resultado<T>>): Promise<Resultado<T>> {
  const clave = intento.actual(JSON.stringify(que));
  const r = await insistir(() => mandar(clave));
  intento.registrar(esIncierto(r));
  return r;
}

/** Hace unos días ya se le pidió, desde otra pestaña u otro equipo: hay que volver a leer. */
export type YaSeHabiaPedido = { readonly yaSeHabiaPedido: true };

/** `null`: se perdió la sesión. */
export function usePedirSusHabitos({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const pedir = useCallback(
    (area: Alcance) =>
      guardar(async (): Promise<Quedo | YaSeHabiaPedido | NoSePudo | null> => {
        const r = await conSuClave(intentos.habitos, [id, area], (clave) => api.pedirAccesoAHabitos(token, id, { scope: area }, clave));
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        return esDeLaApi(r, 'HABITS_ALREADY_SHARED', 'HABITS_ACCESS_REQUEST_TOO_SOON') ? { yaSeHabiaPedido: true } : conLaDuda(r, mensajeDeFallo(r));
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, pedir };
}

/** Pedirle que comparta su plan de otra área. `scope` es la de quien pide: de ahí sale el «para qué» que lee la persona. */
export function usePedirSuPlan({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const pedir = useCallback(
    (desde: Alcance, area: AreaConPlan) =>
      guardar(async (): Promise<Quedo | YaSeHabiaPedido | NoSePudo | null> => {
        const r = await conSuClave(intentos.plan, [id, desde, area], (clave) => api.pedirVerElPlan(token, id, { scope: desde, area }, clave));
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        return esDeLaApi(r, 'PLAN_ALREADY_SHARED', 'PLAN_ACCESS_REQUEST_TOO_SOON') ? { yaSeHabiaPedido: true } : conLaDuda(r, mensajeDeFallo(r));
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, pedir };
}

// ─── Un formulario ────────────────────────────────────────────────────────────────────────────

type ConSesion = Pick<DeQuien, 'token' | 'sesionPerdida'>;

export function useFormularios({ token, sesionPerdida }: ConSesion) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarPlantillasDeFormulario(token, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante(catalogo, 'todos', leer);
}

/** Las preguntas de una versión exacta. `null`: todavía no se sabe de cuál. */
export function usePreguntas({ token, sesionPerdida }: ConSesion, plantillaId: string | null, versionId: string | null) {
  const leer = useCallback(async () => {
    const r = await api.consultarDefinicionDePlantilla(token, plantillaId ?? '', versionId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, plantillaId, versionId, sesionPerdida]);
  return useDelEstante(definiciones, plantillaId && versionId ? versionId : null, leer);
}

/** `sinAcceso`: puede haber cambiado su permiso, hay que volver a preguntar qué se ve. */
export type NoSePidio = NoSePudo & { readonly sinAcceso?: boolean };
export interface SePidio {
  readonly solicitudId: string;
  /** Qué pasó con el de hábitos, si se mandaron los dos. Se manda recién cuando quedó el primero. */
  readonly habitos: Quedo | NoSePudo | null;
}
const RECHAZO: Readonly<Record<string, string>> = {
  FORM_TEMPLATE_NOT_SELECTABLE: COPY_FORMULARIOS.plantillaNoSeleccionable,
  FORM_REQUEST_NOT_ALLOWED: COPY_FORMULARIOS.campoNoPertinente,
  FORM_REQUEST_INVALID: COPY_FORMULARIOS.solicitudInvalida,
};
const codigoDe = (r: Resultado<unknown>): string => (!r.ok && r.tipo === 'API' ? r.codigo : '');
const porQueNoSePidio = (r: Resultado<unknown>): NoSePidio =>
  esIncierto(r) ? conLaDuda(r, 'No pudimos confirmar si salió. Reintentá: si ya le había llegado, no se manda otro.') : { noSePudo: RECHAZO[codigoDe(r)] ?? mensajeDeFallo(r), sinAcceso: codigoDe(r) === 'RESOURCE_NOT_FOUND' };

export function usePedirFormulario({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const pedir = useCallback(
    (pedido: CrearSolicitudDeFormularioRequest, elDeHabitos: CrearSolicitudDeFormularioRequest | null) =>
      guardar(async (): Promise<SePidio | NoSePidio | null> => {
        const r = await conSuClave(intentos.formulario, [id, pedido], (clave) => api.crearSolicitudDeFormulario(token, id, pedido, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return porQueNoSePidio(r);
        const solicitudId = r.datos.data.formRequestId;
        if (!elDeHabitos) return { solicitudId, habitos: null };
        const h = await conSuClave(intentos.elDeHabitos, [id, elDeHabitos], (clave) => api.crearSolicitudDeFormulario(token, id, elDeHabitos, clave));
        if (sesionPerdida(h)) return null;
        return { solicitudId, habitos: h.ok ? QUEDO : porQueNoSePidio(h) };
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, pedir };
}

// ─── Cargarlo con ella ────────────────────────────────────────────────────────────────────────

export type NoSeCargo = NoSePidio & {
  /** Lo cargado o el pedido cambiaron desde que se abrió: hay que volver a leerlo, sin perder lo escrito. */
  readonly cambio?: boolean;
  /** Lo que no se aceptó, pregunta por pregunta. */
  readonly problemas?: readonly ProblemaDeRespuestaV2[];
};
function porQueNoSeCargo(r: Resultado<unknown>, answers: readonly RespuestaDeCampoV2Entrada[]): NoSeCargo {
  if (esIncierto(r)) return conLaDuda(r, 'No pudimos confirmar si quedó. Reintentá: si ya estaba, no se carga dos veces.');
  switch (codigoDe(r)) {
    case 'VERSION_CONFLICT':
      return { noSePudo: 'Lo cargado cambió desde que lo abriste: pudo confirmarlo o decir que no es correcto. Volvelo a leer; lo que escribiste sigue acá.', cambio: true };
    case 'FORM_REQUEST_NOT_RESPONDABLE':
      return { noSePudo: 'Este pedido ya no admite cargar: puede haberlo respondido, o haber cambiado su permiso.', cambio: true };
    case 'FORM_RESPONSE_INVALID':
      return { noSePudo: 'Hay algo que no se puede aceptar: está marcado en su pregunta.', problemas: problemasDeLaApi(!r.ok && r.tipo === 'API' ? r.issues : [], answers) };
    default:
      return { noSePudo: mensajeDeFallo(r), sinAcceso: codigoDe(r) === 'RESOURCE_NOT_FOUND' };
  }
}

/** Lo que se carga lo lee la persona en su app y lo confirma o no: hasta entonces no queda en su perfil. */
export function useCargarloJuntos({ token, sesionPerdida }: ConSesion, solicitudId: string) {
  const { guardando, guardar } = useGuardar();
  /** `version`: la de lo que ya estaba cargado, si se reemplaza. */
  const cargar = useCallback(
    (version: string | null, answers: readonly RespuestaDeCampoV2Entrada[], professional: PropuestaDeRespuesta['professional']) =>
      guardar(async (): Promise<Quedo | NoSeCargo | null> => {
        const r = await conSuClave(intentos.carga, [solicitudId, version, answers], (clave) => api.cargarPropuestaDeRespuesta(token, solicitudId, { expectedVersion: version, answers: [...answers] }, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return porQueNoSeCargo(r, answers);
        dejarLoCargado(solicitudId, { ...r.datos.data, formRequestId: solicitudId, professional, answers: [...answers] });
        return QUEDO;
      }),
    [token, solicitudId, sesionPerdida, guardar],
  );
  const retirar = useCallback(
    (cargado: PropuestaDeRespuesta) =>
      guardar(async (): Promise<Quedo | NoSeCargo | null> => {
        const r = await conSuClave(intentos.retiro, [solicitudId, cargado.version], (clave) => api.retirarPropuestaDeRespuesta(token, solicitudId, { expectedVersion: cargado.version }, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return porQueNoSeCargo(r, []);
        const { outcome, resolvedAt } = r.datos.data;
        dejarLoCargado(solicitudId, null, { outcome, loadedAt: cargado.loadedAt, resolvedAt });
        return QUEDO;
      }),
    [token, solicitudId, sesionPerdida, guardar],
  );
  return { guardando, cargar, retirar };
}
