'use client';

/**
 * Cargar una toma: lo que hace falta para empezarla o seguirla, guardarla sin terminar (API-ANT-07 y API-ANT-10) y registrarla
 * (API-ANT-11), con los cálculos que se siguen en la historia de la persona.
 * - **Guardar y registrar son dos cosas.** Lo guardado sin terminar no es parte de la historia. Registrar guarda primero: queda lo que
 *   se ve en la pantalla, no lo último que se había guardado.
 * - **Un corte no deja dos tomas.** Si no se sabe si se creó, antes de crear otra se busca la que haya. Si no se sabe si se guardó o se
 *   registró, se vuelve a leer: cuando ya estaba, se sigue como si la respuesta hubiera llegado.
 * - **No se pisa lo que se cargó desde otro lado:** se devuelve cómo quedó allá, y elige quien la está cargando. Si allá además se
 *   registró, se compara con lo de acá antes de decir que quedó: lo que se escribió acá y no entró se dice, y no se pierde.
 */
import { todasLasPaginas, type Especificacion, type EvaluacionAntropometricaApi, type MetodoApi, type ResumenDeEvaluacionApi } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClavesPorPedido } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { motivoDelRechazo } from '../../pro/advisees/anthropometry/rechazos-de-antropometria';
import { esLoMismo, queAparecio, type Contenido } from '../personas/ficha/antropometria/mesa';
import { seguirEnSuHistoria, type Seguidos } from './calculos';
import type { Terminada } from './estante';
import { conLaDuda, esDeLaApi, insistir, useGuardar } from './guardar';
import type { NoSePudo } from './habituales';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface ParaLaMesa {
  /** La que se empezó y no se registró: si hay más de una, la última. */
  readonly empezada: EvaluacionAntropometricaApi | null;
  /** Las demás empezadas: se pudieron abrir dos desde lugares distintos. */
  readonly otrasEmpezadas: readonly ResumenDeEvaluacionApi[];
  /** Los que se pueden usar hoy y, si la empezada usa uno que ya no, ese también. */
  readonly protocolos: readonly Especificacion[];
  /** Los métodos con que calculó en su última toma, de cualquier persona. */
  readonly metodosDeSiempre: readonly string[];
}

const paraLaMesa = estanteDeLaApi<ParaLaMesa>(1);
let claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
/** Las personas con una toma que quizás se creó, y no se sabe; y con qué se mandó a crear, para reconocerla después. */
let enDuda = new Map<string, Contenido>();
alSalirDeLaSesion(() => {
  paraLaMesa.olvidar();
  claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
  enDuda = new Map();
});

/** La que está empezada, entera. `null`: no hay ninguna. */
async function leerLaEmpezada(token: string, personaId: string): Promise<{ readonly empezada: EvaluacionAntropometricaApi | null; readonly otras: readonly ResumenDeEvaluacionApi[] } | { readonly fallo: Resultado<unknown> }> {
  const lista = await api.listarBorradoresAntropometricos(token, personaId);
  if (!lista.ok) return { fallo: lista };
  const [una, ...otras] = lista.datos.data;
  if (!una) return { empezada: null, otras: [] };
  const entera = await api.consultarBorradorAntropometrico(token, una.evaluationId);
  return entera.ok ? { empezada: entera.datos.data, otras } : { fallo: entera };
}

async function leerParaLaMesa(token: string, personaId: string, sesionPerdida: SesionPerdida): Promise<Terminada<ParaLaMesa, PorQueNo> | null> {
  const [empezada, protocolos, metodos] = await Promise.all([leerLaEmpezada(token, personaId), todasLasPaginas((f) => api.listarEspecificaciones(token, { kind: 'PROTOCOL', ...f })), api.metodosHabituales(token)]);
  const fallo = 'fallo' in empezada ? empezada.fallo : protocolos.ok ? null : protocolos;
  if (fallo) return sesionPerdida(fallo) ? null : { tipo: 'falla', motivo: porQueNo(fallo) };
  if ('fallo' in empezada || !protocolos.ok) return null;
  const elSuyo = empezada.empezada?.measurements[0]?.protocol.protocolVersionId;
  return {
    tipo: 'lista',
    valor: {
      empezada: empezada.empezada,
      otrasEmpezadas: empezada.otras,
      protocolos: protocolos.datos.data.filter((p) => p.status === 'CURRENT' || p.versionId === elSuyo),
      // Si no se leen, se empieza con lo de la toma anterior o con el protocolo: no hace falta frenar.
      metodosDeSiempre: metodos.ok ? metodos.datos.data.methodIds : [],
    },
  };
}
export function useParaLaMesa(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerParaLaMesa(token, personaId, sesionPerdida), [token, personaId, sesionPerdida]);
  return useDelEstante<ParaLaMesa, PorQueNo>(paraLaMesa, personaId, leer, 'de-cero');
}

