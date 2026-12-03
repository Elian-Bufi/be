'use client';

/**
 * C16 · «Todas las series» (pedido de entrenador, 2/12): una columna por sesión y, adentro, sus series en orden, una al lado
 * de la otra, con su número abajo. Tres paneles con la misma columna: la carga, las repeticiones y el RIR (lo que más dice
 * primero, C15). La línea une las series de una misma sesión, nunca dos sesiones: así se ve cómo sube y baja cada valor
 * dentro de la sesión. Nada se promedia: un valor sin escribir corta la línea (no es 0) y lo tildado sin escribir va hueco
 * y gris.
 *
 * Abre en la sesión más reciente y se desplaza a los costados (solo a los costados: la rueda sigue bajando la página). El
 * lector de pantalla oye cada sesión en palabras («2 oct: S1 50 kg × 7 · RIR 2 · S2 …»), en una lista.
 */
import { numero } from '@be/domain';
import { useEffect, useMemo, useRef } from 'react';
import { extremosDelCarril, type EscalaDelCarril } from '../carriles';
import { diaYMes } from '../eje-de-fechas';
import { colorDelCarril } from '../marcas';
import { ESCALA_DE_LA_CARGA, ESCALA_DE_LAS_REPETICIONES, ESCALA_DEL_RIR, tramosDeLaSesion, type SesionConSusSeries } from './carga-repeticiones-y-rir';
import { COPY_CARGA_REPETICIONES_Y_RIR as C } from './copy';

/** El lugar de cada serie dentro de su sesión, el aire a los lados y el alto de cada panel, en píxeles. */
const PASO = 22;
const AIRE = 11;
const ALTO_DEL_PANEL = 64;
const ENTRE_PANELES = 12;
const ALTO_DE_LOS_NUMEROS = 18;
const RADIO = 3.5;

type Que = 'carga' | 'repeticiones' | 'rir';

interface Panel {
  readonly que: Que;
  readonly nombre: string;
  readonly indice: number;
  readonly unidad: string;
  readonly escala: EscalaDelCarril;
}

export function TodasLasSeries({ sesiones, unidad, hoy }: { sesiones: readonly SesionConSusSeries[]; unidad: 'kg' | 'lb' | null; hoy: string }) {
  const desplazable = useRef<HTMLDivElement>(null);
  const paneles = useMemo(() => {
    const hay = (que: Que) => sesiones.some((s) => s.series.some((x) => x[que] !== null));
    const todos: Panel[] = [
      ...(unidad !== null ? [{ que: 'carga' as const, nombre: C.panelCarga(unidad), indice: 0, unidad, escala: ESCALA_DE_LA_CARGA }] : []),
      { que: 'repeticiones', nombre: C.panelRepeticiones, indice: 1, unidad: 'repeticiones', escala: ESCALA_DE_LAS_REPETICIONES },
      { que: 'rir', nombre: C.panelRir, indice: 2, unidad: 'RIR', escala: ESCALA_DEL_RIR },
    ];
    return todos.filter((p) => hay(p.que)).map((p) => ({ ...p, extremos: extremosDelCarril(sesiones.flatMap((s) => s.series.flatMap((x) => (x[p.que] === null ? [] : [x[p.que] as number]))), p.unidad, p.escala) }));
  }, [sesiones, unidad]);
  // Abre en lo más reciente: la última sesión, a la derecha.
  const cuantas = sesiones.length;
  useEffect(() => {
    const d = desplazable.current;
    if (d) d.scrollLeft = d.scrollWidth;
  }, [cuantas]);

  const alto = paneles.length * (ALTO_DEL_PANEL + ENTRE_PANELES) + ALTO_DE_LOS_NUMEROS;
  return (
    <div className="todas-las-series" data-todas-las-series>
      <div className="todas-las-series__rotulos" aria-hidden="true">
        <span className="todas-las-series__fecha" />
        {paneles.map((p) => (
          <span key={p.que} className="todas-las-series__rotulo" style={{ height: ALTO_DEL_PANEL + ENTRE_PANELES }}>
            <span className="todas-las-series__nombre" style={{ color: colorDelCarril(p.indice) }}>
              {p.nombre}
            </span>
            <span className="todas-las-series__rango">{C.rangoDelPanel(numero(p.extremos.abajo, p.extremos.decimales), numero(p.extremos.arriba, p.extremos.decimales))}</span>
          </span>
        ))}
      </div>
      <div ref={desplazable} className="todas-las-series__desplazable" tabIndex={0} role="region" aria-label={C.todasRegion}>
        <ol className="todas-las-series__sesiones">
          {sesiones.map((s) => {
            const ancho = 2 * AIRE + Math.max(0, s.series.length - 1) * PASO;
            const x = (i: number) => AIRE + i * PASO;
            const fecha = diaYMes(s.fecha, hoy);
            return (
              <li key={s.clave} className="todas-las-series__sesion" data-sesion={s.fecha}>
                <span className="todas-las-series__fecha" aria-hidden="true">
                  {fecha}
                  {s.delDia ? <sup> {s.delDia}</sup> : null}
                </span>
                <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" focusable="false">
                  {paneles.map((p, k) => {
                    const arriba = k * (ALTO_DEL_PANEL + ENTRE_PANELES) + RADIO + 1;
                    const util = ALTO_DEL_PANEL - 2 * (RADIO + 1);
                    const y = (v: number) => arriba + util - ((v - p.extremos.abajo) / (p.extremos.arriba - p.extremos.abajo || 1)) * util;
                    const color = colorDelCarril(p.indice);
                    return (
                      <g key={p.que} data-panel={p.que}>
                        <line className="todas-las-series__guia" x1={0} x2={ancho} y1={arriba} y2={arriba} />
                        <line className="todas-las-series__guia" x1={0} x2={ancho} y1={arriba + util} y2={arriba + util} />
                        {tramosDeLaSesion(s.series, p.que).map((t) => (
                          <polyline key={t.join('-')} points={t.map((i) => `${x(i)},${y(s.series[i]![p.que] as number)}`).join(' ')} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
                        ))}
                        {s.series.map((serie, i) => {
                          const v = serie[p.que];
                          if (v === null) return null;
                          return serie.cargaRapida ? (
                            <circle key={serie.numero} cx={x(i)} cy={y(v)} r={RADIO} fill="var(--superficie)" stroke="var(--grafico-carga-rapida)" strokeWidth={1.5} data-carga-rapida />
                          ) : (
                            <circle key={serie.numero} cx={x(i)} cy={y(v)} r={RADIO} fill={color} />
                          );
                        })}
                      </g>
                    );
                  })}
                  {s.series.map((serie, i) => (
                    <text key={serie.numero} className="todas-las-series__numero" x={x(i)} y={alto - 4} textAnchor="middle">
                      {serie.numero}
                    </text>
                  ))}
                </svg>
                <span className="visualmente-oculto">{C.sesionEnPalabras(fecha, s.delDia, s.texto)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
