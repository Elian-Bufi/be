/** Lo que se lee de una sesión en un renglón: «≈ 42 min · 11 series · glúteos y deltoides». */
import { numero, seriesEfectivasDe, type SesionConObjetivos } from '@be/domain';
import type { EstadoDeLasFichas } from '../../fichas-de-ejercicios';
import { enumerarMusculos } from '../enumerar';
import { seriesPorMusculo, type MinutosDeLaSesion } from './dia';

/** Los dos músculos con más series: los demás están en el Plan. */
const MUSCULOS_EN_LA_LINEA = 2;

export function musculosPrincipales(sesion: Pick<SesionConObjetivos, 'prescriptions'>, fichas: EstadoDeLasFichas): string | null {
  if (fichas.tipo !== 'listas') return null;
  const nombres = seriesPorMusculo(sesion.prescriptions, fichas.fichas)
    .filter((m) => m.principal > 0)
    .slice(0, MUSCULOS_EN_LA_LINEA)
    .map((m) => m.nombre.toLocaleLowerCase('es-AR'));
  return nombres.length > 0 ? enumerarMusculos(nombres) : null;
}

export const seriesDeLaSesion = (sesion: Pick<SesionConObjetivos, 'prescriptions'>): number => sesion.prescriptions.reduce((n, p) => n + seriesEfectivasDe(p), 0);

export function lineaDeLaSesion(sesion: Pick<SesionConObjetivos, 'prescriptions'>, minutos: MinutosDeLaSesion | null, fichas: EstadoDeLasFichas): string {
  const series = seriesDeLaSesion(sesion);
  return [minutos ? `≈ ${numero(minutos.total, 0)} min` : null, series > 0 ? (series === 1 ? '1 serie' : `${numero(series, 0)} series`) : null, musculosPrincipales(sesion, fichas)].filter(Boolean).join(' · ');
}
