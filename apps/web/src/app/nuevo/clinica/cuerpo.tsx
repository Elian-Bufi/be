'use client';

/**
 * El cuerpo de BE Clínica adentro de React. El dibujo es un módulo aparte (`public/clinica-3d/cuerpo.js`) que se trae recién acá:
 * React le da la caja, le dice qué encender y lo saca al irse. Si no llega o el navegador no puede, se dice y lo demás se lee igual.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { Falla } from '../piezas/falla';
import { ENTERO, type EnElCuerpo } from './lectura';

/** Dónde cae algo en la caja, en píxeles desde su esquina: el centro y cuánto mide de alto. */
export interface EnPantalla {
  readonly x: number;
  readonly y: number;
  readonly alto: number;
}
/** Además de lo de siempre: una sola de las dos mitades de lo que va en par, y en qué lugar exacto de la caja tiene que quedar. */
export interface AdondeVa extends EnElCuerpo {
  readonly lado?: 1 | -1;
  readonly enPantalla?: EnPantalla;
}
export interface CuerpoVivo {
  readonly pon: (p: AdondeVa) => void;
  /** Un viaje que dura lo que se le dice y avisa al llegar. Con otro `viajar` o un `pon`, se corta donde está y sigue desde ahí. */
  readonly viajar: (p: AdondeVa, ms: number, alLlegar?: () => void) => void;
  /** Dónde se ve ahora una pieza, y cuánto mide de verdad, en metros. */
  readonly donde: (pieza: string, lado: 1 | -1) => EnPantalla & { readonly metros: number };
  readonly girar: (radianes: number) => void;
  readonly acercar: (por: number) => void;
  readonly fuera: () => void;
}
type ElModulo = { readonly montar: (caja: HTMLElement, avisos: { readonly alCortarse: () => void; readonly alDibujar?: () => void }) => Promise<CuerpoVivo> };

const unGuion = (src: string): Promise<void> =>
  new Promise((listo, fallo) => {
    const e = document.createElement('script');
    e.onload = () => listo();
    e.onerror = () => {
      e.remove();
      fallo(new Error('no llegó'));
    };
    e.src = src;
    document.head.append(e);
  });
let modulo: Promise<ElModulo> | null = null;
/** Una sola vez por visita. Si no llega, el próximo intento lo vuelve a pedir. */
export const traerElModulo = (): Promise<ElModulo> => {
  const p = (modulo ??= (async () => {
    await unGuion('/clinica-3d/three.min.js');
    await unGuion('/clinica-3d/cuerpo.js');
    return (window as unknown as { BE_CUERPO_CLINICA: ElModulo }).BE_CUERPO_CLINICA;
  })());
  p.catch(() => (modulo = null));
  return p;
};

/** El aro de BE: fino, con sus marcas, y el punto que dice por dónde se va (`avance`, de 0 a 1). */
export function Aro({ avance = null }: { avance?: number | null }) {
  const marcas = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * 2 * Math.PI;
    const r = i % 5 ? 97 : 94;
    return `M${(100 + Math.sin(a) * 99).toFixed(2)} ${(100 - Math.cos(a) * 99).toFixed(2)}L${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
  }).join('');
  return (
    <svg className="be-clinica__aro" viewBox="-4 -4 208 208" aria-hidden="true">
      <circle cx="100" cy="100" r="99" />
      <path d={marcas} />
      {avance === null ? null : (
        <g className="be-clinica__punto" style={{ transform: `rotate(${avance * 360}deg)` }}>
          <circle cx="100" cy="1" r="2.6" />
        </g>
      )}
    </svg>
  );
}

export function Cuerpo({ mira, avance = null, children }: { mira: EnElCuerpo | null; avance?: number | null; children?: ReactNode }) {
  const lugar = useRef<HTMLDivElement>(null);
  const vivo = useRef<CuerpoVivo | null>(null);
  const ahora = mira ?? ENTERO;
  const loQueMira = useRef(ahora);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const [vez, setVez] = useState(0);

  useEffect(() => {
    const caja = lugar.current;
    if (!caja) return;
    let sigue = true;
    setEstado('cargando');
    traerElModulo()
      .then((m) => (sigue ? m.montar(caja, { alCortarse: () => setEstado('falla') }) : null))
      .then(
        (c) => {
          if (!c) return;
          if (!sigue) return c.fuera();
          vivo.current = c;
          c.pon(loQueMira.current);
          setEstado('listo');
        },
        () => sigue && setEstado('falla'),
      );
    return () => {
      sigue = false;
      vivo.current?.fuera();
      vivo.current = null;
    };
  }, [vez]);
  useEffect(() => {
    loQueMira.current = ahora;
    vivo.current?.pon(ahora);
  }, [ahora]);

  return (
    <div className="be-clinica__lamina" data-estado={estado}>
      <Aro avance={avance} />
      <div ref={lugar} className="be-clinica__lienzo" role="img" aria-label={ahora.luz.length ? `El cuerpo en 3D. Encendido: ${ahora.dicho}.` : `El cuerpo en 3D, sin nada encendido. ${ahora.dicho}.`} />
      {children}
      {estado === 'cargando' ? <p className="be-clinica__espera" role="status">Trayendo el cuerpo…</p> : null}
      {estado === 'falla' ? (
        <div className="be-clinica__espera">
          <Falla texto="No pudimos mostrar el cuerpo en 3D. Lo demás se lee igual." reintentar={() => setVez((v) => v + 1)} />
        </div>
      ) : null}
      {estado === 'listo' ? (
        <div className="be-clinica__manejo" role="group" aria-label="Mover el cuerpo">
          <button type="button" className="be-redondo" aria-label="Girar a la izquierda" onClick={() => vivo.current?.girar(-0.5)}>
            <Icono nombre="izquierda" />
          </button>
          <button type="button" className="be-redondo" aria-label="Girar a la derecha" onClick={() => vivo.current?.girar(0.5)}>
            <Icono nombre="derecha" />
          </button>
          <button type="button" className="be-redondo" aria-label="Alejar" onClick={() => vivo.current?.acercar(1.2)}>
            <Icono nombre="guion" />
          </button>
          <button type="button" className="be-redondo" aria-label="Acercar" onClick={() => vivo.current?.acercar(0.83)}>
            <Icono nombre="mas" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
