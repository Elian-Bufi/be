'use client';

/**
 * La figura de BE con las medidas en su lugar: el anillo de cada perímetro o el punto de cada pliegue, y su valor al costado.
 * - **Se toca:** el rótulo o su sitio eligen esa medida; tocarla otra vez la suelta.
 * - **Ubica, y nada más.** Es el mismo maniquí para todas las personas: no toma la forma de nadie, y abajo se dice.
 * - Un pliegue que se toma de atrás va hueco: la figura está de frente.
 */
import type { SexoDeLaLamina } from '@be/domain';
import { useMemo } from 'react';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { conRotulos, mitades } from './figura';
import { conUnidad, enPalabras, enSuFamilia, laResta, type Par } from './lectura';

export const FIGURA_SIN_ELEGIR: Readonly<Record<SexoDeLaLamina, string>> = {
  HOMBRE: 'No sabemos cuál es la suya: se ve la de hombre. Elegila.',
  MUJER: 'No sabemos cuál es la suya: se ve la de mujer. Elegila.',
};
export const LA_FIGURA_ES = 'La figura no cambia con las medidas: dice dónde se midió, no cómo es el cuerpo de nadie.';

export interface EnLaFigura {
  readonly clave: string;
  /** Corto: es el rótulo de un lugar que se está señalando. */
  readonly nombre: string;
  /** Con su unidad. `null`: en esa toma no se midió. */
  readonly valor: string | null;
  /** «−1,8»; vacío si no hay con qué comparar. */
  readonly cambio: string;
  /** Todo junto, para quien no ve la figura. */
  readonly dicho: string;
}

/** Lo que va en la figura de una toma comparada con otra. */
export const paraLaFigura = (pares: readonly Par[], hoy: string): EnLaFigura[] =>
  pares.map((p) => ({
    clave: p.medida.clave,
    nombre: enSuFamilia(p.medida),
    valor: p.despues.tipo === 'falta' ? null : conUnidad(p.medida, p.despues.punto.valor),
    cambio: p.cambio ? laResta(p.medida, p.cambio.delta) : '',
    dicho: `${p.medida.completo}: ${enPalabras(p, hoy)}`,
  }));

export function FiguraConMedidas({ sexo, medidas, elegida, alElegir }: { sexo: SexoDeLaLamina; medidas: readonly EnLaFigura[]; elegida: string | null; alElegir: (clave: string | null) => void }) {
  const [ref, { ancho, alto, rem }] = useMedida<HTMLDivElement>(true);
  const claves = medidas.map((m) => m.clave).join(' ');
  const deCostado = Math.min(8.5 * rem, ancho * 0.32);
  const deAlto = 2.75 * rem;
  const figura = useMemo(() => (ancho > 0 && alto > 0 ? conRotulos(sexo, claves ? claves.split(' ') : [], { ancho, alto, deCostado, deAlto }) : null), [sexo, claves, ancho, alto, deCostado, deAlto]);
  const suya = new Map(medidas.map((m) => [m.clave, m]));
  const tocar = (clave: string) => alElegir(clave === elegida ? null : clave);
  return (
    <div ref={ref} className="be-antropo-figura" style={conVariables({ '--de-costado': `${deCostado}px`, '--de-alto': `${deAlto}px` })}>
      {figura ? (
        <>
          <img src={`/figura/${figura.archivo}`} alt="" draggable={false} style={{ left: figura.imagen.x, top: figura.imagen.y, width: figura.imagen.ancho, height: figura.imagen.alto }} />
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
            {figura.rotulos.map(({ clave, sitio, linea }) => {
              const m = sitio.anillo ? mitades(sitio.anillo) : null;
              return (
                <g key={clave} className="be-antropo-figura__sitio" data-elegida={clave === elegida ? '' : undefined} data-falta={suya.get(clave)?.valor ? undefined : ''} onClick={() => tocar(clave)}>
                  <path className="be-antropo-figura__guia" d={linea} />
                  {m ? (
                    <>
                      <path className="be-antropo-figura__atras" d={m.atras} />
                      <path className="be-antropo-figura__adelante" d={m.adelante} />
                      <ellipse className="be-antropo-figura__tocable" cx={sitio.cx} cy={sitio.cy} rx={sitio.anillo!.rx + 4} ry={Math.max(9, sitio.anillo!.ry + 4)} />
                    </>
                  ) : (
                    <>
                      <circle className="be-antropo-figura__punto" data-atras={sitio.posterior ? '' : undefined} cx={sitio.cx} cy={sitio.cy} r={4} />
                      <circle className="be-antropo-figura__tocable" cx={sitio.cx} cy={sitio.cy} r={11} />
                    </>
                  )}
                </g>
              );
            })}
          </svg>
          {figura.rotulos.map(({ clave, lado, arriba }) => {
            const m = suya.get(clave);
            return m ? (
              <button key={clave} type="button" className="be-antropo-figura__rotulo" data-lado={lado} aria-pressed={clave === elegida} style={{ top: arriba }} onClick={() => tocar(clave)}>
                <span className="visualmente-oculto">{m.dicho}</span>
                <span aria-hidden="true">{m.nombre}</span>
                <span aria-hidden="true">
                  <b data-falta={m.valor ? undefined : ''}>{m.valor ?? 'sin dato'}</b> {m.cambio}
                </span>
              </button>
            ) : null;
          })}
        </>
      ) : null}
    </div>
  );
}

/** Con qué figura se mira. Es solo eso: no cambia ningún número ni queda guardada en la persona. */
export function QueFigura({ sexo, sabida, alElegir }: { sexo: SexoDeLaLamina; /** Si algo dice cuál es la de esta persona: lo eligió quien mira, lo dijo ella o sale de sus cálculos. */ sabida: boolean; alElegir: (sexo: SexoDeLaLamina) => void }) {
  const selector = (
    <Segmento
      etiqueta="Con qué figura se mira"
      // Sin saberla, ninguna está marcada: tocar la que ya se ve también la elige.
      valor={sabida ? sexo : null}
      opciones={[
        { valor: 'MUJER', texto: 'Mujer' },
        { valor: 'HOMBRE', texto: 'Hombre' },
      ]}
      alElegir={alElegir}
    />
  );
  if (sabida) return selector;
  // Sin saberlo se muestra una, y se dice: así también sale en la lámina que se manda.
  return (
    <span className="be-quefigura">
      {selector}
      <small className="be-nota" role="note">
        {FIGURA_SIN_ELEGIR[sexo]}
      </small>
    </span>
  );
}
