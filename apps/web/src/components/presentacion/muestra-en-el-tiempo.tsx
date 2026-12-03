'use client';

/**
 * La muestra de «Patrones» de la portada (pedido de Dirección del 2026-12-02): tres áreas sobre el mismo eje de semanas,
 * para que el profesional toque lo que distingue a BE. Elegir una semana la marca en las tres a la vez, como en la ficha
 * («elegir un día en uno lo elige en todos»).
 * - Los datos son inventados para esta página y lo dice: no son de ninguna persona.
 * - Un eje por panel, nunca dos escalas en el mismo (cada medida tiene su unidad). Los colores son los de las métricas de
 *   «Analizar» (`--metrica-1` a `--metrica-3`), medidos en los dos temas; cada panel dice su nombre, así que el color no
 *   es lo único que la identifica.
 * - El peso sale de las tomas: un punto cada cuatro semanas, y la semana sin toma lo dice.
 * - Se maneja con el puntero sobre el gráfico o con el control «Semana» (teclado). La lectura de la semana elegida es
 *   texto (anunciado con cortesía) y los datos están también en una tabla.
 * - Debajo, la frase de todo gráfico con dos áreas o más (`FRASE_DE_LA_COINCIDENCIA`, GR-T06): coincidir no es causar.
 * Sin librerías: líneas en SVG que se estiran con el ancho (con trazo que no se deforma) y puntos en HTML.
 */
import { FRASE_DE_LA_COINCIDENCIA } from '@be/domain';
import { useId, useState, type PointerEvent } from 'react';

const SEMANAS = ['7 sept', '14 sept', '21 sept', '28 sept', '5 oct', '12 oct', '19 oct', '26 oct', '2 nov', '9 nov', '16 nov', '23 nov'] as const;

interface Serie {
  readonly clave: string;
  readonly area: string;
  readonly titulo: string;
  readonly unidad: string;
  readonly decimales: number;
  readonly valores: readonly (number | null)[];
  readonly sinDato: string;
}

const SERIES: readonly Serie[] = [
  {
    clave: 'calorias',
    area: 'Nutrición',
    titulo: 'Calorías registradas',
    unidad: 'kcal por día',
    decimales: 0,
    valores: [2240, 2180, 2210, 2060, 1990, 2020, 1950, 1980, 1940, 1960, 1930, 1950],
    sinDato: 'sin registros esa semana',
  },
  {
    clave: 'series',
    area: 'Entrenamiento',
    titulo: 'Series registradas',
    unidad: 'series en la semana',
    decimales: 0,
    valores: [36, 40, 38, 44, 46, 45, 48, 30, 47, 50, 49, 52],
    sinDato: 'sin sesiones esa semana',
  },
  {
    clave: 'peso',
    area: 'Antropometría',
    titulo: 'Peso',
    unidad: 'kg, de cada toma',
    decimales: 1,
    valores: [68.9, null, null, null, 68.1, null, null, null, 67.4, null, null, 67],
    sinDato: 'sin toma esa semana',
  },
];

/** Un número con la coma decimal y el punto de los miles: «2.240», «68,1». */
function numero(valor: number, decimales: number): string {
  const [entero, decimal] = valor.toFixed(decimales).split('.');
  const conMiles = entero!.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimal ? `${conMiles},${decimal}` : conMiles;
}

/** El centro de la semana `i`, en porcentaje del ancho. */
const xDe = (i: number) => ((i + 0.5) / SEMANAS.length) * 100;

/** La altura de cada valor dentro de su panel, en porcentaje: cada panel con su propia escala, con aire arriba y abajo. */
function alturas(valores: readonly (number | null)[]): (number | null)[] {
  const conDato = valores.filter((v): v is number => v !== null);
  const min = Math.min(...conDato);
  const max = Math.max(...conDato);
  const rango = max - min || 1;
  return valores.map((v) => (v === null ? null : 16 + ((v - min) / rango) * 68));
}

