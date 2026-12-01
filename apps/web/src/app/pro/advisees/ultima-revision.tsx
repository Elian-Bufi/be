'use client';

/**
 * RR-01 (WP-RESUMEN-Y-REVISIONES): la última revisión del área en su Resumen, igual en Nutrición y en Entrenamiento.
 * - Dice el resultado, la fecha, si está aplicada o sin aplicar, y la próxima acción que quedó escrita.
 * - «Ver la revisión» abre esa revisión en la lista y le pasa el foco (`revision=`, TB-09), no el principio de la lista.
 * - Sale de `previousReviews` del contexto de revisión, que el servidor ya ordena de la más nueva a la más vieja: no hay una
 *   lectura nueva. Si esa lectura falla, lo dice `SegunLectura` en el Resumen, nunca «Todavía no hay revisiones».
 */
import { ETIQUETA_DE_RESULTADO, type Revision, type RevisionDeEntrenamiento } from '@be/domain';
import { fecha } from '../../../lib/formato';

export type RevisionDelResumen = Pick<Revision | RevisionDeEntrenamiento, 'reviewId' | 'result' | 'recordedAt' | 'nextAction' | 'application'>;

/** Si la revisión ya se aplicó, cuándo, y si al aplicarla se cerró el seguimiento. */
export function estadoDeLaAplicacion(r: RevisionDelResumen): string {
  if (!r.application) return 'sin aplicar';
  const cuando = `aplicada el ${fecha(r.application.appliedAt)}`;
  return r.application.type === 'CIERRE_PROCESO' ? `${cuando}; cerró el seguimiento` : cuando;
}

export function UltimaRevision({ revision, onVer }: { revision: RevisionDelResumen | null; onVer: (reviewId: string | null) => void }) {
  if (!revision) {
    return (
      <>
        Todavía no hay revisiones.{' '}
        <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => onVer(null)}>
          Ver revisiones
        </button>
      </>
    );
  }
  return (
    <>
      <span data-ultima-revision={revision.reviewId}>
        {ETIQUETA_DE_RESULTADO[revision.result]} · {fecha(revision.recordedAt)} · {estadoDeLaAplicacion(revision)}
      </span>{' '}
      <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => onVer(revision.reviewId)}>
        Ver la revisión
      </button>
      <span className="nota datos__periodo">Próxima acción: {revision.nextAction.description}</span>
    </>
  );
}
