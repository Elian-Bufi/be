'use client';

/**
 * Los tres puntos de la mesa: qué se puede hacer con el plan, un día, una comida o una opción, en grupos y con su atajo de teclado al
 * lado. Es el menú de la versión anterior (`components/menu-de-acciones.tsx`) sin el cartel del navegador, con grupos y con teclas.
 * - **Se abre con lo primero elegido** y se recorre con las flechas; Escape lo cierra y devuelve el foco a su botón.
 * - **Se ubica en la ventana,** no en su columna: ninguna lo corta y, si abajo no entra, sale hacia arriba.
 * - **Lo que ahora no se puede dice por qué,** ahí mismo.
 */
import type { NombreDeIcono } from '@be/domain';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icono } from '../../../../components/icono';

export interface AccionDeLaMesa {
  readonly texto: string;
  readonly icono: NombreDeIcono;
  /** «Alt ↑»: cómo se hace sin abrir el menú. */
  readonly atajo?: string;
  /** Por qué ahora no se puede. */
  readonly noSePuede?: string | null;
  readonly alElegir: () => void;
}

/** Lo que se deja entre el menú y el borde de la ventana. */
const MARGEN = 8;

export function MenuDeLaMesa({
  titulo,
  de,
  grupos,
}: {
  /** Arriba de todo: de qué son las acciones. */
  titulo: string;
  /** Para quien no ve los tres puntos: «Qué hacer con Almuerzo». */
  de: string;
  grupos: readonly (readonly AccionDeLaMesa[])[];
}) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [lugar, setLugar] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    if (!abierto) return setLugar(null);
    const ubicar = () => {
      const b = boton.current?.getBoundingClientRect();
      const p = panel.current;
      if (!b || !p) return;
      const abajo = window.innerHeight - b.bottom - MARGEN;
      const arriba = b.top - MARGEN;
      const alto = p.scrollHeight;
      const haciaArriba = alto > abajo && arriba > abajo;
      setLugar({
        top: haciaArriba ? Math.max(MARGEN, b.top - 6 - alto) : b.bottom + 6,
        left: Math.max(MARGEN, Math.min(b.right - p.offsetWidth, window.innerWidth - MARGEN - p.offsetWidth)),
        maxHeight: Math.max(160, (haciaArriba ? arriba : abajo) - 6),
      });
    };
    ubicar();
    window.addEventListener('resize', ubicar);
    window.addEventListener('scroll', ubicar, true);
    return () => {
      window.removeEventListener('resize', ubicar);
      window.removeEventListener('scroll', ubicar, true);
    };
  }, [abierto]);

  const ubicado = lugar !== null;
  useEffect(() => {
    if (ubicado) panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [ubicado]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setAbierto(false);
      boton.current?.focus();
    };
    const alTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !raiz.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear, true);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclear, true);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  const conFlechas = (e: KeyboardEvent) => {
    const paso = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (paso === 0 || !panel.current) return;
    e.preventDefault();
    const todas = [...panel.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const actual = todas.indexOf(document.activeElement as HTMLButtonElement);
    todas[(actual + paso + todas.length) % todas.length]?.focus();
  };

  return (
    <div
      ref={raiz}
      className="be-mesacom-menu"
      onBlur={(e) => {
        if (abierto && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false);
      }}
    >
      <button ref={boton} type="button" className="be-mesacom-menu__boton" aria-expanded={abierto} aria-controls={abierto ? `${id}-panel` : undefined} aria-label={de} onClick={() => setAbierto((a) => !a)}>
        <Icono nombre="menu" />
      </button>
      {abierto ? (
        <div ref={panel} id={`${id}-panel`} className="be-mesacom-menu__panel" style={lugar ?? { visibility: 'hidden' }} role="group" aria-label={titulo} onKeyDown={conFlechas}>
          <p>{titulo}</p>
          {grupos
            .filter((g) => g.length > 0)
            .map((g, n) => (
              <ul key={n}>
                {g.map((a) => (
                  <li key={a.texto}>
                    <button
                      type="button"
                      disabled={!!a.noSePuede}
                      onClick={() => {
                        setAbierto(false);
                        boton.current?.focus();
                        a.alElegir();
                      }}
                    >
                      <Icono nombre={a.icono} tamano={18} />
                      <span>
                        {a.texto}
                        {a.noSePuede ? <small>{a.noSePuede}</small> : null}
                      </span>
                      {a.atajo && !a.noSePuede ? <kbd>{a.atajo}</kbd> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      ) : null}
    </div>
  );
}
