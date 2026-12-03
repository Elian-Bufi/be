'use client';

/**
 * El peso de la balanza frente al de la toma (propuesta de datos diarios del 2026-12-02): dos carriles separados, con la
 * misma escala, sobre el eje de fechas común (`escalaDeFechas`). Arriba, la toma (un rombo lleno, la mide el profesional);
 * abajo, la balanza (un círculo hueco, la declara la persona). Una línea punteada en cada toma cruza los dos carriles:
 * ubica el día, no une nada. Los puntos nunca se unen.
 *
 * Accesibilidad: el dibujo no se lee; el grupo tiene su nombre y su resumen en texto (`lecturaDelPeso`), los mismos días
 * a la vista y la tabla con cada valor. Los colores son tokens de los dos temas.
 */
import { numero } from '@be/domain';
import { useId, useMemo } from 'react';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { LETRA_MINIMA } from '../../seguimiento/geometria';
import { escalaDeFechas, type PeriodoDelGrafico } from '../eje-de-fechas';
import { textoDeLaMarcaDelEje } from '../ejes';
import { ALTO_DEL_EJE_DE_FECHAS, MARGEN_DERECHO, MARGEN_IZQUIERDO, useAnchoDelGrafico } from '../medidas-del-grafico';
import { DOS_INSTRUMENTOS, lecturaDelPeso, losMismosDias, type PesoDeDosFuentes } from './peso-de-dos-fuentes';

const AIRE = 8;
const TITULO_DEL_CARRIL = 20;

