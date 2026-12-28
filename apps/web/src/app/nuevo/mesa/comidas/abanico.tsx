'use client';

/**
 * Cómo se va sumando el día, comida a comida: la banda va de lo menos a lo más que puede comer según lo que elija, y la línea pasa por
 * la opción marcada en cada comida. La punteada es el objetivo.
 * - **Una comida sin cargar no baja la línea a cero ni la deja lisa:** ese tramo va punteado.
 * - **Cada tramo dice lo suyo** al pasar el puntero, al tocarlo o con el teclado: cuánto va hasta ahí. Lo mismo está escrito en cada
 *   comida, abajo.
 * - Se dibuja en un lienzo de 100 por 100 que se estira; los números y los puntos van en HTML encima, sin deformarse.
 */
import { useState } from 'react';
import { useMedida } from '../../piezas/usar-medida';
import { conVariables } from '../../piezas/variables';
import { enCorto, enEnteros, MACROS, TONO, UNIDAD_DEL_NUTRIENTE, type Nutriente } from '../../plantillas/comidas/lectura';
import { acomodar } from '../../plantillas/rotulos';
import { deCuantoACuanto, elTotal, type LoQueDa } from './lectura';

const redondo = (x: number): number => Math.round(x * 100) / 100;
const entero = (v: number): string => enEnteros(String(v)) ?? '';

/** Los tramos seguidos que sí se saben, de a grupos: [desde, hasta] en puntos del camino. */
function gruposQueSeSaben(da: LoQueDa): readonly (readonly [number, number])[] {
  const grupos: [number, number][] = [];
  da.tramos.forEach((t, i) => {
    if (t === null) return;
    const el = grupos.at(-1);
    if (el && el[1] === i) el[1] = i + 1;
    else grupos.push([i, i + 1]);
  });
  return grupos;
}

