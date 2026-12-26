'use client';

/**
 * Una banda: a la izquierda qué muestra y cuánto da; a la derecha su dibujo, sobre las mismas fechas que las demás.
 * - **Se recorre día por día:** con el mouse, con el dedo de costado (hacia abajo se sigue bajando la página) o con las flechas. El
 *   día es uno para todas: el cuerpo y las otras bandas dicen lo suyo de ese mismo día.
 * - **Tocar un día lo deja fijo;** Escape, o tocarlo de nuevo, lo suelta.
 */
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { diasEntreFechas } from '@be/domain';
import { fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { rangoCivil } from '../../../../../lib/formato';
import { Falla } from '../../../piezas/falla';
import { AREA, type Area } from '../../lectura';
import { diaEn, enX, moverElDia } from './escala';
import type { Marca } from './hechos';
import { dicha, type Lectura } from './leer';
import { MarcoDelDibujo, type Lienzo } from './marco-del-dibujo';
import type { ComoLlego } from './usar-datos';

/** El día que se lee: el que está debajo del puntero o, si no, el que quedó fijo. */
export interface Cursor {
  readonly dia: string | null;
  readonly fijo: string | null;
  readonly pasar: (dia: string | null) => void;
  readonly fijar: (dia: string | null) => void;
}
const SEMANA = 7;
/** Cuánto mueve cada tecla. `null`, no es de acá. */
function cuantoMueve(e: KeyboardEvent): number | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  switch (e.key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return e.shiftKey ? -SEMANA : -1;
    case 'ArrowRight':
    case 'ArrowUp':
      return e.shiftKey ? SEMANA : 1;
    case 'PageDown':
      return -SEMANA;
    case 'PageUp':
      return SEMANA;
    default:
      return null;
  }
}

/** Lo que hace del dibujo algo que se recorre. Sirve igual para la barra de «Recorrer», debajo del cuerpo. */
export function useRecorrerLosDias(cursor: Cursor, rango: { readonly desde: string; readonly hasta: string }, diaDeEsePunto: (x: number, ancho: number) => string) {
  const conElDedo = useRef<string | null>(null);
  const en = (e: PointerEvent<HTMLElement>): string => {
    const caja = e.currentTarget.getBoundingClientRect();
    return diaDeEsePunto(e.clientX - caja.left, caja.width);
  };
  const dia = cursor.dia ?? rango.hasta;
  return {
    role: 'slider',
    tabIndex: 0,
    'aria-valuemin': 0,
    'aria-valuemax': diasEntreFechas(rango.desde, rango.hasta),
    'aria-valuenow': diasEntreFechas(rango.desde, dia),
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') return cursor.pasar(en(e));
      if (conElDedo.current === null) return;
      conElDedo.current = en(e);
      cursor.pasar(conElDedo.current);
    },
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse') conElDedo.current = en(e);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const tocado = en(e);
      const seCorrio = conElDedo.current !== null && cursor.dia === conElDedo.current && cursor.fijo !== tocado;
      conElDedo.current = null;
      cursor.pasar(null);
      cursor.fijar(tocado === cursor.fijo && !seCorrio ? null : tocado);
    },
    // Se corrió la página en vez del día: queda como estaba.
    onPointerCancel: () => {
      conElDedo.current = null;
      cursor.pasar(null);
    },
    onPointerLeave: () => {
      if (conElDedo.current === null) cursor.pasar(null);
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const cuanto = cuantoMueve(e);
      if (cuanto !== null || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        return cursor.pasar(e.key === 'Home' ? rango.desde : e.key === 'End' ? rango.hasta : moverElDia(rango, cursor.dia, cuanto!));
      }
      if (e.key === 'Escape' && cursor.dia !== null) {
        e.preventDefault();
        cursor.pasar(null);
        cursor.fijar(null);
      }
      if ((e.key === 'Enter' || e.key === ' ') && cursor.dia !== null) {
        e.preventDefault();
        cursor.fijar(cursor.dia === cursor.fijo ? null : cursor.dia);
      }
    },
    onBlur: () => cursor.pasar(null),
  } as const;
}

