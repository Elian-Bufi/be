'use client';

/**
 * Lo que pasó con otro profesional antes de quien mira, si la persona lo autoriza (API-HIA-04). Se lee al mirarlo, por área y por tramo,
 * y se olvida al cerrar la ventana: es de otro tiempo y de otra persona que la acompañó.
 */
import type { Alcance, HistoriaAnteriorResponse, TramoDeFechas } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { DeQuien } from './contexto';
import { estanteDeLaApi, porQueNo, useDelEstante } from './usar-estante';

const historias = estanteDeLaApi<HistoriaAnteriorResponse['data']>(1);
export const olvidarLaHistoria = (): void => historias.olvidar();
alSalirDeLaSesion(olvidarLaHistoria);

/** `tramo: null`, el último: el más cercano a cuando empezó el acompañamiento. */
export function useHistoriaAnterior({ token, id, sesionPerdida }: DeQuien, area: Alcance | null, tramo: TramoDeFechas | null) {
  const desde = tramo?.desde ?? null;
  const hasta = tramo?.hasta ?? null;
  const leer = useCallback(async () => {
    const r = await api.historiaAnterior(token, id, area ?? 'NUTRICION', desde && hasta ? { desde, hasta } : null);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, area, desde, hasta, sesionPerdida]);
  return useDelEstante(historias, area ? `${id}|${area}|${desde ?? ''}` : null, leer);
}
