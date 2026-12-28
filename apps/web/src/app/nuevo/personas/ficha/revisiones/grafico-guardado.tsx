'use client';

/**
 * Un gráfico como quedó guardado en el informe: un panel por serie, lo indicado detrás, las fechas abajo y las señales con su letra.
 * - **Se dibuja con las cuentas de la presentación y el PDF** (`geometriaDeLaInstantanea`): lo que se ve acá es lo mismo que le llega a la
 *   persona, en el tamaño de esta pantalla.
 * - **Un día sin registro es un círculo vacío debajo de la base,** nunca un punto en cero. La leyenda lo dice cuando hay alguno.
 * - **El dibujo se hace para el ancho que tiene:** la letra queda del mismo tamaño en el teléfono y en el escritorio.
 */
import type { GraficoDeLaInstantanea } from '@be/domain';
import { useMemo } from 'react';
import { conDiasSinRegistro, fechaDelEje, geometriaDeLaInstantanea } from '../../../../pro/advisees/informe/instantanea-reglas';
import { useMedida } from '../../../piezas/usar-medida';
import { ANCHO_PARA_LA_LETRA_GRANDE, medidasDelDibujo, type SenalConLetra } from './informe';

/** Cuántos colores de serie hay (`data-serie`). */
const COLORES = 4;
type Marca = 'revision' | 'objetivo' | 'franja' | 'hueco';

function EnLaLeyenda({ marca, texto }: { marca: Marca; texto: string }) {
  return (
    <li>
      <svg viewBox="0 0 24 14" width="24" height="14" aria-hidden="true">
        {marca === 'revision' ? <rect x="1" y="1" width="22" height="12" rx="3" className="be-rev-guardado__revision be-rev-guardado__revision--muestra" /> : null}
        {marca === 'objetivo' ? <line x1="2" x2="22" y1="7" y2="7" className="be-rev-guardado__objetivo" /> : null}
        {marca === 'franja' ? <rect x="1" y="2" width="22" height="10" rx="2" className="be-rev-guardado__franja" /> : null}
        {marca === 'hueco' ? <circle cx="12" cy="7" r="4" className="be-rev-guardado__hueco" /> : null}
      </svg>
      {texto}
    </li>
  );
}

