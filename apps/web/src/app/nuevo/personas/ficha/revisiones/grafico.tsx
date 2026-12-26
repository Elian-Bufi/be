'use client';

/**
 * Un gráfico que se puede recorrer: con el mouse, el dedo o las flechas, el renglón de abajo dice lo que hay en ese lugar. Sin tocar nada
 * dice lo mismo que se ve, entero. Es el `Dibujo` de siempre con sus fechas y su lectura.
 */
import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useMedida } from '../../../piezas/usar-medida';
import { Dibujo, type LoQueSeDibuja } from './dibujo';
import { LineasDelEje, MesesDelEje } from './carril';
import type { Tramo } from './tiempo';

export interface LoQueSeLee {
  /** El día en que empieza: lo reconoce el dibujo. */
  readonly dia: string;
  /** Dónde está, de 0 a 100. */
  readonly en: number;
  readonly dice: string;
  /** Lo de adentro, uno por uno: los días de una semana. */
  readonly detalle?: string;
}

export function Grafico({
  nombre,
  dice,
  referencia = '',
  lugares,
  tono,
  hoy,
  periodo,
  anterior = null,
  conPuntos = false,
  fechas = true,
  className = '',
  children,
  ...dibujo
}: LoQueSeDibuja & {
  /** Qué muestra, para quien no lo ve: «Calorías por semana». */
  nombre: string;
  /** Lo mismo que se ve, en una oración. */
  dice: string;
  /** Qué es cada cosa del dibujo, mientras no se lo recorre. */
  referencia?: string;
  lugares: readonly LoQueSeLee[];
  tono: string;
  hoy: string;
  periodo: Tramo | null;
  anterior?: Tramo | null;
  conPuntos?: boolean;
  /** Si lleva las fechas arriba. Con varios gráficos del mismo tiempo, las lleva el primero. */
  fechas?: boolean;
  className?: string;
  /** Lo que va al lado del renglón que se lee. */
  children?: ReactNode;
}) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const [en, setEn] = useState<number | null>(null);
  const elegido = en === null ? null : (lugares[Math.min(en, lugares.length - 1)] ?? null);
  const abajo = elegido ? elegido.detalle : referencia;
  const alPasar = (e: PointerEvent<HTMLElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const donde = ((e.clientX - caja.left) / caja.width) * 100;
    const mejor = lugares.reduce<number | null>((m, l, i) => (m === null || Math.abs(l.en - donde) < Math.abs((lugares[m] as LoQueSeLee).en - donde) ? i : m), null);
    setEn(mejor);
  };
  const alTeclear = (e: KeyboardEvent) => {
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!paso || lugares.length === 0) return;
    e.preventDefault();
    setEn((antes) => (antes === null ? lugares.length - 1 : Math.min(lugares.length - 1, Math.max(0, antes + paso))));
  };
  return (
    <div className={`be-rev-grafico ${className}`} data-tono={tono}>
      <div ref={ref} className="be-rev-grafico__area" data-sin-fechas={fechas ? undefined : ''} role="group" aria-label={`${nombre}. ${dice} Con las flechas se recorre.`} tabIndex={lugares.length > 0 ? 0 : -1} onKeyDown={alTeclear} onBlur={() => setEn(null)} onPointerMove={alPasar} onPointerDown={alPasar} onPointerLeave={() => setEn(null)}>
        {fechas ? <MesesDelEje eje={dibujo.eje} hoy={hoy} ancho={ancho} rem={rem} /> : null}
        <LineasDelEje eje={dibujo.eje} hoy={hoy} />
        <Dibujo {...dibujo} tono={tono} periodo={periodo} anterior={anterior} conPuntos={conPuntos} senalado={elegido?.dia ?? null} />
      </div>
      <p className="be-nota be-rev-grafico__dice" data-con-dias={dibujo.dias ? '' : undefined} aria-live="polite">
        {elegido ? elegido.dice : dice}
        {abajo ? <span>{abajo}</span> : null}
      </p>
      {children}
    </div>
  );
}
