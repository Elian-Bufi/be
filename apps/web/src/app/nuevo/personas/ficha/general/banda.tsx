'use client';

/**
 * Una banda: a la izquierda qué muestra y cuánto da; a la derecha su dibujo, sobre las mismas fechas que las demás.
 * - **Se recorre día por día:** con el mouse, con el dedo de costado (hacia abajo se sigue bajando la página) o con las flechas. El
 *   día es uno para todas: el cuerpo y las otras bandas dicen lo suyo de ese mismo día.
 * - **Tocar un día lo deja fijo;** Escape, o tocarlo de nuevo, lo suelta.
 * - **Arrastrar con el mouse marca un tramo:** todas dicen lo suyo de esos días. Si se suelta en otra banda, van las dos y las que haya
 *   en el medio. Con el dedo o el teclado se marca desde un día fijo,
 *   eligiendo el otro.
 */
import { useRef, type DragEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { diasEntreFechas } from '@be/domain';
import { fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { rangoCivil } from '../../../../../lib/formato';
import { Falla } from '../../../piezas/falla';
import { AREA, type Area } from '../../lectura';
import { bordeDe, diaEn, enX, moverElDia } from './escala';
import type { Marca } from './hechos';
import { dicha, sinLeerEn, siSeLeyo, type Lectura } from './leer';
import { MarcoDelDibujo, type Lienzo } from './marco-del-dibujo';
import type { Rango } from './mirada';
import { entreDos } from './tramo';
import type { ComoLlego } from './usar-datos';

/** El día que se lee: el que está debajo del puntero o, si no, el que quedó fijo. */
export interface Cursor {
  readonly dia: string | null;
  readonly fijo: string | null;
  readonly pasar: (dia: string | null) => void;
  readonly fijar: (dia: string | null) => void;
  /** El día que dicen los números; `null`, los del tramo o los de todas las fechas. */
  readonly lee: string | null;
  readonly tramo: Rango | null;
  /** Se eligió un día y falta el otro. */
  readonly desde: string | null;
  /** De los que tienen un tramo, si esta banda es de las que se marcaron. */
  readonly afuera?: boolean;
  /** `listo`, se soltó. `lugar`, en qué banda se empezó; `hasta`, en cuál se está. Sin esto acá no se marca. */
  readonly marcar: ((t: Rango | null, listo: boolean, lugar?: number, hasta?: number) => void) | null;
}
/** Para lo que se recorre y no se marca. */
export const SIN_TRAMO = { tramo: null, desde: null, marcar: null } as const;
/** Desde cuántos píxeles un clic ya es arrastrar. */
const YA_ARRASTRA = 5;
const SEMANA = 7;
/** En cuál de las bandas está el puntero: arriba de todas, la primera; abajo, la última. */
function enCualBanda(e: PointerEvent<HTMLElement>): number | undefined {
  const bandas = [...(e.currentTarget.closest('.be-general__partitura')?.querySelectorAll('.be-banda') ?? [])];
  if (bandas.length === 0) return undefined;
  const i = bandas.findIndex((b) => e.clientY < b.getBoundingClientRect().bottom);
  return i < 0 ? bandas.length - 1 : i;
}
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
  const conElMouse = useRef<{ readonly x: number; readonly dia: string; arrastra: boolean } | null>(null);
  const { marcar } = cursor;
  const terminarEn = (otro: string): boolean => {
    if (!marcar || !cursor.desde) return false;
    marcar(entreDos(cursor.desde, otro), true);
    return true;
  };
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
      if (e.pointerType === 'mouse') {
        const { current: bajo } = conElMouse;
        if (!marcar || !bajo || (!bajo.arrastra && Math.abs(e.clientX - bajo.x) <= YA_ARRASTRA)) return cursor.pasar(en(e));
        bajo.arrastra = true;
        return marcar(entreDos(bajo.dia, en(e)), false, undefined, enCualBanda(e));
      }
      if (conElDedo.current === null) return;
      conElDedo.current = en(e);
      cursor.pasar(conElDedo.current);
    },
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse') conElDedo.current = en(e);
      else if (marcar && e.button === 0 && !cursor.desde) {
        conElMouse.current = { x: e.clientX, dia: en(e), arrastra: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const tocado = en(e);
      const { current: bajo } = conElMouse;
      conElMouse.current = null;
      if (marcar && bajo?.arrastra) return marcar(entreDos(bajo.dia, tocado), true, undefined, enCualBanda(e));
      if (terminarEn(tocado)) {
        conElDedo.current = null;
        return;
      }
      const seCorrio = conElDedo.current !== null && cursor.dia === conElDedo.current && cursor.fijo !== tocado;
      conElDedo.current = null;
      cursor.pasar(null);
      cursor.fijar(tocado === cursor.fijo && !seCorrio ? null : tocado);
    },
    // Se corrió la página en vez del día: queda como estaba.
    onPointerCancel: () => {
      if (conElMouse.current?.arrastra) marcar?.(null, true);
      conElMouse.current = null;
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
      if (e.key === 'Escape' && (cursor.dia !== null || cursor.tramo !== null)) {
        e.preventDefault();
        marcar?.(null, true);
        cursor.pasar(null);
        cursor.fijar(null);
      }
      if ((e.key === 'Enter' || e.key === ' ') && cursor.dia !== null) {
        e.preventDefault();
        if (!terminarEn(cursor.dia)) cursor.fijar(cursor.dia === cursor.fijo ? null : cursor.dia);
      }
    },
    onBlur: () => cursor.pasar(null),
    onDragStart: (e: DragEvent<HTMLElement>) => e.preventDefault(),
  } as const;
}

