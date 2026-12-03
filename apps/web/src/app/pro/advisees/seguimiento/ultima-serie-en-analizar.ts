'use client';

/**
 * C16 (pedido de entrenador, 2/12) en «Analizar»: «¿Cómo viene progresando este ejercicio?» con la **última serie de cada
 * sesión** (`serie=ultima`), aunque cambie de número entre sesiones: la que muestra cómo terminó cada sesión.
 *
 * La carga, las repeticiones y el RIR se leen igual que siempre (API-PRJ-01, con el PDP: un área sin acceso sigue sin
 * acceso, y las versiones del plan de fondo vienen de ahí); lo que se dibuja sale del comparador (API-TRN-21), que ya trae
 * todas las series de cada sesión: de cada una, la de número mayor, un punto por sesión, sin promediar
 * (`seriesDeLaUltima`, la misma regla que «Patrones»). Un valor sin escribir sigue sin valor: no es 0.
 */
import { useMemo } from 'react';
import { conLosPuntosDeLaUltima, seriesDeLaUltima } from '../graficos/entrenamiento/carga-repeticiones-y-rir';
import { observacionesDelPeriodo } from '../graficos/entrenamiento/comparador';
import { useComparador } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { useSeguimiento } from './contexto';
import type { SerieDelAnalisis } from './series';

export { nombreConLaUltima } from '../graficos/entrenamiento/carga-repeticiones-y-rir';

type Que = 'carga' | 'repeticiones' | 'rir';

const QUE_DE_LA_METRICA: Readonly<Record<string, Que>> = { 'entrenamiento.carga': 'carga', 'entrenamiento.repeticiones': 'repeticiones', 'entrenamiento.rir': 'rir' };

export function useConLaUltimaSerie(series: readonly SerieDelAnalisis[], activo: boolean): readonly SerieDelAnalisis[] {
  const { token, asesoradoId, periodo, sesionPerdida } = useSeguimiento();
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const delGrafico = useMemo(() => ({ desde: periodo.desde, hasta: periodo.hasta, hoy: periodo.hasta, desdeElVinculo: null }), [periodo.desde, periodo.hasta]);
  const { comparador } = useComparador(lectura, delGrafico, activo);
  return useMemo(() => {
    if (!activo) return series;
    const exerciseKey = series.find((s) => s.ref.exerciseKey !== null)?.ref.exerciseKey ?? null;
    const unidad = series.find((s) => s.ref.metricId === 'entrenamiento.carga')?.ref.unit ?? null;
    const ultimas =
      comparador.tipo === 'lista' && exerciseKey ? seriesDeLaUltima(observacionesDelPeriodo(comparador.ejecuciones, exerciseKey, comparador.objetivosPorVersion, periodo.desde, periodo.hasta), unidad).series : null;
    return series.map((s): SerieDelAnalisis => {
      const que = QUE_DE_LA_METRICA[s.ref.metricId];
      // Lo que la lectura de siempre ya dijo (sin acceso, una falla, cargando) se respeta: no se dibuja nada por encima.
      if (!que || s.estado.tipo !== 'lista') return s;
      if (comparador.tipo === 'cargando') return { ...s, estado: { tipo: 'cargando' } };
      if (comparador.tipo === 'sin-acceso') return { ...s, estado: { tipo: 'sin-acceso' } };
      if (comparador.tipo === 'error') return { ...s, estado: { tipo: 'error', motivo: comparador.motivo } };
      const nueva = ultimas ? ultimas[que] : null;
      if (!nueva || nueva.points.every((p) => p.value === null)) return { ...s, estado: { tipo: 'sin-datos' } };
      const serie = conLosPuntosDeLaUltima(s.estado.serie, nueva);
      return { ...s, estado: { ...s.estado, serie, observaciones: serie } };
    });
  }, [activo, series, comparador, periodo.desde, periodo.hasta]);
}
