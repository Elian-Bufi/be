'use client';

/**
 * El cuerpo de Clínica en la caja que se le dé, sin aro ni botones: cada mesa dibuja lo suyo alrededor o encima.
 * - `alDibujar` avisa después de cada cuadro, para lo que tiene que seguir a una pieza. No pasa por React: se dibuja derecho.
 * - Si no llega o el navegador no puede, se dice, se puede reintentar, y lo demás se lee igual.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Falla } from '../../piezas/falla';
import { traerElModulo, type CuerpoVivo } from '../cuerpo';
import type { EnElCuerpo } from '../lectura';

export interface Lugar {
  readonly x: number;
  readonly y: number;
  /** Cuántos píxeles lleva ahí un metro. */
  readonly porMetro: number;
}
/** Dónde se ve una pieza. Lo que mide un metro puede venir hecho o salir del alto de la pieza. */
export function dondeSeVe(c: CuerpoVivo, pieza: string, lado?: 1 | -1): Lugar {
  const d: { readonly x: number; readonly y: number; readonly alto?: number; readonly porMetro?: number; readonly metros: number } = c.donde(pieza, lado as 1 | -1);
  return { x: d.x, y: d.y, porMetro: d.porMetro ?? (d.alto ?? 0) / d.metros };
}

export type Lugares = Readonly<Record<string, { readonly x: number; readonly y: number; readonly m: number } | undefined>>;
/** Dónde está cada pieza en la pantalla, para dibujarle algo encima. `piezas` tiene que ser siempre la misma lista. */
export function useLugares(piezas: readonly string[]): readonly [Lugares, (c: CuerpoVivo) => void] {
  const [lugares, setLugares] = useState<Lugares>({});
  const seguir = useCallback(
    (c: CuerpoVivo) => {
      const van: Lugares = Object.fromEntries(
        piezas.flatMap((p) => {
          const d = dondeSeVe(c, p);
          return Number.isFinite(d.x + d.y + d.porMetro) ? [[p, { x: d.x, y: d.y, m: d.porMetro }]] : [];
        }),
      );
      const igual = (v: Lugares) => piezas.every((p) => v[p] && van[p] && Math.abs(v[p].x - van[p].x) + Math.abs(v[p].y - van[p].y) + Math.abs(v[p].m - van[p].m) < 0.5);
      setLugares((v) => (igual(v) ? v : van));
    },
    [piezas],
  );
  return [lugares, seguir];
}

/** Lo que se enciende y, además, todo el esqueleto de fondo y el brazo derecho levantado desde la cabeza del húmero. */
export interface LoQueSeVe extends EnElCuerpo {
  readonly esqueleto?: boolean;
  readonly brazo?: { readonly grados: number; readonly cabeza: { readonly adentro: number; readonly arriba: number } };
}

export function Lienzo({ mira, dicho, alDibujar, fijo = false }: { mira: LoQueSeVe; /** Lo que se ve, para quien no lo ve. */ dicho: string; alDibujar?: (c: CuerpoVivo) => void; /** No se puede girar: lo dibujado encima vale solo de frente. */ fijo?: boolean }) {
  const lugar = useRef<HTMLDivElement>(null);
  const vivo = useRef<CuerpoVivo | null>(null);
  const loQueMira = useRef(mira);
  const encima = useRef(alDibujar);
  encima.current = alDibujar;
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
    loQueMira.current = mira;
    vivo.current?.pon(mira);
  }, [mira]);
  return (
    <div className="be-areas__cuerpo" data-estado={estado} data-fijo={fijo ? '' : undefined}>
      <div ref={lugar} role="img" aria-label={dicho} />
      {estado === 'cargando' ? (
        <p className="be-areas__espera" role="status">
          Trayendo el cuerpo…
        </p>
      ) : null}
      {estado === 'falla' ? (
        <div className="be-areas__espera">
          <Falla texto="No pudimos mostrar el cuerpo en 3D. Lo demás se lee igual." reintentar={() => setVez((v) => v + 1)} />
        </div>
      ) : null}
    </div>
  );
}
