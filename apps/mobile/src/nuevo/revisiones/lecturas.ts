/**
 * Lo que lee una revisión: la revisión, su informe si lo tiene y los días del período con algo registrado por la persona.
 * Las tres van aparte: si falla el informe o los días, la revisión se ve igual, y se dice qué falta.
 */
import type { InformeParaLasSalidas, Resultado } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { api } from '../../api';
import { filaDeSesion } from '../../historial-en-filas';
import { useLecturaRecordada, type LecturaRecordada } from '../../lecturas';
import { leerHistorialDeComidas } from '../inicio/historial';
import type { Periodo } from './dibujo';
import type { AreaDeLaRevision, RevisionPropia } from './relato';

export type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
export type PaginaDeRevisiones = { readonly data: readonly RevisionPropia[]; readonly page: { readonly nextCursor: string | null; readonly hasMore: boolean } };

export const pedirRevisiones = (token: string, area: AreaDeLaRevision, cursor?: string): Promise<Resultado<PaginaDeRevisiones>> =>
  area === 'NUTRICION' ? api.consultarMisRevisionesNutricionales(token, { cursor }) : api.consultarMisRevisionesDeEntrenamiento(token, { cursor });

export function useRevision(token: string, area: AreaDeLaRevision, id: string, sesionPerdida: AlPerderLaSesion): LecturaRecordada<{ readonly data: RevisionPropia }> {
  const pedir = useCallback(
    (): Promise<Resultado<{ readonly data: RevisionPropia }>> => (area === 'NUTRICION' ? api.consultarMiRevisionNutricional(token, id) : api.consultarMiRevisionDeEntrenamiento(token, id)),
    [token, area, id],
  );
  return useLecturaRecordada(token, `mi-revision:${area}:${id}`, pedir, sesionPerdida);
}

/** El informe de la revisión (API-INF-07), o `null` si no tiene. */
export function useInforme(token: string, r: Pick<RevisionPropia, 'reviewId' | 'report'>, sesionPerdida: AlPerderLaSesion): LecturaRecordada<InformeParaLasSalidas | null> {
  const conInforme = Boolean(r.report);
  const pedir = useCallback(async (): Promise<Resultado<InformeParaLasSalidas | null>> => {
    if (!conInforme) return { ok: true, datos: null };
    const leido = await api.consultarElInformeDeMiRevision(token, r.reviewId);
    return leido.ok ? { ok: true, datos: leido.datos.data } : leido;
  }, [token, r.reviewId, conInforme]);
  return useLecturaRecordada(token, `mi-revision-informe:${r.reviewId}:${conInforme}`, pedir, sesionPerdida);
}

/** 14 páginas de 50 alcanzan para tres meses con más de siete registros por día. */
const PAGINAS_DEL_PERIODO = 14;

/**
 * Los días del período con algo registrado: comidas en Nutrición, sesiones hechas en Entrenamiento. `null` mientras no se
 * sabe, si no se pudo leer o si quedó algo sin leer: entonces la pantalla no dice nada de ningún día.
 */
export function useDiasConRegistro(token: string, area: AreaDeLaRevision, periodo: Periodo, sesionPerdida: AlPerderLaSesion): ReadonlySet<string> | null {
  const { start, end } = periodo;
  const pedir = useCallback(async (): Promise<Resultado<readonly string[] | null>> => {
    if (area === 'NUTRICION') {
      const r = await leerHistorialDeComidas(api, token, start, end, PAGINAS_DEL_PERIODO);
      if (!r.ok) return r;
      return { ok: true, datos: r.datos.completo ? [...new Set(r.datos.registros.filter((x) => x.annulment === null).map((x) => x.localDate))].sort() : null };
    }
    const r = await api.misEjecucionesDeEntrenamiento(token, { periodStart: start, periodEnd: end });
    if (!r.ok) return r;
    return { ok: true, datos: [...new Set(r.datos.data.executions.filter((e) => filaDeSesion(e).hecha).map((e) => e.date))].sort() };
  }, [token, area, start, end]);
  const { r } = useLecturaRecordada(token, `mi-revision-dias:${area}:${start}:${end}`, pedir, sesionPerdida);
  const dias = r?.ok ? r.datos : null;
  return useMemo(() => (dias ? new Set(dias) : null), [dias]);
}
