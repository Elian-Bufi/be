'use client';

/**
 * RR-01 (WP-RESUMEN-Y-REVISIONES): la última revisión del área en su Resumen, igual en Nutrición y en Entrenamiento.
 * - Dice el resultado, la fecha, si está aplicada o sin aplicar, y la próxima acción que quedó escrita.
 * - «Ver la revisión» abre esa revisión en la lista y le pasa el foco (`revision=`, TB-09), no el principio de la lista.
 * - Sale de `previousReviews` del contexto de revisión, que el servidor ya ordena de la más nueva a la más vieja: no hay una
 *   lectura nueva. Si esa lectura falla, lo dice `SegunLectura` en el Resumen, nunca «Todavía no hay revisiones».
 */
import { ETIQUETA_DE_RESULTADO, type Revision, type RevisionDeEntrenamiento } from '@be/domain';
import { AccesoDelRenglon } from '../../../components/acceso-del-renglon';
import { fecha } from '../../../lib/formato';

export type RevisionDelResumen = Pick<Revision | RevisionDeEntrenamiento, 'reviewId' | 'result' | 'recordedAt' | 'nextAction' | 'application'>;

/** Si la revisión ya se aplicó, cuándo, y si al aplicarla se cerró el seguimiento. */
export function estadoDeLaAplicacion(r: RevisionDelResumen): string {
  if (!r.application) return 'sin aplicar';
  const cuando = `aplicada el ${fecha(r.application.appliedAt)}`;
  return r.application.type === 'CIERRE_PROCESO' ? `${cuando}; cerró el seguimiento` : cuando;
}

/** C10: el renglón entero lleva a la revisión (`AccesoDelRenglon`), y el lector de pantalla oye el renglón completo. */
export function UltimaRevision({ revision, onVer, rotulo = 'Última revisión' }: { revision: RevisionDelResumen | null; onVer: (reviewId: string | null) => void; rotulo?: string }) {
  if (!revision) {
    return (
      <>
        Todavía no hay revisiones. <AccesoDelRenglon rotulo={rotulo} valor="Todavía no hay revisiones" accion="Ver revisiones" onIr={() => onVer(null)} />
      </>
    );
  }
  const valor = `${ETIQUETA_DE_RESULTADO[revision.result]} · ${fecha(revision.recordedAt)} · ${estadoDeLaAplicacion(revision)}`;
  return (
    <>
      <span data-ultima-revision={revision.reviewId}>{valor}</span>{' '}
      <AccesoDelRenglon rotulo={rotulo} valor={`${valor}. Próxima acción: ${revision.nextAction.description}`} accion="Ver la revisión" onIr={() => onVer(revision.reviewId)} />
      <span className="nota datos__periodo">Próxima acción: {revision.nextAction.description}</span>
    </>
  );
}