export function Abanico({ da, objetivo, comidas }: { /** Un nutriente, o los tres macros. */ da: readonly LoQueDa[]; objetivo: Readonly<Record<Nutriente, number | null>> | null; comidas: readonly { readonly clave: string; readonly nombre: string }[] }) {
  const [ref, { alto, rem }] = useMedida<HTMLDivElement>(true);
  const [mirada, setMirada] = useState<number | null>(null);
  const cuantas = comidas.length;
  const una = da.length === 1 ? da[0]! : null;
  const meta = una ? (objetivo?.[una.nutriente] ?? null) : null;
  const tope = Math.max(1, ...da.map((x) => Math.max(elTotal(x.mas), objetivo?.[x.nutriente] ?? 0))) * 1.05;
  const x = (i: number): number => redondo((i / cuantas) * 100);
  const y = (v: number): number => redondo(100 - (v / tope) * 100);
  const camino = (valores: readonly number[], desde: number, hasta: number): string => valores.slice(desde, hasta + 1).map((v, n) => `${n === 0 ? 'M' : 'L'}${x(desde + n)},${y(v)}`).join('');
  const banda = (d: LoQueDa, desde: number, hasta: number): string =>
    `${camino(d.mas, desde, hasta)}${d.menos
      .slice(desde, hasta + 1)
      .map((v, n) => `L${x(desde + n)},${y(v)}`)
      .reverse()
      .join('')}Z`;
  const tono = (n: Nutriente) => (una ? 'a' : TONO[n]);
  // Los números del final, sin encimarse: con los tres macros quedan cerca.
  const orden = [...da].sort((a, b) => elTotal(b.linea) - elTotal(a.linea));
  const altoDelRotulo = (una ? 2 : 1.375) * rem;
  const rotulos = acomodar(
    orden.map((d) => (y(elTotal(d.linea)) / 100) * alto - altoDelRotulo / 2),
    orden.map(() => altoDelRotulo),
    alto + altoDelRotulo / 2,
  );
  const hastaAca = (j: number): string =>
    da
      .filter((d) => d.algo)
      .map((d) => `${entero(d.linea[j + 1]!)} ${UNIDAD_DEL_NUTRIENTE[d.nutriente]}${una && d.nutriente === 'energyKcal' ? '' : ` de ${MACROS.find((m) => m.nutriente === d.nutriente)!.nombre.toLowerCase()}`}, de ${deCuantoACuanto(d.menos[j + 1]!, d.mas[j + 1]!)}`)
      .join('; ');

  return (
    <div className="be-mesacom-abanico" role="group" aria-label="Cómo se va sumando el día">
      <div ref={ref} className="be-mesacom-abanico__dibujo">
        <svg className="be-lienzo" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" aria-hidden="true">
          {da.map((d) => (
            <g key={d.nutriente} data-tono={una ? TONO[d.nutriente] : tono(d.nutriente)}>
              {gruposQueSeSaben(d).map(([desde, hasta]) => (
                <path key={desde} className="be-lienzo__banda" d={banda(d, desde, hasta)} />
              ))}
            </g>
          ))}
          {comidas.map((c, j) => (
            <path key={c.clave} className="be-mesacom-abanico__vertical" data-mirada={j === mirada ? '' : undefined} d={`M${x(j + 1)},0V100`} />
          ))}
          {da.map((d) => {
            const suya = objetivo?.[d.nutriente] ?? null;
            return suya === null ? null : <path key={d.nutriente} className="be-mesacom-abanico__objetivo" data-tono={una ? undefined : tono(d.nutriente)} d={`M0,${y(suya)}H100`} />;
          })}
          {da.map((d) => (
            <g key={d.nutriente} className="be-mesacom-abanico__linea" data-tono={una ? undefined : tono(d.nutriente)}>
              {gruposQueSeSaben(d).map(([desde, hasta]) => (
                <path key={desde} d={camino(d.linea, desde, hasta)} />
              ))}
              {d.algo ? d.tramos.map((t, j) => (t === null ? <path key={j} data-falta="" d={camino(d.linea, j, j + 1)} /> : null)) : null}
            </g>
          ))}
        </svg>
        {meta !== null ? (
          <span className="be-mesacom-abanico__marca" data-abajo={y(meta) < 18 ? '' : undefined} style={{ top: `${y(meta)}%` }}>
            objetivo {entero(meta)}
          </span>
        ) : null}
        {da.flatMap((d) => (d.algo ? d.tramos.map((t, j) => (t === null ? null : <i key={`${d.nutriente}-${j}`} className="be-mesacom-abanico__punto" data-tono={una ? undefined : tono(d.nutriente)} data-mirada={j === mirada ? '' : undefined} style={{ left: `${x(j + 1)}%`, top: `${y(d.linea[j + 1]!)}%` }} />)) : []))}
        {orden.map((d, n) =>
          d.algo ? (
            <span key={d.nutriente} className="be-mesacom-abanico__final" data-tono={una ? undefined : tono(d.nutriente)} data-chico={una ? undefined : ''} style={{ top: rotulos[n] }}>
              {entero(elTotal(d.linea))}
              <small>{UNIDAD_DEL_NUTRIENTE[d.nutriente]}</small>
            </span>
          ) : null,
        )}
        {comidas.map((c, j) => (
          <button
            key={c.clave}
            type="button"
            className="be-mesacom-abanico__tramo"
            style={conVariables({ '--desde': `${x(j)}%`, '--ancho': `${100 / cuantas}%` })}
            aria-label={da.some((d) => d.tramos[j] !== null) ? `Hasta ${c.nombre.toLowerCase()}: ${hastaAca(j)}` : `${c.nombre}: sin cargar`}
            onPointerEnter={() => setMirada(j)}
            onPointerLeave={() => setMirada(null)}
            onFocus={() => setMirada(j)}
            onBlur={() => setMirada(null)}
          />
        ))}
        {mirada !== null && comidas[mirada] ? (
          <p className="be-mesacom-abanico__dice" aria-hidden="true" data-lado={mirada + 1 > cuantas / 2 ? 'antes' : 'despues'} style={{ left: `${x(mirada + 1)}%` }}>
            <small>hasta {comidas[mirada].nombre.toLowerCase()}</small>
            {da.map((d) => (
              <span key={d.nutriente} data-tono={una ? undefined : tono(d.nutriente)}>
                {d.tramos[mirada] === null ? (
                  'sin cargar'
                ) : (
                  <>
                    <b>{entero(d.linea[mirada + 1]!)}</b> {UNIDAD_DEL_NUTRIENTE[d.nutriente]} <small>{deCuantoACuanto(d.menos[mirada + 1]!, d.mas[mirada + 1]!)}</small>
                  </>
                )}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <ol className="be-mesacom-abanico__comidas" aria-hidden="true">
        {comidas.map((c) => (
          <li key={c.clave}>
            <span>{c.nombre.toLowerCase()}</span>
            <span>{enCorto(c.nombre)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
