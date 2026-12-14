'use client';

/**
 * DL-236 · las señales del informe dibujadas por el propio gráfico, sobre su área de trazado y con su escala de fechas: un
 * tramo es una franja de días enteros; un punto, una línea vertical fina sobre su día. La letra va arriba del área de
 * trazado del primer carril. Como cada gráfico alineado usa los mismos márgenes y el mismo período, las franjas quedan una
 * debajo de la otra, unidas por la misma letra. Fuera del informe no hay señales (el contexto vale `null`).
 *
 * DL-244 · «Mostrar desde»: si el gráfico de un hallazgo muestra semanas de antes de la revisión, el período de la revisión
 * va resaltado detrás de todo, con «Esta revisión» arriba a la derecha (el contexto de la revisión; fuera del informe, o si
 * el gráfico muestra solo la revisión, `null`).
 */
import { createContext, useContext } from 'react';

export interface SenalDibujable {
  readonly letra: string;
  readonly tipo: 'TRAMO' | 'PUNTO';
  readonly desde: string;
  readonly hasta: string;
}

/** El período de la revisión, resaltado sobre un gráfico que muestra también semanas de antes. */
export interface RevisionResaltada {
  readonly desde: string;
  readonly hasta: string;
}

const Senales = createContext<readonly SenalDibujable[] | null>(null);
export const ProveedorDeSenales = Senales.Provider;
export const useSenalesEnElGrafico = (): readonly SenalDibujable[] | null => useContext(Senales);

const Revision = createContext<RevisionResaltada | null>(null);
export const ProveedorDeLaRevision = Revision.Provider;
export const useRevisionEnElGrafico = (): RevisionResaltada | null => useContext(Revision);

/** Si hay algo del informe que dibujar sobre el gráfico: señales, o la revisión resaltada. */
export const conAlgoDelInforme = (senales: readonly SenalDibujable[] | null, revision: RevisionResaltada | null): boolean => (senales !== null && senales.length > 0) || revision !== null;

/** Lo que dibuja cada carril: `x` es la escala de fechas del gráfico; `porDia`, el ancho de un día. */
export function SenalesDelCarril({
  senales,
  x,
  porDia,
  alto,
  conLetra,
  revision = null,
}: {
  senales: readonly SenalDibujable[];
  x: (f: string) => number;
  porDia: number;
  alto: number;
  conLetra: boolean;
  revision?: RevisionResaltada | null;
}) {
  return (
    <g className="grafico-base__senales" data-senales-del-informe={senales.length}>
      {revision ? (
        <g className="grafico-base__revision" data-revision={revision.desde}>
          <rect x={x(revision.desde) - porDia / 2} y={0} width={x(revision.hasta) - x(revision.desde) + porDia} height={alto} fill="var(--cian)" fillOpacity={0.07} />
          <line x1={x(revision.desde) - porDia / 2} x2={x(revision.desde) - porDia / 2} y1={0} y2={alto} stroke="var(--cian)" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="4 4" />
          {conLetra ? (
            <text x={x(revision.hasta) + porDia / 2 - 6} y={10} textAnchor="end" dominantBaseline="central" fontSize={11} fontWeight={600} fill="var(--tenue)">
              Esta revisión
            </text>
          ) : null}
        </g>
      ) : null}
      {senales.map((s) =>
        s.tipo === 'TRAMO' ? (
          <g key={s.letra}>
            <rect x={x(s.desde) - porDia / 2} y={0} width={x(s.hasta) - x(s.desde) + porDia} height={alto} fill="var(--senal)" fillOpacity={0.14} stroke="var(--senal)" strokeWidth={2} rx={4} />
            {conLetra ? <Letra x={x(s.desde) - porDia / 2 + 10} letra={s.letra} /> : null}
          </g>
        ) : (
          <g key={s.letra}>
            <line x1={x(s.desde)} x2={x(s.desde)} y1={0} y2={alto} stroke="var(--senal)" strokeWidth={2} />
            {conLetra ? <Letra x={x(s.desde)} letra={s.letra} /> : null}
          </g>
        ),
      )}
    </g>
  );
}

function Letra({ x, letra }: { x: number; letra: string }) {
  return (
    <g>
      <circle cx={x} cy={10} r={9} fill="var(--senal)" />
      <text x={x} y={10} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill="var(--superficie)">
        {letra}
      </text>
    </g>
  );
}

/** Para un gráfico que no tiene a mano el contexto: lo lee y dibuja las señales sobre su escala (o nada, fuera del informe). */
export function SenalesSobreLaEscala({ escala, alto, conLetra }: { escala: { readonly x: (f: string) => number; readonly porDia: number }; alto: number; conLetra: boolean }) {
  const senales = useSenalesEnElGrafico();
  const revision = useRevisionEnElGrafico();
  if (!conAlgoDelInforme(senales, revision)) return null;
  return <SenalesDelCarril senales={senales ?? []} x={(f) => escala.x(f)} porDia={escala.porDia} alto={alto} conLetra={conLetra} revision={revision} />;
}