/** Se guardó: con esta versión se sigue. */
export type Guardada = { readonly guardada: EvaluacionAntropometricaApi };
/** Desde otro lado se guardó otra cosa. */
export type CambioAlla = { readonly alla: EvaluacionAntropometricaApi };
/** Se registró desde otro lado, y no con esto: lo que se escribió acá no está en ninguna parte. */
export type RegistradaAlla = { readonly registradaAlla: EvaluacionAntropometricaApi };
/** Ya está en la historia: se registró recién, o desde otro lado con lo mismo. */
export type Registrada = { readonly registrada: string; readonly seguidos: Seguidos | null };
export type LaTomaNoSePudo = NoSePudo & { readonly campo?: 'momento' | null; readonly guardada?: EvaluacionAntropometricaApi };

const YA_ESTA_REGISTRADA = 'ANTHROPOMETRY_EVALUATION_NOT_EDITABLE';
const SIN_SABER_COMO_QUEDO = 'Esta toma se guardó desde otro lado y no pudimos leer cómo quedó. No se cambió nada: probá de nuevo.';

/** La API contesta lo mismo si la persona dejó de compartir sus medidas que si no existe: desde la mesa, lo que pasó es que ya no se puede guardar. */
export const SIN_ACCESO_AL_GUARDAR = 'No se guardó: ya no se pueden ver ni cargar las medidas de esta persona (dejó de compartirlas o terminó el vínculo). Lo que escribiste sigue en esta pantalla.';
/** Lo mismo, cuando lo escrito ya quedó guardado como toma empezada y lo que no salió fue registrarla. */
export const SIN_ACCESO_AL_REGISTRAR = 'No se registró: ya no se pueden ver ni cargar las medidas de esta persona (dejó de compartirlas o terminó el vínculo). Lo que escribiste quedó guardado como toma empezada, sin registrar.';
const noSePudo = (r: Resultado<unknown>, yaGuardada = false): LaTomaNoSePudo => {
  const motivo = motivoDelRechazo(r);
  const sinAcceso = !r.ok && r.tipo === 'API' && r.status === 404;
  return { ...conLaDuda(r, motivo?.texto ?? (sinAcceso ? (yaGuardada ? SIN_ACCESO_AL_REGISTRAR : SIN_ACCESO_AL_GUARDAR) : mensajeDeFallo(r))), campo: motivo?.campo ?? null };
};

/** Una que ya no se puede guardar porque está registrada: si quedó con esto mismo, alcanza; si no, se devuelve con qué quedó. */
async function comoSeRegistro(token: string, tomaId: string, c: Contenido): Promise<{ readonly yaRegistrada: string } | RegistradaAlla | LaTomaNoSePudo> {
  const r = await api.consultarEvaluacionAntropometrica(token, tomaId);
  if (!r.ok || r.datos.data.state !== 'REGISTERED') return { noSePudo: SIN_SABER_COMO_QUEDO };
  return esLoMismo(r.datos.data, c) ? { yaRegistrada: tomaId } : { registradaAlla: r.datos.data };
}

async function guardarla(token: string, personaId: string, version: EvaluacionAntropometricaApi | null, c: Contenido): Promise<Guardada | CambioAlla | RegistradaAlla | { readonly yaRegistrada: string } | LaTomaNoSePudo | { readonly corte: Resultado<unknown> }> {
  let tenia = version;
  if (!tenia && enDuda.has(personaId)) {
    const hay = await leerLaEmpezada(token, personaId);
    if ('fallo' in hay) return { corte: hay.fallo };
    const mandado = enDuda.get(personaId);
    enDuda.delete(personaId);
    // La que aparece es la de acá solo si tiene lo que se mandó a crear. Otra se empezó desde otro lado: no se pisa, elige quien carga.
    const aparecio = queAparecio(hay.empezada, mandado ?? null, c);
    if (hay.empezada && aparecio === 'ya-guardada') return { guardada: hay.empezada };
    if (hay.empezada && aparecio === 'de-otro-lado') return { alla: hay.empezada };
    tenia = hay.empezada;
  }
  if (tenia) {
    const { evaluationId, version: expectedVersion } = tenia;
    const r = await insistir(() => api.guardarBorradorAntropometrico(token, evaluationId, { expectedVersion, ...c }));
    if (r.ok) return { guardada: r.datos.data };
    if (esDeLaApi(r, YA_ESTA_REGISTRADA)) return comoSeRegistro(token, evaluationId, c);
    if (!esDeLaApi(r, 'VERSION_CONFLICT')) return { corte: r };
    // Pudo ser otra pantalla, o el primer intento de esta, que llegó y no se supo.
    const como = await api.consultarBorradorAntropometrico(token, evaluationId);
    if (!como.ok || como.datos.data.state === 'REGISTERED') return comoSeRegistro(token, evaluationId, c);
    return esLoMismo(como.datos.data, c) ? { guardada: como.datos.data } : { alla: como.datos.data };
  }
  const pedido = JSON.stringify(['empezar', personaId, c]);
  const clave = claves.actual(pedido);
  const r = await insistir(() => api.crearBorradorAntropometrico(token, personaId, c, clave));
  claves.registrar(pedido, { ok: r.ok, incierto: esIncierto(r) });
  if (r.ok) return { guardada: r.datos.data };
  if (esIncierto(r)) enDuda.set(personaId, c);
  return { corte: r };
}

