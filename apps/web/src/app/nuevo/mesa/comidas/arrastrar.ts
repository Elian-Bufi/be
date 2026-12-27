'use client';

/**
 * Arrastrar una opción a otro lugar, con el mouse o el lápiz. No usa el arrastre del navegador: ese muestra lo suyo (una imagen
 * translúcida, un cartel), no deja saber si se tiene apretado Ctrl a mitad de camino y se corta al pasar por encima de otra cosa.
 * - **Un clic no es un arrastre:** empieza recién al correrse un poco, y ahí el clic que viene al soltar no cuenta.
 * - **Ctrl la copia** en vez de moverla; se puede apretar o soltar en el camino. Escape la deja donde estaba.
 * - **Cerca del borde, la página corre sola.**
 * - **Con el dedo no arrastra:** ese gesto es para correr la página. Lo mismo se hace desde sus tres puntos.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Apretar } from 'react';
import type { LugarDeLaOpcion } from './estructura';

/** Lo que hay que correrse para que sea un arrastre. */
const UMBRAL = 6;
/** A esta distancia del borde la página empieza a correr. */
const BORDE = 96;

export interface Arrastre {
  readonly desde: LugarDeLaOpcion;
  /** Dónde quedaría si se la suelta ahora; `null`: en ningún lado. */
  readonly hacia: LugarDeLaOpcion | null;
  readonly copia: boolean;
}

const deTexto = (t: string | undefined): readonly number[] => (t ?? '').split('-').map(Number);

/** Sobre qué comida está y entre qué opciones. Cada comida lleva `data-comida="i-j"` y sus opciones, `data-opcion`. */
function queHay(x: number, y: number): LugarDeLaOpcion | null {
  const comida = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-comida]');
  if (!comida) return null;
  const [i, j] = deTexto(comida.dataset.comida);
  const arriba = [...comida.querySelectorAll('[data-opcion]')].filter((o) => {
    const c = o.getBoundingClientRect();
    return y > c.top + c.height / 2;
  });
  return { i: i!, j: j!, k: arriba.length };
}

const igual = (a: LugarDeLaOpcion | null, b: LugarDeLaOpcion | null): boolean => a === b || (a !== null && b !== null && a.i === b.i && a.j === b.j && a.k === b.k);

export function useArrastrar({ alSoltar }: { alSoltar: (a: Arrastre & { readonly hacia: LugarDeLaOpcion }) => void }) {
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  /** La tarjeta que sigue al puntero. Se mueve sin volver a dibujar la mesa. */
  const sigue = useRef<HTMLDivElement>(null);
  const donde = useRef({ transform: '', width: '' });
  // Recién dibujada, ya tiene que estar en su lugar.
  useLayoutEffect(() => {
    if (sigue.current) Object.assign(sigue.current.style, donde.current);
  }, [arrastre]);
  const soltar = useRef(alSoltar);
  useEffect(() => {
    soltar.current = alSoltar;
  });
  const terminar = useRef<(() => void) | null>(null);
  useEffect(() => () => terminar.current?.(), []);

  const alApretar = useCallback((desde: LugarDeLaOpcion, e: Apretar<HTMLElement>) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const caja = e.currentTarget.getBoundingClientRect();
    const [x0, y0] = [e.clientX, e.clientY];
    let [x, y] = [x0, y0];
    let actual: Arrastre | null = null;
    let cuadro = 0;

    const poner = (a: Arrastre | null) => {
      if (a && actual && igual(a.hacia, actual.hacia) && a.copia === actual.copia) return;
      actual = a;
      setArrastre(a);
    };
    const mirar = (copia: boolean) => {
      donde.current = { transform: `translate(${x - (x0 - caja.left)}px, ${y - (y0 - caja.top)}px)`, width: `${caja.width}px` };
      if (sigue.current) Object.assign(sigue.current.style, donde.current);
      poner({ desde, hacia: queHay(x, y), copia });
    };
    /** Mientras se la tiene cerca del borde, la página corre; más rápido, más cerca. */
    const correr = () => {
      const falta = y < BORDE ? y - BORDE : y > window.innerHeight - BORDE ? y - window.innerHeight + BORDE : 0;
      if (falta !== 0) {
        window.scrollBy(0, falta / 6);
        mirar(actual?.copia ?? false);
      }
      cuadro = requestAnimationFrame(correr);
    };
    const alMover = (m: PointerEvent) => {
      [x, y] = [m.clientX, m.clientY];
      if (!actual) {
        if (Math.hypot(x - x0, y - y0) < UMBRAL) return;
        document.documentElement.dataset.arrastrando = '';
        cuadro = requestAnimationFrame(correr);
      }
      mirar(m.ctrlKey || m.metaKey);
    };
    const conTeclas = (t: KeyboardEvent) => {
      if (!actual) return;
      if (t.key === 'Escape') {
        t.preventDefault();
        t.stopPropagation();
        return fin(false);
      }
      if (t.key === 'Control' || t.key === 'Meta') poner({ ...actual, copia: t.type === 'keydown' });
    };
    const alLevantar = () => fin(true);
    const alCortarse = () => fin(false);
    function fin(vale: boolean) {
      const era = actual;
      cancelAnimationFrame(cuadro);
      delete document.documentElement.dataset.arrastrando;
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alLevantar);
      window.removeEventListener('pointercancel', alCortarse);
      window.removeEventListener('blur', alCortarse);
      window.removeEventListener('keydown', conTeclas, true);
      window.removeEventListener('keyup', conTeclas, true);
      terminar.current = null;
      actual = null;
      setArrastre(null);
      if (!era) return;
      // El navegador manda un clic al soltar: ya no quiere decir «elegirla».
      const noEsUnClic = (c: MouseEvent) => {
        c.preventDefault();
        c.stopPropagation();
      };
      window.addEventListener('click', noEsUnClic, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', noEsUnClic, { capture: true }), 0);
      if (vale && era.hacia) soltar.current({ ...era, hacia: era.hacia });
    }
    terminar.current?.();
    terminar.current = () => fin(false);
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alLevantar);
    window.addEventListener('pointercancel', alCortarse);
    window.addEventListener('blur', alCortarse);
    window.addEventListener('keydown', conTeclas, true);
    window.addEventListener('keyup', conTeclas, true);
  }, []);

  return { arrastre, sigue, alApretar };
}
