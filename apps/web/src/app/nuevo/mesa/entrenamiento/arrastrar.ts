'use client';

/**
 * Ordenar una lista desde el asa de cada fila: con el mouse, con el dedo o con el teclado. Las reglas son las del editor anterior
 * (`reordenar.ts`): una fila no parte una vuelta, y Alt con ↑ o ↓ la corre de a un lugar desde cualquier parte de ella; en el asa
 * alcanza con la flecha. Escape suelta la fila donde estaba.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { COPY_REORDENAR, destinoAlSoltar, pasoDelTeclado } from '../../../pro/advisees/training/reordenar';

interface Sobre {
  readonly fila: number;
  readonly arriba: boolean;
}

export function useOrdenar({ largo, nombreDe, alMover }: { largo: number; nombreDe: (n: number) => string; /** Mueve y dice dónde quedó; `null`, si no se podía. */ alMover: (desde: number, hasta: number) => number | null }) {
  const lista = useRef<HTMLUListElement>(null);
  const [lleva, setLleva] = useState<number | null>(null);
  const [sobre, setSobre] = useState<Sobre | null>(null);
  const [dicho, setDicho] = useState('');

  const filas = (): HTMLElement[] => [...(lista.current?.querySelectorAll<HTMLElement>('[data-fila]') ?? [])];
  const mover = (desde: number, hasta: number, conElTeclado: boolean) => {
    const nombre = nombreDe(desde);
    const quedo = alMover(desde, hasta);
    setDicho(quedo === null ? COPY_REORDENAR.noSeMueve(nombre) : COPY_REORDENAR.movido(nombre, quedo, largo));
    // La fila se dibuja en su lugar nuevo: el foco sigue en su asa.
    if (quedo !== null && conElTeclado) requestAnimationFrame(() => filas()[quedo]?.querySelector<HTMLElement>('[data-asa]')?.focus());
  };
  const soltar = () => {
    setLleva(null);
    setSobre(null);
  };
  const donde = (y: number): Sobre | null => {
    const cajas = filas().map((f) => f.getBoundingClientRect());
    const n = cajas.findIndex((c) => y < c.bottom);
    if (cajas.length === 0) return null;
    return n < 0 ? { fila: cajas.length - 1, arriba: false } : { fila: n, arriba: y < cajas[n]!.top + cajas[n]!.height / 2 };
  };

  return {
    lista,
    /** Lo que se le dice al lector de pantalla. */
    dicho,
    fila: (n: number) => ({
      'data-fila': n,
      'data-lleva': lleva === n ? '' : undefined,
      'data-cae': sobre?.fila === n && lleva !== null && destinoAlSoltar(lleva, n, sobre.arriba) !== lleva ? (sobre.arriba ? 'arriba' : 'abajo') : undefined,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const paso = pasoDelTeclado(e);
        if (paso === null) return;
        e.preventDefault();
        mover(n, n + paso, true);
      },
    }),
    asa: (n: number) => ({
      'data-asa': '',
      'aria-label': `Cambiar de lugar «${nombreDe(n)}»: con ↑ y ↓, o arrastrando`,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setLleva(n);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (lleva === null) return;
        const s = donde(e.clientY);
        if (s?.fila !== sobre?.fila || s?.arriba !== sobre?.arriba) setSobre(s);
      },
      onPointerUp: () => {
        if (lleva !== null && sobre) {
          const hasta = destinoAlSoltar(lleva, sobre.fila, sobre.arriba);
          if (hasta !== lleva) mover(lleva, hasta, false);
        }
        soltar();
      },
      onPointerCancel: soltar,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape' && lleva !== null) {
          e.stopPropagation();
          return soltar();
        }
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        e.stopPropagation();
        mover(n, n + (e.key === 'ArrowUp' ? -1 : 1), true);
      },
    }),
  };
}