async function registrarla(token: string, { evaluationId, version }: EvaluacionAntropometricaApi): Promise<Resultado<unknown>> {
  const pedido = JSON.stringify(['registrar', evaluationId, version]);
  const clave = claves.actual(pedido);
  const r = await insistir(() => api.registrarEvaluacionAntropometrica(token, evaluationId, version, clave));
  claves.registrar(pedido, { ok: r.ok, incierto: esIncierto(r) });
  return r;
}

export function useGuardarLaToma(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  /** Dejarla para después. */
  const seguirDespues = useCallback(
    (tenia: EvaluacionAntropometricaApi | null, c: Contenido): Promise<Guardada | CambioAlla | RegistradaAlla | Registrada | LaTomaNoSePudo | null> =>
      guardar(async () => {
        const r = await guardarla(token, personaId, tenia, c);
        if ('yaRegistrada' in r) return { registrada: r.yaRegistrada, seguidos: null };
        if (!('corte' in r)) return r;
        return sesionPerdida(r.corte) ? null : noSePudo(r.corte);
      }),
    [guardar, token, personaId, sesionPerdida],
  );
  /** `cuales` dice, con la toma ya registrada, qué cálculos se guardan en la historia de la persona. */
  const registrar = useCallback(
    (tenia: EvaluacionAntropometricaApi | null, c: Contenido, cuales: (toma: EvaluacionAntropometricaApi) => readonly MetodoApi[]): Promise<Registrada | CambioAlla | RegistradaAlla | LaTomaNoSePudo | null> =>
      guardar(async () => {
        const quedo = await guardarla(token, personaId, tenia, c);
        if ('corte' in quedo) return sesionPerdida(quedo.corte) ? null : noSePudo(quedo.corte);
        if ('noSePudo' in quedo || 'alla' in quedo || 'registradaAlla' in quedo) return quedo;
        const id = 'yaRegistrada' in quedo ? quedo.yaRegistrada : quedo.guardada.evaluationId;
        if ('guardada' in quedo) {
          const r = await registrarla(token, quedo.guardada);
          if (sesionPerdida(r)) return null;
          if (!r.ok) {
            // La respuesta pudo perderse con la toma ya registrada: se pregunta antes de decir que no.
            const esta = esIncierto(r) || esDeLaApi(r, YA_ESTA_REGISTRADA) ? await api.consultarEvaluacionAntropometrica(token, id) : null;
            if (!(esta?.ok && esta.datos.data.state === 'REGISTERED')) return { ...noSePudo(r, true), guardada: quedo.guardada };
            if (!esLoMismo(esta.datos.data, c)) return { registradaAlla: esta.datos.data };
          }
        }
        const toma = await api.consultarEvaluacionAntropometrica(token, id);
        if (!toma.ok) return sesionPerdida(toma) ? null : { registrada: id, seguidos: null };
        // Si ya estaba registrada, pudo quedar con sus cálculos: esos no se hacen otra vez.
        const hechos = new Set(toma.datos.data.derivedResults.map((d) => d.methodVersionId));
        const suyos = cuales(toma.datos.data).filter((m) => !hechos.has(m.methodVersionId));
        return { registrada: id, seguidos: suyos.length > 0 ? await seguirEnSuHistoria(token, personaId, toma.datos.data, suyos, sesionPerdida) : { quedaron: 0, fallidos: [] } };
      }),
    [guardar, token, personaId, sesionPerdida],
  );
  /** Otra de las empezadas, para seguir esa. */
  const traer = useCallback(
    (tomaId: string): Promise<Guardada | LaTomaNoSePudo | null> =>
      guardar(async () => {
        const r = await api.consultarBorradorAntropometrico(token, tomaId);
        return r.ok ? { guardada: r.datos.data } : sesionPerdida(r) ? null : { noSePudo: 'No pudimos abrir esa toma. Probá de nuevo.' };
      }),
    [guardar, token, sesionPerdida],
  );
  return { guardando, seguirDespues, registrar, traer };
}