export function GraficoGuardado({
  grafico,
  senales,
  datosAl,
  revision,
  primero = 0,
  cuantos = 1,
  enGrande = false,
  yaNombrado = false,
}: {
  grafico: GraficoDeLaInstantanea;
  senales: readonly SenalConLetra[];
  /** El día de los datos guardados: después de ese día, un día sin dato todavía no es un día sin registro. */
  datosAl: string | null;
  /** El período de la revisión: se resalta si el gráfico muestra también semanas de antes. */
  revision: { readonly start: string; readonly end: string };
  /** El color de su primera serie: cada gráfico de un mismo hallazgo empieza en el suyo. */
  primero?: number;
  /** Los gráficos del hallazgo: se reparten el alto. */
  cuantos?: number;
  /** Para presentarlo: con la letra que se lee de lejos. */
  enGrande?: boolean;
  /** Su nombre ya está escrito al lado: no se repite. */
  yaNombrado?: boolean;
}) {
  const [caja, { ancho }] = useMedida<HTMLElement>();
  // En una pantalla angosta no entra la letra grande: los nombres de las series se irían del dibujo.
  const grande = enGrande && ancho >= ANCHO_PARA_LA_LETRA_GRANDE;
  const m = useMemo(() => medidasDelDibujo(ancho, grande), [ancho, grande]);
  const geo = useMemo(() => geometriaDeLaInstantanea(grafico, m, { senales, cuantos, revision, ...(datosAl ? { datosAl } : {}) }), [grafico, m, senales, cuantos, revision, datosAl]);
  const conObjetivo = grafico.series.some((s) => s.indicated?.kind === 'TARGET');
  const conHuecos = conDiasSinRegistro(geo);
  const r = geo.revision;
  const alto = geo.abajo - geo.arriba;
  const enPalabras = `${grafico.title}: ${grafico.series.map((s) => s.label).join(', ')}, del ${fechaDelEje(grafico.period.start)} al ${fechaDelEje(grafico.period.end)}.`;
  const conLeyenda = conObjetivo || geo.rotulosDeLoIndicado.length > 0 || conHuecos || (r !== null && !r.rotulo);
  return (
    <figure ref={caja} className="be-rev-guardado" data-grande={grande ? '' : undefined}>
      <figcaption>
        {yaNombrado ? null : <strong>{grafico.title}</strong>}
        {conLeyenda ? (
          <ul aria-label="Cómo se lee">
            {r && !r.rotulo ? <EnLaLeyenda marca="revision" texto="Esta revisión" /> : null}
            {conObjetivo ? <EnLaLeyenda marca="objetivo" texto="Objetivo del plan" /> : null}
            {geo.rotulosDeLoIndicado.map((t) => (
              <EnLaLeyenda key={t} marca="franja" texto={t} />
            ))}
            {conHuecos ? <EnLaLeyenda marca="hueco" texto="Sin registro: no es cero" /> : null}
          </ul>
        ) : null}
      </figcaption>
      <svg viewBox={`0 0 ${m.ancho} ${geo.alto}`} role="img" aria-label={enPalabras}>
        {r ? (
          <g>
            <rect x={r.x} y={geo.arriba} width={geo.derecha - r.x} height={alto} className="be-rev-guardado__revision" />
            <line x1={r.x} x2={r.x} y1={geo.arriba} y2={geo.abajo} className="be-rev-guardado__desde" />
            {r.rotulo ? (
              <text x={r.rotulo.x} y={r.rotulo.y} textAnchor={r.rotulo.ancla} className="be-rev-guardado__nota" fontSize={m.letraChica}>
                {r.rotulo.texto}
              </text>
            ) : null}
          </g>
        ) : null}
        {geo.carriles.map((c, k) => (
          <g key={`escala-${k}`}>
            {c.escala.map((e, j) => (
              <g key={j}>
                <line x1={geo.izquierda} x2={geo.derecha} y1={e.y} y2={e.y} className="be-rev-guardado__grilla" />
                <text x={geo.izquierda - 8} y={e.y} className="be-rev-guardado__eje" textAnchor="end" dominantBaseline="central" fontSize={m.letraChica}>
                  {e.texto}
                </text>
              </g>
            ))}
          </g>
        ))}
        {/* Las señales, detrás de los datos: un tramo es un solo recuadro sobre todos los paneles. */}
        {senales.map((s, i) => {
          const l = geo.letras[i];
          if (!l) return null;
          return (
            <g key={s.letra}>
              {s.tipo === 'TRAMO' ? (
                <rect x={geo.xDe(s.desde) - geo.porDia / 2} y={geo.arriba} width={geo.xDe(s.hasta) - geo.xDe(s.desde) + geo.porDia} height={alto} rx={m.radio + 2} className="be-rev-guardado__tramo" />
              ) : (
                <line x1={geo.xDe(s.desde)} x2={geo.xDe(s.desde)} y1={geo.arriba} y2={geo.abajo} className="be-rev-guardado__dia" />
              )}
              <circle cx={l.x} cy={l.y} r={m.letra * 0.66} className="be-rev-guardado__letra-fondo" />
              <text x={l.x} y={l.y} className="be-rev-guardado__letra" textAnchor="middle" dominantBaseline="central" fontSize={m.letraChica}>
                {s.letra}
              </text>
            </g>
          );
        })}
        {geo.carriles.map((c, k) => (
          <g key={k} className="be-rev-guardado__carril" data-serie={(k + primero) % COLORES}>
            <text x={geo.izquierda} y={c.arriba - m.letra * 0.55} className="be-rev-guardado__nombre" fontSize={m.letra}>
              {c.etiqueta}
              {c.unidad ? <tspan className="be-rev-guardado__unidad"> · {c.unidad}</tspan> : null}
            </text>
            {c.indicado
              ? c.indicado.tramos.map((t, j) => (
                  <g key={j}>
                    {c.indicado?.tipo === 'TARGET' ? (
                      <line x1={t.x0} x2={t.x1} y1={t.yAlto} y2={t.yAlto} className="be-rev-guardado__objetivo" />
                    ) : (
                      <rect x={t.x0} y={t.yAlto} width={t.x1 - t.x0} height={t.yBajo - t.yAlto} rx={2} className="be-rev-guardado__franja" />
                    )}
                    {t.rotulo ? (
                      <text x={t.rotulo.x} y={t.rotulo.y} textAnchor={t.rotulo.ancla} className="be-rev-guardado__indicado" fontSize={m.letraChica}>
                        {t.rotulo.texto}
                      </text>
                    ) : null}
                  </g>
                ))
              : null}
            <line x1={geo.izquierda} x2={geo.derecha} y1={c.abajo} y2={c.abajo} className="be-rev-guardado__base" />
            {c.tramos.map((l, j) => (l.length > 1 ? <polyline key={j} points={l.map((p) => `${p.x},${p.y}`).join(' ')} strokeWidth={m.grosor} className="be-rev-guardado__linea" /> : null))}
            {c.puntos.map((p, j) => (
              <circle key={j} cx={p.x} cy={p.y} r={m.radio} className="be-rev-guardado__punto" />
            ))}
            {c.yDeLaTira !== null ? c.huecos.map((h, j) => <circle key={j} cx={h.x} cy={c.yDeLaTira ?? 0} r={m.radio} className="be-rev-guardado__hueco" />) : null}
            {c.valores.map((v, j) => (
              <text key={j} x={v.x} y={v.y} textAnchor={v.ancla} className="be-rev-guardado__valor" fontSize={m.letra}>
                {v.texto}
              </text>
            ))}
          </g>
        ))}
        {geo.marcasDelEje.map((d, j) => (
          <text key={j} x={d.x} y={geo.abajo + m.letraChica + 8} className="be-rev-guardado__eje" textAnchor="middle" fontSize={m.letraChica}>
            {d.texto}
            {d.semana ? (
              <tspan x={d.x} dy={m.letraChica * 1.25}>
                {d.semana}
              </tspan>
            ) : null}
          </text>
        ))}
      </svg>
    </figure>
  );
}
