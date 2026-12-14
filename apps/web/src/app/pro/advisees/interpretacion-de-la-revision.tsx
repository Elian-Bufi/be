/**
 * DL-245 · lo que se observó en una revisión registrada, en la lista de Revisiones de Nutrición y de Entrenamiento.
 * - **Con informe**, la interpretación es la de `informeComoTexto` («1. Título\nExplicación», un hallazgo por párrafo). En
 *   un solo párrafo, el título y su explicación se leían pegados y sin punto («…del objetivo En A, el sábado…»). Acá cada
 *   hallazgo va en su renglón de una lista numerada: el título, y debajo su explicación. En la línea de la revisión
 *   plegada, solo los títulos.
 * - **Sin informe**, o si el texto no tiene esa forma (`hallazgosDeLaInterpretacion` da `null`), el texto tal cual.
 */
import { hallazgosDeLaInterpretacion, type HallazgoDeLaInterpretacion } from '@be/domain';

interface RevisionConInterpretacion {
  readonly interpretation: string;
  /** Con informe, cuántos hallazgos tiene (`report.findings`). */
  readonly report?: { readonly findings: number } | undefined;
}

const hallazgosDe = (r: RevisionConInterpretacion): HallazgoDeLaInterpretacion[] | null => (r.report ? hallazgosDeLaInterpretacion(r.interpretation, r.report.findings) : null);

/** La línea de la revisión plegada: con informe, los títulos de los hallazgos («1. … · 2. …»); si no, el texto. */
export function lineaDeLaInterpretacion(r: RevisionConInterpretacion): string {
  const h = hallazgosDe(r);
  return h ? h.map((x) => `${x.numero}. ${x.titulo}`).join(' · ') : r.interpretation;
}

/** Lo observado, abierto: con informe, los hallazgos en una lista numerada (el título y debajo su explicación). */
export function InterpretacionDeLaRevision({ revision }: { revision: RevisionConInterpretacion }) {
  const h = hallazgosDe(revision);
  if (!h) return <p>{revision.interpretation}</p>;
  return (
    <ol className="revision-registrada__hallazgos" aria-label="Los hallazgos del informe" data-hallazgos-de-la-revision={h.length}>
      {h.map((x) => (
        <li key={x.numero}>
          <span className="revision-registrada__titulo-del-hallazgo">{x.titulo}</span>
          {x.explicacion ? <span className="revision-registrada__explicacion">{x.explicacion}</span> : null}
        </li>
      ))}
    </ol>
  );
}
