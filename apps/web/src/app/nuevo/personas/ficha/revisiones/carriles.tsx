'use client';

/**
 * El año de la bitácora: una medida por área y, arriba de cada una, las decisiones en su día.
 * - **La que se mira enciende lo que vino después,** desde que rigió hasta la que siguió en su área. Lo demás queda tenue.
 * - **Al lado de cada una, cuánto cambió la medida en ese tiempo,** si entra: el texto entero está abajo y en la lista.
 * - **Una que no cambió nada no lleva número:** es un punto, y está solo si se pidieron todas.
 */
import type { ReactNode } from 'react';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { AREA } from '../../lectura';
import { LineasDelEje, MesesDelEje } from './carril';
import { cambioAlgo, cuantoCambio, decisionEnPalabras, suTramo, type Decision } from './decisiones';
import { Dibujo } from './dibujo';
import type { AreaConRevision } from './lectura';
import { altoEn, barrasDe, escalaDeBarras, escalaDeLinea, tramosDeLaLinea, type Escalon, type PuntoDeLaLinea, type SemanaQueSeDibuja } from './series';
import { adentro, bandaDe, lugarDe, separados, type Eje } from './tiempo';
import { useIrYVenir } from './usar-ir-y-venir';

/** Lo que ocupan una marca y lo que dice al lado, en rem. */
const UNA_MARCA = 1.75;
const LO_QUE_DICE = 4.9;

/** Lo que se dibuja en un carril: una línea o las semanas. `null`: todavía no se leyó, o no se pudo. */
export type LoDelCarril = { readonly puntos: readonly PuntoDeLaLinea[]; readonly unidad: string } | { readonly semanas: readonly SemanaQueSeDibuja[]; readonly objetivo: readonly Escalon[] };
export interface Carril {
  readonly area: AreaConRevision;
  /** A la izquierda: qué medida es, y cómo se elige otra. */
  readonly nombre: ReactNode;
  readonly dibujo: LoDelCarril | null;
  /** Se está leyendo. */
  readonly espera: boolean;
  /** A la derecha, en qué quedó. */
  readonly queda: string | null;
  /** De la más vieja a la más nueva. */
  readonly decisiones: readonly Decision[];
}

export function LosCarriles({ carriles, eje, hoy, elegida, numeros, alElegir }: { carriles: readonly Carril[]; eje: Eje; hoy: string; elegida: Decision | null; numeros: ReadonlyMap<string, number>; alElegir: (id: string) => void }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  return (
    <div className="be-rev-anio be-rev-anio--decisiones">
      <div className="be-rev-anio__medida" ref={ref}>
        <LineasDelEje eje={eje} hoy={hoy} />
        <MesesDelEje eje={eje} hoy={hoy} ancho={ancho} rem={rem} />
      </div>
      {carriles.map((c) => (
        <UnCarril key={c.area} carril={c} eje={eje} hoy={hoy} ancho={ancho} rem={rem} elegida={elegida?.area === c.area ? elegida : null} numeros={numeros} alElegir={alElegir} />
      ))}
    </div>
  );
}