export function PesoDeDosFuentesEnPantalla({ peso, periodo, deQuien, compacto = false }: { peso: PesoDeDosFuentes; periodo: PeriodoDelGrafico; deQuien: string; compacto?: boolean }) {
  const [ref, ancho] = useAnchoDelGrafico();
  const id = useId();
  const escala = useMemo(() => escalaDeFechas(periodo, { izquierda: MARGEN_IZQUIERDO, derecha: ancho - MARGEN_DERECHO }), [periodo, ancho]);
  const fecha = (f: string) => diaDelAnioEnCurso(f, periodo.hoy);
  const alto = compacto ? 64 : 110;
  const { abajo, arriba } = peso.escala;
  const y = (v: number, base: number) => base + AIRE + (alto - 2 * AIRE) * (1 - (v - abajo) / (arriba - abajo || 1));
  const baseToma = TITULO_DEL_CARRIL;
  const baseBalanza = TITULO_DEL_CARRIL * 2 + alto;
  const total = baseBalanza + alto + ALTO_DEL_EJE_DE_FECHAS;
  const lado = compacto ? 4.5 : 6;
  const radio = compacto ? 3.5 : 4.5;
  const visible = (f: string) => f >= escala.desde && f <= escala.hasta;
  const carril = (base: number, titulo: string) => (
    <g>
      <text x={MARGEN_IZQUIERDO} y={base - 6} fontSize={LETRA_MINIMA} fontWeight={600} fill="var(--texto)">
        {titulo}
      </text>
      {peso.escala.valores.map((v) => (
        <g key={`${base}-${v}`}>
          <line x1={MARGEN_IZQUIERDO} x2={escala.derecha} y1={Math.round(y(v, base)) + 0.5} y2={Math.round(y(v, base)) + 0.5} stroke="var(--borde)" strokeWidth={1} />
          <text x={MARGEN_IZQUIERDO - 8} y={y(v, base)} textAnchor="end" dominantBaseline="middle" fontSize={LETRA_MINIMA} fill="var(--tenue)">
            {textoDeLaMarcaDelEje(v, peso.escala.decimales)}
          </text>
        </g>
      ))}
    </g>
  );
  const mismos = losMismosDias(peso, fecha);
  return (
    <div className={`peso-de-dos-fuentes${compacto ? ' peso-de-dos-fuentes--compacto' : ''}`} role="group" aria-labelledby={`${id}-titulo`} aria-describedby={`${id}-resumen`} data-peso-de-dos-fuentes>
      <div className="peso-de-dos-fuentes__cabecera">
        <h4 id={`${id}-titulo`} className="peso-de-dos-fuentes__titulo">
          Peso · dos fuentes, el mismo tiempo
        </h4>
        <p className="nota">
          Las tomas las mide el profesional; la balanza la declara {deQuien}. <strong>No se unen, no se promedian y no se corrigen entre sí.</strong>
        </p>
        <ul className="peso-de-dos-fuentes__leyenda" aria-hidden="true">
          <li>
            <svg width={14} height={14} viewBox="0 0 14 14">
              <path d="M 7 1.5 L 12.5 7 L 7 12.5 L 1.5 7 Z" fill="var(--metrica-1)" />
            </svg>
            De la toma
          </li>
          <li>
            <svg width={14} height={14} viewBox="0 0 14 14">
              <circle cx={7} cy={7} r={4.5} fill="none" stroke="var(--metrica-3)" strokeWidth={2} />
            </svg>
            Declarado por {deQuien} (su balanza)
          </li>
        </ul>
      </div>
      <div ref={ref} className="peso-de-dos-fuentes__area">
        <svg width="100%" height={total} viewBox={`0 0 ${escala.derecha + MARGEN_DERECHO} ${total}`} aria-hidden="true">
          {carril(baseToma, 'De la toma')}
          {carril(baseBalanza, `Declarado por ${deQuien}`)}
          {/* Cada toma, una línea punteada que cruza los dos carriles: ubica el día, no une puntos. */}
          {peso.toma.filter((t) => visible(t.fecha)).map((t) => (
            <line key={`d${t.fecha}`} x1={escala.x(t.fecha)} x2={escala.x(t.fecha)} y1={baseToma} y2={baseBalanza + alto} stroke="var(--tenue)" strokeWidth={1} strokeDasharray="2 3" />
          ))}
          {peso.toma.filter((t) => visible(t.fecha)).map((t) => {
            const cx = escala.x(t.fecha);
            const cy = y(t.valor, baseToma);
            return (
              <g key={`t${t.fecha}`} data-marca="toma">
                <path d={`M ${cx} ${cy - lado} L ${cx + lado} ${cy} L ${cx} ${cy + lado} L ${cx - lado} ${cy} Z`} fill="var(--metrica-1)" stroke="var(--superficie)" strokeWidth={1} />
                {compacto ? null : (
                  <text x={cx} y={cy - lado - 4} textAnchor="middle" fontSize={LETRA_MINIMA} fontWeight={600} fill="var(--texto)">
                    {numero(t.valor)}
                  </text>
                )}
              </g>
            );
          })}
          {peso.balanza.filter((b) => visible(b.fecha)).map((b) => (
            <circle key={`b${b.fecha}`} data-marca="balanza" cx={escala.x(b.fecha)} cy={y(b.valor, baseBalanza)} r={radio} fill="var(--superficie)" stroke="var(--metrica-3)" strokeWidth={2} />
          ))}
          {escala.marcas.map((m) => (
            <text key={`x${m.fecha}`} x={m.x} y={total - 6} textAnchor="middle" fontSize={LETRA_MINIMA} fill="var(--tenue)">
              {m.texto}
            </text>
          ))}
        </svg>
      </div>
      <p id={`${id}-resumen`} className="visualmente-oculto">
        {lecturaDelPeso(peso, fecha)}
      </p>
      {mismos.length > 0 ? (
        <p className="nota peso-de-dos-fuentes__mismos-dias">
          {mismos.join(' ')}
        </p>
      ) : null}
      <p className="nota">{DOS_INSTRUMENTOS}</p>
      <details className="peso-de-dos-fuentes__tabla">
        <summary>Ver los valores en una tabla</summary>
        <div className="desplazable-x">
          <table className="tabla">
            <caption className="visualmente-oculto">Peso de la toma y de su balanza, por día</caption>
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col">De la toma</th>
                <th scope="col">De su balanza</th>
              </tr>
            </thead>
            <tbody>
              {[...new Set([...peso.toma, ...peso.balanza].map((p) => p.fecha))]
                .sort()
                .map((f) => {
                  const t = peso.toma.find((p) => p.fecha === f);
                  const b = peso.balanza.find((p) => p.fecha === f);
                  return (
                    <tr key={f}>
                      <th scope="row">{fecha(f)}</th>
                      <td>{t ? `${numero(t.valor)} kg` : <span className="nota">—</span>}</td>
                      <td>{b ? `${numero(b.valor)} kg` : <span className="nota">—</span>}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
