/**
 * El dibujo de lo que pasaba en ese tiempo: barras por semana (las calorías, un macro) o una línea (la carga, el peso), con el período
 * que se miró recuadrado. Es el mismo en la lista, en una revisión abierta y en la bitácora: cambia el tamaño, no cómo se lee.
 * - **Una barra llena es una semana entera;** una hueca, con días que faltan. Una semana sin media va punteada: no es un cero.
 * - **Con lugar, cada día es un punto** arriba de su semana; uno hueco es un subtotal.
 * - **Es solo un dibujo:** quien lo usa dice al lado lo mismo con palabras.
 */
import type { ReactNode } from 'react';
import { conVariables } from '../../../piezas/variables';
import { altoDe, type barrasDe, type Escala, type Escalon, type puntosDe, type tramosDeLaLinea } from './series';
import { bandaDe, type Eje, type Tramo } from './tiempo';

export interface LoQueSeDibuja {
  readonly eje: Eje;
  readonly escala: Escala;
  readonly barras?: ReturnType<typeof barrasDe>;
  /** Cada día, arriba de su semana. */
  readonly dias?: ReturnType<typeof puntosDe>;
  readonly objetivo?: readonly Escalon[];
  readonly linea?: ReturnType<typeof tramosDeLaLinea>;
}

export function Dibujo({
  tono,
  periodo = null,
  anterior = null,
  eje,
  escala,
  barras = [],
  dias = [],
  objetivo = [],
  linea = [],
  conPuntos = false,
  senalado = null,
  className = '',
  children,
}: LoQueSeDibuja & {
  /** `data-tono`. */
  tono: string;
  periodo?: Tramo | null;
  anterior?: Tramo | null;
  conPuntos?: boolean;
  /** El que se está mirando, por el día en que empieza. */
  senalado?: string | null;
  className?: string;
  children?: ReactNode;
}) {
  const [elPeriodo, elAnterior] = [periodo && bandaDe(eje, periodo.desde, periodo.hasta), anterior && bandaDe(eje, anterior.desde, anterior.hasta)];
  return (
    <span className={`be-rev-dibujo ${className}`} data-tono={tono} aria-hidden="true">
      {elAnterior ? <i className="be-rev-dibujo__periodo be-rev-dibujo__periodo--anterior" style={conVariables({ '--de': elAnterior.de, '--a': elAnterior.a })} /> : null}
      {elPeriodo ? <i className="be-rev-dibujo__periodo" style={conVariables({ '--de': elPeriodo.de, '--a': elPeriodo.a })} /> : null}
      {barras.map((b) => (
        <i
          key={b.desde}
          className="be-rev-dibujo__barra"
          data-como={b.alto === null ? (b.conDias ? 'sin-media' : 'sin-dias') : b.entera ? 'entera' : 'con-faltantes'}
          data-senalado={senalado === b.desde ? '' : undefined}
          style={conVariables({ '--de': b.de, '--a': b.a, '--alto': b.alto ?? 0 })}
        />
      ))}
      {dias.map((x) => (
        <i key={x.dia} className="be-rev-dibujo__dia" data-entero={x.entero ? '' : undefined} style={conVariables({ '--en': x.en, '--alto': x.alto })} />
      ))}
      {objetivo.map((o) => {
        const banda = bandaDe(eje, o.desde, o.hasta ?? eje.hasta);
        return banda ? <i key={o.desde} className="be-rev-dibujo__objetivo" style={conVariables({ '--de': banda.de, '--a': banda.a, '--alto': altoDe(escala, o.valor) })} /> : null;
      })}
      {linea.length > 0 ? (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {linea.map((t) => (t.puntos.length > 1 ? <polyline key={`${t.tramo}|${t.puntos[0]?.dia}`} points={t.puntos.map((p) => `${p.en.toFixed(2)},${(100 - p.alto).toFixed(2)}`).join(' ')} vectorEffect="non-scaling-stroke" /> : null))}
        </svg>
      ) : null}
      {linea.flatMap((t) => (conPuntos || t.puntos.length === 1 ? t.puntos.filter((p) => !p.afuera).map((p, i) => <i key={`${t.tramo}|${p.dia}|${i}`} className="be-rev-dibujo__punto" data-senalado={senalado === p.dia ? '' : undefined} style={conVariables({ '--en': p.en, '--alto': p.alto })} />) : []))}
      {children}
    </span>
  );
}
