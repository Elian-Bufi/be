'use client';

/**
 * Los gráficos que se adjuntaron a una revisión: cuáles son, con su nota, y dibujados al pedirlo. Lo que se guardó es qué mirar, no los
 * datos: se dibujan con lo que está registrado hoy, y se dice.
 */
import { NOMBRE_DEL_GRAFICO_DE_LA_REVISION } from '@be/domain';
import { useId, useMemo, useState } from 'react';
import { useSusGraficos, type DeQuien } from '../../../datos/revisiones';
import { Falla } from '../../../piezas/falla';
import { Parte } from '../../../piezas/parte';
import { comoGraficos } from './adjuntos';
import { paraVerSusGraficos } from './caminos';
import { Ir } from './comunes';
import { GraficoGuardado } from './grafico-guardado';
import type { RevisionHecha } from './lectura';
import { delAl } from './tiempo';

type Adjunto = RevisionHecha['graficos'][number];

/** Uno armado a mano lleva el título que se le puso. */
const nombreDelAdjunto = (g: Adjunto): string => (g.chart !== 'ANALYSIS' ? NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart].titulo : g.graph?.kind === 'CUSTOM' ? g.graph.title : 'Un gráfico de Analizar');

export function LosAdjuntos({ quien, revision: r, hoy }: { quien: DeQuien; revision: RevisionHecha; hoy: string }) {
  const id = useId();
  const [dibujados, setDibujados] = useState(false);
  const uno = r.graficos.length === 1;
  const seDibujan = r.graficos.some((g) => comoGraficos(g).length > 0);
  return (
    <Parte titulo={uno ? 'El gráfico que adjuntaste' : 'Los gráficos que adjuntaste'}>
      <ul id={id} className="be-por-hacer">
        {r.graficos.map((g, i) => (
          <li key={i} className={dibujados ? 'be-rev-adjunto' : undefined}>
            <p>
              <strong>{nombreDelAdjunto(g)}</strong>
              <small>{delAl(g.period.start, g.period.end, hoy)}</small>
              <small>{g.note}</small>
            </p>
            {dibujados ? <Dibujado quien={quien} revision={r} adjunto={g} hoy={hoy} /> : null}
          </li>
        ))}
      </ul>
      <div className="be-rev-salidas">
        {seDibujan ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={dibujados} aria-controls={id} onClick={() => setDibujados(!dibujados)}>
            {dibujados ? (uno ? 'Ocultar el dibujo' : 'Ocultar los dibujos') : uno ? 'Verlo dibujado' : 'Verlos dibujados'}
          </button>
        ) : (
          <Ir a={paraVerSusGraficos(quien.id, r)} texto={uno ? 'Verlo dibujado' : 'Verlos dibujados'} className="be-boton be-boton--secundario be-boton--compacto" />
        )}
      </div>
    </Parte>
  );
}

function Dibujado({ quien, revision: r, adjunto, hoy }: { quien: DeQuien; revision: RevisionHecha; adjunto: Adjunto; hoy: string }) {
  const graficos = useMemo(() => comoGraficos(adjunto), [adjunto]);
  const { start, end } = adjunto.period;
  const entre = useMemo(() => ({ desde: start, hasta: end }), [start, end]);
  const { lectura, releer } = useSusGraficos(quien, graficos, entre, hoy);
  const revision = useMemo(() => ({ start: r.periodo.desde, end: r.periodo.hasta }), [r.periodo]);
  const enLaAnterior = (
    <div className="be-rev-salidas">
      <Ir a={paraVerSusGraficos(quien.id, r)} texto="Ver este dibujado" className="be-boton be-boton--secundario be-boton--compacto" />
    </div>
  );
  if (graficos.length === 0) return enLaAnterior;
  if (lectura.tipo === 'cargando') return <span className="be-espera be-rev-grafico--que-viene" aria-hidden="true" />;
  if (lectura.tipo === 'falla' || lectura.valor.length === 0)
    return (
      <>
        <Falla texto="No se pudo dibujar acá: puede que hoy no haya registros de ese tiempo." reintentar={() => releer(true)} />
        {enLaAnterior}
      </>
    );
  return lectura.valor.map((g, i) => <GraficoGuardado key={g.key} grafico={g} senales={[]} datosAl={hoy} revision={revision} primero={i} cuantos={lectura.valor.length} yaNombrado={g.title === nombreDelAdjunto(adjunto)} />);
}