export function MuestraEnElTiempo() {
  const id = useId();
  const [semana, setSemana] = useState(4);

  const elegirConElPuntero = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    if (caja.width <= 0) return;
    const i = Math.floor(((e.clientX - caja.left) / caja.width) * SEMANAS.length);
    setSemana(Math.min(SEMANAS.length - 1, Math.max(0, i)));
  };

  const lectura = SERIES.map((s) => {
    const v = s.valores[semana];
    return `${s.titulo}: ${v === null || v === undefined ? s.sinDato : `${numero(v, s.decimales)} ${s.unidad}`}`;
  }).join(' · ');

  return (
    <figure className="muestra" aria-labelledby={`${id}-titulo`}>
      <figcaption className="muestra__cabeza">
        <h3 id={`${id}-titulo`}>Probalo con una muestra</h3>
        <p className="nota">Tres áreas de una persona inventada, semana por semana. Elegí una semana: se marca en las tres a la vez.</p>
      </figcaption>

      <div className="muestra__lienzo" aria-hidden="true" onPointerMove={elegirConElPuntero} onPointerDown={elegirConElPuntero}>
        <span className="muestra__cursor" style={{ left: `${xDe(semana)}%` }} />
        {SERIES.map((s, n) => {
          const ys = alturas(s.valores);
          const puntos = ys.flatMap((y, i) => (y === null ? [] : [`${xDe(i)},${100 - y}`])).join(' ');
          const v = s.valores[semana];
          return (
            <div key={s.clave} className={`muestra__panel muestra__panel--${n + 1}`}>
              <p className="muestra__rotulo">
                <span className="muestra__area">{s.area}</span> <strong>{s.titulo}</strong>{' '}
                <span className="muestra__valor">{v === null || v === undefined ? s.sinDato : `${numero(v, s.decimales)} ${s.unidad}`}</span>
              </p>
              <div className="muestra__trazo">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
                  <polyline points={puntos} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
                {ys.map((y, i) =>
                  y === null ? null : (
                    <span key={i} className={`muestra__punto${i === semana ? ' muestra__punto--elegido' : ''}`} style={{ left: `${xDe(i)}%`, bottom: `${y}%` }} />
                  ),
                )}
              </div>
            </div>
          );
        })}
        <ol className="muestra__fechas">
          {SEMANAS.map((f, i) => (
            <li key={f} className={i === semana ? 'muestra__fecha--elegida' : undefined}>
              {f}
            </li>
          ))}
        </ol>
      </div>

      <div className="muestra__control">
        <label htmlFor={`${id}-semana`}>Semana</label>
        <input
          id={`${id}-semana`}
          type="range"
          min={0}
          max={SEMANAS.length - 1}
          step={1}
          value={semana}
          aria-valuetext={`Semana del ${SEMANAS[semana]}`}
          onChange={(e) => setSemana(Number(e.target.value))}
        />
        <output htmlFor={`${id}-semana`} className="muestra__semana">
          Semana del {SEMANAS[semana]}
        </output>
      </div>
      <p className="visualmente-oculto" aria-live="polite">
        Semana del {SEMANAS[semana]}. {lectura}.
      </p>
      <p className="nota muestra__aviso">{FRASE_DE_LA_COINCIDENCIA}</p>

      <details className="muestra__datos">
        <summary>Ver los datos de la muestra</summary>
        <div className="desplazable-x">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Semana del</th>
                {SERIES.map((s) => (
                  <th key={s.clave} scope="col">
                    {s.titulo} ({s.unidad})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SEMANAS.map((f, i) => (
                <tr key={f}>
                  <th scope="row">{f}</th>
                  {SERIES.map((s) => {
                    const v = s.valores[i];
                    return (
                      <td key={s.clave} data-etiqueta={s.titulo}>
                        {v === null || v === undefined ? '—' : numero(v, s.decimales)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