export function Banda({
  area,
  lienzo,
  marcas,
  cursor,
  lectura,
  dicho = null,
  menu = null,
  arriba,
  antes = null,
  despues = null,
  alPie = null,
  dibujo,
  encima,
  como,
  sinNada = null,
}: {
  area: Area;
  lienzo: Lienzo;
  marcas: readonly Marca[];
  cursor: Cursor;
  lectura: Lectura;
  /** Si son varios números, lo que se oye: van en `despues`, y no hay uno grande. */
  dicho?: string | null;
  /** Al final del renglón del nombre: moverla, quitarla. */
  menu?: ReactNode;
  /** Al lado del nombre: qué se mira. */
  arriba: ReactNode;
  /** Antes del número: de cuál. */
  antes?: ReactNode;
  /** Después del número: sus partes. */
  despues?: ReactNode;
  /** Después de la nota: lo mismo, medido con otra cosa. */
  alPie?: ReactNode;
  dibujo: ReactNode;
  /** Lo que marca el cursor en el dibujo. */
  encima: ReactNode;
  como: ComoLlego;
  /** Lo que va en el lugar del dibujo cuando no hay nada para dibujar en esas fechas. */
  sinNada?: ReactNode;
}) {
  const { eje, alto } = lienzo;
  const { nombre } = AREA[area];
  const recorrer = useRecorrerLosDias(cursor, eje, (x) => diaEn(eje, x));
  const esperando = como.vacio && como.leyendo;
  return (
    <section className="be-banda" data-tono={area} aria-label={nombre}>
      <div className="be-banda__cabeza">
        <header>
          <h3>{nombre}</h3>
          {arriba}
          {menu}
        </header>
        {esperando || (como.vacio && como.falla) ? null : (
          <>
            {antes}
            {dicho === null ? (
              <p className="be-banda__cifra" data-falta={lectura.esNumero ? undefined : ''} data-larga={lectura.cifra.length > 9 ? '' : undefined}>
                <b>{lectura.cifra}</b> {lectura.unidad ? <span>{lectura.unidad}</span> : null}
              </p>
            ) : null}
            {despues}
            <p className="be-nota">{lectura.nota}</p>
            {alPie}
          </>
        )}
      </div>
      <div className="be-banda__lado">
        {esperando ? (
          <span className="be-espera be-banda__espera" role="status" aria-label={`Leyendo ${nombre}`} style={{ height: alto }} />
        ) : como.vacio && como.falla ? (
          <Falla texto={como.falla.motivo === 'NO_ESTA' ? 'Ahora no se puede ver: puede haber cambiado su permiso.' : textoDelPorQue(como.falla.motivo, 'esta parte')} reintentar={como.reintentar} />
        ) : (
          <>
            <div className="be-banda__dibujo" {...recorrer} style={{ height: alto }} aria-label={`${nombre}, día por día`} aria-valuetext={`${cursor.dia ? `${fechaCompleta(cursor.dia)}: ` : 'En estas fechas: '}${dicho ?? dicha(lectura)}`}>
              <MarcoDelDibujo lienzo={lienzo} delRiel={marcas}>
                {dibujo}
              </MarcoDelDibujo>
              {cursor.dia ? (
                <svg className="be-banda__svg be-banda__svg--encima" viewBox={`0 0 ${eje.ancho} ${alto}`} width={eje.ancho} height={alto} aria-hidden="true" focusable="false">
                  <line className="be-banda__cursor" data-fijo={cursor.fijo === cursor.dia ? '' : undefined} x1={enX(eje, cursor.dia)} x2={enX(eje, cursor.dia)} y1={0} y2={alto} />
                  {encima}
                </svg>
              ) : null}
            </div>
            {sinNada ? <div className="be-banda__sin-nada">{sinNada}</div> : null}
            {como.falla ? <Falla texto={`Falta una parte: no se pudo leer ${como.falla.tramos.map((t) => `del ${rangoCivil(t.desde, t.hasta).replace(' – ', ' al ')}`).join(' ni ')}.`} reintentar={como.reintentar} /> : null}
            {!como.falla && como.sinActualizar ? <Falla texto="No se pudo actualizar: esto es de la última vez que se leyó." reintentar={como.reintentar} /> : null}
          </>
        )}
      </div>
    </section>
  );
}