/** El tramo, con sus dos bordes: el fondo solo no se distingue con todos los temas. */
const ElMarcado = ({ de, a, alto, afuera }: { de: number; a: number; alto: number; afuera: boolean }) => (
  <g className="be-banda__tramo" data-afuera={afuera ? '' : undefined}>
    <rect x={de} y={0} width={a - de} height={alto} />
    <line x1={de} x2={de} y1={0} y2={alto} />
    <line x1={a} x2={a} y1={0} y2={alto} />
  </g>
);

export function Banda({
  area,
  lienzo,
  marcas,
  cursor,
  lectura: loQueDice,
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
  const lectura = siSeLeyo(loQueDice, sinLeerEn(como.sinLeer, cursor.lee ? { desde: cursor.lee, hasta: cursor.lee } : (cursor.tramo ?? { desde: eje.desde, hasta: eje.hasta })), como.leyendo && !como.falla);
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
            <div className="be-banda__dibujo" {...recorrer} style={{ height: alto }} aria-label={`${nombre}, día por día`} aria-valuetext={`${cursor.lee ? `${fechaCompleta(cursor.lee)}: ` : cursor.tramo ? `Del ${fechaCompleta(cursor.tramo.desde)} al ${fechaCompleta(cursor.tramo.hasta)}: ` : 'En estas fechas: '}${dicho ?? dicha(lectura)}`}>
              <MarcoDelDibujo lienzo={lienzo} delRiel={marcas}>
                {dibujo}
              </MarcoDelDibujo>
              {cursor.dia || cursor.tramo ? (
                <svg className="be-banda__svg be-banda__svg--encima" viewBox={`0 0 ${eje.ancho} ${alto}`} width={eje.ancho} height={alto} aria-hidden="true" focusable="false">
                  {cursor.tramo ? <ElMarcado de={bordeDe(eje, cursor.tramo.desde)} a={bordeDe(eje, cursor.tramo.hasta) + eje.dia} alto={alto} afuera={cursor.afuera ?? false} /> : null}
                  {cursor.dia ? <line className="be-banda__cursor" data-fijo={cursor.fijo === cursor.dia ? '' : undefined} x1={enX(eje, cursor.dia)} x2={enX(eje, cursor.dia)} y1={0} y2={alto} /> : null}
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
