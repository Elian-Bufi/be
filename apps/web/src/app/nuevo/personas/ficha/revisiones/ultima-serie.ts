/**
 * Cómo rindió en un ejercicio, sesión por sesión: la carga, las repeticiones y el RIR de la **última** serie de cada una, y lo que tenía
 * indicado en esa misma serie. Es la que muestran Analizar y el informe (C16): acá se usa su misma cuenta. Sin React ni red
 * (`test/nuevo-revisiones-ultima-serie.test.mjs`).
 * - **Un punto por sesión, sin promediar.** Lo que no se anotó no es cero: no hay punto.
 * - **Lo indicado es lo que decía el plan ese día,** no el de hoy: cada sesión guarda la versión que siguió.
 */
import type { EjecucionDeEntrenamiento, ObjetivosDeLaVersion } from '@be/domain';
import { seriesDeLaUltima } from '../../../../pro/advisees/graficos/entrenamiento/carga-repeticiones-y-rir';
import { observacionesDelPeriodo } from '../../../../pro/advisees/graficos/entrenamiento/comparador';
import { loIndicadoEnLaObservacion } from '../../../../pro/advisees/graficos/entrenamiento/franja-de-lo-indicado';
import { laLinea, type PuntoDeLaLinea } from './series';
import type { Tramo } from './tiempo';

/** Un rato con la misma indicación: de cuánto a cuánto. */
export interface Franja {
  readonly desde: string;
  readonly hasta: string;
  readonly min: number;
  readonly max: number;
}
export type DeLaSerie = 'carga' | 'repeticiones' | 'rir';
/** Las sesiones de un tiempo con todas sus series, y lo indicado a cada serie en las versiones del plan que siguieron. */
export interface SesionesConSusSeries {
  readonly ejecuciones: readonly EjecucionDeEntrenamiento[];
  readonly objetivosPorVersion: ReadonlyMap<string, ObjetivosDeLaVersion>;
}
export type LaUltimaSerie = Readonly<Record<DeLaSerie, { readonly puntos: readonly PuntoDeLaLinea[]; readonly indicado: readonly Franja[] }>>;

export function laUltimaSerie({ ejecuciones, objetivosPorVersion }: SesionesConSusSeries, { clave, unidad }: { readonly clave: string; readonly unidad: 'kg' | 'lb' }, { desde, hasta }: Tramo): LaUltimaSerie {
  const observaciones = observacionesDelPeriodo(ejecuciones, clave, objetivosPorVersion, desde, hasta);
  const { series, numeros } = seriesDeLaUltima(observaciones, unidad);
  const indicado = (medida: Parameters<typeof loIndicadoEnLaObservacion>[2]): Franja[] => {
    const franjas: Franja[] = [];
    for (const o of observaciones) {
      const { executionId, prescriptionId, fecha } = o.comparacion;
      const serie = numeros.get(`${executionId}:${prescriptionId}`);
      const r = serie === undefined ? null : loIndicadoEnLaObservacion(o, serie, medida);
      if (!r) continue;
      const ultima = franjas.at(-1);
      if (ultima && ultima.min === r.minimo && ultima.max === r.maximo) franjas[franjas.length - 1] = { ...ultima, hasta: fecha };
      else franjas.push({ desde: fecha, hasta: fecha, min: r.minimo, max: r.maximo });
    }
    return franjas;
  };
  return {
    carga: { puntos: laLinea(series.carga?.points ?? []), indicado: indicado({ variable: 'carga', unidad }) },
    repeticiones: { puntos: laLinea(series.repeticiones?.points ?? []), indicado: indicado({ variable: 'repeticiones' }) },
    rir: { puntos: laLinea(series.rir?.points ?? []), indicado: indicado({ variable: 'rir' }) },
  };
}
