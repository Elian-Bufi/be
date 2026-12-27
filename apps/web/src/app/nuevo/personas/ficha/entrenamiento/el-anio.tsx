'use client';

/**
 * El año de un ejercicio en un dibujo: se elige qué mirar (su carga, las repeticiones, el esfuerzo o la fuerza estimada) y se recorre con
 * el mouse, el dedo o las flechas. El renglón de abajo dice lo que hay en ese día; sin tocar nada, lo mismo que se ve.
 */
import { sumarDias, type PuntoDeFuerza } from '@be/domain';
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { CursorDeEntrenamiento, DibujoDeEntrenamiento, lugarDelTrabajo, valoresDelTrabajo } from '../general/dibujo-de-entrenamiento';
import { altoDe, bordeDe, ejeDe, enX, marcasDelTiempo } from '../general/escala';
import { MarcoDelDibujo, type Lienzo } from '../general/marco-del-dibujo';
import { useFicha } from '../usar-ficha';
import { comoSeLlama, conQueSeMide, laCargaDelAnio, laFuerzaDelAnio, loQueSePuedeMirar, porSerieEnElAnio, type LoQueSeVe, type QueSeMira, type Vez } from './ejercicio';
import type { LoHecho } from './usar-lo-hecho';

/** En rem. */
const LETRA = 0.75;
const ALTO = 12;
/** Con pocas semanas de historia, el dibujo no se estira de más. */
const LO_MENOS_QUE_SE_MIRA = 41;
const SIN_MARCAS = [] as const;

export function ElAnio({ lo, veces, estimaciones }: { lo: LoHecho; veces: readonly Vez[]; estimaciones: readonly PuntoDeFuerza[] }) {
  const { hoy } = useFicha();
  const [elegido, setElegido] = useState<QueSeMira | null>(null);
  const medida = useMemo(() => conQueSeMide(veces), [veces]);
  const hay = useMemo(() => loQueSePuedeMirar(veces, medida, estimaciones.length > 0), [veces, medida, estimaciones]);
  const que = elegido && hay.includes(elegido) ? elegido : (hay[0] ?? null);
  const seVe = useMemo((): LoQueSeVe | null => {
    if (que === null || medida === null) return null;
    if (que === 'fuerza') return laFuerzaDelAnio(estimaciones, lo.notacion, hoy);
    return que === 'carga' || que === 'tiempo' ? laCargaDelAnio(veces, que === 'tiempo' ? 's' : medida, lo.notacion, hoy) : porSerieEnElAnio(veces, que, lo.notacion, hoy);
  }, [que, medida, veces, estimaciones, lo.notacion, hoy]);
  /** El mismo tiempo para todo lo que se elija mirar: desde la primera vez. */
  const desde = useMemo(() => [...veces.map((v) => v.sesion.fecha), ...estimaciones.map((p) => p.date), sumarDias(hoy, -LO_MENOS_QUE_SE_MIRA)].sort()[0]!, [veces, estimaciones, hoy]);
  // De una sola vez no hay un año que mostrar: ya está dicha arriba.
  if (que === null || seVe === null || veces.filter((v) => v.partes.some((p) => p.series.length > 0)).length < 2) return null;
  return (
    <div className="be-entreno-anio" data-tono="entrenamiento">
      {hay.length > 1 ? <Segmento etiqueta="Qué mirar" valor={que} opciones={hay.map((q) => ({ valor: q, texto: comoSeLlama(q, lo.notacion) }))} alElegir={setElegido} /> : null}
      <Recorrido key={que} nombre={comoSeLlama(que, lo.notacion)} seVe={seVe} desde={sumarDias(desde, -3)} hoy={hoy} />
    </div>
  );
}

function Recorrido({ nombre, seVe: { dibujo, lugares, dice }, desde, hoy }: { nombre: string; seVe: LoQueSeVe; desde: string; hoy: string }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const [en, setEn] = useState<number | null>(null);
  const lienzo = useMemo((): Lienzo => {
    const eje = ejeDe({ desde, hasta: hoy }, hoy, Math.max(ancho, 1), true);
    return { eje, hoy, letra: LETRA * rem, alto: Math.round(ALTO * rem), marcas: marcasDelTiempo(eje, hoy, LETRA * rem) };
  }, [desde, hoy, ancho, rem]);
  const alto = useMemo(() => altoDe(valoresDelTrabajo(dibujo), ...lugarDelTrabajo(lienzo)), [dibujo, lienzo]);
  const elegido = en === null ? null : (lugares[Math.min(en, lugares.length - 1)] ?? null);
  const { eje, letra } = lienzo;

  const alPasar = (e: PointerEvent<HTMLElement>) => {
    const donde = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const lejos = (i: number): number => Math.abs(enX(eje, lugares[i]!.dia) - donde);
    setEn(lugares.reduce<number | null>((mejor, _, i) => (mejor === null || lejos(i) < lejos(mejor) ? i : mejor), null));
  };
  const alTeclear = (e: KeyboardEvent) => {
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!paso || lugares.length === 0) return;
    e.preventDefault();
    setEn((antes) => (antes === null ? lugares.length - 1 : Math.min(lugares.length - 1, Math.max(0, antes + paso))));
  };
  return (
    <>
      <div ref={ref} className="be-banda__dibujo be-entreno-anio__dibujo" role="group" aria-label={`${nombre}. ${dice} Con las flechas se recorre.`} tabIndex={0} onKeyDown={alTeclear} onBlur={() => setEn(null)} onPointerMove={alPasar} onPointerDown={alPasar} onPointerLeave={() => setEn(null)}>
        {ancho > 0 ? (
          <>
            <MarcoDelDibujo lienzo={lienzo} delRiel={SIN_MARCAS}>
              {lienzo.marcas.map((m) => (
                <text key={m.dia} className="be-banda__letra" x={bordeDe(eje, m.dia) + letra * 0.4} y={letra}>
                  {m.texto}
                </text>
              ))}
              <DibujoDeEntrenamiento lienzo={lienzo} que={dibujo} alto={alto} pie={SIN_MARCAS} />
            </MarcoDelDibujo>
            {elegido ? (
              <svg className="be-banda__svg be-banda__svg--encima" viewBox={`0 0 ${eje.ancho} ${lienzo.alto}`} width={eje.ancho} height={lienzo.alto} aria-hidden="true" focusable="false">
                <line className="be-banda__cursor" x1={enX(eje, elegido.dia)} x2={enX(eje, elegido.dia)} y1={0} y2={lienzo.alto} />
                <CursorDeEntrenamiento lienzo={lienzo} que={dibujo} alto={alto} dia={elegido.dia} pie={SIN_MARCAS} />
              </svg>
            ) : null}
          </>
        ) : null}
      </div>
      <p className="be-nota be-entreno-anio__dice" aria-live="polite">
        {elegido ? elegido.dice : dice}
      </p>
    </>
  );
}
