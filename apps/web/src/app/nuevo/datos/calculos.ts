'use client';

/**
 * Los cálculos de una persona: el catálogo de ecuaciones (API-MTH-01), guardar uno en su historia (API-CAL-01) y dejarlo como
 * referencia (API-CAL-04). Los que ya están guardados se leen en `antropometria.ts` (`useLosCalculos`).
 * - **Lo que se guarda lo calcula BE,** de nuevo y con las medidas de la toma: de acá sale con qué método, nunca el número.
 * - **Dos veces no.** Cada cálculo es un pedido con su clave. Si la respuesta no llega se insiste con la misma, y mientras no se sepa el
 *   mismo pedido la conserva, aunque se cambie de vista.
 */
import { COPY_ANTROPOMETRIA, todasLasPaginas, type CorridaDeCalculoApi, type EvaluacionAntropometricaApi, type MetodoApi, type ResultadoDelMetodo } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia } from '../../../lib/api';
import { ClavesPorPedido } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { guardarEnLaHistoria, metodosParaGuardar } from '../../pro/advisees/anthropometry/guardar-en-la-historia';
import { motivoDelRechazo } from '../../pro/advisees/anthropometry/rechazos-de-antropometria';
import { conLaDuda, esDeLaApi, insistir, useGuardar } from './guardar';
import type { NoSePudo } from './habituales';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const metodos = estanteDeLaApi<readonly MetodoApi[]>(1);
let claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
alSalirDeLaSesion(() => {
  metodos.olvidar();
  claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
});

/** El catálogo entero. Es el mismo para todas las personas: se lee una vez. */
export function useLosMetodos(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarMetodos(token, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly MetodoApi[], PorQueNo>(metodos, 'todos', leer);
}

/** Lo que de estos resultados se puede guardar en su historia y todavía no está. Con `sexoElegido` en falso, sin lo que depende del sexo. */
export const loQueSePuedeSeguir = (resultados: readonly ResultadoDelMetodo[], toma: EvaluacionAntropometricaApi, catalogo: readonly MetodoApi[], corridas: readonly CorridaDeCalculoApi[], sexoElegido: boolean): MetodoApi[] =>
  metodosParaGuardar(resultados, toma, catalogo, corridas, { claves, sexoElegido });

/** Cuántos quedaron en su historia y, si alguno no, cuáles. */
export interface Seguidos {
  readonly quedaron: number;
  readonly fallidos: readonly string[];
}
export async function seguirEnSuHistoria(token: string, personaId: string, toma: EvaluacionAntropometricaApi, cuales: readonly MetodoApi[], sesionPerdida: SesionPerdida): Promise<Seguidos | null> {
  const mandar = () => guardarEnLaHistoria({ token, asesoradoId: personaId, toma, metodos: cuales, claves, corta: sesionPerdida });
  const primera = await mandar();
  if (primera.tipo === 'cortado') return null;
  if (primera.fallidos.length === 0) return { quedaron: primera.guardados, fallidos: [] };
  // Los que quedaron no se repiten; los demás van una vez más: el que no tuvo respuesta, con la misma clave.
  const otra = await mandar();
  return otra.tipo === 'cortado' ? null : { quedaron: primera.guardados + otra.guardados, fallidos: otra.fallidos };
}

export function useSeguirCalculos(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const seguir = useCallback((toma: EvaluacionAntropometricaApi, cuales: readonly MetodoApi[]) => guardar(() => seguirEnSuHistoria(token, personaId, toma, cuales, sesionPerdida)), [guardar, token, personaId, sesionPerdida]);
  return { guardando, seguir };
}

const CAMBIO_LA_REFERENCIA = 'La referencia cambió mientras la mirabas. Se volvió a leer: fijate cuál es antes de seguir.';

/** Dejar un cálculo como referencia. No cambia ni borra los otros. */
export function useDejarDeReferencia(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const dejar = useCallback(
    (corrida: CorridaDeCalculoApi, porQue: string): Promise<{ readonly dice: string } | NoSePudo | null> =>
      guardar(async () => {
        const pedido = JSON.stringify(['referencia', corrida.calculationRunId, corrida.referenceVersion, porQue]);
        const clave = claves.actual(pedido);
        const r = await insistir(() => api.adoptarReferenciaDeCalculo(token, personaId, corrida.purpose, { calculationRunId: corrida.calculationRunId, expectedVersion: corrida.referenceVersion, rationale: porQue || null }, clave));
        claves.registrar(pedido, { ok: r.ok, incierto: esIncierto(r) });
        if (sesionPerdida(r)) return null;
        if (r.ok) return { dice: r.datos.data.supersedesReferenceId ? `${COPY_ANTROPOMETRIA.referenciaHecha} ${COPY_ANTROPOMETRIA.referenciaReemplazada}` : COPY_ANTROPOMETRIA.referenciaHecha };
        return conLaDuda(r, esDeLaApi(r, 'VERSION_CONFLICT', 'RESOURCE_CONFLICT') ? CAMBIO_LA_REFERENCIA : (motivoDelRechazo(r)?.texto ?? mensajeDeFallo(r)));
      }),
    [guardar, token, personaId, sesionPerdida],
  );
  return { guardando, dejar };
}
