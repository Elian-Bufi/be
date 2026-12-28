'use client';

/**
 * Lo que se lee al pasar de a una lo que hay para hacer, además del tablero de esa persona: lo que se sumó desde su última revisión
 * (API-DSH-04, solo los conteos) o, si falta aplicarla, la revisión misma (API-NUT-19 y API-TRN-23).
 * - **Con `null` no se pide nada:** de cada una se lee lo suyo recién al llegar, y lo de la anterior no se muestra.
 */
import type { LineaDeTiempoResponse } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { deUnaRevision, DOMINIO, type AreaConRevision, type RevisionHecha } from '../personas/ficha/revisiones/lectura';
import type { Terminada } from './estante';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

export type LoQueSeSumo = LineaDeTiempoResponse['data']['sinceCounts'];
/** Desde cuándo se cuenta: la última revisión, y el primer día que entra en la lectura. */
export interface DesdeLaUltima {
  readonly instante: string;
  readonly desde: string;
  readonly hasta: string;
}

const sumado = estanteDeLaApi<LoQueSeSumo>(1);
const revisiones = estanteDeLaApi<RevisionHecha>(1);
alSalirDeLaSesion(() => {
  sumado.olvidar();
  revisiones.olvidar();
});

export function useLoQueSeSumo({ token, sesionPerdida, id }: DeQuien, area: AreaConRevision, corte: DesdeLaUltima | null) {
  const [instante, desde, hasta] = [corte?.instante ?? '', corte?.desde ?? '', corte?.hasta ?? ''];
  const leer = useCallback(async (): Promise<Terminada<LoQueSeSumo, PorQueNo> | null> => {
    const r = await api.lineaDeTiempo(token, id, { periodStart: desde, periodEnd: hasta, domain: DOMINIO[area], since: instante, counts: 'matching', limit: '1' });
    if (sesionPerdida(r)) return null;
    return r.ok ? { tipo: 'lista', valor: r.datos.data.sinceCounts } : { tipo: 'falla', motivo: porQueNo(r) };
  }, [token, sesionPerdida, id, area, instante, desde, hasta]);
  return useDelEstante<LoQueSeSumo, PorQueNo>(sumado, corte ? `${id}|${area}|${instante}|${hasta}` : null, leer, 'de-cero');
}

export function useUnaRevision({ token, sesionPerdida, zona }: DeQuien, area: AreaConRevision, revisionId: string | null) {
  const leer = useCallback(async (): Promise<Terminada<RevisionHecha, PorQueNo> | null> => {
    const r = area === 'nutricion' ? await api.consultarRevision(token, revisionId ?? '') : await api.consultarRevisionDeEntrenamiento(token, revisionId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? { tipo: 'lista', valor: deUnaRevision(area, r.datos.data, zona) } : { tipo: 'falla', motivo: porQueNo(r) };
  }, [token, sesionPerdida, zona, area, revisionId]);
  return useDelEstante<RevisionHecha, PorQueNo>(revisiones, revisionId, leer, 'de-cero');
}
