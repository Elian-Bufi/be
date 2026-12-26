'use client';

/**
 * El período que se revisa en números, al lado del que se revisó la vez anterior y, en Nutrición, del objetivo. Es la misma tabla que
 * muestra una revisión hecha, con las mismas cuentas.
 */
import { registroVigente } from '@be/domain';
import { useMemo } from 'react';
import { useSuPeso, useSusSeries } from '../../../../datos/revisiones';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { FrenteAlAnterior } from '../frente-al-anterior';
import type { AreaConRevision, RevisionHecha } from '../lectura';
import { comidasFrenteAFrente, laLinea, sesionesFrenteAFrente } from '../series';
import { adentro, type Tramo } from '../tiempo';
import { useLaUltimaSerie } from '../usar-la-ultima-serie';
import type { LoLeido } from '../usar-lo-leido';
import { useLasMetricas } from './usar-las-metricas';

export function EnNumeros({ leido, area, periodo, anteriores }: { leido: LoLeido; area: AreaConRevision; periodo: Tramo; anteriores: readonly RevisionHecha[] }) {
  const { quien, hoy, tramos, ejercicio, verAntropometria } = leido;
  const todo = tramos[0] ?? null;
  const comidas = area === 'nutricion';
  const metricas = useLasMetricas(leido, comidas);
  const peso = useSuPeso(quien, comidas && verAntropometria ? todo : null, 'si-falta');
  const sesiones = useSusSeries(quien, comidas ? null : todo, 'si-falta');
  const series = useLaUltimaSerie(quien, comidas ? null : todo, ejercicio, 'si-falta');
  // Una más vieja que lo que se leyó no tiene con qué compararse.
  const antes = useMemo(() => anteriores.find((r) => r.periodo.desde < periodo.desde && todo !== null && adentro(todo, r.periodo.desde))?.periodo ?? null, [anteriores, periodo.desde, todo]);
  const filas = useMemo(() => {
    if (comidas) {
      const kcal = metricas.series.find((s) => s.metrica === 'ENERGY');
      if (!kcal) return null;
      const macros = metricas.series.filter((s) => s.metrica !== 'ENERGY');
      const objetivos = Object.fromEntries(metricas.series.map((s) => [s.metrica, s.objetivo]));
      return comidasFrenteAFrente({ kcal: kcal.puntos, macros, peso: peso.lectura.tipo === 'lista' ? laLinea(peso.lectura.valor.puntos) : null, objetivos }, periodo, antes, hoy);
    }
    if (sesiones.lectura.tipo !== 'lista') return null;
    const hechas = sesiones.lectura.valor.ejecuciones.map((x) => ({ dia: x.date, hecha: registroVigente(x).sessionCondition !== 'NOT_COMPLETED' }));
    return sesionesFrenteAFrente({ sesiones: hechas, carga: series.serie?.carga.puntos ?? null, ejercicio }, periodo, antes);
  }, [comidas, metricas.series, peso.lectura, sesiones.lectura, series.serie, ejercicio, periodo, antes, hoy]);
  const falla = comidas ? metricas.falla : sesiones.lectura.tipo === 'falla' ? { motivo: sesiones.lectura.motivo, reintentar: () => sesiones.releer() } : null;
  return (
    <section className="be-revisar-abajo" aria-labelledby="mesa-en-numeros">
      <h3 id="mesa-en-numeros">En números</h3>
      {falla ? <Falla texto={textoDelPorQue(falla.motivo, comidas ? 'las comidas de ese tiempo' : 'las sesiones de ese tiempo')} reintentar={falla.reintentar} /> : null}
      {filas ? <FrenteAlAnterior filas={filas} ahora={periodo} antes={antes} hoy={hoy} /> : falla ? null : <span className="be-espera be-revisar-abajo__espera" aria-hidden="true" />}
    </section>
  );
}