function UnCarril({ carril: { area, nombre, dibujo, espera, queda, decisiones }, eje, hoy, ancho, rem, elegida, numeros, alElegir }: { carril: Carril; eje: Eje; hoy: string; ancho: number; rem: number; elegida: Decision | null; numeros: ReadonlyMap<string, number>; alElegir: (id: string) => void }) {
  const { alTeclear, suyo } = useIrYVenir(
    decisiones.map((d) => d.id),
    elegida?.id ?? null,
  );
  const tramo = elegida ? suTramo(elegida, hoy) : null;
  const encendido = tramo ? bandaDe(eje, tramo.desde, tramo.hasta) : null;
  const minimo = Math.min(UNA_MARCA * rem, ancho / Math.max(1, decisiones.length));
  const lugares = separados(
    decisiones.map((d) => (lugarDe(eje, d.dia) * ancho) / 100),
    minimo,
    minimo / 2,
    ancho - minimo / 2,
  );
  const linea = dibujo && 'puntos' in dibujo ? dibujo : null;
  const { seDibuja, altoDeUnDia, altoFinal } = loQueSeDibuja(dibujo, eje);
  return (
    <div className="be-rev-carril" data-tono={area} role="group" aria-label={`Las decisiones de ${AREA[area].nombre} en el tiempo`}>
      <div className="be-rev-carril__nombre">{nombre}</div>
      <div className="be-rev-carril__marcas" onKeyDown={alTeclear}>
        {ancho > 0
          ? decisiones.map((d, i) => {
              const [x, sigue] = [lugares[i] ?? 0, lugares[i + 1] ?? ancho];
              const suyoEs = suTramo(d, hoy);
              const dice = linea && suyoEs && cambioAlgo(d) && sigue - x > (UNA_MARCA / 2 + LO_QUE_DICE) * rem ? cuantoCambio(linea.puntos, suyoEs, linea.unidad) : null;
              const mirada = d.id === elegida?.id;
              return (
                <button key={d.id} type="button" className="be-rev-numero" data-como={d.que} aria-current={mirada ? 'true' : undefined} aria-label={decisionEnPalabras(d, numeros.get(d.id) ?? null, hoy)} style={conVariables({ '--x': `${x.toFixed(1)}px`, '--de-ancho': `${minimo.toFixed(1)}px` })} {...suyo(d.id)} onClick={() => alElegir(d.id)}>
                  <b>{cambioAlgo(d) ? numeros.get(d.id) : null}</b>
                  {dice ? <small>{dice}</small> : null}
                </button>
              );
            })
          : null}
      </div>
      <div className="be-rev-carril__dibujo">
        {seDibuja ? (
          <>
            {encendido ? <i className="be-rev-carril__despues" aria-hidden="true" style={conVariables({ '--de': encendido.de, '--a': encendido.a })} /> : null}
            <Dibujo tono={area} className="be-rev-dibujo--tenue" eje={eje} {...seDibuja} />
            {encendido ? (
              <span className="be-rev-carril__encendido" style={conVariables({ '--de': encendido.de, '--a': encendido.a })}>
                <Dibujo tono={area} eje={eje} {...seDibuja} />
              </span>
            ) : null}
          </>
        ) : espera ? (
          <span className="be-espera" aria-hidden="true" />
        ) : null}
        {decisiones.map((d) => {
          const alto = altoDeUnDia(d.dia);
          return <i key={d.id} className="be-rev-carril__baja" data-como={d.que} data-mirada={d.id === elegida?.id ? '' : undefined} data-sin-linea={alto === null ? '' : undefined} aria-hidden="true" style={conVariables({ '--en': lugarDe(eje, d.dia), '--alto': alto ?? 0 })} />;
        })}
      </div>
      {queda && altoFinal !== null ? (
        <span className="be-rev-carril__queda" style={conVariables({ '--alto': altoFinal })}>
          {queda}
        </span>
      ) : null}
    </div>
  );
}

/** El dibujo con su escala, a qué altura está la línea en un día y en cuál termina. */
function loQueSeDibuja(d: LoDelCarril | null, eje: Eje) {
  const nada = { seDibuja: null, altoDeUnDia: () => null, altoFinal: null };
  if (!d) return nada;
  if ('semanas' in d) {
    const escala = escalaDeBarras([...d.semanas.map((s) => s.valor), ...d.objetivo.map((o) => o.valor)]);
    return { seDibuja: { escala, barras: barrasDe(d.semanas, eje, escala), objetivo: d.objetivo }, altoDeUnDia: () => null, altoFinal: null };
  }
  const deEseTiempo = d.puntos.filter((p) => adentro(eje, p.dia));
  if (deEseTiempo.length === 0) return nada;
  const escala = escalaDeLinea(deEseTiempo.map((p) => p.valor));
  const linea = tramosDeLaLinea(d.puntos, eje, escala);
  return { seDibuja: { escala, linea }, altoDeUnDia: (dia: string) => altoEn(linea, lugarDe(eje, dia)), altoFinal: linea.at(-1)?.puntos.at(-1)?.alto ?? null };
}
