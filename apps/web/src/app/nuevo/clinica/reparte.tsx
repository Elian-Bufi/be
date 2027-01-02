'use client';

/**
 * Un dato sale de su lugar en el cuerpo y llega a cada uno convertido en lo que esa persona puede ver. A quien no le toca, el trazo se
 * corta a mitad de camino. Acá no se decide nada: lo que recibe cada uno ya viene resuelto por `queVe`.
 */
import type { LoQueVe } from '@be/domain/dist/clinica';
import { useMemo, type CSSProperties } from 'react';
import { useMedida } from '../piezas/usar-medida';
import { Cuerpo, type AdondeVa } from './cuerpo';
import { AL_MEDIO } from './indice';
import { DONDE, enSuLugar, INDICE } from './lectura';
import { DE_QUE_PARTE, loQueLlega, type UnoDelEquipo } from './quienes';
import './reparte.css';

export interface UnaLlegada {
  readonly uno: UnoDelEquipo;
  readonly ve: LoQueVe;
}
type Punto = readonly [x: number, y: number];
type Curva = readonly [Punto, Punto, Punto, Punto];

/** Con este ancho, en veces la letra, entran el cuerpo y un nombre de cada lado. Con menos van los nombres solos. */
export const ENTRAN_LOS_DOS_LADOS = 20.5;
/** Hasta dónde llega el trazo de quien no lo recibe. */
export const SE_CORTA = 0.5;
/** De mano a mano y de los pies a la cabeza, en metros, con un poco de aire. */
const [DE_ANCHO, DE_ALTO] = [0.68, 1.82];

/** Dónde va cada cosa en una caja de `w` por `h`. */
export function elReparto(w: number, h: number, rem: number, cuantos: number, parte: string | null) {
  const ancho = Math.min(rem * 11.5, w * 0.315);
  const porMetro = Math.min((h - 12) / DE_ALTO, (w - ancho * 2) / DE_ANCHO);
  const porLado = Math.ceil(cuantos / 2);
  // Lo que no señala un lugar sale del medio del cuerpo.
  const [mx, my] = INDICE.find((i) => i.id === parte)?.anclas[0][1] ?? [0, 1.08];
  const sale: Punto = [w / 2 + mx * porMetro, h / 2 + (AL_MEDIO - my) * porMetro];
  const lugares = Array.from({ length: cuantos }, (_, i) => {
    const lado: 'izquierda' | 'derecha' = i < porLado ? 'izquierda' : 'derecha';
    // La altura del punto de cada uno, que va en su primer renglón: lo demás cuelga de ahí.
    const fila = (h / porLado) * ((i % porLado) + 0.5) - Math.min(rem, 16);
    const llega: Punto = [lado === 'izquierda' ? ancho : w - ancho, fila];
    const dx = llega[0] - sale[0];
    return { lado, fila, curva: [sale, [sale[0] + dx * 0.6, sale[1]], [sale[0] + dx * 0.4, fila], llega] as Curva };
  });
  return { ancho, porMetro, sale, lugares };
}
const entre = ([ax, ay]: Punto, [bx, by]: Punto, t: number): Punto => [ax + (bx - ax) * t, ay + (by - ay) * t];
/** La primera parte de una curva, hasta `t`. */
export function hastaAca([a, b, c, d]: Curva, t: number): Curva {
  const [ab, bc, cd] = [entre(a, b, t), entre(b, c, t), entre(c, d, t)];
  const [abc, bcd] = [entre(ab, bc, t), entre(bc, cd, t)];
  return [a, ab, abc, entre(abc, bcd, t)];
}
const trazo = (c: Curva): string => { const [a, ...sigue] = c.map((p) => p.map((n) => n.toFixed(1)).join(' ')); return `M${a}C${sigue.join(' ')}`; };

interface LoDeReparte {
  readonly dato: string;
  readonly todos: readonly UnaLlegada[];
  readonly elegido: string;
  readonly alElegir: (id: string) => void;
}
export function Reparte(p: LoDeReparte) {
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  return (
    <div ref={caja} className="be-reparte" role="group" aria-label="El equipo">
      {ancho >= rem * ENTRAN_LOS_DOS_LADOS ? <ConElCuerpo {...p} /> : p.todos.map((t) => <Quien key={t.uno.id} {...p} {...t} />)}
    </div>
  );
}
/** Aparte porque se mide al nacer: la caja tiene que existir desde el primer momento. */
function ConElCuerpo(p: LoDeReparte) {
  const { dato, todos, elegido } = p;
  const [caja, { ancho, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const parte = DE_QUE_PARTE[dato] ?? null;
  const R = ancho && h ? elReparto(ancho, h, rem, todos.length, parte) : null;
  const porMetro = R?.porMetro;
  const mira = useMemo((): AdondeVa => ({ luz: parte ? enSuLugar([parte]) : [], dicho: parte ? DONDE[parte].dicho : 'Este dato no señala un lugar', ...(porMetro ? { alto: h / porMetro, centro: AL_MEDIO, medio: h / 2 } : {}) }), [h, parte, porMetro]);
  return (
    <Cuerpo mira={mira} fijo>
      <div ref={caja} className="be-reparte__todo">
        {R ? (
          <>
            <svg key={dato} width={ancho} height={h} viewBox={`0 0 ${ancho} ${h}`} aria-hidden="true">
              {todos.map(({ uno, ve }, i) => {
                const llega = ve.nivel !== 'nada';
                const curva = llega ? R.lugares[i].curva : hastaAca(R.lugares[i].curva, SE_CORTA);
                const d = trazo(curva);
                return (
                  <g key={uno.id} data-llega={llega ? '' : undefined} data-elegido={uno.id === elegido ? '' : undefined}>
                    <path className="be-reparte__trazo" d={d} pathLength={1} />
                    <path className="be-reparte__dato" d={d} pathLength={1} />
                    {llega ? null : <circle className="be-reparte__corte" cx={curva[3][0]} cy={curva[3][1]} r={2.5} />}
                  </g>
                );
              })}
              <circle className="be-reparte__sale" cx={R.sale[0]} cy={R.sale[1]} r={4} />
            </svg>
            {todos.map((t, i) => (
              <Quien key={t.uno.id} {...p} {...t} lado={R.lugares[i].lado} style={{ top: R.lugares[i].fila, width: R.ancho }} />
            ))}
          </>
        ) : null}
      </div>
    </Cuerpo>
  );
}
function Quien({ uno, ve, dato, elegido, alElegir, lado, style }: LoDeReparte & UnaLlegada & { lado?: 'izquierda' | 'derecha'; style?: CSSProperties }) {
  return (
    <button type="button" className="be-reparte__quien" data-nivel={ve.nivel} data-lado={lado} aria-pressed={uno.id === elegido} style={style} onClick={() => alElegir(uno.id)}>
      {/* Con otro dato, vuelve a llegar. */}
      <i key={dato} aria-hidden="true" />
      <span>
        {uno.nombre}
        <small key={dato}>{loQueLlega(uno, ve)}</small>
      </span>
    </button>
  );
}
