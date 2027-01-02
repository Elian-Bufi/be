'use client';

/**
 * El cuerpo de BE Clínica adentro de React. El dibujo es un módulo aparte (`public/clinica-3d/cuerpo.js`) que se trae recién acá:
 * React le da la caja, le dice qué encender y lo saca al irse. Si no llega o el navegador no puede, se dice y lo demás se lee igual.
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { Falla } from '../piezas/falla';
import { ENTERO, type EnElCuerpo } from './lectura';

/** Dónde cae algo en la caja, en píxeles desde su esquina: el centro, y cuántos píxeles lleva ahí un metro. */
export interface EnPantalla {
  readonly x: number;
  readonly y: number;
  readonly porMetro: number;
}
/** Además de lo de siempre: en qué lugar exacto de la caja tiene que quedar lo que se mira, o a qué altura va el centro. */
export interface AdondeVa extends EnElCuerpo {
  readonly enPantalla?: EnPantalla;
  readonly medio?: number;
  /** Un punto del cuerpo, en metros, que va en el centro: cuando lo que se mira no es una pieza entera. */
  readonly punto?: readonly [number, number, number];
  /** Cuánto se ve la piel; 1 es lo normal. */
  readonly piel?: number;
  /** Lo que se pone sobre el cuerpo. Lo arma `public/medir-3d/instrumentos.js`, que lo trae quien lo usa. */
  readonly encima?: readonly { readonly que: string }[];
}
export interface CuerpoVivo {
  readonly pon: (p: AdondeVa) => void;
  /** Cambia lo encendido sin mover la cámara. */
  readonly encender: (p: EnElCuerpo) => void;
  /** Arma por adelantado lo que se va a encender más adelante. */
  readonly preparar: (piezas: readonly string[]) => void;
  /** Un viaje que dura lo que se le dice y avisa al llegar. Con otro `viajar` o un `pon`, se corta donde está y sigue desde ahí. */
  readonly viajar: (p: AdondeVa, ms: number, alLlegar?: () => void) => void;
  /** Dónde se ve ahora una pieza, y cuánto mide de verdad, en metros. */
  readonly donde: (pieza: string, lado?: 1 | -1) => EnPantalla & { readonly metros: number };
  /** Dónde se ve ahora un punto del cuerpo. */
  readonly enPantalla: (punto: readonly [number, number, number]) => EnPantalla;
  readonly girar: (radianes: number) => void;
  readonly acercar: (por: number) => void;
  readonly fuera: () => void;
}
type ElModulo = { readonly montar: (caja: HTMLElement, avisos: { readonly alCortarse: () => void; readonly alDibujar?: (va: number) => void }) => Promise<CuerpoVivo> };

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

/** El aro de BE: fino, con sus marcas, y el punto que dice por dónde se va (`avance`, de 0 a 1). Sin nada que recorrer, no va. */
export function Aro({ avance }: { avance: number }) {
  const marcas = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * 2 * Math.PI;
    const r = i % 5 ? 97 : 94;
    return `M${(100 + Math.sin(a) * 99).toFixed(2)} ${(100 - Math.cos(a) * 99).toFixed(2)}L${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
  }).join('');
  return (
    <svg className="be-clinica__aro" viewBox="-4 -4 208 208" aria-hidden="true">
      <circle cx="100" cy="100" r="99" />
      <path d={marcas} />
      <g className="be-clinica__punto" style={{ transform: `rotate(${avance * 360}deg)` }}>
        <circle cx="100" cy="1" r="2.6" />
      </g>
    </svg>
  );
}

/** Lo mismo que se miraba, con otra cosa encendida: la cámara no tiene por qué moverse. */
const mismaMirada = (a: AdondeVa, b: AdondeVa): boolean => (['alto', 'giro', 'arriba', 'centro', 'medio'] as const).every((k) => a[k] === b[k]) && String(a.foco) === String(b.foco) && String(a.punto) === String(b.punto);

/** Cuántas piezas se arman por vez. */
const DE_A = 2;
export function Cuerpo({
  mira,
  avance = null,
  aro,
  fijo = false,
  prepara,
  alDibujar,
  alPuntero,
  children,
}: {
  mira: AdondeVa | null;
  avance?: number | null;
  /** Otro aro en lugar del de siempre. */
  aro?: ReactNode;
  /** No se gira ni se acerca: va detrás de lo que se lee encima. */
  fijo?: boolean;
  /** Lo que se puede llegar a encender: se arma antes, de a poco y cuando el navegador está libre, para que después no haya un tirón. */
  prepara?: readonly string[];
  /** Después de cada cuadro: para lo que se dibuja encima y sigue a una pieza. */
  alDibujar?: (c: CuerpoVivo) => void;
  /** Por dónde anda el puntero, en píxeles de la caja, y si tocó. `null`: se fue. */
  alPuntero?: (donde: { readonly x: number; readonly y: number; readonly toca: boolean } | null) => void;
  children?: ReactNode;
}) {
  const lugar = useRef<HTMLDivElement>(null);
  const vivo = useRef<CuerpoVivo | null>(null);
  const ahora = mira ?? ENTERO;
  const loQueMira = useRef(ahora);
  const encima = useRef(alDibujar);
  encima.current = alDibujar;
  const apoyo = useRef<readonly [number, number] | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const [vez, setVez] = useState(0);

  useEffect(() => {
    const caja = lugar.current;
    if (!caja) return;
    let sigue = true;
    setEstado('cargando');
    traerElModulo()
      .then((m) => (sigue ? m.montar(caja, { alCortarse: () => setEstado('falla'), alDibujar: () => vivo.current && encima.current?.(vivo.current) }) : null))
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
    const misma = mismaMirada(loQueMira.current, ahora);
    loQueMira.current = ahora;
    if (misma) vivo.current?.encender(ahora);
    else vivo.current?.pon(ahora);
  }, [ahora]);
  useEffect(() => {
    if (estado !== 'listo' || !prepara) return;
    // Safari no avisa cuándo está libre: ahí, una pausa corta.
    const [pedir, soltar] = typeof requestIdleCallback === 'function' ? [requestIdleCallback, cancelIdleCallback] : [(f: () => void) => window.setTimeout(f, 60), (n: number) => window.clearTimeout(n)];
    let va = 0;
    let turno = pedir(function uno() {
      vivo.current?.preparar(prepara.slice(va, (va += DE_A)));
      if (va < prepara.length) turno = pedir(uno);
    });
    return () => soltar(turno);
  }, [estado, prepara]);
  const puntero = (e: PointerEvent<HTMLDivElement>, toca: boolean) => {
    const c = e.currentTarget.getBoundingClientRect();
    alPuntero?.({ x: e.clientX - c.left, y: e.clientY - c.top, toca });
  };

  return (
    <div className="be-clinica__lamina" data-estado={estado} data-fijo={fijo ? '' : undefined}>
      {aro ?? (avance === null ? null : <Aro avance={avance} />)}
      <div
        ref={lugar}
        className="be-clinica__lienzo"
        role="img"
        aria-label={ahora.luz.length || ahora.suave?.length ? `El cuerpo en 3D. Encendido: ${ahora.dicho}.` : `El cuerpo en 3D, sin nada encendido. ${ahora.dicho}.`}
        {...(alPuntero
          ? {
              onPointerDown: (e) => (apoyo.current = [e.clientX, e.clientY]),
              onPointerMove: (e) => e.pointerType === 'mouse' && !e.buttons && puntero(e, false),
              onPointerLeave: () => alPuntero(null),
              // Girar el cuerpo no es tocarlo: vale si el dedo no se corrió.
              onPointerUp: (e) => apoyo.current && Math.hypot(e.clientX - apoyo.current[0], e.clientY - apoyo.current[1]) < 6 && puntero(e, true),
            }
          : {})}
      />
      {children}
      {estado === 'cargando' ? <p className="be-clinica__espera" role="status">Trayendo el cuerpo…</p> : null}
      {estado === 'falla' ? (
        <div className="be-clinica__espera">
          <Falla texto="No pudimos mostrar el cuerpo en 3D. Lo demás se lee igual." reintentar={() => setVez((v) => v + 1)} />
        </div>
      ) : null}
      {estado === 'listo' && !fijo ? (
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
